using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using EY.HRPlatform.Identity.Models.Responses;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Controllers;

/// <summary>The tour in progress and the step it is on (0 to 3).</summary>
public sealed record ActiveTourDto(string Tour, int Step);

/// <summary>The signed-in person's guidance in their company (B-090): tours seen, finished or closed, and the rest.</summary>
public sealed record GuidanceDto(bool GuideHidden, bool ToursOff, IReadOnlyDictionary<string, TourMark> Tours, ActiveTourDto? Active);

/// <summary>The whole record, as the browser now holds it; tours by id → seen, finished or closed.</summary>
public sealed record SaveGuidanceRequest(bool GuideHidden, bool ToursOff, Dictionary<string, string>? Tours, ActiveTourDto? Active);

/// <summary>
/// The signed-in person's own guidance record (B-512), kept on their membership in the company their token names.
/// Nobody reads or writes another person's: there is no id in the address, only the token's membership.
/// </summary>
[ApiController]
[Route("api/identity/guidance")]
[Authorize]
public class GuidanceController(AppIdentityDbContext dbContext) : ControllerBase
{
    private static readonly GuidanceDto None = new(false, false, new Dictionary<string, TourMark>(), null);

    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<GuidanceDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<ApiResponse<GuidanceDto>>> Get(CancellationToken cancellationToken)
    {
        if (await OwnMembershipAsync(cancellationToken) is not { } membership)
            return Forbid();

        var guidance = await dbContext.MembershipGuidance.AsNoTracking()
            .FirstOrDefaultAsync(item => item.MembershipId == membership.Id && item.TenantId == membership.TenantId, cancellationToken);
        return Ok(ApiResponse<GuidanceDto>.Success(guidance is null ? None : ToDto(guidance)));
    }

    [HttpPut]
    [ProducesResponseType(typeof(ApiResponse<GuidanceDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<ApiResponse<GuidanceDto>>> Save([FromBody] SaveGuidanceRequest request, CancellationToken cancellationToken)
    {
        if (await OwnMembershipAsync(cancellationToken) is not { } membership)
            return Forbid();

        var guidance = await dbContext.MembershipGuidance
            .FirstOrDefaultAsync(item => item.MembershipId == membership.Id && item.TenantId == membership.TenantId, cancellationToken);
        var isNew = guidance is null;
        guidance ??= MembershipGuidance.Create(membership.Id, membership.TenantId);
        try
        {
            guidance.Replace(request.GuideHidden, request.ToursOff, request.Tours, request.Active?.Tour, request.Active?.Step, DateTime.UtcNow);
        }
        catch (ArgumentException exception)
        {
            return BadRequest(ApiResponse.Failure(exception.Message));
        }

        if (isNew) dbContext.MembershipGuidance.Add(guidance);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(ApiResponse<GuidanceDto>.Success(ToDto(guidance)));
    }

    /// <summary>The token's own active membership in the token's company, or null (a platform administrator has none).</summary>
    private async Task<TenantMembership?> OwnMembershipAsync(CancellationToken cancellationToken)
    {
        if (User.GetTenantId() is not { } tenantId || User.GetTenantMembershipId() is not { } membershipId)
            return null;

        var userId = User.GetUserId();
        return await dbContext.TenantMemberships.AsNoTracking()
            .FirstOrDefaultAsync(membership => membership.Id == membershipId
                && membership.TenantId == tenantId
                && membership.UserId == userId
                && membership.Status == TenantMembershipStatus.Active, cancellationToken);
    }

    private static GuidanceDto ToDto(MembershipGuidance guidance)
        => new(guidance.GuideHidden, guidance.ToursOff, guidance.ReadTours(),
            guidance.ActiveTour is { } tour && guidance.ActiveStep is { } step ? new ActiveTourDto(tour, step) : null);
}
