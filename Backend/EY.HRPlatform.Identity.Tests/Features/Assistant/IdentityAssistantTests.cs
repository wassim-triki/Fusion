using System.Net;
using System.Security.Claims;
using System.Text.Json.Nodes;
using EY.HRPlatform.Identity.Controllers;
using EY.HRPlatform.Identity.Features.Assistant;
using EY.HRPlatform.Identity.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Assistant;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;

namespace EY.HRPlatform.Identity.Tests.Features.Assistant;

/// <summary>
/// Company administration plugged into Ask Fusion (B-505): offered only to people who may read roles or see who signs
/// in, and every answer read from the Roles and People access endpoints as the asker, so another company's roles or
/// people never become rows.
/// </summary>
public sealed class IdentityAssistantTests
{
    private readonly FakeGateway fake = new();

    private AssistantSkillHost Host() => new([new RoleHoldersSkill(fake.Client()), new SignInSkill(fake.Client())],
        new IdentityAssistantModule(), NullLogger<AssistantSkillHost>.Instance);

    private static ClaimsPrincipal Asker(bool assistant, params string[] permissions) => new(new ClaimsIdentity(
    [
        new Claim(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
        new Claim(CustomClaimTypes.TenantId, Guid.NewGuid().ToString()),
        new Claim(CustomClaimTypes.ModuleEntitlement, ModuleEntitlements.CoreHR),
        .. assistant ? [new Claim(CustomClaimTypes.ModuleEntitlement, ModuleEntitlements.Assistant)] : Array.Empty<Claim>(),
        .. permissions.Select(permission => new Claim(CustomClaimTypes.CorePermission, CorePermissionClaimValue.Encode(permission, PermissionScopes.Tenant))),
    ], "TestAuth"));

    private AssistantSkillsController Controller(ClaimsPrincipal asker)
        => new(Host()) { ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = asker } } };

    [Fact]
    public async Task Only_people_who_may_read_roles_or_see_sign_in_may_ask_and_each_is_offered_only_what_they_can_read()
    {
        // Someone without either, or in a company without Ask Fusion, is refused at the door.
        Assert.IsType<ForbidResult>(await Controller(Asker(true, CorePermissions.EmployeeView)).Skills(null, CancellationToken.None));
        Assert.IsType<ForbidResult>(await Controller(Asker(true, CorePermissions.EmployeeView)).Run("role_holders", null, CancellationToken.None));
        Assert.IsType<ForbidResult>(await Controller(Asker(false, CorePermissions.AccessView)).Skills(null, CancellationToken.None));

        Assert.Equal(["role_holders", "sign_in"], (await Host().ManifestAsync(Asker(true, CorePermissions.AccessView), null, CancellationToken.None)).Skills.Select(skill => skill.Name));
        Assert.Equal(["role_holders"], (await Host().ManifestAsync(Asker(true, CorePermissions.AccessProfilesView), null, CancellationToken.None)).Skills.Select(skill => skill.Name));
        Assert.Equal(["sign_in"], (await Host().ManifestAsync(Asker(true, CorePermissions.AccessAssignmentsView), null, CancellationToken.None)).Skills.Select(skill => skill.Name));
        // A skill the asker isn't offered can't be run by naming it.
        Assert.Null(await Host().RunAsync(Asker(true, CorePermissions.AccessProfilesView), "sign_in", [], CancellationToken.None));
    }

    [Fact]
    public async Task Sign_in_reads_people_access_as_the_asker_and_says_so_when_it_refuses()
    {
        fake.Answer("/api/corehr/workforce/access-subjects/summary",
            """{"totalCount":40,"notInvitedCount":6,"invitePendingCount":3,"activeAccountCount":30,"needsReviewCount":1,"suspendedCount":0}""");
        fake.Answer("/api/corehr/workforce/access-subjects?access=InvitePending&page=1&pageSize=40", """
            {"items":[{"employeeId":"e1","stableEmployeeKey":"E-AAAA","displayName":"Aicha Bouazizi","jobTitle":"Engineer","orgUnitName":"Platform",
              "accessStateLabel":"Invited","invitationLabel":"Invited 3 days ago","lastActivityLabel":"Never","deliveryState":"Delivered"}],"totalCount":3}
            """);
        var asker = Asker(true, CorePermissions.AccessView);

        var counts = (await Host().RunAsync(asker, "sign_in", [], CancellationToken.None))!;
        Assert.Equal(6, counts.Model!["counts"]!["not_invited"]!.GetValue<int>());

        var invited = (await Host().RunAsync(asker, "sign_in", new JsonObject { ["state"] = "invited" }, CancellationToken.None))!;
        Assert.Equal((SkillStates.Done, 3, "E-AAAA"), (invited.State, invited.Count, invited.People.Single().EmployeeKey));

        // People access refusing the asker (narrower than their token said) is the answer, never a guess.
        fake.Answer("/api/corehr/workforce/access-subjects/summary", "{}", HttpStatusCode.Forbidden);
        Assert.Equal(SkillStates.Refused, (await Host().RunAsync(asker, "sign_in", [], CancellationToken.None))!.State);
    }
}
