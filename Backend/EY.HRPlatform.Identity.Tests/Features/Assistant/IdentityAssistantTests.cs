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
    private const string AdminsId = "6f1c1b7e-0000-4000-8000-000000000001";
    private static readonly Guid Amira = Guid.Parse("a1a1a1a1-0000-4000-8000-000000000001");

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
    public async Task A_role_named_by_the_model_reads_its_holders_as_the_asker()
    {
        fake.Answer("/api/identity/core-access/roles", $$"""
            {"areas":[],"roles":[{"id":"{{AdminsId}}","name":"Administrators","holderCount":2,"isAdministrators":true},
              {"id":"6f1c1b7e-0000-4000-8000-000000000002","name":"HR team","holderCount":4,"isAdministrators":false}],"lastChange":null}
            """);
        fake.Answer($"/api/identity/core-access/roles/{AdminsId}", $$"""
            {"role":{"name":"Administrators","description":"Everything in Fusion"},"areas":[],
             "holders":[{"userId":"{{Guid.NewGuid()}}","employeeId":"{{Amira}}","name":"Amira Khelifi","isChosen":true,"byRule":false,"invited":false},
                        {"userId":"00000000-0000-0000-0000-000000000000","employeeId":"b2b2b2b2-0000-4000-8000-000000000002","name":"Sami Trabelsi","isChosen":true,"byRule":false,"invited":true}]}
            """);
        var asker = Asker(true, CorePermissions.AccessView);

        var result = (await Host().RunAsync(asker, "role_holders", new JsonObject { ["role"] = "administrators" }, CancellationToken.None))!;

        Assert.Equal((SkillStates.Done, "Administrators", 2), (result.State, result.Subject, result.Count));
        Assert.Equal($"E-{Amira:N}".ToUpperInvariant(), result.People[0].EmployeeKey);
        Assert.True(result.Model!["holders"]![1]!["invited_not_joined"]!.GetValue<bool>());
        Assert.All(fake.Calls, call => Assert.Equal("Bearer asker-token", call.Authorization));

        // A name that isn't a role answers with the roles there are, so the model can ask again.
        var none = (await Host().RunAsync(asker, "role_holders", new JsonObject { ["role"] = "Payroll" }, CancellationToken.None))!;
        Assert.Equal(SkillStates.Empty, none.State);
        Assert.Equal(2, none.Model!["roles"]!.AsArray().Count);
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
