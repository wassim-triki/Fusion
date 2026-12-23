using EY.HRPlatform.CoreHR.Features.People;
using EY.HRPlatform.SharedKernel.Security;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EY.HRPlatform.CoreHR.Controllers;

public sealed record JoinerTeamRequest(Guid EmployeeId);

/// <summary>
/// The people an invited person will work with, for the invitation page before they have an account (B-756 2.2): their
/// manager and the people beside them, or the people who report to them. Names and job titles only, never photos.
/// </summary>
public sealed record JoinerTeamDto(string? ManagerName, string? ManagerJobTitle, IReadOnlyList<string> People, int PeopleCount, bool Reports);

/// <summary>Signed calls only (Identity reads it for a valid invitation); the tenant is the signed X-Tenant-Id.</summary>
[ApiController]
[AllowAnonymous]
[ApiExplorerSettings(IgnoreApi = true)]
[Route("internal/corehr/joiner-team")]
public sealed class InternalJoinerTeamController(IInternalServiceRequestAuthorizer authorizer, ISender sender) : ControllerBase
{
    private const int PeopleShown = 5;

    [HttpPost]
    public async Task<ActionResult<JoinerTeamDto>> Team([FromBody] JoinerTeamRequest request, CancellationToken cancellationToken)
    {
        if (!await authorizer.AuthorizeAsync(Request, cancellationToken))
            return Unauthorized();

        var result = await sender.Send(new MyWelcomeQuery(request.EmployeeId, DateTime.UtcNow), cancellationToken);
        if (result.IsFailure)
            return NotFound();

        var welcome = result.Value;
        // Someone with a manager sees their team; a manager at the top sees the people who report to them.
        var reports = welcome.Manager is null;
        var people = reports ? welcome.Reports : welcome.Teammates;
        return Ok(new JoinerTeamDto(
            welcome.Manager?.DisplayName,
            welcome.Manager?.JobTitle,
            people.Take(PeopleShown).Select(person => person.DisplayName).ToList(),
            reports ? welcome.ReportCount : welcome.TeammateCount,
            reports));
    }
}
