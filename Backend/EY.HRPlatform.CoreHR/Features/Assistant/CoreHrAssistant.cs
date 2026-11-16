using EY.HRPlatform.SharedKernel.Assistant;
using System.Text.Json.Nodes;
using static EY.HRPlatform.SharedKernel.Assistant.SkillJson;

namespace EY.HRPlatform.CoreHR.Features.Assistant;

/// <summary>
/// Core HR plugged into Ask Fusion (B-147, B-502): people and org, headcount, moments, the asker's team, and a change of
/// manager drafted for one Confirm. Every skill reads Core HR's own endpoints through the Gateway as the asker.
/// </summary>
public static class CoreHrAssistantRegistration
{
    public static IServiceCollection AddCoreHrAssistant(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddAssistantSkills<CoreHrAssistantModule>(configuration);
        services.AddScoped<CoreHrPeople>();
        services.AddAssistantSkill<FindPeopleSkill>();
        services.AddAssistantSkill<PersonSkill>();
        services.AddAssistantSkill<JobHistorySkill>();
        services.AddAssistantSkill<CountPeopleSkill>();
        services.AddAssistantSkill<CompanyMomentsSkill>();
        services.AddAssistantSkill<MyTeamSkill>();
        services.AddAssistantSkill<DraftManagerChangeSkill>();
        services.AddAssistantSkill<CoreHrSearchTextSkill>();
        return services;
    }
}

public sealed class CoreHrAssistantModule(FusionGateway gateway) : IAssistantModule
{
    public IReadOnlyList<AssistantPageDto> Pages { get; } =
    [
        new("home", "Home: the person's day, tasks and what's happening around the company."),
        new("people", "People: everyone in the company. Open a person to see their profile, and (for HR or their manager) change their job, manager, team or place with Make a change, see their history, or end their employment."),
        new("orgChart", "Org chart: who reports to whom."),
        new("profile", "My profile: the asker's own details, which they can update."),
        new("team", "My team: a manager's reports, who joins soon, open roles."),
        new("changes", "Changes: scheduled and past changes to people (new managers, moves, leavers) and change requests to approve."),
        new("organization", "Organization: divisions and teams, and who leads them."),
        new("jobs", "Jobs: the company's job catalogue."),
        new("places", "Places: the company's offices and locations."),
        new("insights", "Insights: headcount, joiners and leavers at a glance."),
        new("reports", "Reports: headcount, turnover, tenure and more, by any field, over time, with exports."),
        new("hire", "Add a person: hire someone or add an existing employee."),
        new("roles", "Roles: who may do what in Fusion."),
        new("coreSettings", "Core HR settings: company details, work week, public holidays, sign-in, fields, Ask Fusion's switch."),
        new("settings", "Settings: the asker's own language, notifications and sign-in."),
    ];

    public string? Guidance =>
        "What people wrote about themselves (their About) and the words on changes and change requests (notes, descriptions, reasons): call search_text with the topic in a few words; it also answers why a change was made. " +
        "Changes to people: when the asker asks you to move people to a new manager, find the people first, then call draft_manager_change. A draft only prepares it: the asker reviews it and confirms with a button. Never say it is done; say it is ready to confirm, and mention anyone who can't be changed and why. For any other kind of change (a new job, team or place, a last day, leave), say it is done from Make a change on the person's page and point to the people page.";

    /// <summary>Who the asker's page is about, read as the asker; null when it isn't a person they may open.</summary>
    public async Task<PageContextDto?> PageContextAsync(string? page, CancellationToken cancellationToken)
    {
        if (PersonKeyOn(page) is not { } key) return null;
        var profile = await gateway.GetAsync($"api/corehr/employees/people/{Uri.EscapeDataString(key)}", cancellationToken);
        if (profile.Status != GatewayStatus.Ok || profile.Data is not { } data) return null;
        var history = (await gateway.GetAsync($"api/corehr/employees/people/{Uri.EscapeDataString(key)}/timeline", cancellationToken)).Status == GatewayStatus.Ok;
        return new PageContextDto("person", S(data["identity"], "employeeKey") ?? key, S(data["identity"], "displayName") ?? "",
            S(data["identity"], "photoUrl"), S(data["primaryManager"], "displayName"), Day(S(data["employment"], "start")), history);
    }

    /// <summary>A person's page, <c>/core/people/{key}</c>; the add flow and lists are not one.</summary>
    public static string? PersonKeyOn(string? page)
    {
        if (string.IsNullOrWhiteSpace(page)) return null;
        var path = page.Split('?', '#')[0].TrimEnd('/');
        const string prefix = "/core/people/";
        if (!path.StartsWith(prefix, StringComparison.Ordinal)) return null;
        var key = Uri.UnescapeDataString(path[prefix.Length..]);
        return IsEmployeeKey(key) && key is not ("add" or "import" or "export") ? key : null;
    }
}

/// <summary>Finding a person the model named, and reading a profile into a row, as the asker.</summary>
public sealed class CoreHrPeople(FusionGateway gateway)
{
    /// <summary>
    /// The key the model named. Given a name instead, the person is found the way the top bar's search finds them, as the
    /// asker; anything that is neither becomes no lookup at all.
    /// </summary>
    public async Task<string?> ResolveKeyAsync(string? value, CancellationToken ct)
    {
        value = value?.Trim();
        if (string.IsNullOrEmpty(value) || value.Length > 100) return null;
        if (System.Text.RegularExpressions.Regex.IsMatch(value, "^E-[0-9A-Fa-f]{32}$")) return value;
        var found = await gateway.GetAsync($"api/corehr/search?q={Uri.EscapeDataString(value)}", ct);
        var key = found.Status == GatewayStatus.Ok ? S(Items(found.Data?["people"]).FirstOrDefault(), "employeeKey") : null;
        return IsEmployeeKey(key) ? key : IsEmployeeKey(value) ? value : null;
    }

    public Task<GatewayResponse> ProfileAsync(string key, CancellationToken ct, string? asOf = null)
        => gateway.GetAsync($"api/corehr/employees/people/{Uri.EscapeDataString(key)}" + (IsDate(asOf) ? $"?asOf={asOf}" : ""), ct);

    public static PersonRow ProfileRow(JsonNode data, string key) => new(
        S(data["identity"], "employeeKey") ?? key, S(data["identity"], "employeeId"), S(data["identity"], "displayName") ?? "",
        S(data["identity"], "photoUrl"), S(data["work"], "jobTitle"), S(data["work"], "organizationName"));
}
