using System.Text.Json.Nodes;
using EY.HRPlatform.SharedKernel.Assistant;
using static EY.HRPlatform.SharedKernel.Assistant.SkillJson;
using static EY.HRPlatform.SharedKernel.Assistant.SkillSchema;

namespace EY.HRPlatform.Performance.Features.Assistant;

public sealed class GoalsSkill(FusionGateway gateway, PerformanceReads cycles) : AssistantSkill
{
    public override string Name => "goals";
    public override string Kind => "goals";
    public override string Description => "Goals in the current performance cycle with progress (0 to 100) and how each is going: the asker's own when employee_key is omitted, or one of the asker's reports'.";
    public override JsonObject Parameters => Object(("employee_key", Str("Optional: a report's employee_key. Omit for the asker's own goals.")));

    public override async Task<SkillResultDto> RunAsync(JsonObject arguments, CancellationToken ct)
    {
        var (status, cycleId, cycleName) = await cycles.CurrentAsync(ct);
        if (status != GatewayStatus.Ok) return SkillResultDto.Failed(status);
        if (cycleId is null) return SkillResultDto.Ended(SkillStates.Empty);

        var key = Arg(arguments, "employee_key");
        if (key is null)
        {
            var plan = await gateway.GetAsync($"api/performance/cycles/{Uri.EscapeDataString(cycleId)}/plan", ct);
            if (plan.Status != GatewayStatus.Ok) return SkillResultDto.Failed(plan.Status);
            var goals = Items(plan.Data!["objectives"]).Select(goal => new GoalRow(S(goal, "title"), (int)Math.Round(D(goal, "derivedProgress") ?? 0), S(goal, "status"))).ToList();
            var progress = (int)Math.Round(D(plan.Data, "planProgress") ?? 0);
            return Result(null, cycleName ?? "", progress, goals, S(plan.Data, "state"));
        }

        var team = await gateway.GetAsync($"api/performance/cycles/{Uri.EscapeDataString(cycleId)}/team/year", ct);
        if (team.Status != GatewayStatus.Ok) return SkillResultDto.Failed(team.Status);
        var member = Items(team.Data!["people"]).FirstOrDefault(person => S(person, "stableEmployeeKey") == key);
        // Only the asker's own reports: anyone else's goals stay with Performance's own screens.
        if (member is null) return SkillResultDto.Ended(SkillStates.Refused);
        var row = TeamGoalsSkill.Row(member);
        var memberGoals = Items(member["goals"]).Select(goal => new GoalRow(null, (int)Math.Round(D(goal, "progress") ?? 0), S(goal, "status"))).ToList();
        return Result(row, cycleName ?? "", row.Progress ?? 0, memberGoals, S(member, "planStatus"));
    }

    private static SkillResultDto Result(PersonRow? person, string cycle, int progress, List<GoalRow> goals, string? planState) => new()
    {
        State = goals.Count == 0 ? SkillStates.Empty : SkillStates.Done, Subject = person?.Name, Count = goals.Count,
        People = person is null ? [] : [person],
        Block = new GoalsBlock(person, cycle, progress, goals),
        Model = new JsonObject
        {
            ["cycle"] = cycle, ["whose"] = person?.Name ?? "the asker", ["plan_state"] = planState, ["overall_progress"] = progress,
            ["goals"] = new JsonArray(goals.Select(goal => (JsonNode)new JsonObject { ["title"] = goal.Title, ["progress"] = goal.Progress, ["status"] = goal.Status }).ToArray()),
        },
    };
}

public sealed class TeamGoalsSkill(FusionGateway gateway, PerformanceReads cycles) : AssistantSkill
{
    public override string Name => "team_goals";
    public override string Kind => "teamGoals";
    public override string Description => "The asker's reports in the current performance cycle: each person's plan status, overall progress, and how many goals are on track, at risk or off track.";

    public override async Task<SkillResultDto> RunAsync(JsonObject arguments, CancellationToken ct)
    {
        var (status, cycleId, cycleName) = await cycles.CurrentAsync(ct);
        if (status != GatewayStatus.Ok) return SkillResultDto.Failed(status);
        if (cycleId is null) return SkillResultDto.Ended(SkillStates.Empty);
        var team = await gateway.GetAsync($"api/performance/cycles/{Uri.EscapeDataString(cycleId)}/team/year", ct);
        if (team.Status != GatewayStatus.Ok) return SkillResultDto.Failed(team.Status);
        var people = Items(team.Data!["people"]).ToList();
        var rows = people.Select(Row).ToList();
        // Off track first, then at risk, then everyone else: the order a manager reads it in.
        var ordered = rows.OrderBy(row => row.Status switch { "OffTrack" => 0, "AtRisk" => 1, _ => 2 }).ThenBy(row => row.Progress ?? 0).ToList();
        return new SkillResultDto
        {
            State = rows.Count == 0 ? SkillStates.Empty : SkillStates.Done, Subject = cycleName, Count = rows.Count, People = ordered, Total = rows.Count,
            Model = new JsonObject
            {
                ["cycle"] = cycleName,
                ["people"] = new JsonArray(people.Take(MaxModelRows).Select(person => (JsonNode)new JsonObject
                {
                    ["employee_key"] = S(person, "stableEmployeeKey"), ["name"] = S(person, "name"), ["plan_status"] = S(person, "planStatus"),
                    ["progress"] = Row(person).Progress,
                    ["off_track"] = Items(person!["goals"]).Count(goal => S(goal, "status") == "OffTrack"),
                    ["at_risk"] = Items(person["goals"]).Count(goal => S(goal, "status") == "AtRisk"),
                    ["on_track"] = Items(person["goals"]).Count(goal => S(goal, "status") == "OnTrack"),
                    ["next_one_on_one"] = Day(S(person, "nextOneOnOneAt")),
                }).ToArray()),
            },
        };
    }

    /// <summary>A report as a row: weighted progress, and the worst status among their goals.</summary>
    internal static PersonRow Row(JsonNode? person)
    {
        var goals = Items(person?["goals"]).ToList();
        var weight = goals.Sum(goal => D(goal, "weight") ?? 0);
        var progress = goals.Count == 0 ? 0 : weight > 0
            ? goals.Sum(goal => (D(goal, "weight") ?? 0) * (D(goal, "progress") ?? 0)) / weight
            : goals.Average(goal => D(goal, "progress") ?? 0);
        var status = goals.Any(goal => S(goal, "status") == "OffTrack") ? "OffTrack"
            : goals.Any(goal => S(goal, "status") == "AtRisk") ? "AtRisk"
            : goals.Any(goal => S(goal, "status") == "OnTrack") ? "OnTrack" : S(person, "planStatus");
        return new PersonRow(S(person, "stableEmployeeKey") ?? "", S(person, "employeeId"), S(person, "name") ?? "", S(person, "photoUrl"), S(person, "jobTitle"), null,
            "Report", Status: status, Progress: (int)Math.Round(progress));
    }
}

public sealed class OneOnOnesSkill(FusionGateway gateway) : AssistantSkill
{
    public override string Name => "one_on_ones";
    public override string Kind => "oneOnOnes";
    public override string Description => "The asker's 1:1s: with whom, and when the next meeting is.";

    public override async Task<SkillResultDto> RunAsync(JsonObject arguments, CancellationToken ct)
    {
        var response = await gateway.GetAsync("api/performance/one-on-ones", ct);
        if (response.Status != GatewayStatus.Ok) return SkillResultDto.Failed(response.Status);
        var rows = new[] { response.Data!["withManager"] }.Concat(Items(response.Data["reports"]))
            .Where(row => row is JsonObject && row["ended"]?.GetValue<bool>() != true)
            .Select(row => new MeetingRow(S(row, "seriesId")!, S(row!["with"], "employeeId") ?? "", S(row["with"], "displayName") ?? "", S(row["with"], "jobTitle"), S(row, "nextMeetingAt")))
            .OrderBy(row => row.NextMeetingAt ?? "9999", StringComparer.Ordinal)
            .ToList();
        return new SkillResultDto
        {
            State = rows.Count == 0 ? SkillStates.Empty : SkillStates.Done, Count = rows.Count,
            People = rows.Select(row => new PersonRow("", row.EmployeeId, row.Name, null, row.JobTitle, null)).ToList(),
            Block = new MeetingsBlock(rows.Take(MaxRows).ToList()),
            Model = new JsonObject
            {
                ["one_on_ones"] = new JsonArray(rows.Take(MaxModelRows).Select(row => (JsonNode)new JsonObject
                    { ["with"] = row.Name, ["job"] = row.JobTitle, ["next_meeting_at"] = row.NextMeetingAt }).ToArray()),
            },
        };
    }
}

/// <summary>
/// What people wrote, found by meaning (B-147 build 2b). Performance's search ranks only what the asker may read, with
/// its own rules; the model reads the words as data and the window shows them as quotes with a way in.
/// </summary>
public sealed class SearchTextSkill(FusionGateway gateway) : AssistantSkill
{
    public override string Name => "search_text";
    public override string Kind => "texts";
    public override string? Subject => "query";
    public override string Description => "Search what people wrote in Performance, by meaning and in any language: goal descriptions, goal updates, feedback, praise, 1:1 topics and the asker's own 1:1 notes. For questions like what was said about something, what someone's feedback says, or what a 1:1 covered. Returns only what the asker may read, with who wrote it, who or what it is about, and the date.";
    public override JsonObject Parameters => Object([("query", Str("What to look for, in a few words in the question's language (a topic, not a name)."))], "query");

    public override async Task<SkillResultDto> RunAsync(JsonObject arguments, CancellationToken ct)
    {
        var query = Arg(arguments, "query");
        if (query is null || query.Length > 200) return SkillResultDto.Ended(SkillStates.Empty, query);
        var response = await gateway.GetAsync($"api/performance/search/text?q={Uri.EscapeDataString(query)}", ct);
        if (response.Status != GatewayStatus.Ok) return SkillResultDto.Failed(response.Status, query);
        var data = response.Data!;
        if (data["available"]?.GetValue<bool>() != true)
            return new SkillResultDto { State = SkillStates.Empty, Subject = query, Model = new JsonObject { ["search_off"] = true } };
        var quotes = Items(data["hits"]).Select(hit => new QuoteRow(S(hit, "kind") ?? "", S(hit, "text") ?? "", S(hit, "who"), S(hit, "about"),
            Day(S(hit, "at")), Href(hit))).Where(quote => quote.Text.Length > 0).ToList();
        return new SkillResultDto
        {
            State = quotes.Count == 0 ? SkillStates.Empty : SkillStates.Done, Subject = query, Count = quotes.Count,
            Block = quotes.Count == 0 ? null : new QuotesBlock(quotes),
            Model = new JsonObject
            {
                ["texts"] = new JsonArray(quotes.Select(quote => (JsonNode)new JsonObject
                    { ["kind"] = quote.Kind, ["text"] = quote.Text, ["by"] = quote.Who, ["about"] = quote.About, ["date"] = quote.Date }).ToArray()),
            },
        };
    }

    /// <summary>Where the quote lives in Performance; ids come from the search's answer and are checked as GUIDs.</summary>
    private static string Href(JsonNode? hit)
    {
        static string? Id(JsonNode? node, string name) => Guid.TryParse(S(node, name), out var value) ? value.ToString() : null;
        return S(hit, "kind") switch
        {
            "goal" or "update" when Id(hit, "cycleId") is { } cycle && Id(hit, "objectiveId") is { } objective
                => $"/performance/cycles/{cycle}/objectives/{objective}",
            "agenda" or "note" when Id(hit, "seriesId") is { } series => $"/performance/one-on-ones/{series}",
            _ => "/performance/feedback",
        };
    }
}

/// <summary>Praise written for the asker to read, edit and post (B-147 build 2, D2); nothing is posted until they do.</summary>
public sealed class DraftPraiseSkill(FusionGateway gateway, PerformanceReads people) : AssistantSkill
{
    public const int MaxPeople = 5;

    public override string Name => "draft_praise";
    public override string Kind => "draftPraise";
    public override string? Subject => "employee_keys";
    public override string Description => "Draft public praise for one to five colleagues, tagged with one of the company's values, for the asker to read, edit and post. Nothing is posted until they do.";
    public override JsonObject Parameters => Object([
        ("employee_keys", Strings("The employee_keys of the people to praise; never names.", MaxPeople)),
        ("value", Str("Optional: the company value it shows, by name.")),
        ("message", Str("The praise in the asker's voice and language: one to three warm, specific sentences about what they did, from what the asker said. No hashtags or emoji."))],
        "employee_keys", "message");

    public override async Task<SkillResultDto> RunAsync(JsonObject arguments, CancellationToken ct)
    {
        var message = Arg(arguments, "message");
        if (message is null) return SkillResultDto.Ended(SkillStates.Empty);
        if (message.Length > 500) message = message[..500].TrimEnd();

        // Reading the values is what the asker needs to give praise at all; Performance refuses anyone else.
        var values = await gateway.GetAsync("api/performance/values", ct);
        if (values.Status != GatewayStatus.Ok) return SkillResultDto.Failed(values.Status);
        var list = Items(values.Data).Select(value => new PraiseValue(S(value, "id") ?? "", S(value, "name") ?? ""))
            .Where(value => value.Id.Length > 0 && value.Name.Length > 0).ToList();
        if (list.Count == 0) return SkillResultDto.Ended(SkillStates.Failed);
        var asked = Arg(arguments, "value");
        var value = list.FirstOrDefault(item => asked is not null && string.Equals(item.Name, asked, StringComparison.CurrentCultureIgnoreCase)) ?? list[0];

        var chosen = new List<PersonRow>();
        foreach (var raw in SkillJson.Strings(arguments["employee_keys"]).Take(MaxPeople))
        {
            if (await people.ResolveKeyAsync(raw, ct) is not { } key || chosen.Any(person => person.EmployeeKey == key)) continue;
            if (await people.PersonAsync(key, ct) is { EmployeeId: not null } person) chosen.Add(person);
        }
        if (chosen.Count == 0) return SkillResultDto.Ended(SkillStates.Empty);

        return new SkillResultDto
        {
            State = SkillStates.Done, Subject = string.Join(", ", chosen.Select(person => person.Name)), Count = chosen.Count, People = chosen,
            Draft = new PraiseDraftBlock(chosen, list, value.Id, message),
            Model = new JsonObject
            {
                ["drafted"] = "Praise, shown to the asker to edit and post. Nothing is posted yet.",
                ["for"] = new JsonArray(chosen.Select(person => (JsonNode)JsonValue.Create(person.Name)!).ToArray()),
                ["value"] = value.Name,
            },
        };
    }
}
