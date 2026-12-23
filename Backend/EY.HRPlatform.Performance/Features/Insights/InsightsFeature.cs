using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Common;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Domain.Plans;
using EY.HRPlatform.Performance.Domain.Progress;
using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Features.Cycles;
using EY.HRPlatform.Performance.Features.Failures;
using EY.HRPlatform.Performance.Features.Progress;
using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.SharedKernel.CQRS;
using EY.HRPlatform.SharedKernel.Results;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Features.Insights;

/// <summary>Insights › Performance for a year (the latest started one when none is named), scoped to a unit and below.</summary>
public sealed record GetInsightsQuery(Guid? CycleId, Guid? UnitId) : IQuery<Result<InsightsDto>>
{
    /// <summary>A manager whose people (everyone under them in the year) the figures cover (B-448).</summary>
    public Guid? LineOf { get; init; }
}

/// <summary>The people behind one Insights figure, paged. Department and Bucket narrow a by-department or by-tenure figure.</summary>
public sealed record GetInsightsPeopleQuery(Guid? CycleId, string Metric, Guid? UnitId, Guid? DepartmentId, Guid? ManagerId, int? Level,
    string? Bucket, int Page, int PageSize) : IQuery<Result<InsightsPeoplePageDto>>
{
    /// <summary>The same manager's-people scope the figure was read under.</summary>
    public Guid? LineOf { get; init; }
}

/// <summary>
/// The facts Insights counts for one year, read inside the tenant filter by a caller the controller has checked
/// administers years: the frozen population, approved plans and their goals, every check-in (so any past day can be
/// replayed), the latest launched round's reviews, and the goals carried into a later year.
/// </summary>
internal static class InsightsData
{
    public const int RecentDays = 30;

    public sealed record Goal(Guid Id, Guid OwnerId, string Title, bool Supporting, ObjectiveStatus? Status,
        DateTime? LastCheckInAt, decimal Grade, decimal Progress, bool Carried);

    public sealed record CheckIn(Guid ObjectiveId, ObjectiveStatus? Status, DateTime RecordedAt);

    public sealed record Review(Guid Id, Guid ReviewerId, string ReviewerName, DateTime? ManagerSubmittedAt, int? FinalRating, bool Released)
    {
        /// <summary>The manager's own rating and whether calibration moved it, for how many changed and which way.</summary>
        public int? ManagerRating { get; init; }
        public bool CalibrationChanged { get; init; }
        /// <summary>HR looked at the rating in calibration and left it as it was.</summary>
        public bool CalibrationKept { get; init; }
        public DateTime? FinalizedAt { get; init; }
        public DateTime? AcknowledgedAt { get; init; }
    }

    public sealed record Person(Guid EmployeeId, string Name, string? JobTitle, Guid? UnitId, string UnitName, Guid? ManagerId, string? ManagerName,
        Guid? PlanId, DateTime? ApprovedAt, IReadOnlyList<Goal> Goals, Review? Review)
    {
        public bool Approved => ApprovedAt is not null;
    }

    public sealed record Year(PerformanceCycle Cycle, IReadOnlyList<Person> People, ILookup<Guid, CheckIn> CheckIns, ReviewRound? Round,
        IReadOnlyList<RatingScaleLevel> Scale, bool Ended)
    {
        public IEnumerable<Goal> Goals => People.SelectMany(p => p.Goals);

        /// <summary>Each goal's progress replayed from its updates; set by <see cref="LoadAsync"/>.</summary>
        public IReadOnlyDictionary<Guid, Func<DateTime, decimal>> Replays { get; init; } = new Dictionary<Guid, Func<DateTime, decimal>>();
    }

    /// <summary>A goal's progress on a day, capped at 100: its updates replayed up to then; today and after, its progress now.</summary>
    public static decimal ProgressOn(Year year, Goal goal, DateTime at, DateTime now)
        => Math.Min(100m, at >= now || !year.Replays.TryGetValue(goal.Id, out var replay) ? goal.Progress : replay(at));

    /// <summary>The year named, else the latest that has started; never a draft.</summary>
    public static async Task<PerformanceCycle?> PickAsync(PerformanceDbContext db, Guid? cycleId, CancellationToken token)
    {
        var started = db.Cycles.AsNoTracking().Where(c => c.State != CycleLifecycleState.Draft);
        if (cycleId is Guid id) return await started.FirstOrDefaultAsync(c => c.Id == id, token);
        var today = PerformanceClock.Today;
        return await started.Where(c => c.StartDate <= today).OrderByDescending(c => c.StartDate).FirstOrDefaultAsync(token)
            ?? await started.OrderBy(c => c.StartDate).FirstOrDefaultAsync(token);
    }

    public static async Task<Year> LoadAsync(PerformanceDbContext db, PerformanceCycle cycle, CancellationToken token)
    {
        var cycleId = cycle.Id;
        var participants = await db.Participants.AsNoTracking().Where(p => p.CycleId == cycleId)
            .Select(p => new { p.EmployeeId, p.DisplayName, p.JobTitle, p.OrgUnitId, p.OrgUnitName, p.ManagerEmployeeId, p.ManagerDisplayName })
            .ToListAsync(token);
        var plans = (await db.EmployeePlans.AsNoTracking().Where(p => p.CycleId == cycleId)
                .Select(p => new { p.Id, p.EmployeeId, p.State, p.ApprovedAt }).ToListAsync(token))
            .GroupBy(p => p.EmployeeId).ToDictionary(g => g.Key, g => g.First());

        var objectives = await db.Objectives.AsNoTracking()
            .Where(o => o.CycleId == cycleId && o.State != ObjectiveLifecycleState.Archived).ToListAsync(token);
        var byId = objectives.ToDictionary(o => o.Id);
        bool Supporting(Objective objective)
        {
            var seen = new HashSet<Guid>();
            var current = objective;
            while (current.ParentObjectiveId is Guid parentId && seen.Add(parentId) && byId.TryGetValue(parentId, out var parent))
            {
                if (parent.OwnershipScope == ObjectiveOwnershipScope.Company) return true;
                current = parent;
            }
            return false;
        }
        var ids = objectives.Select(o => o.Id).ToList();
        var carried = (await db.Objectives.AsNoTracking()
                .Where(o => o.CycleId != cycleId && o.CarriedFromObjectiveId != null)
                .Select(o => o.CarriedFromObjectiveId!.Value).ToListAsync(token))
            .Where(ids.Contains).ToHashSet();

        var approvedPlans = plans.Values.Where(p => p.State == PlanLifecycleState.Approved).Select(p => p.Id).ToHashSet();
        var goalsByPlan = objectives.Where(o => o.EmployeePlanId is Guid plan && approvedPlans.Contains(plan))
            .GroupBy(o => o.EmployeePlanId!.Value)
            .ToDictionary(g => g.Key, g => g.Select(o => new Goal(o.Id, o.AccountablePersonId, o.Title, Supporting(o), o.CurrentStatus,
                o.LastCheckInAt, GoalGrades.Of(o), o.HasProgress ? o.DerivedProgress : 0m, carried.Contains(o.Id))).ToList());

        var checkIns = (await db.ProgressUpdates.AsNoTracking().Where(u => u.CycleId == cycleId)
                .Select(u => new CheckIn(u.ObjectiveId, u.Status, u.RecordedAt)).ToListAsync(token))
            .ToLookup(c => c.ObjectiveId);

        // Progress events, to replay each goal's progress on any past day: the latest percentage or actual, or the
        // milestones ticked so far (the change rows sit under updates of this year, inside the tenant filter).
        var events = (await db.ProgressUpdates.AsNoTracking().Where(u => u.CycleId == cycleId && u.Kind != ProgressEventKind.StatusOnly)
                .Select(u => new { u.Id, u.ObjectiveId, u.Kind, u.Value, u.RecordedAt }).ToListAsync(token))
            .ToLookup(u => u.ObjectiveId);
        var ticks = (await db.ProgressMilestoneChanges.AsNoTracking()
                .Where(c => db.ProgressUpdates.Any(u => u.Id == c.ProgressUpdateId && u.CycleId == cycleId))
                .Select(c => new { c.ProgressUpdateId, c.MilestoneId, c.Completed }).ToListAsync(token))
            .ToLookup(c => c.ProgressUpdateId);
        Func<DateTime, decimal> Replay(Objective objective) => at =>
        {
            var measurement = objective.Measurement;
            if (measurement is null) return 0m;
            var until = events[objective.Id].Where(e => e.RecordedAt <= at).OrderBy(e => e.RecordedAt).ToList();
            if (measurement.Method == MeasurementMethod.WeightedMilestones)
            {
                var done = new Dictionary<Guid, bool>();
                foreach (var change in until.SelectMany(e => ticks[e.Id])) done[change.MilestoneId] = change.Completed;
                return measurement.Milestones.Where(m => done.GetValueOrDefault(m.Id)).Sum(m => m.Weight);
            }
            var latest = until.LastOrDefault(e => e.Value is not null && e.Kind is ProgressEventKind.PercentageSet or ProgressEventKind.NumericActual);
            return latest is null ? 0m : measurement.DerivedProgress(
                latest.Kind == ProgressEventKind.PercentageSet ? latest.Value : null, latest.Kind == ProgressEventKind.NumericActual ? latest.Value : null);
        };
        var replays = objectives.Where(o => o.EmployeePlanId is Guid plan && approvedPlans.Contains(plan)).ToDictionary(o => o.Id, Replay);

        var round = await db.ReviewRounds.AsNoTracking().Where(r => r.CycleId == cycleId && r.LaunchedAt != null)
            .OrderByDescending(r => r.LaunchedAt).FirstOrDefaultAsync(token);
        var reviews = new Dictionary<Guid, Review>();
        IReadOnlyList<RatingScaleLevel> scale = [];
        if (round is not null)
        {
            var rows = await db.PerformanceReviews.AsNoTracking()
                .Where(r => r.ReviewRoundId == round.Id && r.State != PerformanceReviewState.Closed)
                .Select(r => new
                {
                    r.Id, r.SubjectEmployeeId, r.ReviewerEmployeeId, r.ReviewerDisplayName, r.State,
                    r.ManagerAssessment.SubmittedAt, r.FinalRating, r.RatingScaleSnapshotJson,
                    ManagerRating = r.ManagerAssessment.OverallRating, r.CalibrationChangedRating, r.FinalizedAt, r.AcknowledgedAt,
                })
                .ToListAsync(token);
            var kept = (await (from subject in db.CalibrationSubjects.AsNoTracking()
                               join session in db.CalibrationSessions.AsNoTracking() on subject.SessionId equals session.Id
                               where session.ReviewRoundId == round.Id && subject.DecidedAt != null && subject.CalibratedRating == null
                               select subject.ReviewId).ToListAsync(token)).ToHashSet();
            foreach (var r in rows)
                reviews[r.SubjectEmployeeId] = new Review(r.Id, r.ReviewerEmployeeId, r.ReviewerDisplayName, r.SubmittedAt, r.FinalRating,
                    r.State == PerformanceReviewState.Finalized)
                {
                    ManagerRating = r.ManagerRating, CalibrationChanged = r.CalibrationChangedRating, CalibrationKept = kept.Contains(r.Id), FinalizedAt = r.FinalizedAt, AcknowledgedAt = r.AcknowledgedAt,
                };
            scale = rows.Select(r => r.RatingScaleSnapshotJson).FirstOrDefault() is string json
                ? JsonSerializer.Deserialize<RatingScaleLevel[]>(json) ?? []
                : [];
        }

        var people = participants.Select(p =>
        {
            var plan = plans.GetValueOrDefault(p.EmployeeId);
            var approved = plan is not null && plan.State == PlanLifecycleState.Approved;
            return new Person(p.EmployeeId, p.DisplayName, p.JobTitle, p.OrgUnitId, p.OrgUnitName ?? "No unit", p.ManagerEmployeeId,
                p.ManagerDisplayName, plan?.Id, approved ? plan!.ApprovedAt ?? DateTime.MinValue : null,
                approved ? goalsByPlan.GetValueOrDefault(plan!.Id) ?? [] : [], reviews.GetValueOrDefault(p.EmployeeId));
        }).ToList();

        var ended = cycle.State == CycleLifecycleState.Closed || reviews.Values.Any(r => r.Released);
        return new Year(cycle, people, checkIns, round, scale, ended) { Replays = replays };
    }

    /// <summary>The unit structure the filter and the departments read: names, depth, and the department each unit sits in.</summary>
    public sealed class Units(Dictionary<Guid, string> names, Dictionary<Guid, IReadOnlyList<Guid>> ancestors, Dictionary<Guid, Guid?> parents)
    {
        /// <summary>Every unit known, with the unit right above it (null at the top, or while Core HR is down).</summary>
        public IEnumerable<(Guid Id, string Name, Guid? ParentId)> All => names.Select(n => (n.Key, n.Value, parents.GetValueOrDefault(n.Key)));

        public int Depth(Guid unit) => ancestors.GetValueOrDefault(unit)?.Count ?? 0;
        public string Name(Guid unit) => names.GetValueOrDefault(unit) ?? "Unit";

        /// <summary>Departments sit at the top, or one level below when the company is one unit at the top.</summary>
        private int DepartmentDepth => names.Keys.Count(u => Depth(u) == 0) == 1 ? 1 : 0;

        /// <summary>The department that holds this unit; the unit itself at or above the departments' level.</summary>
        public Guid Department(Guid unit)
        {
            var level = DepartmentDepth;
            if (Depth(unit) <= level) return unit;
            var found = ancestors[unit].FirstOrDefault(a => Depth(a) == level);
            return found != Guid.Empty ? found : unit;
        }

        public bool Within(Guid unit, Guid filter) => unit == filter || (ancestors.GetValueOrDefault(unit)?.Contains(filter) ?? false);

        public IReadOnlyList<InsightsUnitOptionDto> Options => names
            .Select(n => new InsightsUnitOptionDto(n.Key, n.Value, Depth(n.Key))).OrderBy(o => o.Depth).ThenBy(o => o.Name).ToList();
    }

    public static Task<Units> UnitsAsync(ICoreWorkforceClient workforce, IEnumerable<Person> people, CancellationToken token)
        => UnitsAsync(workforce, people.Select(p => (p.UnitId, (string?)p.UnitName)), token);

    /// <summary>The units people sit in, with the ones above them; each unit stands alone when Core HR is down.</summary>
    public static async Task<Units> UnitsAsync(ICoreWorkforceClient workforce, IEnumerable<(Guid? UnitId, string? UnitName)> people, CancellationToken token)
    {
        var list = people.ToList();
        var populationUnits = list.Where(p => p.UnitId is not null).Select(p => p.UnitId!.Value).Distinct().ToList();
        IReadOnlyList<WorkforceOrgUnitContext> contexts = [];
        try
        {
            if (populationUnits.Count > 0)
            {
                contexts = await workforce.ResolveOrgUnitsAsync(PerformanceClock.UtcNow, populationUnits, token);
                var above = contexts.SelectMany(c => c.AncestorOrgUnitIds).Distinct().Except(populationUnits).ToList();
                if (above.Count > 0) contexts = [.. contexts, .. await workforce.ResolveOrgUnitsAsync(PerformanceClock.UtcNow, above, token)];
            }
        }
        catch (HttpRequestException)
        {
            // Core HR down: each unit stands alone, named from the population.
            contexts = [];
        }
        var names = list.Where(p => p.UnitId is not null).GroupBy(p => p.UnitId!.Value).ToDictionary(g => g.Key, g => g.First().UnitName ?? "Unit");
        foreach (var context in contexts) names[context.OrgUnitId] = context.Name;
        var ancestors = contexts.GroupBy(c => c.OrgUnitId).ToDictionary(g => g.Key, g => g.First().AncestorOrgUnitIds);
        var parents = contexts.GroupBy(c => c.OrgUnitId).ToDictionary(g => g.Key, g => g.First().ParentOrgUnitId);
        return new Units(names, ancestors, parents);
    }

    public static bool InScope(Person person, Units units, Guid? filter)
        => filter is not Guid unit || (person.UnitId is Guid own && units.Within(own, unit));

    /// <summary>Whether someone is in a manager's line in the year: their manager, or their manager's, … is that manager.</summary>
    public static bool InLine(Person person, IReadOnlyDictionary<Guid, Person> byId, Guid? lineOf)
    {
        if (lineOf is not Guid top) return true;
        var seen = new HashSet<Guid>();
        for (var manager = person.ManagerId; manager is Guid id && seen.Add(id); manager = byId.GetValueOrDefault(id)?.ManagerId)
            if (id == top) return true;
        return false;
    }

    /// <summary>The year's managers with how many people are under each, most first: the scope's choices (B-448).</summary>
    public static IReadOnlyList<InsightsManagerOptionDto> Managers(IReadOnlyList<Person> people)
    {
        // Managers come from the people's lines: someone leading people needn't be in the year themselves.
        var byId = people.ToDictionary(p => p.EmployeeId);
        return people.Where(p => p.ManagerId is not null).GroupBy(p => p.ManagerId!.Value)
            .Select(g => new InsightsManagerOptionDto(g.Key, byId.GetValueOrDefault(g.Key)?.Name ?? g.First().ManagerName ?? "A manager",
                people.Count(p => InLine(p, byId, g.Key))))
            .OrderByDescending(m => m.People).ThenBy(m => m.Name, StringComparer.Ordinal).ToList();
    }

    /// <summary>A goal's state on a day: its latest check-in by then; today and after, its state now.</summary>
    public static ObjectiveStatus? StatusOn(Year year, Goal goal, DateTime at, DateTime now)
        => at >= now ? goal.Status : year.CheckIns[goal.Id].Where(c => c.RecordedAt <= at).MaxBy(c => c.RecordedAt)?.Status;

    public static DateTime? LastUpdateBy(Year year, Person person, DateTime at, DateTime now)
        => at >= now ? person.Goals.Max(g => g.LastCheckInAt)
            : person.Goals.SelectMany(g => year.CheckIns[g.Id]).Where(c => c.RecordedAt <= at).Max(c => (DateTime?)c.RecordedAt);

    /// <summary>People with an approved plan by the day and no check-in in the 30 days before it.</summary>
    public static bool NotUpdated(Year year, Person person, DateTime at, DateTime now)
        => person.Approved && person.ApprovedAt <= at && !(LastUpdateBy(year, person, at, now) >= at.AddDays(-RecentDays));

    public static bool Strong(Year year, int rating) => year.Scale.Count >= 2
        ? rating >= year.Scale.OrderByDescending(l => l.Value).ElementAt(1).Value
        : year.Scale.Count == 1 && rating >= year.Scale[0].Value;

    public static string Ending(Goal goal) => goal.Carried ? "carried" : goal.Grade >= 1m ? "met" : goal.Grade > 0m ? "partly" : "not-met";

    /// <summary>Time at the company on the year's last day (or today), in the buckets the chart draws.</summary>
    public static string? Bucket(DateOnly? start, DateOnly on)
    {
        if (start is not DateOnly first) return null;
        var years = (on.DayNumber - first.DayNumber) / 365.25;
        return years < 1 ? "under-1" : years < 2 ? "1-2" : years < 4 ? "2-4" : years < 6 ? "4-6" : "over-6";
    }

    public static readonly string[] Buckets = ["under-1", "1-2", "2-4", "4-6", "over-6"];

    public static async Task<IReadOnlyDictionary<Guid, WorkforceSnapshot>> WorkforceAsync(ICoreWorkforceClient workforce,
        IReadOnlyCollection<Guid> employeeIds, CancellationToken token)
    {
        if (employeeIds.Count == 0) return new Dictionary<Guid, WorkforceSnapshot>();
        try
        {
            return (await workforce.ResolveAsync(PerformanceClock.UtcNow, employeeIds, token))
                .GroupBy(s => s.EmployeeId).ToDictionary(g => g.Key, g => g.First());
        }
        catch (HttpRequestException)
        {
            return new Dictionary<Guid, WorkforceSnapshot>();
        }
    }

    /// <summary>The year before: the latest started year that ended before this one began.</summary>
    public static Task<PerformanceCycle?> YearBeforeAsync(PerformanceDbContext db, PerformanceCycle cycle, CancellationToken token)
        => db.Cycles.AsNoTracking().Where(c => c.State != CycleLifecycleState.Draft && c.Id != cycle.Id && c.StartDate < cycle.StartDate)
            .OrderByDescending(c => c.StartDate).FirstOrDefaultAsync(token);
}

/// <summary>
/// Insights › Performance (D-88–D-90): during the year, four figures against last year on the same days, on track by
/// department and the people to nudge by manager; once results are out, how the year ended (D-89). Counts, shares and
/// goals' average progress (B-773).
/// </summary>
public sealed class GetInsightsHandler(PerformanceDbContext db, ICoreWorkforceClient workforceClient)
    : IQueryHandler<GetInsightsQuery, Result<InsightsDto>>
{
    public async Task<Result<InsightsDto>> Handle(GetInsightsQuery request, CancellationToken cancellationToken)
    {
        var cycle = await InsightsData.PickAsync(db, request.CycleId, cancellationToken);
        if (cycle is null)
            return request.CycleId is Guid id
                ? Result.Failure<InsightsDto>(PerformanceErrors.NotFound("Cycle", id))
                : Result.Failure<InsightsDto>(PerformanceErrors.NotFound("Cycle", Guid.Empty));

        var year = await InsightsData.LoadAsync(db, cycle, cancellationToken);
        var lastCycle = await InsightsData.YearBeforeAsync(db, cycle, cancellationToken);
        var last = lastCycle is null ? null : await InsightsData.LoadAsync(db, lastCycle, cancellationToken);
        var units = await InsightsData.UnitsAsync(workforceClient, year.People.Concat(last?.People ?? []), cancellationToken);
        var byId = year.People.ToDictionary(p => p.EmployeeId);
        var lastById = last?.People.ToDictionary(p => p.EmployeeId) ?? new Dictionary<Guid, InsightsData.Person>();
        var people = year.People.Where(p => InsightsData.InScope(p, units, request.UnitId) && InsightsData.InLine(p, byId, request.LineOf)).ToList();
        var lastPeople = last?.People.Where(p => InsightsData.InScope(p, units, request.UnitId) && InsightsData.InLine(p, lastById, request.LineOf)).ToList() ?? [];

        var now = PerformanceClock.UtcNow;
        var today = PerformanceClock.Today;
        var asOf = today < cycle.EndDate ? today : cycle.EndDate;
        var shift = lastCycle is null ? 0 : cycle.StartDate.DayNumber - lastCycle.StartDate.DayNumber;

        // Days to replay: each month's end from the start, and the last day shown.
        var days = new List<DateOnly>();
        for (var d = new DateOnly(cycle.StartDate.Year, cycle.StartDate.Month, 1).AddMonths(1).AddDays(-1); d < asOf; d = d.AddDays(1).AddMonths(1).AddDays(-1))
            if (d >= cycle.StartDate) days.Add(d);
        days.Add(asOf);

        var trends = new List<InsightsTrendDto>();
        if (cycle.StartDate <= today)
        {
            InsightsTrendDto Trend(string key, Func<InsightsData.Year, IReadOnlyList<InsightsData.Person>, DateTime, decimal> figure, Func<int>? of = null,
                int? atRisk = null, int? offTrack = null)
            {
                var points = days.Select(d => new InsightsPointDto(d, figure(year, people, End(d)))).ToList();
                List<InsightsPointDto>? lastPoints = null;
                if (last is not null)
                    lastPoints = days.Select(d => (d, at: d.AddDays(-shift))).Where(x => x.at <= last.Cycle.EndDate)
                        .Select(x => new InsightsPointDto(x.d, figure(last, lastPeople, End(x.at)))).ToList();
                return new InsightsTrendDto(key, points[^1].Value, of?.Invoke(), atRisk, offTrack, lastPoints is { Count: > 0 } ? lastPoints[^1].Value : null,
                    points, lastPoints);
            }
            DateTime End(DateOnly d) => d >= today ? now : d.ToDateTime(TimeOnly.MaxValue, DateTimeKind.Utc);
            // A plan's goals count from the day it was approved (the clock stamps approvals; it doesn't stamp creation).
            IEnumerable<(InsightsData.Person Person, InsightsData.Goal Goal)> GoalsBy(IReadOnlyList<InsightsData.Person> group, DateTime at)
                => group.Where(p => p.Approved && p.ApprovedAt <= at).SelectMany(p => p.Goals.Select(g => (p, g)));
            decimal Share(int count, int total) => total == 0 ? 0m : decimal.Round(count * 100m / total, 0);

            var currentGoals = GoalsBy(people, now).ToList();
            trends.Add(Trend("on-track", (y, g, at) =>
            {
                var goals = GoalsBy(g, at).ToList();
                return Share(goals.Count(x => InsightsData.StatusOn(y, x.Goal, at, now) == ObjectiveStatus.OnTrack), goals.Count);
            }, () => currentGoals.Count));
            trends.Add(Trend("at-risk", (y, g, at) => GoalsBy(g, at)
                    .Count(x => InsightsData.StatusOn(y, x.Goal, at, now) is ObjectiveStatus.AtRisk or ObjectiveStatus.OffTrack),
                atRisk: currentGoals.Count(x => x.Goal.Status == ObjectiveStatus.AtRisk),
                offTrack: currentGoals.Count(x => x.Goal.Status == ObjectiveStatus.OffTrack)));
            trends.Add(Trend("not-updated", (y, g, at) => g.Count(p => InsightsData.NotUpdated(y, p, at, now)),
                () => people.Count(p => p.Approved)));
            trends.Add(Trend("progress", (y, g, at) =>
            {
                var goals = GoalsBy(g, at).ToList();
                return goals.Count == 0 ? 0m : decimal.Round(goals.Average(x => InsightsData.ProgressOn(y, x.Goal, at, now)), 0);
            }, () => currentGoals.Count));
            trends.Add(Trend("supporting", (y, g, at) =>
            {
                var goals = GoalsBy(g, at).ToList();
                return Share(goals.Count(x => x.Goal.Supporting), goals.Count);
            }, () => currentGoals.Count));
        }

        // Departments: this year's share against last year's on the same day (on track) or at its end (met).
        IReadOnlyList<InsightsUnitFigureDto> ByDepartment(Func<InsightsData.Year, InsightsData.Goal, DateTime, bool> counts, DateTime at, DateTime lastAt)
        {
            Guid? Dept(InsightsData.Person p) => p.UnitId is Guid unit ? units.Department(unit) : null;
            var lastByDept = lastPeople.Where(p => p.Approved).GroupBy(Dept).ToDictionary(g => g.Key ?? Guid.Empty, g => g.SelectMany(p => p.Goals).ToList());
            return people.GroupBy(Dept).Select(g =>
            {
                var goals = g.Where(p => p.Approved).SelectMany(p => p.Goals).ToList();
                var lastGoals = lastByDept.GetValueOrDefault(g.Key ?? Guid.Empty);
                return new InsightsUnitFigureDto(g.Key, g.Key is Guid id ? units.Name(id) : "No unit", g.Count(), goals.Count,
                    goals.Count == 0 ? 0m : decimal.Round(goals.Count(x => counts(year, x, at)) * 100m / goals.Count, 0),
                    last is null || lastGoals is not { Count: > 0 } ? null
                        : decimal.Round(lastGoals.Count(x => counts(last, x, lastAt)) * 100m / lastGoals.Count, 0))
                { Reported = goals.Count(x => InsightsData.StatusOn(year, x, at, now) is not null) };
            }).Where(d => d.Goals > 0).OrderByDescending(d => d.People).ThenBy(d => d.Name).ToList();
        }

        var lastSameDay = last is null ? now : asOf.AddDays(-shift).ToDateTime(TimeOnly.MaxValue, DateTimeKind.Utc);
        var onTrack = cycle.StartDate <= today
            ? ByDepartment((y, g, at) => InsightsData.StatusOn(y, g, at, now) == ObjectiveStatus.OnTrack, now, lastSameDay)
            : [];

        // How far the goals have got: goals by progress in tens (the last bin is 100%), and each department's average
        // against last year's on the same day.
        Guid? DeptOf(InsightsData.Person p) => p.UnitId is Guid unit ? units.Department(unit) : null;
        var bins = new int[11];
        foreach (var goal in people.Where(p => p.Approved).SelectMany(p => p.Goals))
            bins[(int)Math.Floor(Math.Min(100m, goal.Progress) / 10m)]++;
        var lastAverages = last is null ? new Dictionary<Guid, decimal>() : lastPeople.Where(p => p.Approved).GroupBy(DeptOf)
            .Select(g => (Key: g.Key ?? Guid.Empty, Goals: g.SelectMany(p => p.Goals).ToList())).Where(g => g.Goals.Count > 0)
            .ToDictionary(g => g.Key, g => decimal.Round(g.Goals.Average(x => InsightsData.ProgressOn(last!, x, lastSameDay, now)), 0));
        var progressByDepartment = cycle.StartDate <= today
            ? people.GroupBy(DeptOf).Select(g =>
            {
                var goals = g.Where(p => p.Approved).SelectMany(p => p.Goals).ToList();
                return new InsightsUnitFigureDto(g.Key, g.Key is Guid id ? units.Name(id) : "No unit", g.Count(), goals.Count,
                    goals.Count == 0 ? 0m : decimal.Round(goals.Average(x => Math.Min(100m, x.Progress)), 0),
                    lastAverages.TryGetValue(g.Key ?? Guid.Empty, out var before) ? before : null)
                { Reported = goals.Count(x => x.LastCheckInAt is not null) };
            }).Where(d => d.Goals > 0).OrderByDescending(d => d.Share).ThenBy(d => d.Name).ToList()
            : [];

        var byManager = people.Where(p => InsightsData.NotUpdated(year, p, now, now))
            .GroupBy(p => (p.ManagerId ?? Guid.Empty, p.ManagerName ?? "No manager"))
            .Select(g => new InsightsManagerNudgeDto(g.Key.Item1, g.Key.Item2, people.Count(p => (p.ManagerId ?? Guid.Empty) == g.Key.Item1),
                g.OrderBy(p => p.Name).Select(p => new InsightsPersonRefDto(p.EmployeeId, p.Name)).ToList()))
            .OrderByDescending(m => m.NotUpdated.Count).ThenBy(m => m.Name).ToList();

        var companyGoals = cycle.StartDate <= today ? await CompanyGoalsAsync(cycle, days, asOf, cancellationToken) : [];
        var end = year.Ended
            ? await EndAsync(year, last, people, lastPeople, ByDepartment, p => DeptOf(p) is Guid dept ? units.Name(dept) : "No unit", cancellationToken)
            : null;

        var years = await db.Cycles.AsNoTracking().Where(c => c.State != CycleLifecycleState.Draft).OrderByDescending(c => c.StartDate)
            .Select(c => new InsightsYearDto(c.Id, c.Name, c.StartDate, c.EndDate)).ToListAsync(cancellationToken);
        var next = await db.Cycles.AsNoTracking().Where(c => c.Id != cycle.Id && c.StartDate > cycle.StartDate)
            .OrderBy(c => c.StartDate).FirstOrDefaultAsync(cancellationToken);
        return Result.Success(new InsightsDto(
            cycle.Id, cycle.Name, cycle.StartDate, cycle.EndDate, asOf, year.Ended, people.Count,
            lastCycle is null ? null : new InsightsYearDto(lastCycle.Id, lastCycle.Name, lastCycle.StartDate, lastCycle.EndDate),
            next is null ? null : new InsightsYearDto(next.Id, next.Name, next.StartDate, next.EndDate), next is { State: not CycleLifecycleState.Draft },
            years, request.UnitId is Guid unitId ? unitId : null,
            request.LineOf is Guid line && InsightsData.Managers(year.People).FirstOrDefault(m => m.EmployeeId == line) is { } lead ? $"{lead.Name}'s people" : request.UnitId is Guid scoped ? units.Name(scoped) : "Everyone",
            units.Options, trends, onTrack, byManager, end)
        {
            LineOf = request.LineOf, Managers = InsightsData.Managers(year.People), CompanyGoals = companyGoals,
            ProgressBins = cycle.StartDate <= today ? bins : [], ProgressByDepartment = progressByDepartment,
        });
    }

    /// <summary>
    /// The company goals: each one's progress from its owner's updates (replayed at every month's end shown, this year only),
    /// the shared pace as of the day shown, and the team goals under it with their owners' reports.
    /// </summary>
    private async Task<IReadOnlyList<InsightsCompanyGoalDto>> CompanyGoalsAsync(PerformanceCycle cycle, IReadOnlyList<DateOnly> days, DateOnly asOf, CancellationToken token)
    {
        var goals = await db.Objectives.AsNoTracking()
            .Where(o => o.CycleId == cycle.Id && o.OwnershipScope == ObjectiveOwnershipScope.Company && o.State == ObjectiveLifecycleState.Published)
            .OrderBy(o => o.CreatedAt).ToListAsync(token);
        if (goals.Count == 0) return [];
        var ids = goals.Select(g => g.Id).ToList();
        var teams = await db.Objectives.AsNoTracking()
            .Where(o => o.CycleId == cycle.Id && o.OwnershipScope == ObjectiveOwnershipScope.OrgUnit && o.State == ObjectiveLifecycleState.Published
                && o.ParentObjectiveId != null && ids.Contains(o.ParentObjectiveId.Value))
            .OrderBy(o => o.OrgUnitName).ToListAsync(token);
        var updates = (await db.ProgressUpdates.AsNoTracking()
                .Where(u => ids.Contains(u.ObjectiveId) && u.Value != null && (u.Kind == ProgressEventKind.PercentageSet || u.Kind == ProgressEventKind.NumericActual))
                .Select(u => new { u.ObjectiveId, u.Kind, Value = u.Value!.Value, u.RecordedAt }).ToListAsync(token))
            .ToLookup(u => u.ObjectiveId);
        var ownerIds = goals.Concat(teams).Select(o => o.AccountablePersonId).Distinct().ToList();
        var owners = await db.Participants.AsNoTracking().Where(p => p.CycleId == cycle.Id && ownerIds.Contains(p.EmployeeId))
            .ToDictionaryAsync(p => p.EmployeeId, p => p.DisplayName, token);

        return goals.Select(goal =>
        {
            var points = days.Where(day => day < asOf)
                .Select(day => (day, update: updates[goal.Id].Where(u => u.RecordedAt <= day.ToDateTime(TimeOnly.MaxValue, DateTimeKind.Utc)).MaxBy(u => u.RecordedAt)))
                .Where(x => x.update is not null && goal.Measurement is not null)
                .Select(x => new InsightsPointDto(x.day, goal.Measurement!.DerivedProgress(
                    x.update!.Kind == ProgressEventKind.PercentageSet ? x.update.Value : null,
                    x.update.Kind == ProgressEventKind.NumericActual ? x.update.Value : null)))
                .ToList();
            if (goal.HasProgress) points.Add(new InsightsPointDto(asOf, goal.DerivedProgress));
            return new InsightsCompanyGoalDto(goal.Id, goal.Title, goal.AccountablePersonId, owners.GetValueOrDefault(goal.AccountablePersonId),
                goal.HasProgress ? goal.DerivedProgress : null, ObjectivePace.On(goal.StartDate, goal.EndDate, asOf), points,
                teams.Where(t => t.ParentObjectiveId == goal.Id)
                    .Select(t => new InsightsTeamDto(t.AccountablePersonId, owners.GetValueOrDefault(t.AccountablePersonId), t.OrgUnitName ?? t.Title, t.CurrentStatus)).ToList())
            {
                Grade = GoalGrades.Of(goal),
                Unit = goal.Measurement?.Method == MeasurementMethod.NumericTarget ? goal.Measurement.Unit : null,
                Baseline = goal.Measurement?.Method == MeasurementMethod.NumericTarget ? goal.Measurement.Baseline : null,
                Target = goal.Measurement?.Method == MeasurementMethod.NumericTarget ? goal.Measurement.Target : null,
                Actual = goal.Measurement?.Method == MeasurementMethod.NumericTarget ? goal.CurrentActual : null,
            };
        }).ToList();
    }

    private async Task<InsightsEndDto> EndAsync(InsightsData.Year year, InsightsData.Year? last,
        IReadOnlyList<InsightsData.Person> people, IReadOnlyList<InsightsData.Person> lastPeople,
        Func<Func<InsightsData.Year, InsightsData.Goal, DateTime, bool>, DateTime, DateTime, IReadOnlyList<InsightsUnitFigureDto>> byDepartment,
        Func<InsightsData.Person, string> departmentName, CancellationToken token)
    {
        var scale = year.Scale.Count > 0 ? year.Scale : last?.Scale ?? [];
        int Rated(IReadOnlyList<InsightsData.Person> group, int value) => group.Count(p => p.Review is { Released: true } r && r.FinalRating == value);
        var ratings = scale.OrderBy(l => l.Value)
            .Select(l => new InsightsRatingDto(l.Value, l.Label, Rated(people, l.Value), last is null ? null : Rated(lastPeople, l.Value))).ToList();

        static InsightsGoalsEndDto Ends(IEnumerable<InsightsData.Goal> goals)
        {
            var list = goals.Select(InsightsData.Ending).ToList();
            return new InsightsGoalsEndDto(list.Count(e => e == "met"), list.Count(e => e == "partly"), list.Count(e => e == "not-met"), list.Count(e => e == "carried"));
        }
        var goals = people.SelectMany(p => p.Goals).ToList();

        var met = byDepartment((_, g, _) => InsightsData.Ending(g) == "met", DateTime.MaxValue, DateTime.MaxValue);

        // Time at the company from Core HR, ratings from Performance.
        var workforce = await InsightsData.WorkforceAsync(workforceClient,
            people.Select(p => p.EmployeeId).Concat(lastPeople.Select(p => p.EmployeeId)).Distinct().ToList(), token);
        decimal? StrongShare(InsightsData.Year y, IEnumerable<InsightsData.Person> group)
        {
            var rated = group.Where(p => p.Review is { Released: true, FinalRating: not null }).ToList();
            return rated.Count == 0 ? null : decimal.Round(rated.Count(p => InsightsData.Strong(y, p.Review!.FinalRating!.Value)) * 100m / rated.Count, 0);
        }
        string? BucketOf(InsightsData.Year y, InsightsData.Person p)
            => InsightsData.Bucket(workforce.GetValueOrDefault(p.EmployeeId)?.EmploymentStart, y.Cycle.EndDate);
        var tenure = InsightsData.Buckets.Select(b =>
        {
            var inBucket = people.Where(p => BucketOf(year, p) == b).ToList();
            return new InsightsTenureDto(b, inBucket.Count, inBucket.Count(p => p.Review is { Released: true, FinalRating: not null }),
                StrongShare(year, inBucket), last is null ? null : StrongShare(last, lastPeople.Where(p => BucketOf(last, p) == b)));
        }).Where(t => t.People > 0).ToList();

        // Manager reviews done, day by day from the round's opening to results out.
        InsightsReviewsDto? reviews = null;
        if (year.Round is { } round)
        {
            var opened = round.LaunchedAt is { } at ? DateOnly.FromDateTime(at) : round.OpensOn!.Value;
            IReadOnlyList<InsightsDayPointDto> Line(InsightsData.Year y, IEnumerable<InsightsData.Person> group, DateOnly from)
            {
                var due = group.Where(p => p.Review is not null).Select(p => p.Review!).ToList();
                if (due.Count == 0) return [];
                var done = due.Where(r => r.ManagerSubmittedAt is not null).Select(r => DateOnly.FromDateTime(r.ManagerSubmittedAt!.Value).DayNumber - from.DayNumber)
                    .OrderBy(d => d).ToList();
                var lastDay = Math.Max(done.LastOrDefault(), 0);
                var line = new List<InsightsDayPointDto>();
                for (var day = 0; day <= lastDay + 7; day += 7)
                    line.Add(new InsightsDayPointDto(day, decimal.Round(done.Count(d => d <= day) * 100m / due.Count, 0)));
                return line;
            }
            IReadOnlyList<InsightsDayPointDto>? lastLine = null;
            if (last?.Round is { } lastRound)
                lastLine = Line(last, lastPeople, lastRound.LaunchedAt is { } lastAt ? DateOnly.FromDateTime(lastAt) : lastRound.OpensOn!.Value);
            // The day results really went out, the planned day until then.
            var releasedOn = people.Where(p => p.Review is { Released: true, FinalizedAt: not null }).Select(p => DateOnly.FromDateTime(p.Review!.FinalizedAt!.Value)).ToList();
            reviews = new InsightsReviewsDto(opened, releasedOn.Count > 0 ? releasedOn.Min() : year.Cycle.ResultsOutOn, people.Count(p => p.Review is not null), Line(year, people, opened), lastLine);
        }

        // Goal updates each month of the year, against the same months of the one before.
        var shift = last is null ? 0 : year.Cycle.StartDate.DayNumber - last.Cycle.StartDate.DayNumber;
        var goalIds = goals.Select(g => g.Id).ToHashSet();
        var lastGoalIds = lastPeople.SelectMany(p => p.Goals).Select(g => g.Id).ToHashSet();
        var updates = new List<InsightsMonthDto>();
        for (var month = new DateOnly(year.Cycle.StartDate.Year, year.Cycle.StartDate.Month, 1); month <= year.Cycle.EndDate; month = month.AddMonths(1))
        {
            var from = month.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
            var to = month.AddMonths(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
            int Count(InsightsData.Year y, HashSet<Guid> ids, DateTime a, DateTime b)
                => ids.Sum(id => y.CheckIns[id].Count(c => c.RecordedAt >= a && c.RecordedAt < b));
            updates.Add(new InsightsMonthDto(month.Year, month.Month, Count(year, goalIds, from, to),
                last is null ? null : Count(last, lastGoalIds, from.AddDays(-shift), to.AddDays(-shift))));
        }

        var released = people.Where(p => p.Review is { Released: true }).Select(p => p.Review!).ToList();
        var changed = released.Where(r => r.CalibrationChanged && r.ManagerRating is not null && r.FinalRating is not null).ToList();
        var calibration = new InsightsCalibrationDto(changed.Count, changed.Count(r => r.FinalRating < r.ManagerRating), changed.Count(r => r.FinalRating > r.ManagerRating));
        var unacknowledged = released.Where(r => r.AcknowledgedAt is null && r.FinalizedAt is not null).ToList();
        var reminderDays = year.Round?.AcknowledgementReminderDays ?? 7;
        var today = PerformanceClock.Today;
        var firstReminder = unacknowledged.Count == 0 ? (DateOnly?)null
            : unacknowledged.Min(r => DateOnly.FromDateTime(r.FinalizedAt!.Value).AddDays(reminderDays));
        var acknowledgements = new InsightsAcknowledgementsDto(released.Count, released.Count - unacknowledged.Count,
            firstReminder is null ? null : unacknowledged.Min(r => ReviewReminderSchedule.NextAcknowledgementReminder(DateOnly.FromDateTime(r.FinalizedAt!.Value), reminderDays, today)),
            firstReminder is { } first && first <= today);

        var carried = people.SelectMany(p => p.Goals.Where(g => g.Carried).Select(g => (p, g))).OrderBy(x => x.p.Name).ThenBy(x => x.g.Title).ToList();
        return new InsightsEndDto(scale.Count >= 2 ? scale.OrderByDescending(l => l.Value).ElementAt(1).Label : null,
            ratings, Ends(goals), last is null ? null : Ends(lastPeople.SelectMany(p => p.Goals)), met, tenure, reviews, updates,
            carried.Take(8).Select(x => new InsightsCarriedGoalDto(x.g.Id, year.Cycle.Id, x.g.Title, x.p.EmployeeId, x.p.Name, x.g.Progress)).ToList(),
            carried.Count)
        {
            Calibration = calibration, Acknowledgements = acknowledgements,
            Rated = people.Where(p => p.Review is { Released: true, FinalRating: not null }).OrderBy(p => p.Name, StringComparer.Ordinal)
                .Select(p => new InsightsRatedDto(p.EmployeeId, p.Name, p.Review!.FinalRating!.Value, p.ManagerId, p.ManagerName, departmentName(p),
                    BucketOf(year, p), p.Review.CalibrationChanged ? p.Review.ManagerRating : null, p.Review.CalibrationKept)).ToList(),
        };
    }
}

/// <summary>The people behind one Insights figure, paged on the server; each opens their page in Core HR.</summary>
public sealed class GetInsightsPeopleHandler(PerformanceDbContext db, ICoreWorkforceClient workforce)
    : IQueryHandler<GetInsightsPeopleQuery, Result<InsightsPeoplePageDto>>
{
    public const int MaxPageSize = 50;

    public static readonly IReadOnlySet<string> Metrics = new HashSet<string>
    {
        "people", "on-track", "at-risk", "not-updated", "supporting", "level", "strong", "met", "partly", "not-met", "carried",
        "reviews-done", "reviews-not-done",
    };

    public async Task<Result<InsightsPeoplePageDto>> Handle(GetInsightsPeopleQuery request, CancellationToken cancellationToken)
    {
        if (!Metrics.Contains(request.Metric) || (request.Metric == "level" && request.Level is null)
            || (request.Bucket is not null && !InsightsData.Buckets.Contains(request.Bucket)))
            return Result.Failure<InsightsPeoplePageDto>(PerformanceErrors.Validation("Insights.Invalid", "Choose a figure to open."));
        var cycle = await InsightsData.PickAsync(db, request.CycleId, cancellationToken);
        if (cycle is null) return Result.Failure<InsightsPeoplePageDto>(PerformanceErrors.NotFound("Cycle", request.CycleId ?? Guid.Empty));
        var year = await InsightsData.LoadAsync(db, cycle, cancellationToken);
        var units = await InsightsData.UnitsAsync(workforce, year.People, cancellationToken);
        var now = PerformanceClock.UtcNow;

        var byId = year.People.ToDictionary(p => p.EmployeeId);
        var scoped = year.People.Where(p => InsightsData.InScope(p, units, request.UnitId) && InsightsData.InLine(p, byId, request.LineOf)
            && (request.DepartmentId is not Guid dept || (p.UnitId is Guid unit && units.Department(unit) == dept))
            && (request.ManagerId is not Guid manager || p.ManagerId == manager)).ToList();
        IReadOnlyDictionary<Guid, WorkforceSnapshot> snapshots = request.Bucket is null
            ? new Dictionary<Guid, WorkforceSnapshot>()
            : await InsightsData.WorkforceAsync(workforce, scoped.Select(p => p.EmployeeId).ToList(), cancellationToken);
        bool Matches(InsightsData.Person p) => request.Metric switch
        {
            "people" => true,
            "on-track" => p.Goals.Any(g => g.Status == ObjectiveStatus.OnTrack),
            "at-risk" => p.Goals.Any(g => g.Status is ObjectiveStatus.AtRisk or ObjectiveStatus.OffTrack),
            "not-updated" => InsightsData.NotUpdated(year, p, now, now),
            "supporting" => p.Goals.Any(g => g.Supporting),
            "level" => p.Review is { Released: true } review && review.FinalRating == request.Level,
            "strong" => p.Review is { Released: true, FinalRating: int rating } && InsightsData.Strong(year, rating),
            "met" or "partly" or "not-met" or "carried" => p.Goals.Any(g => InsightsData.Ending(g) == request.Metric),
            "reviews-done" => p.Review?.ManagerSubmittedAt is not null,
            "reviews-not-done" => p.Review is { ManagerSubmittedAt: null },
            _ => false,
        };
        var matching = scoped
            .Where(p => Matches(p) && (request.Bucket is null
                || InsightsData.Bucket(snapshots.GetValueOrDefault(p.EmployeeId)?.EmploymentStart, cycle.EndDate) == request.Bucket))
            .OrderBy(p => p.Name, StringComparer.OrdinalIgnoreCase).ToList();
        var pageSize = Math.Clamp(request.PageSize, 1, MaxPageSize);
        var page = Math.Max(1, request.Page);
        var items = matching.Skip((page - 1) * pageSize).Take(pageSize).ToList();
        var keys = request.Bucket is null
            ? await InsightsData.WorkforceAsync(workforce, items.Select(p => p.EmployeeId).ToList(), cancellationToken)
            : snapshots;
        return Result.Success(new InsightsPeoplePageDto(request.Metric, matching.Count, page, pageSize, items.Select(p => new InsightsPersonDto(
            p.EmployeeId, p.Name, p.JobTitle, p.UnitName, p.ManagerName,
            keys.GetValueOrDefault(p.EmployeeId) is { } snapshot ? $"/core/people/{Uri.EscapeDataString(snapshot.StableEmployeeKey)}?tab=performance" : null))
            .ToList()));
    }
}
