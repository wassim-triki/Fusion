using System.Globalization;
using System.Text.Json.Nodes;
using EY.HRPlatform.SharedKernel.Assistant;
using static EY.HRPlatform.SharedKernel.Assistant.SkillJson;
using static EY.HRPlatform.SharedKernel.Assistant.SkillSchema;

namespace EY.HRPlatform.CoreHR.Features.Assistant;

public sealed class FindPeopleSkill(FusionGateway gateway) : AssistantSkill
{
    public override string Name => "find_people";
    public override string Kind => "people";
    public override string? Subject => "query";
    public override string Description => "Find people, teams and places by name, job title or team name. Returns the best matches the asker may see, with how each person relates to the asker (Self, Manager, Report, Teammate), plus matching teams and places with their headcount.";
    public override JsonObject Parameters => Object([("query", Str("A name, job title, team or place. Short: one to three words."))], "query");

    public override async Task<SkillResultDto> RunAsync(JsonObject arguments, CancellationToken ct)
    {
        var query = Arg(arguments, "query");
        if (query is null || query.Length > 100) return SkillResultDto.Ended(SkillStates.Empty, query);
        var response = await gateway.GetAsync($"api/corehr/search?q={Uri.EscapeDataString(query)}", ct);
        if (response.Status != GatewayStatus.Ok) return SkillResultDto.Failed(response.Status, query);
        var data = response.Data!;
        var people = Items(data["people"]).Select(person => new PersonRow(S(person, "employeeKey")!, S(person, "employeeId"), S(person, "displayName") ?? "",
            S(person, "photoUrl"), S(person, "jobTitle"), S(person, "unitName"), S(person, "relation"))).ToList();
        var groups = (string field) => new JsonArray(Items(data[field]).Take(5).Select(group => (JsonNode)new JsonObject { ["name"] = S(group, "name"), ["people"] = I(group, "people") }).ToArray());
        var total = I(data, "peopleTotal") ?? people.Count;
        return new SkillResultDto
        {
            State = people.Count + Items(data["units"]).Count() == 0 ? SkillStates.Empty : SkillStates.Done, Subject = query, Count = total,
            People = people, Total = total,
            Model = new JsonObject { ["people"] = PeopleModel(people), ["people_total"] = total, ["teams"] = groups("units"), ["places"] = groups("places") },
        };
    }
}

public sealed class PersonSkill(CoreHrPeople people) : AssistantSkill
{
    public override string Name => "person";
    public override string Kind => "person";
    public override string Description => "One person's profile: job, team, place, first day, employment state, manager and direct reports. With as_of it reads the profile on that date; only managers and HR can read other dates.";
    public override JsonObject Parameters => Object([
        ("employee_key", Str("The person's employee_key (like E-4482…) from find_people, another lookup or the page context; never a name. With only a name, call find_people first.")),
        ("as_of", Str("Optional date, YYYY-MM-DD."))], "employee_key");

    public override async Task<SkillResultDto> RunAsync(JsonObject arguments, CancellationToken ct)
    {
        var key = await people.ResolveKeyAsync(Arg(arguments, "employee_key"), ct);
        if (key is null) return SkillResultDto.Ended(SkillStates.Empty);
        var response = await people.ProfileAsync(key, ct, Arg(arguments, "as_of"));
        if (response.Status != GatewayStatus.Ok) return SkillResultDto.Failed(response.Status);
        var data = response.Data!;
        var self = CoreHrPeople.ProfileRow(data, key);
        var manager = data["primaryManager"] is JsonObject m
            ? new PersonRow(S(m, "employeeKey")!, S(m, "employeeId"), S(m, "displayName") ?? "", S(m, "photoUrl"), null, null, "Manager")
            : null;
        var reports = Items(data["directReports"]).Select(report => new PersonRow(S(report, "employeeKey")!, null, S(report, "displayName") ?? "",
            S(report, "photoUrl"), S(report, "jobTitle"), null, "Report")).ToList();
        var pool = new List<PersonRow> { self };
        if (manager is not null) pool.Add(manager);
        pool.AddRange(reports);
        return new SkillResultDto
        {
            State = SkillStates.Done, Subject = self.Name, Count = 1,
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
}

public sealed class JobHistorySkill(FusionGateway gateway, CoreHrPeople people, TimeProvider clock) : AssistantSkill
{
    public override string Name => "job_history";
    public override string Kind => "history";
    public override string Description => "One person's history: each change of manager, job or team with its date, since their first day. For who someone reported to, or what job they had, on a past date. Managers see their own branch; HR sees everyone; everyone sees their own.";
    public override JsonObject Parameters => Object([
        ("employee_key", Str("The person's employee_key from find_people, another lookup or the page context; never a name. With only a name, call find_people first."))], "employee_key");

    public override async Task<SkillResultDto> RunAsync(JsonObject arguments, CancellationToken ct)
    {
        var key = await people.ResolveKeyAsync(Arg(arguments, "employee_key"), ct);
        if (key is null) return SkillResultDto.Ended(SkillStates.Empty);
        var timeline = await gateway.GetAsync($"api/corehr/employees/people/{Uri.EscapeDataString(key)}/timeline", ct);
        if (timeline.Status == GatewayStatus.Refused) return SkillResultDto.Ended(SkillStates.Refused);
        var profile = await people.ProfileAsync(key, ct);
        if (profile.Status != GatewayStatus.Ok) return SkillResultDto.Failed(profile.Status);
        // The timeline hides itself outside the asker's reach; someone whose profile they can open is there, so that is
        // "not yours to see", never "no history" (it gives nothing away: the profile already said they exist).
        if (timeline.Status == GatewayStatus.NotFound) return SkillResultDto.Ended(SkillStates.Refused);
        if (timeline.Status != GatewayStatus.Ok) return SkillResultDto.Failed(timeline.Status);
        var person = CoreHrPeople.ProfileRow(profile.Data!, key);

        var events = Items(timeline.Data!["timeline"])
            .Where(item => item?["isFuture"]?.GetValue<bool>() != true && IsDate(Day(S(item, "effectiveDate"))))
            .OrderBy(item => Day(S(item, "effectiveDate")), StringComparer.Ordinal)
            .ToList();
        var start = Day(S(profile.Data!["employment"], "start")) ?? events.Select(item => Day(S(item, "effectiveDate"))).FirstOrDefault() ?? Today(clock);
        var managerChanges = events.Where(item => S(item, "kind") == "Manager")
            .Select(item => (Date: Day(S(item, "effectiveDate"))!, Field: Items(item!["fields"]).FirstOrDefault()))
            .Where(change => string.CompareOrdinal(change.Date, start) >= 0)
            .ToList();
        var segments = new List<TimelineSegment>();
        var first = managerChanges.Count > 0 ? ManagerName(S(managerChanges[0].Field, "from")) : S(profile.Data["primaryManager"], "displayName");
        if (managerChanges.Count == 0 || managerChanges[0].Date != start) segments.Add(new TimelineSegment(start, managerChanges.FirstOrDefault().Date, first));
        for (var i = 0; i < managerChanges.Count; i++)
            segments.Add(new TimelineSegment(managerChanges[i].Date, i + 1 < managerChanges.Count ? managerChanges[i + 1].Date : null, ManagerName(S(managerChanges[i].Field, "to"))));

        var changes = new JsonArray(events.TakeLast(30).Select(item => (JsonNode)new JsonObject
        {
            ["date"] = Day(S(item, "effectiveDate")), ["kind"] = S(item, "kind"), ["title"] = S(item, "title"),
            ["changes"] = new JsonArray(Items(item!["fields"]).Select(field => (JsonNode)new JsonObject
                { ["what"] = S(field, "label"), ["from"] = S(field, "from"), ["to"] = S(field, "to") }).ToArray()),
        }).ToArray());
        return new SkillResultDto
        {
            State = SkillStates.Done, Subject = person.Name, Count = events.Count, People = [person],
            Block = new TimelineBlock(person, start, null, null, null, segments),
            Model = new JsonObject
            {
                ["name"] = person.Name, ["first_day"] = start,
                ["managers"] = new JsonArray(segments.Select(segment => (JsonNode)new JsonObject
                    { ["from"] = segment.From, ["until"] = segment.To, ["manager"] = segment.Manager ?? "no manager" }).ToArray()),
                ["changes"] = changes,
            },
        };
    }

    private static string? ManagerName(string? value) => string.IsNullOrWhiteSpace(value) || value.Trim() is "—" or "-" ? null : value.Trim();
}

public sealed class CountPeopleSkill(FusionGateway gateway, TimeProvider clock) : AssistantSkill
{
    public static readonly string[] GroupFields = ["division", "unit", "job", "place"];

    public override string Name => "count_people";
    public override string Kind => "count";
    public override string Description => "How many people the asker may see, split by division, unit, job or place, on a date (today by default). For any how-many question about headcount.";
    public override JsonObject Parameters => Object([("group_by", SkillSchema.Enum("How to split the count.", GroupFields)), ("on", Str("Optional date, YYYY-MM-DD."))], "group_by");

    public override async Task<SkillResultDto> RunAsync(JsonObject arguments, CancellationToken ct)
    {
        var groupBy = Arg(arguments, "group_by") is { } asked && GroupFields.Contains(asked) ? asked : "division";
        var date = Arg(arguments, "on") is { } on && IsDate(on) ? on : Today(clock);
        var fieldsResponse = await gateway.GetAsync("api/corehr/reports/fields", ct);
        if (fieldsResponse.Status != GatewayStatus.Ok) return SkillResultDto.Failed(fieldsResponse.Status, groupBy);
        var fields = Items(fieldsResponse.Data).ToDictionary(field => S(field, "key") ?? "", field => S(field, "label") ?? "");
        // Reports refuses a field the asker may not see; ask only for what it offers them.
        if (!fields.ContainsKey(groupBy)) return SkillResultDto.Ended(SkillStates.Refused, groupBy);
        var nest = groupBy == "unit" && fields.ContainsKey("division");
        var definition = new
        {
            measure = "headcount", groupBy, mode = "date", from = date, to = date, interval = "month",
            filters = Array.Empty<object>(), fields = nest ? new[] { "unit", "division" } : [],
        };
        var run = await gateway.PostAsync("api/corehr/reports/run", definition, ct);
        if (run.Status != GatewayStatus.Ok) return SkillResultDto.Failed(run.Status, groupBy);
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
        return new SkillResultDto
        {
            State = bars.Count == 0 ? SkillStates.Empty : SkillStates.Done, Subject = label, Count = (int)total,
            Block = new FigureBlock(total, "people", groupBy, label, date, bars),
            Model = new JsonObject
            {
                ["on"] = date, ["total_people"] = total, ["split_by"] = label,
                ["groups"] = new JsonArray(bars.Take(MaxModelRows).Select(bar => (JsonNode)new JsonObject { ["name"] = bar.Label, ["people"] = bar.Value, ["within"] = bar.Group }).ToArray()),
            },
        };
    }
}

public sealed class CompanyMomentsSkill(FusionGateway gateway, TimeProvider clock) : AssistantSkill
{
    public override string Name => "company_moments";
    public override string Kind => "moments";
    public override string? Subject => "days";
    public override string Description => "Work anniversaries, joiners and people back from leave around the company, from three days ago to a number of days ahead. The asker's own are left out.";
    public override JsonObject Parameters => Object([("days", Int("Days ahead to look, 7 to 60.", 7, 60))], "days");

    public override async Task<SkillResultDto> RunAsync(JsonObject arguments, CancellationToken ct)
    {
        var days = Math.Clamp(arguments["days"] is JsonValue value && value.TryGetValue<int>(out var n) ? n : 30, 7, 60);
        var subject = days.ToString(CultureInfo.InvariantCulture);
        var response = await gateway.GetAsync($"api/corehr/me/around?days={days}", ct);
        if (response.Status != GatewayStatus.Ok) return SkillResultDto.Failed(response.Status, subject);
        var people = Items(response.Data).Select(moment => new PersonRow(S(moment, "employeeKey")!, S(moment, "employeeId"), S(moment, "displayName") ?? "",
            S(moment, "photoUrl"), S(moment, "jobTitle"), null, null, MomentKind(moment?["kind"]), Day(S(moment, "date")), I(moment, "years"))).ToList();
        return new SkillResultDto
        {
            State = people.Count == 0 ? SkillStates.Empty : SkillStates.Done, Subject = subject, Count = people.Count,
            People = people, Total = people.Count,
            Model = new JsonObject
            {
                ["from"] = DateOnly.Parse(Today(clock), CultureInfo.InvariantCulture).AddDays(-3).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                ["days_ahead"] = days,
                ["moments"] = new JsonArray(people.Take(MaxModelRows).Select(person => (JsonNode)new JsonObject
                {
                    ["employee_key"] = person.EmployeeKey, ["name"] = person.Name, ["job"] = person.JobTitle,
                    ["moment"] = person.Moment, ["date"] = person.Date, ["years"] = person.Years,
                }).ToArray()),
            },
        };
    }

    private static string? MomentKind(JsonNode? kind)
    {
        var value = kind is JsonValue v && v.TryGetValue<int>(out var number) ? number switch { 1 => "Joins", 2 => "Anniversary", 3 => "Back", _ => null } : kind?.ToString();
        return value switch { "Joins" => "joins", "Anniversary" => "anniversary", "Back" => "back", _ => null };
    }
}

public sealed class MyTeamSkill(FusionGateway gateway) : AssistantSkill
{
    public override string Name => "my_team";
    public override string Kind => "team";
    public override string Description => "The asker's own team as their manager: their direct reports today and anyone joining them soon. Only for people who manage someone.";

    public override async Task<SkillResultDto> RunAsync(JsonObject arguments, CancellationToken ct)
    {
        var response = await gateway.GetAsync("api/corehr/me/team", ct);
        if (response.Status != GatewayStatus.Ok) return SkillResultDto.Failed(response.Status);
        var data = response.Data!;
        var members = Items(data["members"]).Select(member => new PersonRow(S(member, "employeeKey")!, S(member, "employeeId"), S(member, "displayName") ?? "",
            S(member, "photoUrl"), S(member, "jobTitle"), null, "Report", S(member, "joinsOn") is not null ? "joins" : null, Day(S(member, "joinsOn")))).ToList();
        return new SkillResultDto
        {
            State = members.Count == 0 ? SkillStates.Empty : SkillStates.Done, Count = members.Count, People = members, Total = members.Count,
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
}

/// <summary>What people wrote in Core HR (B-504): About, change notes and request words, ranked by Core HR's own read rules.</summary>
public sealed class CoreHrSearchTextSkill(FusionGateway gateway) : SearchTextSkill(gateway)
{
    protected override string Endpoint => "api/corehr/search/text";

    protected override string Href(JsonNode? hit)
        => S(hit, "kind") is "about" or "change" && IsEmployeeKey(S(hit, "employeeKey"))
            ? $"/core/people/{Uri.EscapeDataString(S(hit, "employeeKey")!)}"
            : "/core/changes";
}
