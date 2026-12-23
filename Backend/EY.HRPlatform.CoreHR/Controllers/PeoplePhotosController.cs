using EY.HRPlatform.CoreHR.Features.People;
using EY.HRPlatform.CoreHR.Features.Security;
using EY.HRPlatform.SharedKernel.Api;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EY.HRPlatform.CoreHR.Controllers;

/// <summary>
/// Photo addresses and avatars for people in the caller's tenant. Both use the same profile permission as the photo itself.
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

    [HttpGet("avatars")]
    [ProducesResponseType(typeof(ApiResponse<IReadOnlyDictionary<string, EmployeeAvatarDto>>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetAvatars([FromQuery] string[] keys, CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "private, no-store";
        Response.Headers.AppendCommaSeparatedValues("Vary", "Authorization", "X-Tenant-Id");
        if (accessPolicy.GetEmployeeViewScope(User) is null)
            return Forbid();

        var avatars = await sender.Send(new EmployeeAvatarsQuery(keys), cancellationToken);
        return Ok(ApiResponse<IReadOnlyDictionary<string, EmployeeAvatarDto>>.Success(avatars));
    }
}
