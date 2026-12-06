using System.Buffers.Binary;
using System.Security.Claims;
using EY.HRPlatform.Identity.Controllers;
using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Features.Branding;
using EY.HRPlatform.Identity.Features.TenantContext.Dtos;
using EY.HRPlatform.Identity.Models.Responses;
using EY.HRPlatform.Identity.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace EY.HRPlatform.Identity.Tests.Controllers;

/// <summary>B-176: the brand studio's save, the email preview, and the brand sign-in shows before anyone signs in.</summary>
public class BrandControllerTests
{
    private static readonly (string, string) Manage = (CorePermissions.SettingsOrganizationManage, PermissionScopes.Tenant);

    /// <summary>A PNG header of the given size: enough for the studio's checks, which read only the header.</summary>
    internal static byte[] Png(int width = 256, int height = 256, int extra = 0)
    {
        var bytes = new byte[33 + extra];
        new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13, (byte)'I', (byte)'H', (byte)'D', (byte)'R' }.CopyTo(bytes, 0);
        BinaryPrimitives.WriteInt32BigEndian(bytes.AsSpan(16), width);
        BinaryPrimitives.WriteInt32BigEndian(bytes.AsSpan(20), height);
        return bytes;
    }

    private sealed record Arranged(string Db, Guid Own, Guid Other);

    private static async Task<Arranged> SeedAsync()
    {
        var db = Guid.NewGuid().ToString();
        var own = Tenant.Create("Carthage Digital Group");
        var other = Tenant.Create("Atlas Holding");
        await using var seed = TestDbContextFactory.CreateWithoutTenant(db);
        seed.Tenants.AddRange(own, other);
        seed.Users.Add(new ApplicationUser { Id = Guid.NewGuid(), FirstName = "Amira", LastName = "Khelifi", Email = "amira@example.test", UserName = "amira@example.test" });
        await seed.SaveChangesAsync();
        return new Arranged(db, own.Id, other.Id);
    }

    private static BrandController Controller(string db, Guid? tenantId, params (string Key, string Scope)[] grants)
    {
        var context = tenantId is { } id ? TestTenantContext.WithTenant(id) : TestTenantContext.Unresolved();
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Application:PublicBaseUrl"] = "http://localhost:3000",
        }).Build();
        return new BrandController(TestDbContextFactory.Create(context, db), configuration)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity(
                    [
                        new Claim(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
                        new Claim(ClaimTypes.Email, "amira@example.test"),
                        .. tenantId is { } own ? new[] { new Claim(CustomClaimTypes.TenantId, own.ToString()) } : [],
                        .. grants.Select(grant => new Claim(CustomClaimTypes.CorePermission, CorePermissionClaimValue.Encode(grant.Key, grant.Scope))),
                    ], "TestAuth")),
                },
            },
        };
    }

    private static SaveBrandRequest Request(string name = "Carthage", string? color = "#3e63dd", string language = "ar",
        string logo = ImageChange.Keep, string? png = null, string? welcome = null,
        BrandLookRequest? look = null, string coverPhoto = ImageChange.Keep, string? photo = null)
        => new(name, color, language, logo, png, welcome, look, coverPhoto, photo);

    private static readonly string Jpeg = Convert.ToBase64String(new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 0, 16, (byte)'J', (byte)'F', (byte)'I', (byte)'F' });

    private static string RefusalOf(ActionResult<ApiResponse<TenantSummaryDto>> result)
        => Assert.Single(Assert.IsType<ApiResponse>(Assert.IsType<BadRequestObjectResult>(result.Result).Value).Errors);

    private static async Task<Tenant> ReadAsync(string db, Guid id)
    {
        await using var read = TestDbContextFactory.CreateWithoutTenant(db);
        return await read.Tenants.AsNoTracking().SingleAsync(item => item.Id == id);
    }

    [Fact]
    public async Task One_save_sets_name_colour_language_and_logo_together()
    {
        var arranged = await SeedAsync();
        var controller = Controller(arranged.Db, arranged.Own, Manage);

        var result = await controller.Save(Request(png: Convert.ToBase64String(Png()), logo: ImageChange.Replace), CancellationToken.None);

        var body = Assert.IsType<ApiResponse<TenantSummaryDto>>(Assert.IsType<OkObjectResult>(result.Result).Value).Data!;
        Assert.Equal("Carthage", body.Name);
        Assert.Equal("#3e63dd", body.BrandColor);
        Assert.Equal("ar", body.Language);
        Assert.StartsWith($"/api/identity/brand/logos/{arranged.Own}/", body.LogoUrl);
        var tenant = await ReadAsync(arranged.Db, arranged.Own);
        Assert.Equal("ar", tenant.Locale);
        await using var read = TestDbContextFactory.CreateWithoutTenant(arranged.Db);
        Assert.Equal(tenant.LogoVersion, (await read.TenantLogos.SingleAsync()).Version);
    }

    [Fact]
    public async Task Keeping_the_logo_keeps_it_and_removing_it_deletes_it()
    {
        var arranged = await SeedAsync();
        await Controller(arranged.Db, arranged.Own, Manage)
            .Save(Request(png: Convert.ToBase64String(Png()), logo: ImageChange.Replace), CancellationToken.None);
        var version = (await ReadAsync(arranged.Db, arranged.Own)).LogoVersion;

        await Controller(arranged.Db, arranged.Own, Manage).Save(Request(color: null, language: "fr"), CancellationToken.None);
        var kept = await ReadAsync(arranged.Db, arranged.Own);
        Assert.Equal(version, kept.LogoVersion);
        Assert.Null(kept.BrandColor);
        Assert.Equal("fr", kept.Locale);

        await Controller(arranged.Db, arranged.Own, Manage).Save(Request(logo: ImageChange.Remove), CancellationToken.None);
        Assert.Null((await ReadAsync(arranged.Db, arranged.Own)).LogoVersion);
        await using var read = TestDbContextFactory.CreateWithoutTenant(arranged.Db);
        Assert.Empty(await read.TenantLogos.ToListAsync());
    }

    [Fact]
    public async Task A_locale_that_already_speaks_the_language_stays()
    {
        var arranged = await SeedAsync();
        await Controller(arranged.Db, arranged.Own, Manage).Save(Request(language: "en"), CancellationToken.None);
        Assert.Equal(Tenant.DefaultLocale, (await ReadAsync(arranged.Db, arranged.Own)).Locale);
    }

    [Fact]
    public async Task Without_the_company_settings_manage_permission_nothing_changes()
    {
        var arranged = await SeedAsync();
        var viewOnly = Controller(arranged.Db, arranged.Own, (CorePermissions.SettingsOrganizationView, PermissionScopes.Tenant));
        Assert.IsType<ForbidResult>((await viewOnly.Save(Request(), CancellationToken.None)).Result);
        Assert.IsType<ForbidResult>((await viewOnly.EmailPreview(new BrandEmailPreviewRequest("X", null, "en", false), CancellationToken.None)).Result);

        var otherSettings = Controller(arranged.Db, arranged.Own, (CorePermissions.SettingsPeopleDataManage, PermissionScopes.Tenant));
        Assert.IsType<ForbidResult>((await otherSettings.Save(Request(), CancellationToken.None)).Result);
        Assert.Equal("Carthage Digital Group", (await ReadAsync(arranged.Db, arranged.Own)).Name);
    }

    [Fact]
    public async Task Whoever_sends_invitations_previews_the_email_but_changes_nothing()
    {
        var arranged = await SeedAsync();
        var inviter = Controller(arranged.Db, arranged.Own, (CorePermissions.AccessManage, PermissionScopes.Tenant));
        Assert.IsType<OkObjectResult>((await inviter.EmailPreview(new BrandEmailPreviewRequest("Carthage", null, "en", false), CancellationToken.None)).Result);
        Assert.IsType<ForbidResult>((await inviter.Save(Request(), CancellationToken.None)).Result);

        var viewer = Controller(arranged.Db, arranged.Own, (CorePermissions.AccessView, PermissionScopes.Tenant));
        Assert.IsType<ForbidResult>((await viewer.EmailPreview(new BrandEmailPreviewRequest("Carthage", null, "en", false), CancellationToken.None)).Result);
    }

    [Fact]
    public async Task The_legacy_settings_manage_permission_still_counts()
    {
        var arranged = await SeedAsync();
        var legacy = Controller(arranged.Db, arranged.Own, (CorePermissions.SettingsManage, PermissionScopes.Tenant));
        Assert.IsType<OkObjectResult>((await legacy.Save(Request(), CancellationToken.None)).Result);
    }

    [Fact]
    public async Task Without_a_company_in_the_token_nothing_changes()
    {
        var arranged = await SeedAsync();
        // A platform operator: permission claims but no membership claim, even with a resolved tenant context.
        var controller = Controller(arranged.Db, null, Manage);
        Assert.IsType<ForbidResult>((await controller.Save(Request(), CancellationToken.None)).Result);
    }

    [Fact]
    public async Task A_save_only_ever_touches_the_callers_own_company()
    {
        var arranged = await SeedAsync();
        await Controller(arranged.Db, arranged.Own, Manage).Save(Request(name: "Renamed"), CancellationToken.None);
        var other = await ReadAsync(arranged.Db, arranged.Other);
        Assert.Equal("Atlas Holding", other.Name);
        Assert.Null(other.BrandColor);
        Assert.Empty(typeof(BrandController).GetMethod(nameof(BrandController.Save))!.GetParameters()
            .Where(parameter => parameter.ParameterType == typeof(Guid)));
    }

    [Fact]
    public async Task Another_companys_name_is_refused()
    {
        var arranged = await SeedAsync();
        var result = await Controller(arranged.Db, arranged.Own, Manage).Save(Request(name: "Atlas Holding"), CancellationToken.None);
        Assert.IsType<ConflictObjectResult>(result.Result);
    }

    [Fact]
    public async Task A_save_is_in_change_history_with_what_it_changed_and_a_refused_one_is_not()
    {
        var arranged = await SeedAsync();
        Assert.IsType<ConflictObjectResult>((await Controller(arranged.Db, arranged.Own, Manage)
            .Save(Request(name: "Atlas Holding"), CancellationToken.None)).Result);
        Assert.IsType<OkObjectResult>((await Controller(arranged.Db, arranged.Own, Manage)
            .Save(Request(name: "Carthage", color: "#0f766e", language: "fr", welcome: "Bienvenue"), CancellationToken.None)).Result);

        await using var read = TestDbContextFactory.CreateWithoutTenant(arranged.Db);
        var saved = Assert.Single(await read.AccessAuditEvents.AsNoTracking().ToListAsync());
        Assert.Equal(("brand.saved", arranged.Own), (saved.Action, saved.TenantId));
        Assert.Contains("\"name\":\"Carthage Digital Group\"", saved.BeforeJson);
        Assert.Contains("\"name\":\"Carthage\"", saved.AfterJson);
        Assert.Contains("\"color\":\"#0f766e\"", saved.AfterJson);
        Assert.Contains("\"language\":\"fr\"", saved.AfterJson);
        Assert.Contains("\"welcomeLine\":\"Bienvenue\"", saved.AfterJson);
    }

    [Theory]
    [InlineData("C", "#3e63dd", "en", "Name must be 2-100 characters.")]
    [InlineData("Carthage", "blue", "en", "A colour is written as #rrggbb.")]
    [InlineData("Carthage", "#3e63dd", "de", "Choose English, French or Arabic.")]
    public async Task Invalid_values_are_refused_in_words(string name, string color, string language, string message)
    {
        var arranged = await SeedAsync();
        var result = await Controller(arranged.Db, arranged.Own, Manage).Save(Request(name, color, language), CancellationToken.None);
        var body = Assert.IsType<ApiResponse>(Assert.IsType<BadRequestObjectResult>(result.Result).Value);
        Assert.Equal(message, Assert.Single(body.Errors));
        Assert.Equal("Carthage Digital Group", (await ReadAsync(arranged.Db, arranged.Own)).Name);
    }

    [Fact]
    public async Task The_welcome_line_is_saved_trimmed_shown_on_sign_in_and_cleared_when_empty()
    {
        var arranged = await SeedAsync();
        var save = Controller(arranged.Db, arranged.Own, Manage);
        await save.Save(Request(welcome: "  Good to see you.  "), CancellationToken.None);
        var tenant = await ReadAsync(arranged.Db, arranged.Own);
        Assert.Equal("Good to see you.", tenant.WelcomeLine);

        var brand = Assert.IsType<ApiResponse<PublicBrandDto>>(Assert.IsType<OkObjectResult>(
            (await Controller(arranged.Db, null).GetPublicBrand(tenant.Slug, CancellationToken.None)).Result).Value).Data!;
        Assert.Equal("Good to see you.", brand.WelcomeLine);

        var tooLong = await Controller(arranged.Db, arranged.Own, Manage)
            .Save(Request(welcome: new string('a', Tenant.WelcomeLineMaxLength + 1)), CancellationToken.None);
        Assert.Equal("Keep the welcome line to 160 characters.",
            Assert.Single(Assert.IsType<ApiResponse>(Assert.IsType<BadRequestObjectResult>(tooLong.Result).Value).Errors));
        Assert.Equal("Good to see you.", (await ReadAsync(arranged.Db, arranged.Own)).WelcomeLine);

        await Controller(arranged.Db, arranged.Own, Manage).Save(Request(welcome: " "), CancellationToken.None);
        Assert.Null((await ReadAsync(arranged.Db, arranged.Own)).WelcomeLine);
    }

    [Fact]
    public async Task Only_a_png_within_size_is_a_logo()
    {
        var arranged = await SeedAsync();
        var svg = Convert.ToBase64String("<svg onload=\"alert(1)\"/>"u8.ToArray());
        var tooWide = Convert.ToBase64String(Png(width: 2048));
        var tooHeavy = Convert.ToBase64String(Png(extra: BrandLogo.MaxBytes));
        foreach (var png in new[] { svg, tooWide, tooHeavy, "not base64" })
        {
            var result = await Controller(arranged.Db, arranged.Own, Manage)
                .Save(Request(logo: ImageChange.Replace, png: png), CancellationToken.None);
            Assert.IsType<BadRequestObjectResult>(result.Result);
        }
        Assert.Null((await ReadAsync(arranged.Db, arranged.Own)).LogoVersion);
    }

    [Fact]
    public async Task Sign_in_reads_a_company_brand_by_its_address_and_nothing_else()
    {
        var arranged = await SeedAsync();
        await Controller(arranged.Db, arranged.Own, Manage)
            .Save(Request(png: Convert.ToBase64String(Png()), logo: ImageChange.Replace), CancellationToken.None);
        var tenant = await ReadAsync(arranged.Db, arranged.Own);
        var anonymous = Controller(arranged.Db, null);

        var brand = Assert.IsType<ApiResponse<PublicBrandDto>>(
            Assert.IsType<OkObjectResult>((await anonymous.GetPublicBrand(tenant.Slug.ToUpperInvariant(), CancellationToken.None)).Result).Value).Data!;
        Assert.Equal(("Carthage", "#3e63dd", "ar"), (brand.Name, brand.Color, brand.Language));
        Assert.Equal(typeof(PublicBrandDto).GetProperties().Select(p => p.Name).Order(),
            new[] { "Color", "Cover", "JoinHeading", "Language", "LogoUrl", "Name", "SignInHeadline", "Slug", "WelcomeLine" });
        Assert.IsType<NotFoundObjectResult>((await anonymous.GetPublicBrand("nobody", CancellationToken.None)).Result);

        var logo = Assert.IsType<FileContentResult>(await anonymous.GetLogo(arranged.Own, tenant.LogoVersion!, CancellationToken.None));
        Assert.Equal("image/png", logo.ContentType);
        Assert.Equal("nosniff", anonymous.Response.Headers.XContentTypeOptions.ToString());
        Assert.IsType<NotFoundResult>(await anonymous.GetLogo(arranged.Own, "0000000000000000", CancellationToken.None));
        Assert.IsType<NotFoundResult>(await anonymous.GetLogo(arranged.Other, tenant.LogoVersion!, CancellationToken.None));
    }

    [Fact]
    public async Task A_suspended_or_archived_company_has_no_public_brand()
    {
        var arranged = await SeedAsync();
        await using (var write = TestDbContextFactory.CreateWithoutTenant(arranged.Db))
        {
            (await write.Tenants.SingleAsync(item => item.Id == arranged.Own)).Deactivate();
            (await write.Tenants.SingleAsync(item => item.Id == arranged.Other)).Archive();
            await write.SaveChangesAsync();
        }
        var anonymous = Controller(arranged.Db, null);
        foreach (var id in new[] { arranged.Own, arranged.Other })
        {
            var slug = (await ReadAsync(arranged.Db, id)).Slug;
            Assert.IsType<NotFoundObjectResult>((await anonymous.GetPublicBrand(slug, CancellationToken.None)).Result);
        }
    }

    [Fact]
    public async Task The_email_preview_is_the_real_invitation_in_the_draft_brand_and_language()
    {
        var arranged = await SeedAsync();
        var result = await Controller(arranged.Db, arranged.Own, Manage)
            .EmailPreview(new BrandEmailPreviewRequest("Carthage", "#3e63dd", "ar", true), CancellationToken.None);

        var preview = Assert.IsType<ApiResponse<BrandEmailPreviewDto>>(Assert.IsType<OkObjectResult>(result.Result).Value).Data!;
        Assert.Contains("dir=\"rtl\"", preview.Html);
        Assert.Contains("background:#3e63dd", preview.Html);
        Assert.Contains($"cid:{preview.LogoContentId}", preview.Html);
        Assert.Contains("Carthage", preview.Subject);
        Assert.Contains("Carthage · أُرسل عبر Fusion", System.Net.WebUtility.HtmlDecode(preview.Html));
        Assert.Contains("انسخ هذا الرابط", preview.Html);
    }

    [Fact]
    public async Task The_email_preview_draws_the_draft_wording_and_says_who_it_is_from()
    {
        var arranged = await SeedAsync();
        var controller = Controller(arranged.Db, arranged.Own, Manage);
        var own = await controller.EmailPreview(new BrandEmailPreviewRequest("Carthage", null, "en", false,
            new BrandLookRequest(EmailSender: "{company} HR", InvitationHeading: "Hi from {company}")), CancellationToken.None);
        var fusions = await controller.EmailPreview(new BrandEmailPreviewRequest("Carthage", null, "en", false,
            new BrandLookRequest(InvitationHeading: "Hi {name}")), CancellationToken.None);

        var preview = Assert.IsType<ApiResponse<BrandEmailPreviewDto>>(Assert.IsType<OkObjectResult>(own.Result).Value).Data!;
        Assert.Equal("Carthage HR", preview.Sender);
        Assert.Contains(">Hi from Carthage</h1>", preview.Html);
        // A draft that wouldn't save (an unknown token) is drawn in Fusion's words, not refused while typing.
        var fallback = Assert.IsType<ApiResponse<BrandEmailPreviewDto>>(Assert.IsType<OkObjectResult>(fusions.Result).Value).Data!;
        Assert.Equal("Carthage via Fusion", fallback.Sender);
        Assert.Contains(">Welcome to Carthage</h1>", fallback.Html);
    }

    [Fact]
    public async Task Without_a_draft_the_email_preview_uses_the_companys_saved_wording_as_invitations_do()
    {
        var arranged = await SeedAsync();
        var controller = Controller(arranged.Db, arranged.Own, Manage);
        await controller.Save(Request(language: "en", look: new BrandLookRequest(EmailSender: "{company} HR", InvitationHeading: "Hi from {company}")),
            CancellationToken.None);

        // The invite page sends no look (B-606): the saved one, not Fusion's.
        var result = await controller.EmailPreview(new BrandEmailPreviewRequest("Carthage", null, "en", false), CancellationToken.None);

        var preview = Assert.IsType<ApiResponse<BrandEmailPreviewDto>>(Assert.IsType<OkObjectResult>(result.Result).Value).Data!;
        Assert.Equal("Carthage HR", preview.Sender);
        Assert.Contains(">Hi from Carthage</h1>", preview.Html);
    }

    [Fact]
    public async Task The_look_is_saved_whole_and_tidied_and_sign_in_sees_only_its_own_part()
    {
        var arranged = await SeedAsync();
        var look = new BrandLookRequest(
            SidebarStyle: "Filled", Cover: "pattern", CoverPattern: "waves", CoverLayout: "behind",
            SignInHeadline: "  Hello again  ", JoinHeading: "Join {company}", EmailSender: "{company} people",
            EmailHeader: "band", InvitationSubject: "{first}, your {company} account", InvitationHeading: "Welcome, {first}",
            InvitationIntro: "Line one.\r\nLine two.", InvitationButton: "Set my password", EmailFooter: " ");

        var body = Assert.IsType<ApiResponse<TenantSummaryDto>>(Assert.IsType<OkObjectResult>((await Controller(arranged.Db, arranged.Own, Manage)
            .Save(Request(look: look), CancellationToken.None)).Result).Value).Data!;

        Assert.Equal(new BrandLookDto("filled", "pattern", "waves", "behind", null, "Hello again", "Join {company}", "{company} people",
            "band", "{first}, your {company} account", "Welcome, {first}", "Line one.\nLine two.", "Set my password", null), body.Look);
        var tenant = await ReadAsync(arranged.Db, arranged.Own);
        Assert.Equal("waves", tenant.Look.CoverPattern);

        var brand = Assert.IsType<ApiResponse<PublicBrandDto>>(Assert.IsType<OkObjectResult>(
            (await Controller(arranged.Db, null).GetPublicBrand(tenant.Slug, CancellationToken.None)).Result).Value).Data!;
        Assert.Equal(("Hello again", "Join {company}"), (brand.SignInHeadline, brand.JoinHeading));
        Assert.Equal(new PublicCoverDto("pattern", "waves", "behind", null), brand.Cover);

        // A save without a look leaves it as it is; a look-only change is in Change history.
        await Controller(arranged.Db, arranged.Own, Manage).Save(Request(), CancellationToken.None);
        Assert.Equal(tenant.Look, (await ReadAsync(arranged.Db, arranged.Own)).Look);
        await Controller(arranged.Db, arranged.Own, Manage).Save(Request(look: new BrandLookRequest()), CancellationToken.None);
        Assert.Equal(BrandLook.Fusion, (await ReadAsync(arranged.Db, arranged.Own)).Look);
        await using var read = TestDbContextFactory.CreateWithoutTenant(arranged.Db);
        Assert.Equal(2, await read.AccessAuditEvents.CountAsync());
    }

    [Theory]
    [InlineData("sidebar", "Choose a graphite, tinted or filled sidebar.")]
    [InlineData("pattern", "Choose one of the three patterns.")]
    [InlineData("token", "The invitation text can only use {first} and {company}.")]
    [InlineData("first-on-sign-in", "The sign-in headline can only use {company}.")]
    [InlineData("long", "Keep the button label to 30 characters.")]
    [InlineData("two-lines", "Write the sender name on one line.")]
    [InlineData("header", "Choose a header with the logo on the left, centred, or on a colour band.")]
    public async Task An_invalid_look_is_refused_in_words_and_changes_nothing(string what, string message)
    {
        var arranged = await SeedAsync();
        var look = what switch
        {
            "sidebar" => new BrandLookRequest(SidebarStyle: "dark"),
            "pattern" => new BrandLookRequest(Cover: "pattern", CoverPattern: "stripes"),
            "token" => new BrandLookRequest(InvitationIntro: "Hi {name}"),
            "first-on-sign-in" => new BrandLookRequest(SignInHeadline: "Hi {first}"),
            "long" => new BrandLookRequest(InvitationButton: new string('a', 31)),
            "two-lines" => new BrandLookRequest(EmailSender: "Carthage\r\nBcc: someone@example.test"),
            _ => new BrandLookRequest(EmailHeader: "right"),
        };
        var result = await Controller(arranged.Db, arranged.Own, Manage).Save(Request(look: look), CancellationToken.None);
        Assert.Equal(message, RefusalOf(result));
        var tenant = await ReadAsync(arranged.Db, arranged.Own);
        Assert.Equal(("Carthage Digital Group", BrandLook.Fusion), (tenant.Name, tenant.Look));
    }

    [Fact]
    public async Task A_photo_cover_keeps_its_photo_serves_it_to_anyone_and_lets_it_go_with_another_cover()
    {
        var arranged = await SeedAsync();
        var photoCover = new BrandLookRequest(Cover: "photo");
        Assert.Equal("Upload a photo for the sign-in cover.", RefusalOf(await Controller(arranged.Db, arranged.Own, Manage)
            .Save(Request(look: photoCover), CancellationToken.None)));
        foreach (var notAPhoto in new[] { Convert.ToBase64String("<svg/>"u8.ToArray()), "not base64",
                     Convert.ToBase64String(Png(extra: BrandCoverPhoto.MaxBytes)) })
            Assert.IsType<BadRequestObjectResult>((await Controller(arranged.Db, arranged.Own, Manage)
                .Save(Request(look: photoCover, coverPhoto: ImageChange.Replace, photo: notAPhoto), CancellationToken.None)).Result);

        var saved = Assert.IsType<ApiResponse<TenantSummaryDto>>(Assert.IsType<OkObjectResult>((await Controller(arranged.Db, arranged.Own, Manage)
            .Save(Request(look: photoCover, coverPhoto: ImageChange.Replace, photo: $"data:image/jpeg;base64,{Jpeg}"), CancellationToken.None)).Result).Value).Data!;
        var version = (await ReadAsync(arranged.Db, arranged.Own)).Look.CoverPhotoVersion!;
        Assert.Equal($"/api/identity/brand/covers/{arranged.Own}/{version}", saved.Look!.CoverPhotoUrl);

        var anonymous = Controller(arranged.Db, null);
        var file = Assert.IsType<FileContentResult>(await anonymous.GetCoverPhoto(arranged.Own, version, CancellationToken.None));
        Assert.Equal("image/jpeg", file.ContentType);
        Assert.Equal("nosniff", anonymous.Response.Headers.XContentTypeOptions.ToString());
        Assert.IsType<NotFoundResult>(await anonymous.GetCoverPhoto(arranged.Other, version, CancellationToken.None));

        // Kept through a save that keeps it; gone when the cover becomes a colour band.
        await Controller(arranged.Db, arranged.Own, Manage).Save(Request(look: photoCover), CancellationToken.None);
        Assert.Equal(version, (await ReadAsync(arranged.Db, arranged.Own)).Look.CoverPhotoVersion);
        await Controller(arranged.Db, arranged.Own, Manage).Save(Request(look: new BrandLookRequest(Cover: "band")), CancellationToken.None);
        Assert.Null((await ReadAsync(arranged.Db, arranged.Own)).Look.CoverPhotoVersion);
        await using var read = TestDbContextFactory.CreateWithoutTenant(arranged.Db);
        Assert.False(await read.TenantCoverPhotos.AnyAsync());
    }

    [Fact]
    public async Task Without_the_manage_permission_the_look_stays_and_another_company_is_never_touched()
    {
        var arranged = await SeedAsync();
        var look = new BrandLookRequest(SidebarStyle: "filled", Cover: "photo");
        Assert.IsType<ForbidResult>((await Controller(arranged.Db, arranged.Own)
            .Save(Request(look: look, coverPhoto: ImageChange.Replace, photo: Jpeg), CancellationToken.None)).Result);
        Assert.Equal(BrandLook.Fusion, (await ReadAsync(arranged.Db, arranged.Own)).Look);
        Assert.IsType<OkObjectResult>((await Controller(arranged.Db, arranged.Own, Manage)
            .Save(Request(look: look, coverPhoto: ImageChange.Replace, photo: Jpeg), CancellationToken.None)).Result);

        Assert.Equal(BrandLook.Fusion, (await ReadAsync(arranged.Db, arranged.Other)).Look);
        await using var read = TestDbContextFactory.CreateWithoutTenant(arranged.Db);
        Assert.Equal(arranged.Own, (await read.TenantCoverPhotos.SingleAsync()).TenantId);
    }
}
