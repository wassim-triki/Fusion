using EY.HRPlatform.CoreHR.Features.Security;
using System.Globalization;
using System.Text.Json;
using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Domain.Enums;
using EY.HRPlatform.CoreHR.Features.EmployeeFields;
using EY.HRPlatform.CoreHR.Features.Employees.Services;
using EY.HRPlatform.CoreHR.Features.OrgChart;
using EY.HRPlatform.CoreHR.Features.People.Changes;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Services;
using EY.HRPlatform.CoreHR.Infrastructure.Persistence;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.CoreHR.Features.Reports;

/// <summary>One tenant-filtered engine for Reports, export and the Core HR front page. Reach precedes every aggregation.</summary>
public sealed partial class ReportEngine(CoreHRDbContext db, ITenantSettingsReadService settings, IPerformanceFields? performance = null)
{
    public static readonly string[] Measures = ["headcount", "joiners-leavers", "turnover", "tenure", "open-roles"];
    /// <summary>Time here in bands: under 1 year, 1 to 2, 2 to 5, 5 to 8, 8 or more.</summary>
    public static readonly decimal[] TenureBands = [1, 2, 5, 8];
    /// <summary>Groups smaller than this stay out of averages by group (one person's tenure is not a department's); Everyone counts them.</summary>
    public const int SmallGroup = 3;
    private static readonly ReportFieldDto[] BuiltIns = [new("name", "Name", "person"), new("unit", "Unit"), new("division", "Division"),
        new("job", "Job"), new("place", "Place"), new("manager", "Manager"), new("employment-type", "Employment type"),
        new("first-day", "First day", "date"), new("tenure", "Time with the company", "number"),
        new("event", "Joined or left"), new("on", "On", "date")];

    public static void Validate(ReportDefinition d)
    {
        if (!Measures.Contains(d.Measure) || d.Mode is not ("date" or "range") || d.Interval is not ("month" or "quarter" or "year")
            || d.From > d.To || d.From.Year < 1900 || d.To.Year > 2200 || d.To.DayNumber - d.From.DayNumber > 366 * 30
            || d.Filters is null || d.Fields is null || d.Filters.Count > 20 || d.Fields.Count > 30
            || d.Filters.Any(f => f.Values is null || f.Values.Count > 100 || f.Values.Any(v => v is null || v.Length > 500)))
            throw new ArgumentException("Choose a report and a date range of up to 30 years.");
        if (Periods(d).Count > 120) throw new ArgumentException("Choose an interval with at most 120 periods.");
    }

    public async Task<IReadOnlyList<ReportFieldDto>> FieldsAsync(ReportViewer viewer, CancellationToken ct)
    {
        if (!viewer.CanSee) throw new UnauthorizedAccessException();
        var policy = await settings.GetCurrentAsync(ct);
        var audience = viewer.Hr ? EmployeeReadAudience.HrAdmin : viewer.Partial
            ? EmployeeReadAudience.Manager : EmployeeReadAudience.Employee;
        var jobAudience = viewer.JobHr ? EmployeeReadAudience.HrAdmin : viewer.Partial
            ? EmployeeReadAudience.Manager : EmployeeReadAudience.Employee;
        var unitLevel = await CompanyUnitLevel.ReadAsync(db, ct);
        var built = BuiltIns.Where(f => f.Key switch
        {
            "job" => OrgChartQueryHandler.CanViewField(policy, "jobTitle", jobAudience),
            "place" => OrgChartQueryHandler.CanViewField(policy, "workLocation", jobAudience),
            "first-day" or "tenure" or "on" => OrgChartQueryHandler.CanViewField(policy, "hireDate", jobAudience),
            "employment-type" => OrgChartQueryHandler.CanViewField(policy, "employmentType", jobAudience),
            _ => true,
        }).Select(f => f.Key == "division" ? f with { Label = unitLevel } : f).ToList();
        var custom = await db.EmployeeFieldDefinitions.AsNoTracking().Where(f => f.IsActive && f.SourceKey == null && f.Type != EmployeeFieldType.Section).ToListAsync(ct);
        built.AddRange(custom.Where(f => EmployeeFieldService.CanSee(f, Guid.Empty, f.Area == EmployeeFieldArea.Job ? jobAudience : audience, null)).Select(f => new ReportFieldDto("field:" + f.Key, f.Label, f.Type == EmployeeFieldType.Date ? "date" : f.Type == EmployeeFieldType.Tags ? "tags" : "choice")));
        // Performance's columns exist only when Performance answers this viewer, named for the year they come from.
        if (performance is not null)
        {
            var years = await performance.ForAsync([], ct);
            if (years.RatingYear is { } ratingYear) built.Add(new("rating", $"Rating {ratingYear}"));
            if (years.ReviewYear is { } reviewYear) built.Add(new("review", $"Review {reviewYear}"));
        }
        return built;
    }

    /// <summary>Runs a report; Focus picks the period whose people come back (the last by default).</summary>
    public async Task<ReportRunDto> RunAsync(ReportDefinition d, ReportViewer viewer, CancellationToken ct, int? focus = null)
        => (await RunCoreAsync(d, viewer, ct, focus: focus)).Run;

    /// <summary>The front page's five questions, each over the last seven full years and this one, by the company's groups.</summary>
    public async Task<ReportAnswersDto> AnswersAsync(ReportViewer viewer, CancellationToken ct)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var from = new DateOnly(today.Year - 7, 1, 1);
        async Task<ReportRunDto> Answer(string measure, bool onDate = false) => (await RunAsync(
            new(measure, "division", onDate ? "date" : "range", onDate ? today : from, today, "year", [], []), viewer, ct)) with { People = [] };
        var tenure = (await FieldsAsync(viewer, ct)).Any(f => f.Key == "tenure");
        return new(await Answer("headcount"), await Answer("joiners-leavers"), await Answer("turnover"),
            tenure ? await Answer("tenure", onDate: true) : null, await Answer("open-roles", onDate: true));
    }

    public const int OptionLimit = 50;

    /// <summary>
    /// A filter's choices, searched here rather than sent whole with every run (B-255): the same dates and reach
    /// as the run, so a menu never offers a value the viewer's report could not contain.
    /// </summary>
    public async Task<ReportOptionsDto> OptionsAsync(ReportOptionsRequest request, ReportViewer viewer, CancellationToken ct)
    {
        if (request.Definition is null || string.IsNullOrEmpty(request.Field) || request.Search?.Length > 100)
            throw new ArgumentException("Choose a field to search.");
        var (_, options) = await RunCoreAsync(request.Definition, viewer, ct, optionsField: request.Field);
        var term = request.Search?.Trim() ?? "";
        var matches = options!.Where(o => o.Label.Contains(term, StringComparison.CurrentCultureIgnoreCase)).ToList();
        return new(matches.Take(OptionLimit).ToList(), matches.Count);
    }

    private async Task<(ReportRunDto Run, IReadOnlyList<ReportOptionDto>? Options)> RunCoreAsync(ReportDefinition d, ReportViewer viewer,
        CancellationToken ct, FrontPageProjection? frontPage = null, string? optionsField = null, int? focus = null)
    {
        if (!viewer.CanSee) throw new UnauthorizedAccessException();
        if (frontPage is null) Validate(d);
        if (d.Measure == "open-roles")
        {
            var today = DateOnly.FromDateTime(DateTime.UtcNow);
            d = d with { Mode = "date", From = today, To = today };
        }
        var fields = await FieldsAsync(viewer, ct);
        if (frontPage is not null) d = d with { Fields = fields.Where(f => !f.Key.StartsWith("field:", StringComparison.Ordinal)).Select(f => f.Key).ToList() };
        var allowed = fields.Select(f => f.Key).ToHashSet();
        // Refuse hidden fields even in filters: aggregates must not become a visibility oracle.
        if (!allowed.Contains(d.GroupBy) || d.Fields.Any(f => !allowed.Contains(f)) || d.Filters.Any(f => !allowed.Contains(f.Field))
            || d.Measure == "tenure" && !allowed.Contains("tenure") || optionsField is not null && !allowed.Contains(optionsField))
            throw new UnauthorizedAccessException("A field is not visible to this viewer.");

        var kinds = fields.ToDictionary(f => f.Key, f => f.Kind);
        foreach (var filter in d.Filters.Where(f => f.From is not null || f.To is not null))
        {
            var kind = kinds[filter.Field];
            if (filter.Values.Count != 0 || kind is not ("date" or "number")) throw new ArgumentException("Invalid filter range.");
            bool Valid(string? value) => value is null || (kind == "date"
                ? DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _)
                : decimal.TryParse(value, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out _));
            if (!Valid(filter.From) || !Valid(filter.To)) throw new ArgumentException("Invalid filter range.");
            if (filter.From is not null && filter.To is not null &&
                (kind == "date" ? string.CompareOrdinal(filter.From, filter.To) > 0 :
                    decimal.Parse(filter.From, CultureInfo.InvariantCulture) > decimal.Parse(filter.To, CultureInfo.InvariantCulture)))
                throw new ArgumentException("Invalid filter range.");
        }

        HashSet<Guid>? branch = viewer.Partial
            ? await ViewerReach.PeopleAsync(db, viewer.EmployeeId!.Value, viewer.Scope!, ct) : null;
        var peopleQuery = db.Employees.AsNoTracking();
        if (branch is not null) peopleQuery = peopleQuery.Where(p => branch.Contains(p.Id));
        var people = await peopleQuery.ToDictionaryAsync(p => p.Id, ct);
        var ids = people.Keys.ToList();
        var personKeys = people.Values.Select(p => p.StableEmployeeKey).ToHashSet();
        var employments = await db.Employments.AsNoTracking().Where(e => ids.Contains(e.EmployeeId)).ToListAsync(ct);
        var assignments = await db.WorkAssignments.AsNoTracking().Where(a => ids.Contains(a.EmployeeId) && a.IsPrimary).ToListAsync(ct);
        var managerLines = await db.ManagerRelationships.AsNoTracking()
            .Where(r => ids.Contains(r.SubjectEmployeeId) && r.Type == ReportingRelationshipType.PrimaryManager).ToListAsync(ct);
        var custom = await db.EmployeeFieldDefinitions.AsNoTracking().Where(f => f.IsActive && f.SourceKey == null).ToDictionaryAsync(f => f.Id, ct);
        var customValues = await db.EmployeeFieldValues.AsNoTracking().Where(v => ids.Contains(v.EmployeeId)).ToListAsync(ct);
        var values = customValues.Where(v => custom.ContainsKey(v.FieldId) && allowed.Contains("field:" + custom[v.FieldId].Key))
            .ToDictionary(v => (v.EmployeeId, "field:" + custom[v.FieldId].Key), v => Value(v.ValueJson));
        var tagFields = custom.Values.Where(f => f.Type == EmployeeFieldType.Tags).Select(f => "field:" + f.Key).ToHashSet();
        // Asked of Performance only when the report uses its columns, for exactly the people this viewer reaches.
        var performanceKeys = new[] { "rating", "review" };
        var usesPerformance = performance is not null && (d.Fields.Concat(d.Filters.Select(f => f.Field)).Append(d.GroupBy).Append(optionsField ?? "").Any(performanceKeys.Contains));
        var performanceValues = usesPerformance ? await performance!.ForAsync(ids, ct) : PerformanceFieldValues.None;
        IEnumerable<string> CellValues(string key, string? value)
        {
            if (string.IsNullOrEmpty(value)) return [];
            if (!tagFields.Contains(key)) return [value];
            using var document = JsonDocument.Parse(value);
            return document.RootElement.ValueKind == JsonValueKind.Array
                ? document.RootElement.EnumerateArray().Where(item => item.ValueKind == JsonValueKind.String)
                    .Select(item => item.GetString() ?? "").Where(item => item.Length > 0).ToList()
                : [];
        }
        bool Matches(ReportFilter filter, Dictionary<string, string?> cells, string? personKey = null)
        {
            if (filter.From is null && filter.To is null)
            {
                if (filter.Values.Count == 0) return true;
                if (filter.Field == "name" && personKey is not null)
                    return filter.Values.Contains(personKey) || filter.Values.Any(value =>
                        !personKeys.Contains(value) && value == cells.GetValueOrDefault("name"));
                return CellValues(filter.Field, cells.GetValueOrDefault(filter.Field)).Any(filter.Values.Contains);
            }
            var value = cells.GetValueOrDefault(filter.Field);
            if (value is null) return false;
            if (kinds[filter.Field] == "date")
                return DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _) &&
                    (filter.From is null || string.CompareOrdinal(value, filter.From) >= 0) &&
                    (filter.To is null || string.CompareOrdinal(value, filter.To) <= 0);
            return decimal.TryParse(value, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var number) &&
                (filter.From is null || number >= decimal.Parse(filter.From, CultureInfo.InvariantCulture)) &&
                (filter.To is null || number <= decimal.Parse(filter.To, CultureInfo.InvariantCulture));
        }
        var unitStates = await OrgChartQueryHandler.LoadUnitStatesAsync(db, d.From.AddDays(-1), ct);
        var periods = frontPage is null ? Periods(d) : await frontPage.InitializeAsync(db, people, employments, assignments, fields, ct);
        var series = new Dictionary<string, decimal?[]>();
        var totals = new decimal?[periods.Count];
        var details = new List<ReportPersonDto>();
        var personOptions = new Dictionary<string, ReportOptionDto>();
        var selectedPeople = d.Filters.Where(f => f.Field == "name").SelectMany(f => f.Values).ToHashSet();
        if (d.Measure != "open-roles")
            foreach (var person in people.Values.Where(p => selectedPeople.Contains(p.StableEmployeeKey)))
                personOptions[person.StableEmployeeKey] = new(person.StableEmployeeKey, person.DisplayName);
        // Choices are gathered before filters apply, so they survive a filtered-empty result; only the asked field's.
        var peopleField = optionsField == "name" && d.Measure != "open-roles";
        var optionValues = new HashSet<string>();
        void CollectOptions(Dictionary<string, string?> cells)
        {
            if (optionsField is null || peopleField) return;
            foreach (var option in CellValues(optionsField, cells.GetValueOrDefault(optionsField)).Where(option => option.Length <= 500))
                optionValues.Add(option);
        }
        var openRoles = await db.OpenRoles.AsNoTracking().Where(r => r.Status == OpenRoleStatus.Open
            && (branch == null || branch.Contains(r.ManagerEmployeeId) || r.ManagerEmployeeId == viewer.EmployeeId)).ToListAsync(ct);
        var managerIds = managerLines.Select(r => r.ManagerEmployeeId).Concat(openRoles.Select(r => r.ManagerEmployeeId)).Distinct().ToList();
        var managerNames = (await db.Employees.AsNoTracking().Where(e => managerIds.Contains(e.Id)).ToListAsync(ct)).ToDictionary(e => e.Id, e => e.DisplayName);
        var focusIndex = Math.Clamp(focus ?? periods.Count - 1, 0, Math.Max(0, periods.Count - 1));
        int[]? bands = d.Measure == "tenure" ? new int[TenureBands.Length + 1] : null;
        var small = new HashSet<string>();
        var roleRows = new List<ReportOpenRoleDto>();

        for (var index = 0; index < periods.Count; index++)
        {
            var period = periods[index];
            var from = At(period.From);
            var at = At(period.To);
            var next = at.AddDays(1);
            var units = OrgChartQueryHandler.UnitsAsOf(unitStates, period.To);
            var rows = new List<(string Group, string Event, Guid Person, Dictionary<string, string?> Cells, decimal Value)>();
            foreach (var person in people.Values)
            {
                var spans = employments.Where(e => e.EmployeeId == person.Id).OrderByDescending(e => e.EffectiveFrom).ToList();
                Employment? On(DateTime day) => spans.FirstOrDefault(e => e.EffectiveFrom <= day && (e.EffectiveTo == null || day < e.EffectiveTo));
                var active = On(at);
                var starts = spans.Where(e => e.EffectiveFrom >= from && e.EffectiveFrom < next && On(e.EffectiveFrom.AddDays(-1)) is null).ToList();
                // A consecutive renewal is continuous employment, not a departure and another join.
                var ends = spans.Where(e => e.EffectiveTo > from && e.EffectiveTo <= next && On(e.EffectiveTo.Value) is null).ToList();
                var events = new List<(Employment Employment, DateTime Day, string Kind)>();
                if (d.Measure == "joiners-leavers")
                {
                    events.AddRange(starts.Select(e => (e, e.EffectiveFrom, "joiners")));
                    events.AddRange(ends.Select(e => (e, e.EffectiveTo!.Value.AddDays(-1), "leavers")));
                }
                else if (d.Measure == "turnover")
                {
                    if (On(from.AddDays(-1)) is { } opening) events.Add((opening, from.AddDays(-1), "opening"));
                    if (active is not null) events.Add((active, at, "closing"));
                    events.AddRange(ends.Select(e => (e, e.EffectiveTo!.Value.AddDays(-1), "exit")));
                }
                else if (active is not null && d.Measure != "open-roles") events.Add((active, at, ""));
                foreach (var (employment, day, kind) in events)
                {
                    var assignment = assignments.Where(a => a.EmployeeId == person.Id && a.EffectiveFrom <= day && (a.EffectiveTo == null || day < a.EffectiveTo))
                        .OrderByDescending(a => a.EffectiveFrom).FirstOrDefault();
                    var datedUnits = OrgChartQueryHandler.UnitsAsOf(unitStates, DateOnly.FromDateTime(day));
                    var unit = assignment is null ? null : datedUnits.GetValueOrDefault(assignment.OrgUnitId);
                    var line = managerLines.Where(r => r.SubjectEmployeeId == person.Id && r.EffectiveFrom <= day && (r.EffectiveTo == null || day < r.EffectiveTo))
                        .OrderByDescending(r => r.EffectiveFrom).FirstOrDefault();
                    var cells = new Dictionary<string, string?>
                    {
                        ["name"] = person.DisplayName, ["unit"] = unit?.Name, ["division"] = unit?.DivisionName ?? unit?.Name,
                        ["job"] = assignment?.JobTitle, ["place"] = assignment?.WorkLocation,
                        ["manager"] = line is null ? null : managerNames.GetValueOrDefault(line.ManagerEmployeeId),
                        ["employment-type"] = employment.EmploymentType,
                        ["first-day"] = employment.EffectiveFrom.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                        ["tenure"] = Math.Max(0, (day - employment.EffectiveFrom).TotalDays / 365.25).ToString("0.0", CultureInfo.InvariantCulture),
                        ["event"] = kind switch { "joiners" => "joined", "leavers" or "exit" => "left", _ => null },
                        ["on"] = kind is "joiners" or "leavers" or "exit" ? day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) : null,
                    };
                    foreach (var key in allowed.Where(k => k.StartsWith("field:", StringComparison.Ordinal))) cells[key] = values.GetValueOrDefault((person.Id, key));
                    if (performanceValues.People.TryGetValue(person.Id, out var performed))
                    {
                        if (allowed.Contains("rating")) cells["rating"] = performed.Rating;
                        if (allowed.Contains("review")) cells["review"] = performed.Review;
                    }
                    CollectOptions(cells);
                    if (peopleField || selectedPeople.Contains(person.StableEmployeeKey))
                        personOptions[person.StableEmployeeKey] = new(person.StableEmployeeKey, person.DisplayName, allowed.Contains("job") ? assignment?.JobTitle : null);
                    if (d.Filters.Any(f => !Matches(f, cells, person.StableEmployeeKey))) continue;
                    rows.Add((cells.GetValueOrDefault(d.GroupBy) ?? "", kind, person.Id, cells,
                        d.Measure == "tenure" ? decimal.Parse(cells["tenure"]!, CultureInfo.InvariantCulture) : 1));
                }
            }

            if (d.Measure == "open-roles" && period.To >= DateOnly.FromDateTime(DateTime.UtcNow))
                foreach (var role in openRoles)
                {
                    var unit = units.GetValueOrDefault(role.OrgUnitId);
                    var cells = new Dictionary<string, string?> { ["name"] = role.JobTitle, ["job"] = role.JobTitle, ["place"] = role.PlaceName,
                        ["unit"] = unit?.Name, ["division"] = unit?.DivisionName ?? unit?.Name, ["manager"] = managerNames.GetValueOrDefault(role.ManagerEmployeeId) };
                    CollectOptions(cells);
                    if (d.Filters.Any(f => !Matches(f, cells))) continue;
                    rows.Add((cells.GetValueOrDefault(d.GroupBy) ?? "", "", Guid.Empty, cells, 1));
                    if (index == focusIndex)
                        roleRows.Add(new(role.Id, allowed.Contains("job") ? role.JobTitle : null, cells["division"], allowed.Contains("place") ? role.PlaceName : null,
                            people.GetValueOrDefault(role.ManagerEmployeeId)?.StableEmployeeKey, cells["manager"], role.TargetStartDate));
                }

            decimal? Metric(IEnumerable<(string Group, string Event, Guid Person, Dictionary<string, string?> Cells, decimal Value)> source)
            {
                var list = source.ToList();
                if (d.Measure == "tenure") return list.Count == 0 ? 0 : decimal.Round(list.Average(r => r.Value), 1);
                if (d.Measure == "turnover")
                {
                    var opening = list.Count(r => r.Event == "opening");
                    var closing = list.Count(r => r.Event == "closing");
                    var leavers = list.Count(r => r.Event == "exit");
                    return opening + closing == 0 ? null : decimal.Round(leavers * 200m / (opening + closing), 1);
                }
                return list.Sum(r => r.Value);
            }

            bool Small(IEnumerable<(string Group, string Event, Guid Person, Dictionary<string, string?> Cells, decimal Value)> group) => d.Measure switch
            {
                "tenure" => group.Select(r => r.Person).Distinct().Count() < SmallGroup,
                "turnover" => group.Count(r => r.Event is "opening" or "closing") < SmallGroup * 2,
                _ => false,
            };
            foreach (var group in rows.GroupBy(r => (r.Group, Event: d.Measure == "joiners-leavers" ? r.Event : "")))
            {
                var key = group.Key.Group + (group.Key.Event.Length > 0 ? " · " + group.Key.Event : "");
                if (!series.TryGetValue(key, out var numbers)) series[key] = numbers = d.Measure == "turnover" ? new decimal?[periods.Count] : Enumerable.Repeat<decimal?>(0m, periods.Count).ToArray();
                var tooSmall = Small(group);
                numbers[index] = tooSmall ? null : Metric(group);
                if (tooSmall && index == focusIndex) small.Add(key);
            }
            totals[index] = Metric(rows);
            frontPage?.Capture(period.To, rows.Where(r => r.Person != Guid.Empty).DistinctBy(r => r.Person).Select(r => new ReportPersonDto(
                people[r.Person].StableEmployeeKey, d.Fields.Distinct().ToDictionary(f => f, f => r.Cells.GetValueOrDefault(f)))).ToList());
            if (index == focusIndex)
            {
                // Flows list each joining and leaving; turnover lists who left; the others who was here.
                var listed = rows.Where(r => r.Person != Guid.Empty && (d.Measure != "turnover" || r.Event == "exit"));
                details.AddRange((d.Measure is "joiners-leavers" or "turnover" ? listed.DistinctBy(r => (r.Person, r.Event)) : listed.DistinctBy(r => r.Person))
                    .Select(r => new ReportPersonDto(people[r.Person].StableEmployeeKey, d.Fields.Distinct().ToDictionary(f => f, f => r.Cells.GetValueOrDefault(f)))));
                if (bands is not null)
                    foreach (var row in rows.DistinctBy(r => r.Person))
                        bands[TenureBands.Count(edge => row.Value >= edge)]++;
            }
        }
        var byName = personOptions.Values.OrderBy(option => option.Label).ThenBy(option => option.Value);
        var run = new ReportRunDto(periods, series.OrderBy(pair => pair.Key).Select(pair => new ReportSeriesDto(pair.Key, pair.Key, pair.Value, pair.Value[^1] - pair.Value[0])).ToList(),
            totals, fields.Where(f => d.Fields.Contains(f.Key)).ToList(), details, d.Measure == "tenure" ? "years" : d.Measure == "turnover" ? "percent" : "people",
            byName.Where(option => selectedPeople.Contains(option.Value)).ToList(), focusIndex, bands,
            d.Measure == "open-roles" ? roleRows.OrderBy(r => r.Place).ThenBy(r => r.From).ToList() : null, small.Order().ToList());
        IReadOnlyList<ReportOptionDto>? options = optionsField is null ? null : peopleField ? byName.ToList()
            : optionValues.Order().Select(value => new ReportOptionDto(value, value)).ToList();
        return (run, options);
    }

    public static List<ReportPeriodDto> Periods(ReportDefinition d)
    {
        if (d.Mode == "date") return [new(d.To, d.To)];
        var periods = new List<ReportPeriodDto>();
        var from = d.From;
        DateOnly Boundary(DateOnly day) => d.Interval switch
        {
            "year" => new DateOnly(day.Year, 12, 31),
            "quarter" => new DateOnly(day.Year, ((day.Month - 1) / 3 + 1) * 3, 1).AddMonths(1).AddDays(-1),
            _ => new DateOnly(day.Year, day.Month, 1).AddMonths(1).AddDays(-1),
        };
        while (from <= d.To && periods.Count <= 120)
        {
            var boundary = Boundary(from);
            var end = boundary < d.To ? boundary : d.To;
            periods.Add(new(from, end));
            from = end.AddDays(1);
        }
        // A rate over part of a year reads as a fall: turnover keeps whole periods only.
        if (d.Measure == "turnover" && periods.Count > 1 && periods[^1].To < Boundary(periods[^1].From)) periods.RemoveAt(periods.Count - 1);
        return periods;
    }

    private static DateTime At(DateOnly date) => date.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
    private static string Value(string json)
    {
        using var document = JsonDocument.Parse(json);
        return document.RootElement.ValueKind == JsonValueKind.String ? document.RootElement.GetString() ?? "" : document.RootElement.ToString();
    }
}
