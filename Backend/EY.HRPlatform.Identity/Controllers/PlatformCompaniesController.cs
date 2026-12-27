using EY.HRPlatform.Identity.Features.PlatformCompanies;
using EY.HRPlatform.Identity.Models.Responses;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EY.HRPlatform.Identity.Controllers;

/// <summary>Platform's picture of every company and what happened to them (B-559). Fusion's operators only.</summary>
[ApiController]
[Route("api/identity/platform-admin")]
[Authorize(Roles = PlatformRole.PlatformAdmin)]
public sealed class PlatformCompaniesController(IPlatformCompaniesReader reader, IPlatformHealthReader health) : ControllerBase
{
    [HttpGet("companies")]
    [ProducesResponseType(typeof(ApiResponse<IReadOnlyList<CompanySummaryDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<CompanySummaryDto>>>> Companies(CancellationToken cancellationToken = default)
        => Ok(ApiResponse<IReadOnlyList<CompanySummaryDto>>.Success(await reader.GetCompaniesAsync(cancellationToken)));

    /// <summary>Whether Fusion's own services answer, and the last email it sent (B-877).</summary>
    [HttpGet("health")]
    [ProducesResponseType(typeof(ApiResponse<FusionHealthDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<FusionHealthDto>>> Health(CancellationToken cancellationToken = default)
        => Ok(ApiResponse<FusionHealthDto>.Success(await health.GetAsync(cancellationToken)));

    /// <summary>Newest first; one company, one kind, and entries before a moment narrow it.</summary>
    [HttpGet("activity")]
    [ProducesResponseType(typeof(ApiResponse<IReadOnlyList<CompanyActivityDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<CompanyActivityDto>>>> Activity(
        [FromQuery] Guid? company = null,
        [FromQuery] CompanyActivityKind? kind = null,
        [FromQuery] DateTime? before = null,
        [FromQuery] int limit = PlatformCompaniesReader.DefaultActivityLimit,
        CancellationToken cancellationToken = default)
        => Ok(ApiResponse<IReadOnlyList<CompanyActivityDto>>.Success(
            await reader.GetActivityAsync(new CompanyActivityQuery(company, kind, before, limit), cancellationToken)));
}
