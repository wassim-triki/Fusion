using EY.HRPlatform.Performance.Domain.Audit;
using EY.HRPlatform.Performance.Domain.Common;
using EY.HRPlatform.Performance.Domain.Conversations;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Domain.Plans;
using EY.HRPlatform.Performance.Domain.Progress;
using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Features.Calibration;
using EY.HRPlatform.Performance.Features.Failures;
using EY.HRPlatform.Performance.Features.Progress;
using EY.HRPlatform.Performance.Features.Reviews;
using EY.HRPlatform.Performance.Features.Security.Policies;
using EY.HRPlatform.Performance.Infrastructure.Audit;
using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.SharedKernel.CQRS;
using EY.HRPlatform.SharedKernel.Results;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Features.Cycles;

/// <summary>The year for one viewer: administrators see the company, a manager their people, anyone else themselves.</summary>
public sealed record GetYearQuery(Guid CycleId, CycleVisibilityActor Actor) : IQuery<Result<YearDto>>;

/// <summary>The people in these standings, within the viewer's reach of the year.</summary>
public sealed record GetYearPeopleQuery(Guid CycleId, IReadOnlyList<string> Standings, CycleVisibilityActor Actor)
    : IQuery<Result<IReadOnlyList<YearPersonDto>>>;

/// <summary>Moves the year on to <see cref="To"/> as previewed. Administrators only.</summary>
public sealed record MoveYearOnCommand(Guid CycleId, CyclePhase To, uint ExpectedVersion, CycleVisibilityActor Actor) : ICommand<Result<YearDto>>;

/// <summary>Nudges the managers who haven't had a 1:1 with someone of theirs in six weeks (administrators only).</summary>
public sealed record NudgeManagersCommand(Guid CycleId, CycleVisibilityActor Actor) : ICommand<Result<NudgeResultDto>>;

/// <summary>Nudges people toward their next step in the year (D-49): administrators anyone, a manager their own people.</summary>
public sealed record NudgeCommand(Guid CycleId, IReadOnlyList<Guid> EmployeeIds, IReadOnlyList<string> Standings, CycleVisibilityActor Actor)
    : ICommand<Result<NudgeResultDto>>;

/// <summary>Where each person stands in the year, read from their plan, updates and review.</summary>
public static class YearStandings
{
    public const string NotStarted = "notStarted";
    public const string Drafting = "drafting";
    public const string Submitted = "submitted";
    public const string Returned = "returned";
    /// <summary>Goal updates, by the person's latest: in the last 30 days, the 30 before, earlier, or never.</summary>
    public const string Updated = "updated";
    public const string LastMonth = "lastMonth";
    public const string Earlier = "earlier";
    public const string Never = "never";
    public const string SelfReview = "selfReview";
    public const string WithManager = "withManager";
    /// <summary>The manager's review is in and ready to release (as rated, or looked at in calibration).</summary>
    public const string Reviewed = "reviewed";
    /// <summary>The manager's review is in and flagged for a look in calibration (D-35). Shown to HR only.</summary>
    public const string Flagged = "flagged";
    public const string Released = "released";
    public const string Acknowledged = "acknowledged";
    public const string Closed = "closed";

    public const int RecentDays = 30;
    public const int CompanyFaces = 12;

    public sealed record Person(Guid EmployeeId, string Name, string? UnitName, Guid? ManagerEmployeeId, string? ManagerName,
        CyclePhase Step, string Standing, DateTime? Since, Guid? ReviewId);

    /// <summary>Every participant's step and standing: the furthest step they reached, whatever the year's phase.</summary>
    public static async Task<List<Person>> LoadAsync(PerformanceDbContext db, Guid cycleId, DateTime now, CancellationToken token)
    {
        var participants = await db.Participants.AsNoTracking().Where(p => p.CycleId == cycleId)
            .OrderBy(p => p.DisplayName)
            .Select(p => new { p.EmployeeId, p.DisplayName, p.OrgUnitName, p.ManagerEmployeeId, p.ManagerDisplayName })
            .ToListAsync(token);
        var plans = await db.EmployeePlans.AsNoTracking().Where(p => p.CycleId == cycleId)
            .Select(p => new
            {
                p.EmployeeId, p.State, p.SubmittedAt, p.ApprovedAt, p.UpdatedAt,
                Returned = p.Decisions.OrderByDescending(d => d.DecidedAt).Select(d => (PlanDecisionKind?)d.Kind).FirstOrDefault() == PlanDecisionKind.Returned,
            })
            .ToDictionaryAsync(p => p.EmployeeId, token);
        var recent = now.AddDays(-RecentDays);
        var updates = await db.ProgressUpdates.AsNoTracking().Where(u => u.CycleId == cycleId)
            .GroupBy(u => u.AuthorEmployeeId)
            .Select(g => new { EmployeeId = g.Key, Last = g.Max(u => u.RecordedAt) })
            .ToDictionaryAsync(g => g.EmployeeId, g => g.Last, token);
        var reviews = await db.PerformanceReviews.AsNoTracking().Where(r => r.CycleId == cycleId)
            .Select(r => new { r.Id, r.ReviewRoundId, r.SubjectEmployeeId, r.State, r.UpdatedAt, r.FinalizedAt, r.AcknowledgedAt, r.OpenedAt })
            .ToListAsync(token);
        var flagged = new HashSet<Guid>();
        foreach (var roundId in reviews.Where(r => r.State == PerformanceReviewState.Calibration).Select(r => r.ReviewRoundId).Distinct())
        {
            var round = await db.ReviewRounds.AsNoTracking().SingleAsync(r => r.Id == roundId, token);
            var state = await CalibrationState.LoadAsync(db, round, null, token);
            flagged.UnionWith(state.Reviews.Where(state.ToLookAt).Select(r => r.Id));
        }
        var reviewBySubject = reviews.GroupBy(r => r.SubjectEmployeeId)
            .ToDictionary(g => g.Key, g => g.OrderByDescending(r => r.OpenedAt).First());

        var people = new List<Person>(participants.Count);
        foreach (var p in participants)
        {
            CyclePhase step; string standing; DateTime? since = null; Guid? reviewId = null;
            if (reviewBySubject.TryGetValue(p.EmployeeId, out var review))
            {
                reviewId = review.Id;
                switch (review.State)
                {
                    case PerformanceReviewState.Finalized:
                        step = CyclePhase.ResultsOut;
                        standing = review.AcknowledgedAt is null ? Released : Acknowledged;
                        since = review.AcknowledgedAt ?? review.FinalizedAt;
                        break;
                    case PerformanceReviewState.Closed:
                        step = CyclePhase.ResultsOut; standing = Closed; since = review.UpdatedAt; break;
                    case PerformanceReviewState.SelfAssessment:
                        step = CyclePhase.Review; standing = SelfReview; since = review.OpenedAt; break;
                    case PerformanceReviewState.ManagerAssessment:
                        step = CyclePhase.Review; standing = WithManager; since = review.UpdatedAt; break;
                    default:
                        step = CyclePhase.Review; standing = flagged.Contains(review.Id) ? Flagged : Reviewed; since = review.UpdatedAt; break;
                }
            }
            else if (plans.TryGetValue(p.EmployeeId, out var plan) && plan.State == PlanLifecycleState.Approved)
            {
                step = CyclePhase.Execution;
                var last = updates.GetValueOrDefault(p.EmployeeId);
                standing = last == default ? Never : last >= recent ? Updated : last >= recent.AddDays(-RecentDays) ? LastMonth : Earlier;
                since = last == default ? plan.ApprovedAt : last;
            }
            else
            {
                step = CyclePhase.Planning;
                if (plan is null) { standing = NotStarted; }
                else if (plan.State == PlanLifecycleState.Submitted) { standing = Submitted; since = plan.SubmittedAt; }
                else if (plan.Returned) { standing = Returned; since = plan.UpdatedAt; }
                else { standing = Drafting; since = plan.UpdatedAt; }
            }
            people.Add(new Person(p.EmployeeId, p.DisplayName, p.OrgUnitName, p.ManagerEmployeeId, p.ManagerDisplayName, step, standing, since, reviewId));
        }
        return people;
    }

    public static YearPersonDto ToDto(Person person) => new(person.EmployeeId, person.Name, person.UnitName, person.Standing, person.Since)
    {
        ReviewId = person.ReviewId,
        ManagerName = person.ManagerName,
    };

    /// <summary>Core HR's keys for people's pages; none when Core HR doesn't answer (a face then opens nothing).</summary>
    public static async Task<IReadOnlyDictionary<Guid, string>> KeysAsync(ICoreWorkforceClient? workforce, IEnumerable<Guid> employeeIds,
        CancellationToken token)
    {
        var ids = employeeIds.Distinct().ToList();
        if (workforce is null || ids.Count == 0) return new Dictionary<Guid, string>();
        try
        {
            return (await workforce.ResolveAsync(PerformanceClock.UtcNow, ids, token))
                .GroupBy(s => s.EmployeeId).ToDictionary(g => g.Key, g => g.First().StableEmployeeKey);
        }
        catch (HttpRequestException) { return new Dictionary<Guid, string>(); }
    }
}

/// <summary>Builds <see cref="YearDto"/>: the steps on their dates, the people in each within the viewer's scope, HR's next move.</summary>
public static class YearComposer
{
    public const string ScopeCompany = "Company";
    public const string ScopeTeam = "Team";
    public const string ScopeYou = "You";

    public const string MoveClosePlanning = "closePlanning";
    public const string MoveLaunchRound = "launchRound";
    public const string MoveRelease = "release";

    public const string BlockerNotStarted = "yearNotStarted";
    public const string BlockerNoDraftRound = "noDraftRound";
    public const string BlockerNothingReady = "nothingReady";

    /// <summary>The people of the year at the viewer's reach: the company for administrators, a manager's own people, else themselves.</summary>
    public static (string Scope, List<YearStandings.Person> Seen, List<YearStandings.Person> People) Reach(
        List<YearStandings.Person> everyone, CycleVisibilityActor actor)
    {
        // A flag is calibration detail: outside HR's company view it reads as reviewed.
        var seen = actor.IsAdministrator ? everyone
            : everyone.Select(p => p.Standing == YearStandings.Flagged ? p with { Standing = YearStandings.Reviewed } : p).ToList();
        return actor.IsAdministrator ? (ScopeCompany, seen, seen)
            : seen.Any(p => p.ManagerEmployeeId == actor.EmployeeId)
                ? (ScopeTeam, seen, seen.Where(p => p.ManagerEmployeeId == actor.EmployeeId).ToList())
                : (ScopeYou, seen, seen.Where(p => p.EmployeeId == actor.EmployeeId).ToList());
    }

    /// <summary>
    /// Each person's worst goal state in their approved plan, with the goal in it and how many more share it (a
    /// manager's team by goal state, B-405).
    /// </summary>
    private static async Task<Dictionary<Guid, (ObjectiveStatus State, string Title, int More)>> GoalStatesAsync(PerformanceDbContext db,
        Guid cycleId, IReadOnlyCollection<Guid> employeeIds, CancellationToken token)
    {
        var goals = await (from objective in db.Objectives.AsNoTracking()
                           join plan in db.EmployeePlans.AsNoTracking() on objective.EmployeePlanId equals plan.Id
                           where plan.CycleId == cycleId && plan.State == PlanLifecycleState.Approved && employeeIds.Contains(plan.EmployeeId)
                                 && objective.State != ObjectiveLifecycleState.Archived && objective.CurrentStatus != null
                           orderby objective.CreatedAt
                           select new { plan.EmployeeId, objective.Title, Status = objective.CurrentStatus!.Value }).ToListAsync(token);
        return goals.GroupBy(g => g.EmployeeId).ToDictionary(g => g.Key, g =>
        {
            var worst = g.Max(x => x.Status);
            var inIt = g.Where(x => x.Status == worst).ToList();
            return (worst, inIt[0].Title, inIt.Count - 1);
        });
    }

    /// <summary>The company's goals while plans are written: what's published, and last year's drafts that came along.</summary>
    private static async Task<YearCompanyGoalsDto> CompanyGoalsAsync(PerformanceDbContext db, PerformanceCycle cycle, CancellationToken token)
    {
        var cycleId = cycle.Id;
        var goals = await db.Objectives.AsNoTracking().Include(o => o.Measurement)
            .Where(o => o.CycleId == cycleId && o.OwnershipScope == ObjectiveOwnershipScope.Company && o.State != ObjectiveLifecycleState.Archived)
            .OrderBy(o => o.Title).ToListAsync(token);
        var carried = goals.Where(o => o.State == ObjectiveLifecycleState.Draft && o.CarriedFromObjectiveId != null).ToList();
        var sourceId = carried.FirstOrDefault()?.CarriedFromObjectiveId;
        var fromYear = sourceId is null ? null : await (from objective in db.Objectives.AsNoTracking()
                                                        join year in db.Cycles.AsNoTracking() on objective.CycleId equals year.Id
                                                        where objective.Id == sourceId
                                                        select year.Name).FirstOrDefaultAsync(token);
        var published = goals.Where(o => o.State == ObjectiveLifecycleState.Published).ToList();
        var ownerIds = published.Select(o => o.AccountablePersonId).ToList();
        var owners = await db.Participants.AsNoTracking().Where(p => p.CycleId == cycleId && ownerIds.Contains(p.EmployeeId))
            .ToDictionaryAsync(p => p.EmployeeId, p => p.DisplayName, token);
        var publishedIds = published.Select(o => o.Id).ToList();
        var teamsUnder = await db.Objectives.AsNoTracking()
            .Where(o => o.CycleId == cycleId && o.OwnershipScope == ObjectiveOwnershipScope.OrgUnit && o.State == ObjectiveLifecycleState.Published
                && o.OrgUnitId != null && o.ParentObjectiveId != null && publishedIds.Contains(o.ParentObjectiveId.Value))
            .Select(o => new { ParentId = o.ParentObjectiveId!.Value, OrgUnitId = o.OrgUnitId!.Value }).Distinct().ToListAsync(token);
        var unitIds = teamsUnder.Select(t => t.OrgUnitId).Distinct().ToList();
        var unitNames = (await db.Participants.AsNoTracking().Where(p => p.CycleId == cycleId && p.OrgUnitId != null && unitIds.Contains(p.OrgUnitId.Value))
                .Select(p => new { OrgUnitId = p.OrgUnitId!.Value, p.OrgUnitName }).Distinct().ToListAsync(token))
            .GroupBy(u => u.OrgUnitId).ToDictionary(g => g.Key, g => g.First().OrgUnitName ?? string.Empty);
        List<string> TeamsOf(Guid goalId) => teamsUnder.Where(t => t.ParentId == goalId)
            .Select(t => unitNames.GetValueOrDefault(t.OrgUnitId, string.Empty)).OrderBy(n => n, StringComparer.OrdinalIgnoreCase).ToList();
        return new YearCompanyGoalsDto(published.Count, fromYear,
            carried.Select(o => new YearCompanyGoalDto(o.Id, o.Title, PerformanceMappers.MeasurementSummary(o), o.Version)).ToList())
        {
            Goals = published.Select(o => new YearCompanyGoalDto(o.Id, o.Title, PerformanceMappers.MeasurementSummary(o), o.Version,
                owners.GetValueOrDefault(o.AccountablePersonId), o.AccountablePersonId)
            {
                Teams = TeamsOf(o.Id).Count,
                TeamNames = TeamsOf(o.Id),
                Progress = o.CurrentPercentage,
                Pace = ObjectivePace.On(o.StartDate, o.EndDate, PerformanceClock.Today),
            }).ToList(),
            TeamsWithoutGoal = await EY.HRPlatform.Performance.Features.Goals.UnitsWithoutGoal.ListAsync(db, cycleId, token),
            TeamGoalsDueOn = YearSetup.TeamGoalsDueOn(cycle),
        };
    }

    public static async Task<YearDto> ComposeAsync(PerformanceDbContext db, PerformanceCycle cycle, CycleVisibilityActor actor,
        CancellationToken token, ICoreWorkforceClient? workforce = null)
    {
        var today = PerformanceClock.Today;
        var now = PerformanceClock.UtcNow;
        var evidence = await YearPhases.EvidenceAsync(db, cycle.Id, token);
        var phase = YearPhase.Of(cycle, today, evidence);
        var everyone = await YearStandings.LoadAsync(db, cycle.Id, now, token);
        var (scope, seen, people) = Reach(everyone, actor);

        var rounds = await db.ReviewRounds.AsNoTracking().Where(r => r.CycleId == cycle.Id && r.LaunchedAt != null)
            .Select(r => r.LaunchedAt!.Value).ToListAsync(token);
        var firstRelease = await db.PerformanceReviews.AsNoTracking()
            .Where(r => r.CycleId == cycle.Id && r.State == PerformanceReviewState.Finalized)
            .MinAsync(r => (DateTime?)r.FinalizedAt, token);
        var opensOn = rounds.Count > 0 ? null : await db.ReviewRounds.AsNoTracking()
            .Where(r => r.CycleId == cycle.Id && r.State == ReviewRoundState.Draft && r.OpensOn != null)
            .OrderByDescending(r => r.CreatedAt).Select(r => r.OpensOn).FirstOrDefaultAsync(token);
        var steps = Steps(cycle, phase, today, rounds.Count == 0 ? null : DateOnly.FromDateTime(rounds.Min()),
            firstRelease is null ? null : DateOnly.FromDateTime(firstRelease.Value), people, scope == ScopeCompany, opensOn);

        // The faces open their people (B-465); a manager's people carry their goals' state while goals run.
        var keys = await YearStandings.KeysAsync(workforce, steps.SelectMany(s => s.Groups).SelectMany(g => g.People).Select(p => p.EmployeeId), token);
        var goalStates = scope == ScopeTeam
            ? await GoalStatesAsync(db, cycle.Id, people.Where(p => p.Step == CyclePhase.Execution).Select(p => p.EmployeeId).ToList(), token)
            : [];
        steps = steps.Select(step => step with
        {
            Groups = step.Groups.Select(group => group with
            {
                People = group.People.Select(person => person with
                {
                    EmployeeKey = keys.GetValueOrDefault(person.EmployeeId),
                    GoalState = goalStates.TryGetValue(person.EmployeeId, out var goal) ? goal.State : null,
                    GoalTitle = goalStates.TryGetValue(person.EmployeeId, out goal) && goal.State != ObjectiveStatus.OnTrack ? goal.Title : null,
                    MoreGoals = goalStates.TryGetValue(person.EmployeeId, out goal) ? goal.More : 0,
                }).ToList(),
            }).ToList(),
        }).ToList();

        var toSettle = actor.IsAdministrator && phase is CyclePhase.Execution or CyclePhase.Review
            ? await ReviewerCases.ForYearAsync(db, workforce, cycle.Id, token) : null;
        var waiting = toSettle?.Cases.SelectMany(c => c.People).Select(p => p.EmployeeId).ToHashSet() ?? [];
        var move = actor.IsAdministrator && phase is not null ? await NextMoveAsync(db, cycle, phase.Value, today, everyone, token, waiting) : null;
        var review = actor.IsAdministrator && phase == CyclePhase.Review ? await ReviewRoundAsync(db, cycle, today, token) : null;
        var me = seen.FirstOrDefault(p => p.EmployeeId == actor.EmployeeId) is { } self
            ? new YearMeDto(self.EmployeeId, self.Step, self.Standing, self.Since, self.ManagerEmployeeId, self.ManagerName) : null;
        return new YearDto(cycle.Id, cycle.Name, cycle.StartDate, cycle.EndDate, today, cycle.State, phase, cycle.PlanningClosedOn,
            scope, people.Count, steps, move, me, cycle.Version)
        {
            Review = review,
            ReviewersToSettle = toSettle,
            CompanyGoals = actor.IsAdministrator && phase is CyclePhase.Planning or CyclePhase.Execution ? await CompanyGoalsAsync(db, cycle, token) : null,
            Execution = actor.IsAdministrator && phase == CyclePhase.Execution ? await ExecutionAsync(db, cycle.Id, today, token) : null,
        };
    }

    /// <summary>The approved goals of everyone in the year by state (no update yet when none was reported), and the lapsed 1:1s.</summary>
    private static async Task<YearExecutionDto> ExecutionAsync(PerformanceDbContext db, Guid cycleId, DateOnly today, CancellationToken token)
    {
        var states = await (from objective in db.Objectives.AsNoTracking()
                            join plan in db.EmployeePlans.AsNoTracking() on objective.EmployeePlanId equals plan.Id
                            where plan.CycleId == cycleId && plan.State == PlanLifecycleState.Approved && objective.State != ObjectiveLifecycleState.Archived
                            group objective by objective.CurrentStatus into g
                            select new { g.Key, Count = g.Count() }).ToListAsync(token);
        int Of(ObjectiveStatus? status) => states.Where(s => s.Key == status).Sum(s => s.Count);
        return new YearExecutionDto(new YearGoalStatesDto(Of(ObjectiveStatus.OnTrack), Of(ObjectiveStatus.AtRisk), Of(ObjectiveStatus.OffTrack), Of(null)),
            await ManagersWithoutOneOnOne.ListAsync(db, cycleId, today, token));
    }

    /// <summary>
    /// The running round by manager (D-74). A manager is on pace when the share they've written keeps up with the share of
    /// days gone from the self-review date to theirs; those furthest behind come first.
    /// </summary>
    public static async Task<YearReviewRoundDto?> ReviewRoundAsync(PerformanceDbContext db, PerformanceCycle cycle, DateOnly today, CancellationToken token)
    {
        var round = await db.ReviewRounds.AsNoTracking()
            .FirstOrDefaultAsync(r => r.CycleId == cycle.Id && r.State == ReviewRoundState.Active, token);
        if (round?.LaunchedAt is not DateTime launched || round.ManagerAssessmentDueDate is not DateOnly managerDue) return null;
        var reviews = await db.PerformanceReviews.AsNoTracking()
            .Where(r => r.ReviewRoundId == round.Id && r.State != PerformanceReviewState.Closed)
            .Select(r => new
            {
                r.SubjectEmployeeId, r.SubjectDisplayName, r.SubjectOrgUnitName, r.ReviewerEmployeeId, r.ReviewerDisplayName, r.State,
                Written = r.ManagerAssessment.SubmittedAt != null, SelfIn = r.SelfAssessment.SubmittedAt != null, r.UpdatedAt,
            }).ToListAsync(token);
        var openedOn = DateOnly.FromDateTime(launched);
        var from = round.SelfAssessmentDueDate ?? openedOn;
        var window = Math.Max(1, managerDue.DayNumber - from.DayNumber);
        var expected = Math.Clamp((today.DayNumber - from.DayNumber) / (double)window, 0d, 1d);
        static YearPersonDto Face(Guid id, string name, string? unit, string standing) => new(id, name, unit, standing, null);
        var reviewers = reviews.GroupBy(r => r.ReviewerEmployeeId).Select(team =>
        {
            var written = team.Where(r => r.Written).ToList();
            var toWrite = team.Where(r => !r.Written && r.State == PerformanceReviewState.ManagerAssessment).ToList();
            var waiting = team.Where(r => r.State == PerformanceReviewState.SelfAssessment).ToList();
            var share = written.Count / (double)team.Count();
            var unit = team.Where(r => r.SubjectOrgUnitName is not null).GroupBy(r => r.SubjectOrgUnitName)
                .OrderByDescending(g => g.Count()).Select(g => g.Key).FirstOrDefault();
            return (Deficit: expected - share, Dto: new YearReviewerDto(team.Key, team.First().ReviewerDisplayName, unit, team.Count(),
                written.Count, toWrite.Count, waiting.Count, toWrite.Count == 0 || share + 1e-9 >= expected,
                written.Select(r => Face(r.SubjectEmployeeId, r.SubjectDisplayName, r.SubjectOrgUnitName, YearStandings.Reviewed)).ToList(),
                toWrite.Select(r => Face(r.SubjectEmployeeId, r.SubjectDisplayName, r.SubjectOrgUnitName, YearStandings.WithManager)).ToList(),
                waiting.Select(r => Face(r.SubjectEmployeeId, r.SubjectDisplayName, r.SubjectOrgUnitName, YearStandings.SelfReview)).ToList())
            {
                Late = Math.Clamp((int)Math.Floor(expected * team.Count() + 1e-9) - written.Count, 0, toWrite.Count),
            });
        })
        .OrderBy(r => r.Dto.OnPace).ThenByDescending(r => r.Deficit).ThenBy(r => r.Dto.Name, StringComparer.OrdinalIgnoreCase)
        .Select(r => r.Dto).ToList();
        var state = await CalibrationState.LoadAsync(db, round, null, token);
        var toLookAt = state.Reviews.Where(state.ToLookAt).OrderBy(r => r.SubjectDisplayName, StringComparer.OrdinalIgnoreCase).ToList();
        var asked = await db.PeerRequests.AsNoTracking().Where(r => r.ReviewRoundId == round.Id)
            .Select(r => new { r.PeerEmployeeId, r.PeerDisplayName, r.SubjectDisplayName, r.State }).ToListAsync(token);
        var peer = asked.GroupBy(r => r.PeerEmployeeId).OrderByDescending(g => g.Count()).ThenBy(g => g.First().PeerDisplayName, StringComparer.OrdinalIgnoreCase)
            .Select(g => new YearPeerDto(g.Key, g.First().PeerDisplayName,
                g.Select(r => r.SubjectDisplayName).Order(StringComparer.OrdinalIgnoreCase).ToList())).FirstOrDefault();
        return new YearReviewRoundDto(round.Id, openedOn, round.SelfAssessmentDueDate, managerDue,
            reviews.Count(r => r.Written), reviews.Count, reviewers)
        {
            SelfIn = reviews.Count(r => r.SelfIn),
            PeersAsked = asked.Count,
            PeersAnswered = asked.Count(r => r.State == PeerRequestState.Answered),
            PeersDeclined = asked.Count(r => r.State == PeerRequestState.Declined),
            Flagged = state.Reviews.Count(state.Flagged),
            CalibrationOn = cycle.CalibrationOn,
            Peer = peer,
            ToLookAt = toLookAt.Count,
            ToLookAtFaces = toLookAt.Take(YearStandings.CompanyFaces)
                .Select(r => Face(r.SubjectEmployeeId, r.SubjectDisplayName, r.SubjectOrgUnitName, YearStandings.Flagged)).ToList(),
        };
    }

    /// <summary>
    /// The four steps on the calendar: Planning to the deadline; Execution to the day before the round launched (estimated:
    /// the last month before the year's end); Review to the day before results went out (estimated: the last week);
    /// Results out to the year's end.
    /// </summary>
    public static IReadOnlyList<YearStepDto> Steps(PerformanceCycle cycle, CyclePhase? phase, DateOnly today, DateOnly? launched,
        DateOnly? released, IReadOnlyList<YearStandings.Person> people, bool capFaces, DateOnly? opensOn = null)
    {
        var planningEnd = Clamp(cycle.PlanningDeadline, cycle.StartDate, cycle.EndDate);
        // Review starts when the round launched, else on the day the drafted round opens by itself, else as the year was set up.
        var reviewStart = Clamp(launched ?? opensOn ?? cycle.ReviewOpensOn ?? cycle.EndDate.AddDays(-29), planningEnd.AddDays(1), cycle.EndDate);
        var resultsStart = Clamp(released ?? cycle.ResultsOutOn ?? cycle.EndDate.AddDays(-6), reviewStart.AddDays(1), cycle.EndDate);
        var spans = new (CyclePhase Phase, DateOnly Start, DateOnly End, bool Estimated)[]
        {
            (CyclePhase.Planning, cycle.StartDate, planningEnd, false),
            (CyclePhase.Execution, planningEnd.AddDays(1), reviewStart.AddDays(-1), launched is null),
            (CyclePhase.Review, reviewStart, resultsStart.AddDays(-1), released is null),
            (CyclePhase.ResultsOut, resultsStart, cycle.EndDate, released is null),
        };
        return spans.Select(s =>
        {
            var inStep = people.Where(p => p.Step == s.Phase).ToList();
            var groups = inStep.GroupBy(p => p.Standing)
                .Select(g => new YearGroupDto(g.Key, g.Count(),
                    (capFaces ? g.Take(YearStandings.CompanyFaces) : g).Select(YearStandings.ToDto).ToList()))
                .ToList();
            var state = phase is null ? (cycle.IsClosed ? YearStepState.Done : YearStepState.Ahead)
                : s.Phase < phase ? YearStepState.Done : s.Phase == phase ? YearStepState.Current : YearStepState.Ahead;
            return new YearStepDto(s.Phase, s.Start, s.End < s.Start ? s.Start : s.End, s.Estimated, state, inStep.Count, groups);
        }).ToList();
    }

    private static DateOnly Clamp(DateOnly value, DateOnly min, DateOnly max) => value < min ? min : value > max ? max : value;

    /// <summary>What releasing the round's results does today, from calibration's own idea of ready (D-35).</summary>
    private static async Task<YearReleaseDto> ReleaseAsync(PerformanceDbContext db, ReviewRound round, CancellationToken token)
    {
        var state = await CalibrationState.LoadAsync(db, round, null, token);
        static YearPersonDto Face(PerformanceReview r) => new(r.SubjectEmployeeId, r.SubjectDisplayName, r.SubjectOrgUnitName, YearStandings.Reviewed, null);
        var label = state.Levels.ToDictionary(l => l.Value, l => l.Label);
        string Level(int value) => label.GetValueOrDefault(value) ?? value.ToString(System.Globalization.CultureInfo.InvariantCulture);
        var ready = state.Reviews.Where(state.Ready).OrderBy(r => r.SubjectDisplayName, StringComparer.OrdinalIgnoreCase).ToList();
        var lookedAt = ready.Where(r => state.Flagged(r) && state.Decided(r)).ToList();
        var asRated = ready.Except(lookedAt).ToList();
        var writing = state.Reviews.Where(CalibrationState.Writing).OrderBy(r => r.SubjectDisplayName, StringComparer.OrdinalIgnoreCase).ToList();
        // The examples the "who it reaches" cards are told through: the first person going out, and their manager.
        var first = ready.FirstOrDefault();
        return new YearReleaseDto(asRated.Count, asRated.Take(YearStandings.CompanyFaces).Select(Face).ToList(),
            lookedAt.Select(r => new YearDecisionDto(r.SubjectEmployeeId, r.SubjectDisplayName, Level(state.Original(r)), Level(state.Rating(r)),
                state.Original(r) == state.Rating(r))).ToList(),
            state.Reviews.Count(state.ToLookAt), writing.Count, writing.Take(YearStandings.CompanyFaces).Select(Face).ToList(),
            ready.Select(r => r.Id).ToList(), round.Version)
        {
            Spread = state.Levels.OrderBy(l => l.Value).Select(l => new YearLevelCountDto(l.Value, l.Label, ready.Count(r => state.Rating(r) == l.Value))).ToList(),
            ExamplePerson = first is null ? null : Face(first),
            ExampleManager = first is null ? null : new YearManagerExampleDto(first.ReviewerEmployeeId, first.ReviewerDisplayName,
                ready.Count(r => r.ReviewerEmployeeId == first.ReviewerEmployeeId)),
        };
    }

    /// <summary>What the drafted round opens, read the day HR looks (the goals' grades are read again on the day it opens).</summary>
    private static async Task<YearRoundOpensDto> OpensAsync(PerformanceDbContext db, PerformanceCycle cycle, ReviewRound draft, DateOnly today,
        IReadOnlySet<Guid> waiting, CancellationToken token)
    {
        var subjects = (await db.ReviewRoundSubjects.AsNoTracking().Where(s => s.ReviewRoundId == draft.Id && !s.IsExcluded)
            .OrderBy(s => s.SubjectDisplayName)
            .Select(s => new { s.SubjectEmployeeId, s.SubjectDisplayName, s.ReviewerEmployeeId, s.ReviewerDisplayName }).ToListAsync(token))
            .Where(s => !waiting.Contains(s.SubjectEmployeeId)).ToList();
        var ids = subjects.Select(s => s.SubjectEmployeeId).ToList();
        var goals = await (from objective in db.Objectives.AsNoTracking()
                           join plan in db.EmployeePlans.AsNoTracking() on objective.EmployeePlanId equals plan.Id
                           where plan.CycleId == cycle.Id && plan.State == PlanLifecycleState.Approved && ids.Contains(plan.EmployeeId)
                                 && objective.State != ObjectiveLifecycleState.Archived
                           select objective.Id).CountAsync(token);
        var managers = subjects.Where(s => s.ReviewerEmployeeId != null).GroupBy(s => s.ReviewerEmployeeId)
            .Select(g => g.First().ReviewerDisplayName ?? string.Empty).ToList();
        var schedule = draft.ScheduleFor(draft.OpensOn is DateOnly on && on > today ? on : today);
        return new YearRoundOpensDto(subjects.Count, subjects.Take(3).Select(s => s.SubjectDisplayName).ToList(),
            draft.PeerInputEnabled ? subjects.Count * Reviews.PeerAffinity.Picks : 0, managers.Count, managers.Take(3).ToList(), goals,
            draft.SelfAssessmentEnabled, draft.PeerInputEnabled, draft.SelfAssessmentEnabled ? schedule.SelfAssessment : null, schedule.ManagerAssessment)
        {
            CalibrationOn = cycle.CalibrationOn,
        };
    }

    /// <summary>What HR's next move is from this phase, and who it changes for.</summary>
    public static async Task<YearMoveDto?> NextMoveAsync(PerformanceDbContext db, PerformanceCycle cycle, CyclePhase phase, DateOnly today,
        IReadOnlyList<YearStandings.Person> everyone, CancellationToken token, IReadOnlySet<Guid>? waiting = null)
    {
        switch (phase)
        {
            case CyclePhase.Planning:
            {
                // Planning closes for whoever has no approved plan yet; their drafts stay theirs to finish.
                var affected = everyone.Where(p => p.Step == CyclePhase.Planning).Select(YearStandings.ToDto).ToList();
                var canMove = today >= cycle.StartDate;
                return new YearMoveDto(phase, CyclePhase.Execution, MoveClosePlanning, canMove, canMove ? null : BlockerNotStarted,
                    null, today, affected.Count, affected);
            }
            case CyclePhase.Execution:
            {
                // The year moves to Review by launching the round drafted for it; the self-review opens for its people.
                var draft = await db.ReviewRounds.AsNoTracking()
                    .Where(r => r.CycleId == cycle.Id && r.State == ReviewRoundState.Draft)
                    .OrderByDescending(r => r.CreatedAt).FirstOrDefaultAsync(token);
                var affected = everyone.Where(p => p.Step <= CyclePhase.Execution).Select(YearStandings.ToDto).ToList();
                return new YearMoveDto(phase, CyclePhase.Review, MoveLaunchRound, draft is not null, draft is null ? BlockerNoDraftRound : null,
                    draft?.Id, null, affected.Count, affected)
                {
                    OpensOn = draft?.OpensOn,
                    Opens = draft is null ? null : await OpensAsync(db, cycle, draft, today, waiting ?? new HashSet<Guid>(), token),
                };
            }
            case CyclePhase.Review:
            case CyclePhase.ResultsOut:
            {
                // Results go out for whatever is ready (D-35); flagged reviews still to look at and reviews still being
                // written go out by themselves once they are. The first result out already moves the year on, so a release
                // that stopped midway is still the next move until every ready result is out (B-869).
                var round = await db.ReviewRounds.AsNoTracking()
                    .FirstOrDefaultAsync(r => r.CycleId == cycle.Id && r.State == ReviewRoundState.Active, token);
                if (round is null)
                    return phase == CyclePhase.ResultsOut ? null
                        : new YearMoveDto(phase, CyclePhase.ResultsOut, MoveRelease, false, BlockerNothingReady, null, null, 0, []);
                var release = await ReleaseAsync(db, round, token);
                var readyIds = release.ReviewIds.ToHashSet();
                var affected = everyone.Where(p => p.ReviewId is Guid id && readyIds.Contains(id)).Select(YearStandings.ToDto).ToList();
                var canMove = affected.Count > 0;
                if (phase == CyclePhase.ResultsOut && !canMove) return null;
                return new YearMoveDto(phase, CyclePhase.ResultsOut, MoveRelease, canMove, canMove ? null : BlockerNothingReady,
                    round.Id, null, affected.Count, affected) { Release = release };
            }
            default:
                return null;
        }
    }
}

/// <summary>Managers with a person of theirs they haven't held a 1:1 with in the last six weeks, most people first.</summary>
public static class ManagersWithoutOneOnOne
{
    public const int Weeks = 6;

    public static async Task<IReadOnlyList<YearManagerDto>> ListAsync(PerformanceDbContext db, Guid cycleId, DateOnly today, CancellationToken token)
    {
        var since = today.AddDays(-Weeks * 7).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var pairs = await db.Participants.AsNoTracking()
            .Where(p => p.CycleId == cycleId && p.ManagerEmployeeId != null && p.ManagerEmployeeId != p.EmployeeId)
            .Select(p => new { Manager = p.ManagerEmployeeId!.Value, p.ManagerDisplayName, Report = p.EmployeeId }).ToListAsync(token);
        var met = (await (from meeting in db.OneOnOneMeetings.AsNoTracking()
                          join series in db.OneOnOneSeries.AsNoTracking() on meeting.SeriesId equals series.Id
                          where meeting.State == OneOnOneMeetingState.Completed && meeting.CompletedAt >= since
                          select new { series.ManagerEmployeeId, series.ReportEmployeeId }).Distinct().ToListAsync(token))
            .Select(m => (m.ManagerEmployeeId, m.ReportEmployeeId)).ToHashSet();
        return pairs.Where(p => !met.Contains((p.Manager, p.Report))).GroupBy(p => p.Manager)
            .Select(g => new YearManagerDto(g.Key, g.First().ManagerDisplayName ?? string.Empty, g.Count()))
            .OrderByDescending(m => m.People).ThenBy(m => m.Name, StringComparer.OrdinalIgnoreCase).ToList();
    }
}

public sealed class NudgeManagersHandler(PerformanceDbContext db, IPerformanceAudit audit, IPerformanceNotifications notifications)
    : ICommandHandler<NudgeManagersCommand, Result<NudgeResultDto>>
{
    public async Task<Result<NudgeResultDto>> Handle(NudgeManagersCommand command, CancellationToken token)
    {
        if (!command.Actor.IsAdministrator)
            return Result.Failure<NudgeResultDto>(PerformanceErrors.Forbidden(PerformanceErrors.Codes.CycleInvalid, "Only an administrator nudges managers about their one-on-ones."));
        var cycle = await db.Cycles.AsNoTracking().FirstOrDefaultAsync(c => c.Id == command.CycleId, token);
        if (cycle is null) return Result.Failure<NudgeResultDto>(PerformanceErrors.NotFound("Cycle", command.CycleId));
        if (!cycle.IsActive)
            return Result.Failure<NudgeResultDto>(PerformanceErrors.InvalidState(PerformanceErrors.Codes.CycleNotActive, "Only a running year takes a nudge."));

        var managers = await ManagersWithoutOneOnOne.ListAsync(db, cycle.Id, PerformanceClock.Today, token);
        var me = command.Actor.EmployeeId;
        var actorName = await db.Participants.AsNoTracking().Where(p => p.CycleId == cycle.Id && p.EmployeeId == me)
            .Select(p => p.DisplayName).FirstOrDefaultAsync(token) ?? "HR";
        var nudgeId = Guid.NewGuid();
        foreach (var manager in managers)
        {
            notifications.EnqueueYearNudge(cycle.TenantId, cycle.Id, manager.EmployeeId, me, actorName, "oneOnOne",
                PerformanceNotificationTemplates.OneOnOnesPath, nudgeId);
            audit.Record(cycle.TenantId, "Cycle", cycle.Id, cycle.Id, PerformanceAuditActions.YearNudged,
                new { to = manager.EmployeeId, step = "oneOnOne" });
        }
        await db.SaveChangesAsync(token);
        return new NudgeResultDto(managers.Count(m => m.EmployeeId != me), []);
    }
}

public sealed class GetYearHandler(PerformanceDbContext db, ICoreWorkforceClient? workforce = null) : IQueryHandler<GetYearQuery, Result<YearDto>>
{
    public async Task<Result<YearDto>> Handle(GetYearQuery request, CancellationToken token)
    {
        var cycle = await CyclePolicy.Visible(db.Cycles.AsNoTracking(), db.Participants.AsNoTracking(), db.PerformanceReviews.AsNoTracking(), request.Actor)
            .FirstOrDefaultAsync(c => c.Id == request.CycleId, token);
        if (cycle is null) return Result.Failure<YearDto>(PerformanceErrors.NotFound("Cycle", request.CycleId));
        return await YearComposer.ComposeAsync(db, cycle, request.Actor, token, workforce);
    }
}

/// <summary>
/// Everyone in these standings at the viewer's reach, by name (B-465): what a step's count opens. The same reach as the
/// year itself, so a manager gets their own people and anyone else only themselves.
/// </summary>
public sealed class GetYearPeopleHandler(PerformanceDbContext db, ICoreWorkforceClient? workforce = null)
    : IQueryHandler<GetYearPeopleQuery, Result<IReadOnlyList<YearPersonDto>>>
{
    public async Task<Result<IReadOnlyList<YearPersonDto>>> Handle(GetYearPeopleQuery request, CancellationToken token)
    {
        var cycle = await CyclePolicy.Visible(db.Cycles.AsNoTracking(), db.Participants.AsNoTracking(), db.PerformanceReviews.AsNoTracking(), request.Actor)
            .FirstOrDefaultAsync(c => c.Id == request.CycleId, token);
        if (cycle is null) return Result.Failure<IReadOnlyList<YearPersonDto>>(PerformanceErrors.NotFound("Cycle", request.CycleId));
        var everyone = await YearStandings.LoadAsync(db, cycle.Id, PerformanceClock.UtcNow, token);
        var people = YearComposer.Reach(everyone, request.Actor).People.Where(p => request.Standings.Contains(p.Standing)).ToList();
        var keys = await YearStandings.KeysAsync(workforce, people.Select(p => p.EmployeeId), token);
        return people.Select(p => YearStandings.ToDto(p) with { EmployeeKey = keys.GetValueOrDefault(p.EmployeeId) }).ToList();
    }
}

/// <summary>
/// Moves the year on as previewed: closing planning is the year's own move; Review and Results out go through the
/// round's launch and release, so the year never says something the round didn't do.
/// </summary>
public sealed class MoveYearOnHandler(PerformanceDbContext db, IPerformanceAudit audit, ISender sender, ICoreWorkforceClient? workforce = null)
    : ICommandHandler<MoveYearOnCommand, Result<YearDto>>
{
    public async Task<Result<YearDto>> Handle(MoveYearOnCommand command, CancellationToken token)
    {
        var cycle = await db.Cycles.FirstOrDefaultAsync(c => c.Id == command.CycleId, token);
        if (cycle is null) return Result.Failure<YearDto>(PerformanceErrors.NotFound("Cycle", command.CycleId));
        if (!cycle.IsActive)
            return Result.Failure<YearDto>(PerformanceErrors.InvalidState(PerformanceErrors.Codes.CycleNotActive, "Only an Active year moves on."));
        if (VersionGuard.Check(cycle, command.ExpectedVersion) is { } stale)
            return Result.Failure<YearDto>(stale);

        var today = PerformanceClock.Today;
        var phase = YearPhase.Of(cycle, today, await YearPhases.EvidenceAsync(db, cycle.Id, token))!.Value;
        var everyone = await YearStandings.LoadAsync(db, cycle.Id, PerformanceClock.UtcNow, token);
        var move = await YearComposer.NextMoveAsync(db, cycle, phase, today, everyone, token);
        if (move is null || move.To != command.To)
            return Result.Failure<YearDto>(PerformanceErrors.InvalidState(PerformanceErrors.Codes.CycleNotMovable,
                move is null ? "The year is at its last step." : $"The year is in {phase}; its next step is {move.To}."));
        if (!move.CanMove)
            return Result.Failure<YearDto>(PerformanceErrors.InvalidState(PerformanceErrors.Codes.CycleNotMovable, Reason(move.Blocker!)));

        switch (move.Kind)
        {
            case YearComposer.MoveClosePlanning:
                var before = cycle.PlanningDeadline;
                cycle.ClosePlanning(today);
                audit.Record(cycle.TenantId, "Cycle", cycle.Id, cycle.Id, PerformanceAuditActions.CyclePlanningClosed,
                    new { before = new { planningDeadline = before }, after = new { planningDeadline = cycle.PlanningDeadline, cycle.PlanningClosedOn }, affected = move.Affected });
                await db.SaveChangesAsync(token);
                break;
            case YearComposer.MoveLaunchRound:
                var launched = await sender.Send(new LaunchReviewRoundCommand(move.RoundId!.Value, await RoundVersionAsync(move.RoundId.Value, token)), token);
                if (launched.IsFailure) return Result.Failure<YearDto>(launched.Error);
                break;
            default:
                var released = await sender.Send(new FinalizeReviewRoundCommand(move.RoundId!.Value, await RoundVersionAsync(move.RoundId.Value, token),
                    null, command.Actor.EmployeeId), token);
                if (released.IsFailure) return Result.Failure<YearDto>(released.Error);
                break;
        }

        var moved = await db.Cycles.AsNoTracking().FirstAsync(c => c.Id == cycle.Id, token);
        return await YearComposer.ComposeAsync(db, moved, command.Actor, token, workforce);
    }

    private Task<uint> RoundVersionAsync(Guid roundId, CancellationToken token)
        => db.ReviewRounds.AsNoTracking().Where(r => r.Id == roundId).Select(r => r.Version).FirstAsync(token);

    private static string Reason(string blocker) => blocker switch
    {
        YearComposer.BlockerNotStarted => "The year has not started yet.",
        YearComposer.BlockerNoDraftRound => "Draft a review round first; launching it moves the year to Review.",
        _ => "No review is ready to release yet.",
    };
}

/// <summary>
/// A nudge tells one person what the year waits on from them, opening where to act. Whoever holds the step gets it: the
/// person for their plan, update, self-review or acknowledgement; their manager for a plan or review waiting on them.
/// </summary>
public sealed class NudgeHandler(PerformanceDbContext db, IPerformanceAudit audit, IPerformanceNotifications notifications)
    : ICommandHandler<NudgeCommand, Result<NudgeResultDto>>
{
    public async Task<Result<NudgeResultDto>> Handle(NudgeCommand command, CancellationToken token)
    {
        var cycle = await CyclePolicy.Visible(db.Cycles.AsNoTracking(), db.Participants.AsNoTracking(), db.PerformanceReviews.AsNoTracking(), command.Actor)
            .FirstOrDefaultAsync(c => c.Id == command.CycleId, token);
        if (cycle is null) return Result.Failure<NudgeResultDto>(PerformanceErrors.NotFound("Cycle", command.CycleId));
        if (command.EmployeeIds.Count > 200 || command.EmployeeIds.Count == 0 && command.Standings.Count == 0)
            return Result.Failure<NudgeResultDto>(PerformanceErrors.Validation(PerformanceErrors.Codes.CycleInvalid, "Choose up to 200 people, or the standings, to nudge."));

        var everyone = await YearStandings.LoadAsync(db, cycle.Id, PerformanceClock.UtcNow, token);
        var me = command.Actor.EmployeeId;
        // Administrators reach anyone in the year, a manager their own people, and anyone their own step (D-49: "Nudge Mariam").
        var reach = everyone.Where(p => command.Actor.IsAdministrator || p.ManagerEmployeeId == me || (me != Guid.Empty && p.EmployeeId == me))
            .ToDictionary(p => p.EmployeeId);
        var actorName = everyone.FirstOrDefault(p => p.EmployeeId == me)?.Name
            ?? everyone.FirstOrDefault(p => p.ManagerEmployeeId == me)?.ManagerName
            ?? "HR";

        var nudged = 0;
        var skipped = new List<Guid>();
        var nudgeId = Guid.NewGuid();
        var chosen = command.EmployeeIds
            .Concat(reach.Values.Where(p => command.Standings.Contains(p.Standing) && p.EmployeeId != me).Select(p => p.EmployeeId))
            .Distinct();
        foreach (var employeeId in chosen)
        {
            if (!reach.TryGetValue(employeeId, out var person) || Target(cycle.Id, person) is not { } target
                || target.Recipient == me)
            {
                skipped.Add(employeeId);
                continue;
            }
            notifications.EnqueueYearNudge(cycle.TenantId, cycle.Id, target.Recipient, me, actorName, target.StepKey, target.Path, nudgeId);
            audit.Record(cycle.TenantId, "Cycle", cycle.Id, cycle.Id, PerformanceAuditActions.YearNudged,
                new { about = person.EmployeeId, to = target.Recipient, step = target.StepKey, person.Standing });
            nudged++;
        }
        await db.SaveChangesAsync(token);
        return new NudgeResultDto(nudged, skipped);
    }

    private sealed record NudgeTarget(Guid Recipient, string StepKey, string Path);

    private static NudgeTarget? Target(Guid cycleId, YearStandings.Person person) => person.Standing switch
    {
        YearStandings.NotStarted or YearStandings.Drafting or YearStandings.Returned
            => new(person.EmployeeId, "plan", $"/performance/goals?cycle={cycleId}"),
        YearStandings.Submitted when person.ManagerEmployeeId is Guid manager
            => new(manager, "approve", PerformanceNotificationTemplates.TeamPath),
        YearStandings.LastMonth or YearStandings.Earlier or YearStandings.Never => new(person.EmployeeId, "progress", $"/performance/goals?cycle={cycleId}"),
        YearStandings.SelfReview => new(person.EmployeeId, "selfReview", PerformanceNotificationTemplates.ReviewPath(person.ReviewId!.Value)),
        YearStandings.WithManager when person.ManagerEmployeeId is Guid manager
            => new(manager, "review", PerformanceNotificationTemplates.ReviewPath(person.ReviewId!.Value)),
        YearStandings.Released => new(person.EmployeeId, "acknowledge", PerformanceNotificationTemplates.ReviewPath(person.ReviewId!.Value)),
        _ => null,
    };
}
