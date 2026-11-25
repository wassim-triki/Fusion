using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Features.PlatformCompanies;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using EY.HRPlatform.Identity.Models.Responses;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EY.HRPlatform.Identity.Controllers;

/// <summary>The module by name, as the token's entitlements name it.</summary>
public sealed record ModuleVisitRequest(string Module);

/// <summary>
/// The shell says a person opened a module (B-560), for Platform's weekly module use. The company and the person come
/// from the token only; a view-as session is refused by the read-only middleware before it gets here.
/// </summary>
[ApiController]
[Route("api/identity/module-visits")]
[Authorize]
public sealed class ModuleVisitsController(AppIdentityDbContext dbContext) : ControllerBase
{
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Record([FromBody] ModuleVisitRequest request, CancellationToken cancellationToken)
    {
        if (User.GetTenantId() is not { } tenantId)
            return Forbid();
        if (!Enum.TryParse<TenantModule>(request.Module, ignoreCase: true, out var module) || !Enum.IsDefined(module))
            return BadRequest(ApiResponse.Failure("Not a Fusion module."));

        var outcome = await ModuleVisits.RecordAsync(dbContext, tenantId, User.GetUserId(), module, DateTime.UtcNow, cancellationToken);
        return outcome == ModuleVisitOutcome.Counted ? NoContent() : Forbid();
    }
}
