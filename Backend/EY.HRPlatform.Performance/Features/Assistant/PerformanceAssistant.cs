using System.Text.Json.Nodes;
using EY.HRPlatform.SharedKernel.Assistant;
using static EY.HRPlatform.SharedKernel.Assistant.SkillJson;

namespace EY.HRPlatform.Performance.Features.Assistant;

/// <summary>
/// Performance plugged into Ask Fusion (B-147, B-502): goals, the asker's team's goals, 1:1s, what people wrote, and
/// praise drafted for the asker to post. Every skill reads through the Gateway as the asker.
/// </summary>
public static class PerformanceAssistantRegistration
{
    public static IServiceCollection AddPerformanceAssistant(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddAssistantSkills<PerformanceAssistantModule>(configuration);
        services.AddScoped<PerformanceReads>();
        services.AddAssistantSkill<GoalsSkill>();
        services.AddAssistantSkill<TeamGoalsSkill>();
        services.AddAssistantSkill<OneOnOnesSkill>();
        services.AddAssistantSkill<PerformanceSearchTextSkill>();
        services.AddAssistantSkill<DraftPraiseSkill>();
        return services;
    }
}

public sealed class PerformanceAssistantModule : IAssistantModule
{
    public IReadOnlyList<AssistantPageDto> Pages { get; } =
    [
        new("plan", "My goals: the asker's goals for the cycle, their progress and check-ins."),
        new("oneOnOnes", "One-on-ones: meetings between a manager and each report, with talking points and actions."),
        new("feedback", "Feedback and praise: give praise, ask for or give feedback."),
        new("reviews", "Reviews: performance reviews to write or read."),
        new("teamPerformance", "Team performance: a manager's view of their reports' goals and reviews."),
        new("cycle", "Performance cycle: set up and run the year's goals and reviews (administrators)."),
    ];

    public string? Guidance =>
        "Praise: when the asker asks you to praise someone, find the people first, then call draft_praise. A draft only prepares it: the asker reviews it and posts it with a button. Never say it is posted; say it is ready to post.\n" +
        "What people wrote (feedback, praise, goal descriptions and updates, one-on-one topics and notes): call search_text with the topic in a few words. Say what it found in your own short words, naming who wrote it when given; never add anything it didn't say. If it finds nothing, say nothing was found that the asker can see.";

    public Task<PageContextDto?> PageContextAsync(string? page, CancellationToken cancellationToken) => Task.FromResult<PageContextDto?>(null);
}

/// <summary>The cycle the asker is in today, as Performance's own context names it for them.</summary>
public sealed class PerformanceReads(FusionGateway gateway)
{
    public async Task<(GatewayStatus Status, string? CycleId, string? CycleName)> CurrentAsync(CancellationToken ct)
    {
        var context = await gateway.GetAsync("api/performance/context", ct);
        if (context.Status != GatewayStatus.Ok) return (context.Status, null, null);
        var selected = context.Data!["selected"];
        return (GatewayStatus.Ok, S(selected, "id"), S(selected, "name"));
    }

    /// <summary>
    /// The key the model named. Given a name instead, the person is found the way the top bar's search finds them, as the
    /// asker, in Core HR; anything that is neither becomes no lookup at all.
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

    /// <summary>A person as a row, from Core HR's profile read as the asker; null when they can't open it.</summary>
    public async Task<PersonRow?> PersonAsync(string key, CancellationToken ct)
    {
        var profile = await gateway.GetAsync($"api/corehr/employees/people/{Uri.EscapeDataString(key)}", ct);
        if (profile.Status != GatewayStatus.Ok || profile.Data is not JsonNode data) return null;
        return new PersonRow(S(data["identity"], "employeeKey") ?? key, S(data["identity"], "employeeId"), S(data["identity"], "displayName") ?? "",
            S(data["identity"], "photoUrl"), S(data["work"], "jobTitle"), S(data["work"], "organizationName"));
    }
}
