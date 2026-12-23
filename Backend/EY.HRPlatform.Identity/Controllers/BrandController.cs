using System.Text.Json;
using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Features.Branding;
using EY.HRPlatform.Identity.Features.Invitations;
using EY.HRPlatform.Identity.Features.TenantContext;
using EY.HRPlatform.Identity.Features.TenantContext.Dtos;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using EY.HRPlatform.Identity.Infrastructure.Services;
using EY.HRPlatform.Identity.Models.Responses;
using EY.HRPlatform.SharedKernel.Auth;
using EY.HRPlatform.SharedKernel.Localization;
using EY.HRPlatform.SharedKernel.Notifications;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace EY.HRPlatform.Identity.Controllers;

/// <summary>
/// The company's brand (B-176): name, colour, default language and logo, saved together from Settings › Company ›
/// Brand, and the public face of it that sign-in shows before anyone signs in. Writes need the Company settings'
/// manage permission at tenant scope, and the company is only ever the caller's own, from their token.
/// </summary>
[ApiController]
[Route("api/identity/brand")]
[Authorize]
public class BrandController(AppIdentityDbContext dbContext, IConfiguration configuration) : ControllerBase
{
    /// <summary>Saves the whole brand at once; nobody sees a change until this succeeds.</summary>
    [HttpPut]
    [ProducesResponseType(typeof(ApiResponse<TenantSummaryDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ApiResponse<TenantSummaryDto>>> Save(
        [FromBody] SaveBrandRequest request, CancellationToken cancellationToken)
    {
        if (User.GetTenantId() is not { } tenantId || !CanManage())
            return Forbid();

        var tenant = await dbContext.Tenants.IgnoreQueryFilters()
            .FirstOrDefaultAsync(item => item.Id == tenantId && !item.IsArchived, cancellationToken);
        if (tenant is null)
            return NotFound(ApiResponse.Failure("Company not found."));

        var before = BrandRecord.Of(tenant);
        BrandLogo? newLogo = null;
        BrandCoverPhoto? newPhoto = null;
        try
        {
            newLogo = request.Logo switch
            {
                ImageChange.Keep or ImageChange.Remove => null,
                ImageChange.Replace => BrandLogo.FromBase64(request.LogoPng),
                _ => throw new ArgumentException("Say whether to keep, replace or remove the logo."),
            };

            var look = tenant.Look;
            if (request.Look is not null)
            {
                newPhoto = request.CoverPhoto switch
                {
                    ImageChange.Keep or ImageChange.Remove => null,
                    ImageChange.Replace => BrandCoverPhoto.FromBase64(request.CoverPhotoData),
                    _ => throw new ArgumentException("Say whether to keep, replace or remove the cover photo."),
                };
                look = request.Look.ToLook() with
                {
                    CoverPhotoVersion = request.CoverPhoto switch
                    {
                        ImageChange.Replace => newPhoto!.Version,
                        ImageChange.Remove => null,
                        _ => tenant.Look.CoverPhotoVersion,
                    },
                };
            }

            var name = request.Name?.Trim() ?? string.Empty;
            if (await dbContext.Tenants.IgnoreQueryFilters()
                    .AnyAsync(item => item.Id != tenantId && !item.IsArchived && item.Name == name, cancellationToken))
                return Conflict(ApiResponse.Failure("Another company on Fusion already uses this name."));

            var logoVersion = request.Logo switch
            {
                ImageChange.Replace => newLogo!.Version,
                ImageChange.Remove => null,
                _ => tenant.LogoVersion,
            };
            tenant.Rebrand(name, request.Color, request.Language ?? string.Empty, logoVersion, request.WelcomeLine, look);
        }
        catch (ArgumentException exception)
        {
            return BadRequest(ApiResponse.Failure(exception.Message.Split(" (Parameter")[0]));
        }

        var stored = await dbContext.TenantLogos.FirstOrDefaultAsync(item => item.TenantId == tenantId, cancellationToken);
        if (newLogo is not null)
        {
            if (stored is null) dbContext.TenantLogos.Add(TenantLogo.Create(tenantId, newLogo));
            else stored.Replace(newLogo);
        }
        else if (request.Logo == ImageChange.Remove && stored is not null)
        {
            dbContext.TenantLogos.Remove(stored);
        }

        // The tenant names the photo it shows; a stored one it no longer names goes (a cover that isn't a photo).
        var storedPhoto = await dbContext.TenantCoverPhotos.FirstOrDefaultAsync(item => item.TenantId == tenantId, cancellationToken);
        if (tenant.Look.CoverPhotoVersion is null)
        {
            if (storedPhoto is not null) dbContext.TenantCoverPhotos.Remove(storedPhoto);
        }
        else if (newPhoto is not null)
        {
            if (storedPhoto is null) dbContext.TenantCoverPhotos.Add(TenantCoverPhoto.Create(tenantId, newPhoto));
            else storedPhoto.Replace(newPhoto);
        }

        // Recorded in the same save, so a refused save leaves no line in Change history (B-203).
        var after = BrandRecord.Of(tenant);
        if (after != before)
        {
            dbContext.AccessAuditEvents.Add(AccessAuditEvent.Create(
                tenantId, User.GetUserId(), User.GetFullName(), AccessAuditEvent.UnresolvedActor,
                BrandRecord.Saved, BrandRecord.ResourceType, tenantId.ToString(), "Brand saved",
                JsonSerializer.Serialize(before, JsonSerializerOptions.Web), JsonSerializer.Serialize(after, JsonSerializerOptions.Web), null));
        }

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (exception.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            return Conflict(ApiResponse.Failure("Another company on Fusion already uses this name."));
        }

        return Ok(ApiResponse<TenantSummaryDto>.Success(new TenantSummaryDto(
            tenant.Id,
            tenant.Name,
            tenant.Slug,
            TenantOperationalStatus.For(tenant),
            tenant.IsActive,
            tenant.IsArchived,
            tenant.Industry,
            tenant.Locale,
            tenant.TimeZone,
            tenant.BrandColor,
            BrandAddresses.LogoUrl(tenant.Id, tenant.LogoVersion),
            BrandAddresses.LanguageOf(tenant),
            tenant.WelcomeLine,
            BrandAddresses.LookOf(tenant),
            tenant.BrandedAt)));
    }

    /// <summary>
    /// The invitation email as the company's people would get it with the draft brand, addressed to the caller. The
    /// logo shows as <c>cid:</c>; the page puts the draft image in its place.
    /// </summary>
    [HttpPost("email-preview")]
    [ProducesResponseType(typeof(ApiResponse<BrandEmailPreviewDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<ApiResponse<BrandEmailPreviewDto>>> EmailPreview(
        [FromBody] BrandEmailPreviewRequest request, CancellationToken cancellationToken)
    {
        // Whoever sends invitations sees the email too (B-182's invite sheet); it holds nothing beyond the brand.
        if (User.GetTenantId() is null
            || !(CanManage() || User.HasCorePermission(CorePermissions.AccessManage, PermissionScopes.Tenant)))
            return Forbid();

        string? color;
        try { color = Tenant.NormalizeBrandColor(request.Color); }
        catch (ArgumentException) { color = null; }

        var userId = User.GetUserId();
        var recipient = !string.IsNullOrWhiteSpace(request.Recipient) ? request.Recipient.Trim() : await dbContext.Users.AsNoTracking()
            .Where(user => user.Id == userId)
            .Select(user => user.FirstName)
            .FirstOrDefaultAsync(cancellationToken);
        var name = string.IsNullOrWhiteSpace(request.Name) ? "—" : request.Name.Trim();
        BrandLook? look;
        try { look = request.Look?.ToLook(); }
        catch (ArgumentException) { look = null; }
        // No draft look (the invite page, B-606): the company's saved one, as its invitations are sent.
        if (request.Look is null)
        {
            var tenantId = User.GetTenantId()!.Value;
            look = await dbContext.Tenants.IgnoreQueryFilters().AsNoTracking()
                .Where(tenant => tenant.Id == tenantId)
                .Select(tenant => tenant.Look)
                .FirstOrDefaultAsync(cancellationToken);
        }

        var rendered = CanonicalInvitationRenderer.Render(new CanonicalInvitation(
            InvitationPurpose.WorkforceAccount,
            name,
            // A token of a real one's shape, never a working one: the fallback link reads as the sent email's does.
            InvitationLinkBuilder.Build(configuration, Microsoft.AspNetCore.WebUtilities.WebEncoders.Base64UrlEncode(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32))),
            DateTime.UtcNow.AddDays(7),
            RecipientName: recipient,
            Language: FusionLanguages.IsSupported(request.Language) ? request.Language : FusionLanguages.Default,
            Brand: new InvitationBrand(color, request.HasLogo ? [0] : null, look)));

        return Ok(ApiResponse<BrandEmailPreviewDto>.Success(
            new BrandEmailPreviewDto(rendered.Subject, FusionEmailLayout.InlineFusionMark(rendered.Html), FusionEmailLayout.LogoContentId, rendered.SenderName)));
    }

    /// <summary>A company's brand by its workspace address, for its sign-in page. Unknown, suspended or archived: 404.</summary>
    [HttpGet("companies/{slug}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<PublicBrandDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApiResponse<PublicBrandDto>>> GetPublicBrand(string slug, CancellationToken cancellationToken)
    {
        var normalized = slug.Trim().ToLowerInvariant();
        var tenant = await dbContext.Tenants.IgnoreQueryFilters().AsNoTracking()
            .FirstOrDefaultAsync(item => item.Slug == normalized && item.IsActive && !item.IsArchived, cancellationToken);
        if (tenant is null)
            return NotFound(ApiResponse.Failure("Company not found."));

        return Ok(ApiResponse<PublicBrandDto>.Success(BrandAddresses.PublicOf(tenant)));
    }

    /// <summary>The logo at its versioned address, cached for good; another version of it is not served.</summary>
    [HttpGet("logos/{tenantId:guid}/{version}.png")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetLogo(Guid tenantId, string version, CancellationToken cancellationToken)
    {
        var logo = await dbContext.TenantLogos.AsNoTracking()
            .Where(item => item.TenantId == tenantId && item.Version == version)
            .Select(item => item.Content)
            .FirstOrDefaultAsync(cancellationToken);
        if (logo is null)
            return NotFound();

        Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        Response.Headers.XContentTypeOptions = "nosniff";
        return File(logo, "image/png");
    }

    /// <summary>The cover photo at its versioned address, cached for good; another version of it is not served.</summary>
    [HttpGet("covers/{tenantId:guid}/{version}")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetCoverPhoto(Guid tenantId, string version, CancellationToken cancellationToken)
    {
        var photo = await dbContext.TenantCoverPhotos.AsNoTracking()
            .Where(item => item.TenantId == tenantId && item.Version == version)
            .Select(item => new { item.Content, item.ContentType })
            .FirstOrDefaultAsync(cancellationToken);
        if (photo is null)
            return NotFound();

        Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        Response.Headers.XContentTypeOptions = "nosniff";
        return File(photo.Content, photo.ContentType);
    }

    /// <summary>The brand as Change history compares it; logo and photo by their versions, which a new image changes.</summary>
    private sealed record BrandRecord(string Name, string? Color, string Language, string? WelcomeLine, string? Logo, BrandLook Look)
    {
        public const string Saved = "brand.saved";
        public const string ResourceType = "Brand";

        public static BrandRecord Of(Tenant tenant)
            => new(tenant.Name, tenant.BrandColor, BrandAddresses.LanguageOf(tenant), tenant.WelcomeLine, tenant.LogoVersion, tenant.Look);
    }

    private bool CanManage()
        => User.HasCorePermission(CorePermissions.SettingsOrganizationManage, PermissionScopes.Tenant)
            || User.HasCorePermission(CorePermissions.SettingsManage, PermissionScopes.Tenant);
}
