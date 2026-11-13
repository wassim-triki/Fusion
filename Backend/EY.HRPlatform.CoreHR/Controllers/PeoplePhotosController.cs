using EY.HRPlatform.CoreHR.Features.People;
using EY.HRPlatform.CoreHR.Features.Security;
using EY.HRPlatform.SharedKernel.Api;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EY.HRPlatform.CoreHR.Controllers;

/// <summary>
/// Photo addresses for people named by id elsewhere (B-382). The same check as the photo itself: anyone who can
/// open profiles; other tenants' ids fall to the tenant filter and are left out.
/// </summary>
[ApiController]
[Route("api/corehr/employees/people/photos")]
[Authorize]
public sealed class PeoplePhotosController(ISender sender, ICoreAccessPolicyService accessPolicy) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<IReadOnlyDictionary<Guid, string>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAddresses([FromQuery] Guid[] ids, CancellationToken cancellationToken)
    {
        if (accessPolicy.GetEmployeeViewScope(User) is null)
            return Forbid();
        var addresses = await sender.Send(new EmployeePhotoAddressesQuery(ids), cancellationToken);
        return Ok(ApiResponse<IReadOnlyDictionary<Guid, string>>.Success(addresses));
    }
}
