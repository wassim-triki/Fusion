using System.Security.Claims;
using System.Text.Json.Nodes;
using EY.HRPlatform.SharedKernel.Assistant;
using EY.HRPlatform.SharedKernel.Auth;
using static EY.HRPlatform.SharedKernel.Assistant.SkillJson;
using static EY.HRPlatform.SharedKernel.Assistant.SkillSchema;

namespace EY.HRPlatform.Identity.Features.Assistant;

/// <summary>
/// Company administration plugged into Ask Fusion (B-505): who holds a role, and who signs in, was invited or never was.
/// Served by the Identity service through the same two endpoints as every module, with no Assistant code: the proof the
/// plug holds. Each skill reads the public endpoints the Roles and People access pages read, as the asker.
/// </summary>
public static class IdentityAssistantRegistration
{
    public static IServiceCollection AddIdentityAssistant(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddAssistantSkills<IdentityAssistantModule>(configuration);
        services.AddAssistantSkill<RoleHoldersSkill>();
        services.AddAssistantSkill<SignInSkill>();
        return services;
    }
}

/// <summary>Who may ask company administration anything: the same rules as the endpoints the skills read.</summary>
public static class AdministrationAskers
{
    /// <summary>Roles readers, as the Roles page.</summary>
    public static bool MayReadRoles(ClaimsPrincipal user)
        => user.HasCorePermission(CorePermissions.AccessProfilesManageV2, PermissionScopes.Tenant)
            || user.HasCorePermission(CorePermissions.AccessProfilesManage, PermissionScopes.Tenant)
            || user.HasCorePermission(CorePermissions.AccessProfilesView, PermissionScopes.Tenant)
            || user.HasCorePermission(CorePermissions.AccessView, PermissionScopes.Tenant)
            || user.HasCorePermission(CorePermissions.AccessManage, PermissionScopes.Tenant)
            || user.HasCorePermission(CorePermissions.SettingsProvisioningView, PermissionScopes.Tenant)
            || user.HasCorePermission(CorePermissions.SettingsProvisioningManage, PermissionScopes.Tenant);

    /// <summary>Who may see who signs in, as People access.</summary>
    public static bool MaySeeSignIn(ClaimsPrincipal user)
        => user.HasCorePermission(CorePermissions.AccessView, PermissionScopes.Tenant)
            || user.HasCorePermission(CorePermissions.AccessManage, PermissionScopes.Tenant)
            || user.HasCorePermission(CorePermissions.AccessAssignmentsView, PermissionScopes.Tenant)
            || user.HasCorePermission(CorePermissions.AccessAssignmentsManage, PermissionScopes.Tenant);

    public static bool MayAsk(ClaimsPrincipal user) => MayReadRoles(user) || MaySeeSignIn(user);
}

public sealed class IdentityAssistantModule : IAssistantModule
{
    public IReadOnlyList<AssistantPageDto> Pages => [];

    public string? Guidance =>
        "Who may do what in Fusion: call role_holders (Administrators is a role). Who hasn't signed in yet: call sign_in for invited (invitations still waiting) and not_invited; " +
        "inviting people or giving them a role is done on the people page or Roles, never here.";

    public Task<PageContextDto?> PageContextAsync(string? page, CancellationToken cancellationToken) => Task.FromResult<PageContextDto?>(null);
}

public sealed class RoleHoldersSkill(FusionGateway gateway) : AssistantSkill
{
    public override string Name => "role_holders";
    public override string Kind => "roles";
    public override string? Subject => "role";
    public override string Description => "The company's roles in Fusion (who may do what) and how many people hold each. With a role's name, who holds it: chosen by name, through the role's rule, or invited and holding it once they join.";
    public override JsonObject Parameters => Object([("role", Str("Optional: a role's name, like Administrators. Leave it out to list the roles."))]);

    public override bool IsOfferedTo(ClaimsPrincipal asker) => AdministrationAskers.MayReadRoles(asker);

    public override async Task<SkillResultDto> RunAsync(JsonObject arguments, CancellationToken ct)
    {
        var asked = Arg(arguments, "role");
        if (asked is { Length: > 100 }) return SkillResultDto.Ended(SkillStates.Empty, asked);
        var overview = await gateway.GetAsync("api/identity/core-access/roles", ct);
        if (overview.Status != GatewayStatus.Ok) return SkillResultDto.Failed(overview.Status, asked);
        var roles = Items(overview.Data!["roles"]).ToList();
        var list = new JsonArray(roles.Select(role => (JsonNode)new JsonObject
        {
            ["name"] = S(role, "name"), ["holders"] = I(role, "holderCount"), ["administrators"] = Flag(role, "isAdministrators"),
        }).ToArray());
        if (asked is null) return new SkillResultDto { State = roles.Count == 0 ? SkillStates.Empty : SkillStates.Done, Count = roles.Count, Model = new JsonObject { ["roles"] = list } };

        var role = roles.FirstOrDefault(item => string.Equals(S(item, "name"), asked, StringComparison.CurrentCultureIgnoreCase))
            ?? (roles.Where(item => S(item, "name")?.Contains(asked, StringComparison.CurrentCultureIgnoreCase) == true).ToList() is [var only] ? only : null);
        if (role is null || !Guid.TryParse(S(role, "id"), out var roleId))
            return new SkillResultDto { State = SkillStates.Empty, Subject = asked, Count = 0, Model = new JsonObject { ["no_role_named"] = asked, ["roles"] = list } };

        var detail = await gateway.GetAsync($"api/identity/core-access/roles/{roleId}", ct);
        var name = S(role, "name") ?? asked;
        if (detail.Status != GatewayStatus.Ok) return SkillResultDto.Failed(detail.Status, name);
        var holders = Items(detail.Data!["holders"]).ToList();
        var people = holders
            .Select(holder => Guid.TryParse(S(holder, "employeeId"), out var employeeId)
                ? new PersonRow(EmployeeKeyOf(employeeId), employeeId.ToString(), S(holder, "name") ?? "", null, null, null)
                : null)
            .OfType<PersonRow>().ToList();
        return new SkillResultDto
        {
            State = holders.Count == 0 ? SkillStates.Empty : SkillStates.Done, Subject = name, Count = holders.Count,
            People = people, Total = holders.Count,
            Model = new JsonObject
            {
                ["role"] = name, ["description"] = S(detail.Data["role"], "description"), ["holder_count"] = holders.Count,
                ["holders"] = new JsonArray(holders.Take(MaxModelRows).Select(holder => (JsonNode)new JsonObject
                {
                    ["employee_key"] = Guid.TryParse(S(holder, "employeeId"), out var id) ? EmployeeKeyOf(id) : null,
                    ["name"] = S(holder, "name"),
                    ["how"] = (Flag(holder, "isChosen"), Flag(holder, "byRule")) switch { (true, true) => "chosen and by rule", (true, _) => "chosen by name", _ => "by rule" },
                    ["invited_not_joined"] = Flag(holder, "invited"),
                }).ToArray()),
            },
        };
    }

    private static bool Flag(JsonNode? node, string name) => node?[name] is JsonValue value && value.TryGetValue<bool>(out var flag) && flag;
}

public sealed class SignInSkill(FusionGateway gateway) : AssistantSkill
{
    /// <summary>The model's words for a state, and People access's own filter for it.</summary>
    private static readonly Dictionary<string, string> States = new(StringComparer.Ordinal)
    {
        ["invited"] = "InvitePending", ["not_invited"] = "NotInvited", ["signs_in"] = "ActiveAccount", ["needs_review"] = "NeedsReview",
    };

    public override string Name => "sign_in";
    public override string Kind => "signIn";
    public override string Description => "Who signs in to Fusion: how many people sign in, were invited and haven't joined yet, were never invited, or need a look (an invitation that bounced or expired, a suspended account). With a state, the people in it and when each was invited or last active.";
    public override JsonObject Parameters => Object([("state", SkillSchema.Enum("Optional: whose list to read. Leave it out for the counts.", States.Keys))]);

    public override bool IsOfferedTo(ClaimsPrincipal asker) => AdministrationAskers.MaySeeSignIn(asker);

    public override async Task<SkillResultDto> RunAsync(JsonObject arguments, CancellationToken ct)
    {
        var summary = await gateway.GetAsync("api/corehr/workforce/access-subjects/summary", ct);
        if (summary.Status != GatewayStatus.Ok) return SkillResultDto.Failed(summary.Status);
        var counts = new JsonObject
        {
            ["everyone"] = I(summary.Data, "totalCount"), ["signs_in"] = I(summary.Data, "activeAccountCount"), ["invited"] = I(summary.Data, "invitePendingCount"),
            ["not_invited"] = I(summary.Data, "notInvitedCount"), ["needs_review"] = I(summary.Data, "needsReviewCount"), ["suspended"] = I(summary.Data, "suspendedCount"),
        };
        if (Arg(arguments, "state") is not { } state || !States.TryGetValue(state, out var access))
            return new SkillResultDto { State = SkillStates.Done, Count = I(summary.Data, "totalCount"), Model = new JsonObject { ["counts"] = counts } };

        var list = await gateway.GetAsync($"api/corehr/workforce/access-subjects?access={access}&page=1&pageSize={MaxModelRows}", ct);
        if (list.Status != GatewayStatus.Ok) return SkillResultDto.Failed(list.Status);
        var items = Items(list.Data!["items"]).ToList();
        var total = I(list.Data, "totalCount") ?? items.Count;
        var people = items.Select(item => new PersonRow(S(item, "stableEmployeeKey")!, S(item, "employeeId"), S(item, "displayName") ?? "", null,
            S(item, "jobTitle"), S(item, "orgUnitName"))).Where(row => IsEmployeeKey(row.EmployeeKey)).ToList();
        return new SkillResultDto
        {
            State = items.Count == 0 ? SkillStates.Empty : SkillStates.Done, Count = total, People = people, Total = total,
            Model = new JsonObject
            {
                ["state"] = state, ["total"] = total, ["counts"] = counts,
                ["people"] = new JsonArray(items.Select(item => (JsonNode)new JsonObject
                {
                    ["employee_key"] = S(item, "stableEmployeeKey"), ["name"] = S(item, "displayName"), ["job"] = S(item, "jobTitle"), ["team"] = S(item, "orgUnitName"),
                    ["access"] = S(item, "accessStateLabel"), ["invitation"] = S(item, "invitationLabel"), ["last_active"] = S(item, "lastActivityLabel"),
                    ["delivery"] = S(item, "deliveryState"), ["why_review"] = S(item, "reviewReason"),
                }).ToArray()),
            },
        };
    }
}
