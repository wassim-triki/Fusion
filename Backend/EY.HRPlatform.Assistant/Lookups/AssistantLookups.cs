using System.Globalization;
using System.Text.Json.Nodes;
using EY.HRPlatform.Assistant.Answers;

namespace EY.HRPlatform.Assistant.Lookups;

/// <summary>
/// What one lookup returned: what the model reads (compact, only this question's data, C5) and what the window may show
/// under the answer. Shown rows always come from here, never from the model's words.
/// </summary>
public sealed class LookupResult
{
    public required string Id { get; init; }
    public required string Kind { get; init; }
    public string? Subject { get; init; }
    /// <summary><c>done</c>, <c>empty</c>, <c>refused</c> or <c>failed</c>.</summary>
    public required string State { get; init; }
    public int? Count { get; init; }
    public JsonNode Model { get; init; } = new JsonObject();
    public IReadOnlyList<PersonRow> People { get; init; } = [];
    /// <summary>The rows shown when the model names none.</summary>
    public IReadOnlyList<PersonRow>? DefaultPeople { get; init; }
    public int? Total { get; init; }
    public FigureBlock? Figure { get; init; }
    public TimelineBlock? Timeline { get; init; }
    public GoalsBlock? Goals { get; init; }
    public MeetingsBlock? Meetings { get; init; }
    public QuotesBlock? Quotes { get; init; }
    /// <summary>A drafted change or praise: always shown, whether or not the model names it.</summary>
    public AnswerBlock? Draft { get; init; }

    public IReadOnlyList<FaceDto> Faces => People.Take(12).Select(person => new FaceDto(person.Name, person.PhotoUrl)).ToList();

    /// <summary>The block to show for this lookup, narrowed to the people the model named (in its order) and pinned to its date.</summary>
    public AnswerBlock? Block(IReadOnlyList<string>? keys, string? on)
    {
        if (State != "done") return null;
        if (Draft is not null) return Draft;
        if (Figure is not null) return Figure;
        if (Meetings is not null) return Meetings;
        if (Quotes is not null) return Quotes;
        if (Goals is not null) return Goals;
        if (Timeline is not null)
        {
            if (!AssistantLookups.IsDate(on)) return Timeline;
            var segment = Timeline.Segments.LastOrDefault(item => string.CompareOrdinal(item.From, on) <= 0 && (item.To is null || string.CompareOrdinal(on, item.To) < 0));
            return Timeline with { Asked = on, AskedManager = segment?.Manager, AskedSince = segment?.From };
        }
        if (People.Count == 0) return null;
        var rows = keys is { Count: > 0 }
            ? keys.Select(key => People.FirstOrDefault(person => person.EmployeeKey == key)).OfType<PersonRow>().DistinctBy(person => person.EmployeeKey).ToList()
            : (DefaultPeople ?? People).ToList();
        return rows.Count == 0 ? null : new PeopleBlock(rows.Take(AssistantLookups.MaxRows).ToList(), Total);
    }
}

/// <summary>
/// Ask Fusion's read lookups (B-147 build 1): each one is an existing Core HR or Performance read, called through the
/// Gateway as the asker, so reach, field rules and company isolation stay with the module that owns them.
/// </summary>
public sealed partial class AssistantLookups(FusionGateway gateway, TimeProvider clock)
{
    public const int MaxRows = 12;
    public const int MaxModelRows = 40;

    public static readonly string[] GroupFields = ["division", "unit", "job", "place"];

    /// <summary>
    /// An employee key as Core HR makes them (letters, digits, dashes). Keys come from the model and the page path, so
    /// anything else (a dot segment such as "..") is refused before it becomes part of a lookup's address.
    /// </summary>
    public static bool IsEmployeeKey(string? value)
        => value is { Length: > 0 and <= 80 } && value.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_');

    public static bool IsDate(string? value)
        => value is not null && DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _);

    /// <summary>The lookups the model may ask for, as Groq tool definitions. <c>reply</c> is added by the caller.</summary>
    public static JsonArray Tools() =>
    [
        Tool("find_people", "Find people, teams and places by name, job title or team name. Returns the best matches the asker may see, with how each person relates to the asker (Self, Manager, Report, Teammate), plus matching teams and places with their headcount.",
            Props(("query", Str("A name, job title, team or place. Short: one to three words."))), "query"),
        Tool("person", "One person's profile: job, team, place, first day, employment state, manager and direct reports. With as_of it reads the profile on that date; only managers and HR can read other dates.",
            Props(("employee_key", Str("The person's employee_key (like E-4482…) from find_people, another lookup or the page context; never a name. With only a name, call find_people first."))
                , ("as_of", Str("Optional date, YYYY-MM-DD."))), "employee_key"),
        Tool("job_history", "One person's history: each change of manager, job or team with its date, since their first day. For who someone reported to, or what job they had, on a past date. Managers see their own branch; HR sees everyone; everyone sees their own.",
            Props(("employee_key", Str("The person's employee_key from find_people, another lookup or the page context; never a name. With only a name, call find_people first."))), "employee_key"),
        Tool("count_people", "How many people the asker may see, split by division, unit, job or place, on a date (today by default). For any how-many question about headcount.",
            Props(("group_by", Enum("How to split the count.", GroupFields)), ("on", Str("Optional date, YYYY-MM-DD."))), "group_by"),
        Tool("company_moments", "Work anniversaries, joiners and people back from leave around the company, from three days ago to a number of days ahead. The asker's own are left out.",
            Props(("days", Int("Days ahead to look, 7 to 60.", 7, 60))), "days"),
        Tool("my_team", "The asker's own team as their manager: their direct reports today and anyone joining them soon. Only for people who manage someone.", Props()),
        Tool("goals", "Goals in the current performance cycle with progress (0 to 100) and how each is going: the asker's own when employee_key is omitted, or one of the asker's reports'.",
            Props(("employee_key", Str("Optional: a report's employee_key. Omit for the asker's own goals.")))),
        Tool("team_goals", "The asker's reports in the current performance cycle: each person's plan status, overall progress, and how many goals are on track, at risk or off track.", Props()),
        Tool("one_on_ones", "The asker's 1:1s: with whom, and when the next meeting is.", Props()),
        TextTool(),
        .. DraftTools(),
    ];

    public static readonly IReadOnlySet<string> Names = Tools().Select(tool => tool!["function"]!["name"]!.GetValue<string>()).ToHashSet();

    public async Task<LookupResult> RunAsync(string id, string name, JsonObject args, CancellationToken cancellationToken)
    {
        try
        {
            return name switch
            {
                "find_people" => await FindPeopleAsync(id, Arg(args, "query"), cancellationToken),
                "person" => await PersonAsync(id, Arg(args, "employee_key"), Arg(args, "as_of"), cancellationToken),
                "job_history" => await JobHistoryAsync(id, Arg(args, "employee_key"), cancellationToken),
                "count_people" => await CountPeopleAsync(id, Arg(args, "group_by"), Arg(args, "on"), cancellationToken),
                "company_moments" => await MomentsAsync(id, args["days"] is JsonValue days && days.TryGetValue<int>(out var n) ? n : 30, cancellationToken),
                "my_team" => await MyTeamAsync(id, cancellationToken),
                "goals" => await GoalsAsync(id, Arg(args, "employee_key"), cancellationToken),
                "team_goals" => await TeamGoalsAsync(id, cancellationToken),
                "one_on_ones" => await OneOnOnesAsync(id, cancellationToken),
                "search_text" => await SearchTextAsync(id, Arg(args, "query"), cancellationToken),
                "draft_manager_change" => await DraftManagerChangeAsync(id, args, cancellationToken),
                "draft_praise" => await DraftPraiseAsync(id, args, cancellationToken),
                _ => Ended(id, "unknown", "failed"),
            };
        }
        catch (Exception exception) when (exception is InvalidOperationException or FormatException or KeyNotFoundException)
        {
            // A module answered in a shape this lookup can't read: report it as failed, never guess.
            return Ended(id, KindOf(name), "failed");
        }
    }

    public static string KindOf(string tool) => tool switch
    {
        "find_people" => "people",
        "person" => "person",
        "job_history" => "history",
        "count_people" => "count",
        "company_moments" => "moments",
        "my_team" => "team",
        "goals" => "goals",
        "team_goals" => "teamGoals",
        "one_on_ones" => "oneOnOnes",
        "search_text" => "texts",
        "draft_manager_change" => "draftChange",
        "draft_praise" => "draftPraise",
        _ => "unknown",
    };

    /// <summary>Who the asker's page is about, read as the asker; null when it isn't a person they may open.</summary>
    public async Task<PageContextDto?> PageContextAsync(string? page, CancellationToken cancellationToken)
    {
        if (PersonKeyOn(page) is not { } key) return null;
        var profile = await gateway.GetAsync($"api/corehr/employees/people/{Uri.EscapeDataString(key)}", cancellationToken);
        if (profile.Status != LookupStatus.Ok || profile.Data is not { } data) return null;
        var history = (await gateway.GetAsync($"api/corehr/employees/people/{Uri.EscapeDataString(key)}/timeline", cancellationToken)).Status == LookupStatus.Ok;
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

    // ── The lookups ──

    private async Task<LookupResult> FindPeopleAsync(string id, string? query, CancellationToken ct)
    {
        query = query?.Trim();
        if (string.IsNullOrEmpty(query) || query.Length > 100) return Ended(id, "people", "empty", query);
        var response = await gateway.GetAsync($"api/corehr/search?q={Uri.EscapeDataString(query)}", ct);
        if (response.Status != LookupStatus.Ok) return Failed(id, "people", response.Status, query);
        var data = response.Data!;
        var people = Items(data["people"]).Select(person => new PersonRow(S(person, "employeeKey")!, S(person, "employeeId"), S(person, "displayName") ?? "",
            S(person, "photoUrl"), S(person, "jobTitle"), S(person, "unitName"), S(person, "relation"))).ToList();
        var groups = (string field) => new JsonArray(Items(data[field]).Take(5).Select(group => (JsonNode)new JsonObject { ["name"] = S(group, "name"), ["people"] = I(group, "people") }).ToArray());
        var total = I(data, "peopleTotal") ?? people.Count;
        return new LookupResult
        {
            Id = id, Kind = "people", Subject = query, State = people.Count + Items(data["units"]).Count() == 0 ? "empty" : "done", Count = total,
            People = people, Total = total,
            Model = new JsonObject
            {
                ["people"] = PeopleModel(people), ["people_total"] = total,
                ["teams"] = groups("units"), ["places"] = groups("places"),
            },
        };
    }

    /// <summary>
    /// The key the model named. Given a name instead, the person is found the way the top bar's search finds them, as the
    /// asker; anything that is neither becomes no lookup at all.
    /// </summary>
    internal async Task<string?> ResolveKeyAsync(string? value, CancellationToken ct)
    {
        value = value?.Trim();
        if (string.IsNullOrEmpty(value) || value.Length > 100) return null;
        if (System.Text.RegularExpressions.Regex.IsMatch(value, "^E-[0-9A-Fa-f]{32}$")) return value;
        var found = await gateway.GetAsync($"api/corehr/search?q={Uri.EscapeDataString(value)}", ct);
        var key = found.Status == LookupStatus.Ok ? S(Items(found.Data?["people"]).FirstOrDefault(), "employeeKey") : null;
        return IsEmployeeKey(key) ? key : IsEmployeeKey(value) ? value : null;
    }

    private async Task<LookupResult> PersonAsync(string id, string? key, string? asOf, CancellationToken ct)
    {
        key = await ResolveKeyAsync(key, ct);
        if (key is null) return Ended(id, "person", "empty");
        var path = $"api/corehr/employees/people/{Uri.EscapeDataString(key)}" + (IsDate(asOf) ? $"?asOf={asOf}" : "");
        var response = await gateway.GetAsync(path, ct);
        if (response.Status != LookupStatus.Ok) return Failed(id, "person", response.Status);
        var data = response.Data!;
        var identity = data["identity"];
        var self = new PersonRow(S(identity, "employeeKey") ?? key, S(identity, "employeeId"), S(identity, "displayName") ?? "", S(identity, "photoUrl"),
            S(data["work"], "jobTitle"), S(data["work"], "organizationName"));
        var manager = data["primaryManager"] is JsonObject m
            ? new PersonRow(S(m, "employeeKey")!, S(m, "employeeId"), S(m, "displayName") ?? "", S(m, "photoUrl"), null, null, "Manager")
            : null;
        var reports = Items(data["directReports"]).Select(report => new PersonRow(S(report, "employeeKey")!, null, S(report, "displayName") ?? "",
            S(report, "photoUrl"), S(report, "jobTitle"), null, "Report")).ToList();
        var pool = new List<PersonRow> { self };
        if (manager is not null) pool.Add(manager);
        pool.AddRange(reports);
        return new LookupResult
        {
            Id = id, Kind = "person", Subject = self.Name, State = "done", Count = 1,
            People = pool, DefaultPeople = reports.Count > 0 ? reports : [self], Total = reports.Count > 0 ? I(data, "directReportCount") : null,
            Model = new JsonObject
            {
                ["employee_key"] = self.EmployeeKey, ["name"] = self.Name, ["job"] = self.JobTitle, ["team"] = self.Unit,
                ["team_path"] = S(data["work"], "organizationPath"), ["place"] = S(data["work"], "location"),
                ["first_day"] = Day(S(data["employment"], "start")), ["employment_state"] = S(data["employment"], "state"),
                ["manager"] = manager is null ? null : new JsonObject { ["employee_key"] = manager.EmployeeKey, ["name"] = manager.Name },
                ["direct_reports"] = PeopleModel(reports), ["direct_report_count"] = I(data, "directReportCount"),
                ["as_of"] = Day(S(data, "viewedDate")),
            },
        };
    }

    private async Task<LookupResult> JobHistoryAsync(string id, string? key, CancellationToken ct)
    {
        key = await ResolveKeyAsync(key, ct);
        if (key is null) return Ended(id, "history", "empty");
        var escaped = Uri.EscapeDataString(key);
        var timeline = await gateway.GetAsync($"api/corehr/employees/people/{escaped}/timeline", ct);
        if (timeline.Status != LookupStatus.Ok) return Failed(id, "history", timeline.Status);
        var profile = await gateway.GetAsync($"api/corehr/employees/people/{escaped}", ct);
        if (profile.Status != LookupStatus.Ok) return Failed(id, "history", profile.Status);
        var identity = profile.Data!["identity"];
        var person = new PersonRow(S(identity, "employeeKey") ?? key, S(identity, "employeeId"), S(identity, "displayName") ?? "", S(identity, "photoUrl"),
            S(profile.Data["work"], "jobTitle"), S(profile.Data["work"], "organizationName"));

        var events = Items(timeline.Data!["timeline"])
            .Where(item => item?["isFuture"]?.GetValue<bool>() != true && IsDate(Day(S(item, "effectiveDate"))))
            .OrderBy(item => Day(S(item, "effectiveDate")), StringComparer.Ordinal)
            .ToList();
        var start = Day(S(profile.Data["employment"], "start")) ?? events.Select(item => Day(S(item, "effectiveDate"))).FirstOrDefault() ?? Today();
        var managerChanges = events.Where(item => S(item, "kind") == "Manager")
            .Select(item => (Date: Day(S(item, "effectiveDate"))!, Field: Items(item!["fields"]).FirstOrDefault()))
            .Where(change => string.CompareOrdinal(change.Date, start) >= 0)
            .ToList();
        var segments = new List<TimelineSegment>();
        var first = managerChanges.Count > 0 ? Name(S(managerChanges[0].Field, "from")) : S(profile.Data["primaryManager"], "displayName");
        if (managerChanges.Count == 0 || managerChanges[0].Date != start) segments.Add(new TimelineSegment(start, managerChanges.FirstOrDefault().Date, first));
        for (var i = 0; i < managerChanges.Count; i++)
            segments.Add(new TimelineSegment(managerChanges[i].Date, i + 1 < managerChanges.Count ? managerChanges[i + 1].Date : null, Name(S(managerChanges[i].Field, "to"))));

        var changes = new JsonArray(events.TakeLast(30).Select(item => (JsonNode)new JsonObject
        {
            ["date"] = Day(S(item, "effectiveDate")), ["kind"] = S(item, "kind"), ["title"] = S(item, "title"),
            ["changes"] = new JsonArray(Items(item!["fields"]).Select(field => (JsonNode)new JsonObject
                { ["what"] = S(field, "label"), ["from"] = S(field, "from"), ["to"] = S(field, "to") }).ToArray()),
        }).ToArray());
        return new LookupResult
        {
            Id = id, Kind = "history", Subject = person.Name, State = "done", Count = events.Count, People = [person],
            Timeline = new TimelineBlock(person, start, null, null, null, segments),
            Model = new JsonObject
            {
                ["name"] = person.Name, ["first_day"] = start,
                ["managers"] = new JsonArray(segments.Select(segment => (JsonNode)new JsonObject
                    { ["from"] = segment.From, ["until"] = segment.To, ["manager"] = segment.Manager ?? "no manager" }).ToArray()),
                ["changes"] = changes,
            },
        };
    }

    private async Task<LookupResult> CountPeopleAsync(string id, string? groupBy, string? on, CancellationToken ct)
    {
        groupBy = GroupFields.Contains(groupBy) ? groupBy! : "division";
        var date = IsDate(on) ? on! : Today();
        var fieldsResponse = await gateway.GetAsync("api/corehr/reports/fields", ct);
        if (fieldsResponse.Status != LookupStatus.Ok) return Failed(id, "count", fieldsResponse.Status, groupBy);
        var fields = Items(fieldsResponse.Data).ToDictionary(field => S(field, "key") ?? "", field => S(field, "label") ?? "");
        // Reports refuses a field the asker may not see; ask only for what it offers them.
        if (!fields.ContainsKey(groupBy)) return Ended(id, "count", "refused", groupBy);
        var nest = groupBy == "unit" && fields.ContainsKey("division");
        var definition = new
        {
            measure = "headcount", groupBy, mode = "date", from = date, to = date, interval = "month",
            filters = Array.Empty<object>(), fields = nest ? new[] { "unit", "division" } : [],
        };
        var run = await gateway.PostAsync("api/corehr/reports/run", definition, ct);
        if (run.Status != LookupStatus.Ok) return Failed(id, "count", run.Status, groupBy);
        var divisionOf = nest
            ? Items(run.Data!["people"]).Select(person => (Unit: S(person?["values"], "unit"), Division: S(person?["values"], "division")))
                .Where(pair => pair.Unit is not null && pair.Division is not null)
                .GroupBy(pair => pair.Unit!).ToDictionary(group => group.Key, group => group.GroupBy(pair => pair.Division!).OrderByDescending(g => g.Count()).First().Key)
            : [];
        var bars = Items(run.Data!["series"])
            .Select(series => (Label: S(series, "label") ?? S(series, "key") ?? "", Value: Items(series!["values"]).Select(Dec).FirstOrDefault() ?? 0))
            .Where(bar => bar.Value > 0)
            .Select(bar => new FigureBar(bar.Label, bar.Value, divisionOf.GetValueOrDefault(bar.Label)))
            .OrderBy(bar => bar.Group ?? "", StringComparer.CurrentCulture).ThenByDescending(bar => bar.Value).ToList();
        var total = Items(run.Data["totals"]).Select(Dec).FirstOrDefault() ?? bars.Sum(bar => bar.Value);
        var label = fields[groupBy];
        return new LookupResult
        {
            Id = id, Kind = "count", Subject = label, State = bars.Count == 0 ? "empty" : "done", Count = (int)total,
            Figure = new FigureBlock(total, "people", groupBy, label, date, bars),
            Model = new JsonObject
            {
                ["on"] = date, ["total_people"] = total, ["split_by"] = label,
                ["groups"] = new JsonArray(bars.Take(MaxModelRows).Select(bar => (JsonNode)new JsonObject { ["name"] = bar.Label, ["people"] = bar.Value, ["within"] = bar.Group }).ToArray()),
            },
        };
    }

    private async Task<LookupResult> MomentsAsync(string id, int days, CancellationToken ct)
    {
        days = Math.Clamp(days, 7, 60);
        var response = await gateway.GetAsync($"api/corehr/me/around?days={days}", ct);
        if (response.Status != LookupStatus.Ok) return Failed(id, "moments", response.Status, days.ToString(CultureInfo.InvariantCulture));
        var people = Items(response.Data).Select(moment => new PersonRow(S(moment, "employeeKey")!, S(moment, "employeeId"), S(moment, "displayName") ?? "",
            S(moment, "photoUrl"), S(moment, "jobTitle"), null, null, MomentKind(moment?["kind"]), Day(S(moment, "date")), I(moment, "years"))).ToList();
        return new LookupResult
        {
            Id = id, Kind = "moments", Subject = days.ToString(CultureInfo.InvariantCulture), State = people.Count == 0 ? "empty" : "done", Count = people.Count,
            People = people, Total = people.Count,
            Model = new JsonObject
            {
                ["from"] = DateOnly.Parse(Today(), CultureInfo.InvariantCulture).AddDays(-3).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                ["days_ahead"] = days,
                ["moments"] = new JsonArray(people.Take(MaxModelRows).Select(person => (JsonNode)new JsonObject
                {
                    ["employee_key"] = person.EmployeeKey, ["name"] = person.Name, ["job"] = person.JobTitle,
                    ["moment"] = person.Moment, ["date"] = person.Date, ["years"] = person.Years,
                }).ToArray()),
            },
        };
    }

    private async Task<LookupResult> MyTeamAsync(string id, CancellationToken ct)
    {
        var response = await gateway.GetAsync("api/corehr/me/team", ct);
        if (response.Status != LookupStatus.Ok) return Failed(id, "team", response.Status);
        var data = response.Data!;
        var members = Items(data["members"]).Select(member => new PersonRow(S(member, "employeeKey")!, S(member, "employeeId"), S(member, "displayName") ?? "",
            S(member, "photoUrl"), S(member, "jobTitle"), null, "Report", S(member, "joinsOn") is not null ? "joins" : null, Day(S(member, "joinsOn")))).ToList();
        return new LookupResult
        {
            Id = id, Kind = "team", State = members.Count == 0 ? "empty" : "done", Count = members.Count, People = members, Total = members.Count,
            Model = new JsonObject
            {
                ["reports_to"] = S(data["reportsTo"], "displayName"),
                ["members"] = new JsonArray(Items(data["members"]).Take(MaxModelRows).Select(member => (JsonNode)new JsonObject
                {
                    ["employee_key"] = S(member, "employeeKey"), ["name"] = S(member, "displayName"), ["job"] = S(member, "jobTitle"),
                    ["place"] = S(member, "place"), ["started_on"] = Day(S(member, "startedOn")), ["joins_on"] = Day(S(member, "joinsOn")),
                    ["on_leave"] = member?["leave"] is JsonObject,
                }).ToArray()),
            },
        };
    }

    private async Task<(LookupStatus Status, string? CycleId, string? CycleName)> CurrentCycleAsync(CancellationToken ct)
    {
        var context = await gateway.GetAsync("api/performance/context", ct);
        if (context.Status != LookupStatus.Ok) return (context.Status, null, null);
        var selected = context.Data!["selected"];
        return (LookupStatus.Ok, S(selected, "id"), S(selected, "name"));
    }

    private async Task<LookupResult> GoalsAsync(string id, string? key, CancellationToken ct)
    {
        var (status, cycleId, cycleName) = await CurrentCycleAsync(ct);
        if (status != LookupStatus.Ok) return Failed(id, "goals", status);
        if (cycleId is null) return Ended(id, "goals", "empty");

        if (string.IsNullOrWhiteSpace(key))
        {
            var plan = await gateway.GetAsync($"api/performance/cycles/{cycleId}/plan", ct);
            if (plan.Status != LookupStatus.Ok) return Failed(id, "goals", plan.Status);
            var goals = Items(plan.Data!["objectives"]).Select(goal => new GoalRow(S(goal, "title"), (int)Math.Round(D(goal, "derivedProgress") ?? 0), S(goal, "status"))).ToList();
            var progress = (int)Math.Round(D(plan.Data, "planProgress") ?? 0);
            return GoalsResult(id, null, cycleName ?? "", progress, goals, S(plan.Data, "state"));
        }

        var team = await gateway.GetAsync($"api/performance/cycles/{cycleId}/team/year", ct);
        if (team.Status != LookupStatus.Ok) return Failed(id, "goals", team.Status);
        var member = Items(team.Data!["people"]).FirstOrDefault(person => S(person, "stableEmployeeKey") == key);
        // Only the asker's own reports: anyone else's goals stay with Performance's own screens.
        if (member is null) return Ended(id, "goals", "refused");
        var row = TeamRow(member);
        var memberGoals = Items(member["goals"]).Select(goal => new GoalRow(null, (int)Math.Round(D(goal, "progress") ?? 0), S(goal, "status"))).ToList();
        return GoalsResult(id, row, cycleName ?? "", row.Progress ?? 0, memberGoals, S(member, "planStatus"));
    }

    private static LookupResult GoalsResult(string id, PersonRow? person, string cycle, int progress, List<GoalRow> goals, string? planState) => new()
    {
        Id = id, Kind = "goals", Subject = person?.Name, State = goals.Count == 0 ? "empty" : "done", Count = goals.Count,
        People = person is null ? [] : [person],
        Goals = new GoalsBlock(person, cycle, progress, goals),
        Model = new JsonObject
        {
            ["cycle"] = cycle, ["whose"] = person?.Name ?? "the asker", ["plan_state"] = planState, ["overall_progress"] = progress,
            ["goals"] = new JsonArray(goals.Select(goal => (JsonNode)new JsonObject { ["title"] = goal.Title, ["progress"] = goal.Progress, ["status"] = goal.Status }).ToArray()),
        },
    };

    private async Task<LookupResult> TeamGoalsAsync(string id, CancellationToken ct)
    {
        var (status, cycleId, cycleName) = await CurrentCycleAsync(ct);
        if (status != LookupStatus.Ok) return Failed(id, "teamGoals", status);
        if (cycleId is null) return Ended(id, "teamGoals", "empty");
        var team = await gateway.GetAsync($"api/performance/cycles/{cycleId}/team/year", ct);
        if (team.Status != LookupStatus.Ok) return Failed(id, "teamGoals", team.Status);
        var people = Items(team.Data!["people"]).ToList();
        var rows = people.Select(TeamRow).ToList();
        // Off track first, then at risk, then everyone else: the order a manager reads it in.
        var ordered = rows.OrderBy(row => row.Status switch { "OffTrack" => 0, "AtRisk" => 1, _ => 2 }).ThenBy(row => row.Progress ?? 0).ToList();
        return new LookupResult
        {
            Id = id, Kind = "teamGoals", Subject = cycleName, State = rows.Count == 0 ? "empty" : "done", Count = rows.Count, People = ordered, Total = rows.Count,
            Model = new JsonObject
            {
                ["cycle"] = cycleName,
                ["people"] = new JsonArray(people.Take(MaxModelRows).Select(person => (JsonNode)new JsonObject
                {
                    ["employee_key"] = S(person, "stableEmployeeKey"), ["name"] = S(person, "name"), ["plan_status"] = S(person, "planStatus"),
                    ["progress"] = TeamRow(person).Progress,
                    ["off_track"] = Items(person!["goals"]).Count(goal => S(goal, "status") == "OffTrack"),
                    ["at_risk"] = Items(person["goals"]).Count(goal => S(goal, "status") == "AtRisk"),
                    ["on_track"] = Items(person["goals"]).Count(goal => S(goal, "status") == "OnTrack"),
                    ["next_one_on_one"] = Day(S(person, "nextOneOnOneAt")),
                }).ToArray()),
            },
        };
    }

    private async Task<LookupResult> OneOnOnesAsync(string id, CancellationToken ct)
    {
        var response = await gateway.GetAsync("api/performance/one-on-ones", ct);
        if (response.Status != LookupStatus.Ok) return Failed(id, "oneOnOnes", response.Status);
        var rows = new[] { response.Data!["withManager"] }.Concat(Items(response.Data["reports"]))
            .Where(row => row is JsonObject && row["ended"]?.GetValue<bool>() != true)
            .Select(row => new MeetingRow(S(row, "seriesId")!, S(row!["with"], "employeeId") ?? "", S(row["with"], "displayName") ?? "", S(row["with"], "jobTitle"), S(row, "nextMeetingAt")))
            .OrderBy(row => row.NextMeetingAt ?? "9999", StringComparer.Ordinal)
            .ToList();
        return new LookupResult
        {
            Id = id, Kind = "oneOnOnes", State = rows.Count == 0 ? "empty" : "done", Count = rows.Count,
            People = rows.Select(row => new PersonRow("", row.EmployeeId, row.Name, null, row.JobTitle, null)).ToList(),
            Meetings = new MeetingsBlock(rows.Take(MaxRows).ToList()),
            Model = new JsonObject
            {
                ["one_on_ones"] = new JsonArray(rows.Take(MaxModelRows).Select(row => (JsonNode)new JsonObject
                    { ["with"] = row.Name, ["job"] = row.JobTitle, ["next_meeting_at"] = row.NextMeetingAt }).ToArray()),
            },
        };
    }

    // ── Reading module answers ──

    private static PersonRow TeamRow(JsonNode? person)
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

    private static JsonArray PeopleModel(IEnumerable<PersonRow> people)
        => new(people.Take(MaxModelRows).Select(person => (JsonNode)new JsonObject
        {
            ["employee_key"] = person.EmployeeKey, ["name"] = person.Name, ["job"] = person.JobTitle, ["team"] = person.Unit, ["relation"] = person.Relation,
        }).ToArray());

    private static string? MomentKind(JsonNode? kind)
    {
        var value = kind is JsonValue v && v.TryGetValue<int>(out var number) ? number switch { 1 => "Joins", 2 => "Anniversary", 3 => "Back", _ => null } : kind?.ToString();
        return value switch { "Joins" => "joins", "Anniversary" => "anniversary", "Back" => "back", _ => null };
    }

    private static string? Name(string? value) => string.IsNullOrWhiteSpace(value) || value.Trim() is "—" or "-" ? null : value.Trim();

    private static LookupResult Ended(string id, string kind, string state, string? subject = null) => new() { Id = id, Kind = kind, State = state, Subject = subject, Count = 0 };

    private static LookupResult Failed(string id, string kind, LookupStatus status, string? subject = null)
        => Ended(id, kind, status switch { LookupStatus.NotFound => "empty", LookupStatus.Refused => "refused", _ => "failed" }, subject);

    private string Today() => DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    internal static IEnumerable<JsonNode?> Items(JsonNode? node) => node as JsonArray ?? [];

    internal static string? S(JsonNode? node, string name)
        => node?[name] is JsonValue value && value.TryGetValue<string>(out var text) ? text : node?[name] is JsonValue other ? other.ToString() : null;

    private static int? I(JsonNode? node, string name) => node?[name] is JsonValue value && value.TryGetValue<int>(out var number) ? number : null;

    private static decimal? Dec(JsonNode? node) => node is JsonValue value && value.TryGetValue<decimal>(out var number) ? number : null;

    private static double? D(JsonNode? node, string name) => node?[name] is JsonValue value && value.TryGetValue<double>(out var number) ? number : null;

    /// <summary>The date part of an ISO date or date-time.</summary>
    internal static string? Day(string? value) => value is { Length: >= 10 } && IsDate(value[..10]) ? value[..10] : null;

    private static string? Arg(JsonObject args, string name) => args[name] is JsonValue value && value.TryGetValue<string>(out var text) && !string.IsNullOrWhiteSpace(text) ? text.Trim() : null;

    private static JsonObject Tool(string name, string description, JsonObject properties, params string[] required) => new()
    {
        ["type"] = "function",
        ["function"] = new JsonObject
        {
            ["name"] = name,
            ["description"] = description,
            ["parameters"] = new JsonObject
            {
                ["type"] = "object",
                ["properties"] = properties,
                ["required"] = new JsonArray(required.Select(item => (JsonNode)item).ToArray()),
                ["additionalProperties"] = false,
            },
        },
    };

    private static JsonObject Props(params (string Name, JsonObject Schema)[] properties)
    {
        var result = new JsonObject();
        foreach (var (name, schema) in properties) result[name] = schema;
        return result;
    }

    private static JsonObject Str(string description) => new() { ["type"] = "string", ["description"] = description };

    private static JsonObject Int(string description, int min, int max) => new() { ["type"] = "integer", ["description"] = description, ["minimum"] = min, ["maximum"] = max };

    private static JsonObject Enum(string description, IEnumerable<string> values)
        => new() { ["type"] = "string", ["description"] = description, ["enum"] = new JsonArray(values.Select(value => (JsonNode)value).ToArray()) };
}
