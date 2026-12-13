using EY.HRPlatform.Performance.Features.Calibration;
using EY.HRPlatform.Performance.Domain.Calibration;
using EY.HRPlatform.Performance.Domain.Common;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Domain.Plans;
using EY.HRPlatform.Performance.Domain.Progress;
using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Features.Cycles;
using EY.HRPlatform.Performance.Features.OneOnOnes;
using EY.HRPlatform.Performance.Features.Plans;
using EY.HRPlatform.Performance.Features.Security.Policies;
using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Infrastructure.Identity;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.SharedKernel.Api;
using EY.HRPlatform.SharedKernel.CQRS;
using EY.HRPlatform.SharedKernel.Results;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Features.Work;

/// <summary>What the caller may act on, from the token; responsibility itself is read from Performance state.</summary>
public sealed record WorkActor(Guid EmployeeId, Guid UserId, bool Participates, bool ReviewsReports, bool Administers, bool Calibrates);

public sealed record GetWorkItemsQuery(WorkActor Actor) : IQuery<Result<IReadOnlyList<FusionWorkItemDto>>>;

/// <summary>
/// The caller's Performance work, derived at request time from the active Cycle and the active review rounds
/// (P3: one list, never stored). Each rule mirrors the surface where the work is done: My Plan's planning
/// state, the plan decision authority, open update requests, the review work queue, calibration sessions
/// and round finalization. Items carry absolute app paths and stable ids. Work another person is blocked on (a plan
/// decision, a peer list, peer input, a feedback request, an update request) carries when they started waiting.
/// </summary>
public sealed class GetWorkItemsHandler(PerformanceDbContext db, ICoreWorkforceClient? workforce = null,
    INotificationAudienceClient? audience = null)
    : IQueryHandler<GetWorkItemsQuery, Result<IReadOnlyList<FusionWorkItemDto>>>
{
    private const string Module = "performance";

    public async Task<Result<IReadOnlyList<FusionWorkItemDto>>> Handle(GetWorkItemsQuery query, CancellationToken token)
    {
        var actor = query.Actor;
        var items = new List<FusionWorkItemDto>();
        var today = PerformanceClock.Today;
        var cycle = await db.Cycles.AsNoTracking().Where(c => c.State == CycleLifecycleState.Active)
            .OrderByDescending(c => c.StartDate).FirstOrDefaultAsync(token);

        if (cycle is not null && actor.EmployeeId != Guid.Empty)
        {
            if (actor.Participates) await PlanningAsync(cycle, actor.EmployeeId, today, items, token);
            if (actor.ReviewsReports)
            {
                await TeamGoalAsync(cycle, actor.EmployeeId, items, token);
                await PlanDecisionsAsync(cycle, actor.EmployeeId, items, token);
                await OffTrackAsync(cycle, actor.EmployeeId, items, token);
                await MidYearCheckInAsync(cycle, actor.EmployeeId, today, items, token);
            }
            await UpdateRequestsAsync(cycle, actor.EmployeeId, items, token);
        }
        if (actor.EmployeeId != Guid.Empty)
        {
            await AssessmentsAsync(actor, today, items, token);
            await PeerWorkAsync(actor, today, items, token);
            await FeedbackRequestsAsync(actor.EmployeeId, items, token);
            await OneOnOneActionsAsync(actor.EmployeeId, today, items, token);
            if (actor.ReviewsReports) await OneOnOnesToBookAsync(actor.EmployeeId, items, token);
        }
        if (actor.Calibrates || actor.Administers) await RoundsAsync(actor, items, token);
        var photos = await PhotosAsync(items, token);
        return Result.Success<IReadOnlyList<FusionWorkItemDto>>(items
            .Select(item => item.ActionLabel is null && ActionLabels.TryGetValue(item.Kind, out var label) ? item with { ActionLabel = label } : item)
            .Select(item => item.Subject is { EmployeeId: { } id } subject && photos.TryGetValue(id, out var photo)
                ? item with { Subject = subject with { PhotoUrl = photo } } : item)
            .Select(item => item.People is { Count: > 0 } people
                ? item with { People = people.Select(p => p.EmployeeId is { } id && photos.TryGetValue(id, out var photo) ? p with { PhotoUrl = photo } : p).ToList() }
                : item)
            .ToList());
    }

    /// <summary>The photos of the people the items are about, in one Core HR read; none when Core HR can't answer (B-437).</summary>
    private async Task<IReadOnlyDictionary<Guid, string>> PhotosAsync(IReadOnlyList<FusionWorkItemDto> items, CancellationToken token)
    {
        var ids = items.Select(item => item.Subject?.EmployeeId)
            .Concat(items.SelectMany(item => item.People ?? []).Select(p => p.EmployeeId)).OfType<Guid>().Distinct().ToList();
        if (workforce is null || ids.Count == 0) return new Dictionary<Guid, string>();
        try
        {
            return (await workforce.ResolveAsync(PerformanceClock.UtcNow, ids, token))
                .Where(person => !string.IsNullOrEmpty(person.PhotoUrl))
                .ToDictionary(person => person.EmployeeId, person => person.PhotoUrl!);
        }
        catch (HttpRequestException) { return new Dictionary<Guid, string>(); }
    }

    /// <summary>What each kind's button does, said as the outcome (DESIGN §8), never a bare "Open".</summary>
    private static readonly IReadOnlyDictionary<string, string> ActionLabels = new Dictionary<string, string>
    {
        ["team-goal"] = "Write the team's goal",
        ["plan-write"] = "Continue your plan",
        ["plan-revise"] = "Revise your plan",
        ["plan-decision"] = "Read it",
        ["goals-off-track"] = "Open the plan",
        ["one-on-one-book"] = "Open 1:1s",
        ["mid-year-check-in"] = "Open the 1:1",
        ["update-request"] = "Update progress",
        ["feedback-request"] = "Answer",
        ["one-on-one-action"] = "Open the 1:1",
        ["self-assessment"] = "Start",
        ["manager-assessment"] = "Write the review",
        ["peer-input"] = "Give input",
        ["acknowledge-result"] = "Read it",
        ["carried-goal"] = "Look",
        ["calibration"] = "Look at it",
        ["round-release"] = "Release results",
    };

    private static string Id(string kind, Guid resourceId) => $"{Module}:{kind}:{resourceId}";

    /// <summary>The sidebar destination each item is counted under: the workspace where that kind of work lives.</summary>
    internal static class Sections
    {
        public const string Plan = "/performance/goals";
        public const string Reviews = "/performance/reviews";
        public const string Feedback = "/performance/feedback";
        public const string OneOnOnes = "/performance/one-on-ones";
    }

    /// <summary>
    /// A team the caller leads that has no goal yet (D-157): asked from the launch, due a week in, first on Home because the
    /// team's plans pick it up (D-160). Gone once the team's goal is published.
    /// </summary>
    private async Task TeamGoalAsync(PerformanceCycle cycle, Guid employeeId, List<FusionWorkItemDto> items, CancellationToken token)
    {
        var units = (await EY.HRPlatform.Performance.Features.Goals.UnitsWithoutGoal.ListAsync(db, cycle.Id, token)).Where(u => u.HeadEmployeeId == employeeId).ToList();
        if (units.Count == 0) return;
        var unitIds = units.Select(u => u.OrgUnitId).ToList();
        var people = await db.Participants.AsNoTracking()
            .Where(p => p.CycleId == cycle.Id && p.OrgUnitId != null && unitIds.Contains(p.OrgUnitId.Value) && p.EmployeeId != employeeId)
            .OrderBy(p => p.DisplayName).Select(p => new { p.OrgUnitId, p.EmployeeId, p.DisplayName }).ToListAsync(token);
        var due = YearSetup.TeamGoalsDueOn(cycle);
        foreach (var unit in units)
            items.Add(new FusionWorkItemDto(Id("team-goal", unit.OrgUnitId), Module, "team-goal",
                $"Write {Possessive(unit.Name)} goal", null, due,
                $"/performance/goals?tab=unit&cycle={cycle.Id}&write=1", Section: Sections.Plan)
            {
                People = people.Where(p => p.OrgUnitId == unit.OrgUnitId).Select(p => new FusionWorkSubjectDto(p.DisplayName, p.EmployeeId)).ToList(),
            });
    }

    /// <summary>A participant in planning whose plan isn't submitted, or came back returned.</summary>
    private async Task PlanningAsync(PerformanceCycle cycle, Guid employeeId, DateOnly today, List<FusionWorkItemDto> items, CancellationToken token)
    {
        if (await YearPhases.ComputeAsync(db, cycle, token) != CyclePhase.Planning) return;
        var participant = await db.Participants.AsNoTracking()
            .FirstOrDefaultAsync(p => p.CycleId == cycle.Id && p.EmployeeId == employeeId, token);
        if (participant is null) return;
        var plan = await db.EmployeePlans.AsNoTracking().Include(p => p.Decisions)
            .FirstOrDefaultAsync(p => p.CycleId == cycle.Id && p.EmployeeId == employeeId, token);
        if (plan is not null && plan.State != PlanLifecycleState.Draft) return;
        var returned = plan?.Decisions.OrderBy(d => d.DecidedAt).LastOrDefault()?.Kind == PlanDecisionKind.Returned;
        var open = plan?.OpenChangeRequests.Count ?? 0;
        var reviewer = plan?.ResponsibleManagerName ?? participant.ManagerDisplayName;
        items.Add(new(Id(returned ? "plan-revise" : "plan-write", plan?.Id ?? participant.Id), Module,
            returned ? "plan-revise" : "plan-write",
            // Her plan as one Needs you row (D-171): who it goes to, by when (the due line says the day).
            returned ? "Revise your plan" : reviewer is null ? $"Send your {cycle.Name} plan" : $"Send your {cycle.Name} plan to {FirstName(reviewer)}",
            !returned ? null
                : open == 1 ? "1 change to address"
                : open > 1 ? $"{open} changes to address"
                : "Your reviewer asked for changes",
            cycle.PlanningDeadline, "/performance/goals", Section: Sections.Plan,
            Steps: WorkSteps.Plan(returned, open, reviewer)));
    }

    /// <summary>
    /// Submitted plans waiting for the caller's decision as their responsible reviewer, longest waiting first, with their
    /// goals in place (D-84): each goal and its weight, or, put forward again after a return, only what changed since.
    /// </summary>
    private async Task PlanDecisionsAsync(PerformanceCycle cycle, Guid employeeId, List<FusionWorkItemDto> items, CancellationToken token)
    {
        var plans = await db.EmployeePlans.AsNoTracking().Include(p => p.Decisions)
            .Where(p => p.CycleId == cycle.Id && p.ResponsibleManagerId == employeeId && p.State == PlanLifecycleState.Submitted)
            .OrderBy(p => p.SubmittedAt).ToListAsync(token);
        if (plans.Count == 0) return;
        var planIds = plans.Select(p => p.Id).ToList();
        var goals = (await db.Objectives.AsNoTracking().Include(o => o.Measurement)
                .Where(o => o.EmployeePlanId != null && planIds.Contains(o.EmployeePlanId.Value) && o.State != ObjectiveLifecycleState.Archived)
                .ToListAsync(token))
            .GroupBy(o => o.EmployeePlanId!.Value).ToDictionary(g => g.Key, g => g.OrderBy(o => o.CreatedAt).ToList());
        var today = PerformanceClock.Today;
        foreach (var plan in plans)
        {
            var own = goals.GetValueOrDefault(plan.Id) ?? [];
            var answered = plan.AnsweredReturn;
            var first = FirstName(plan.EmployeeDisplayName);
            // Goals without a weight share the plan evenly.
            var even = own.Count == 0 ? 0m : Math.Round(100m / own.Count, 2);
            var lines = answered is null
                ? own.Select(goal => goal.PlanWeight ?? even)
                    .Select((share, i) => new FusionWorkLineDto(own[i].Title, $"{share:0.##}% of the plan", Share: share)).ToList()
                : PlanChanges.Since(answered.GoalsSnapshot, own.Select(PlansComposer.Snapshot).ToList()).Select(ChangeLine).ToList();
            // One line each on a manager's Home (D-173): whose plan, since when; the goals open under it.
            var context = answered is not null ? $"Changed as you asked, {Goals(own.Count).ToLowerInvariant()}" : Goals(own.Count);
            var title = plan.SubmittedAt is DateTime sent
                ? $"{plan.EmployeeDisplayName}'s plan waits on you since {sent.ToString("ddd d MMM", System.Globalization.CultureInfo.InvariantCulture)}"
                : $"{plan.EmployeeDisplayName}'s plan waits on you";
            // Answered in place on Home (D-66), each answer saying what it did (D-111).
            items.Add(new FusionWorkItemDto(Id("plan-decision", plan.Id), Module, "plan-decision",
                title,
                context,
                null,
                PerformanceNotificationTemplates.PlanPath(cycle.Id, plan.Id), new FusionWorkSubjectDto(plan.EmployeeDisplayName, plan.EmployeeId), Sections.Plan,
                WaitingSince: plan.SubmittedAt,
                Decision: new FusionWorkDecisionDto(
                    $"/cycles/{cycle.Id}/plans/{plan.Id}/decision/approve", $"/cycles/{cycle.Id}/plans/{plan.Id}/decision/return", "Ask for a change",
                    "Approve the plan",
                    new FusionWorkDoneDto($"{first}'s plan is approved",
                        own.Count == 0 ? $"{first} is told" : $"{first} is told; {(own.Count == 1 ? "the goal is" : $"the {own.Count} goals are")} now live on Goals")))
            {
                Lines = lines,
            });
        }
    }

    /// <summary>The first word of a display name, as rows say people ("Tarek's plan is approved").</summary>
    private static string Possessive(string name) => name.EndsWith('s') ? $"{name}'" : $"{name}'s";

    private static string FirstName(string displayName) => displayName.Trim().Split(' ', 2)[0];

    /// <summary>A goal changed since the return, said in a few words.</summary>
    private static FusionWorkLineDto ChangeLine(PlanGoalChange change) => change.Kind switch
    {
        PlanChanges.Added => new(change.Title, "New"),
        PlanChanges.Removed => new(change.Title, "Taken out"),
        _ => new(change.Title, string.Join(", ", change.Fields.Select(field => field.Field switch
        {
            PlanChanges.Weight => $"Weight {field.Before ?? "even"} → {field.After ?? "even"}",
            PlanChanges.Measure => $"Measure now {field.After}",
            _ => "Renamed",
        }))),
    };

    /// <summary>
    /// A person whose goals the caller reviews went at risk or off track and the caller hasn't answered yet (D-05, D-84):
    /// one row per person, with the goals, their latest words, and the two answers in place. The row says when the person
    /// last updated any of them.
    /// </summary>
    private async Task OffTrackAsync(PerformanceCycle cycle, Guid employeeId, List<FusionWorkItemDto> items, CancellationToken token)
    {
        var flagged = await (from objective in db.Objectives.AsNoTracking()
                             join plan in db.EmployeePlans.AsNoTracking() on objective.EmployeePlanId equals plan.Id
                             where plan.CycleId == cycle.Id && plan.ResponsibleManagerId == employeeId
                                && plan.State == PlanLifecycleState.Approved && objective.State != ObjectiveLifecycleState.Archived
                                && (objective.CurrentStatus == ObjectiveStatus.AtRisk || objective.CurrentStatus == ObjectiveStatus.OffTrack)
                                && objective.StatusAcknowledgedAt == null
                             orderby objective.Title
                             select new { objective.Id, objective.Title, objective.CurrentStatus, objective.LastProgressAt, objective.StatusSince,
                                 PlanId = plan.Id, plan.EmployeeId, plan.EmployeeDisplayName })
            .ToListAsync(token);
        if (flagged.Count == 0) return;
        var ids = flagged.Select(o => o.Id).ToList();
        var notes = (await db.ProgressUpdates.AsNoTracking()
                .Where(u => ids.Contains(u.ObjectiveId) && u.ContextNote != null && u.ContextNote != "")
                .Select(u => new { u.ObjectiveId, u.ContextNote, u.RecordedAt }).ToListAsync(token))
            .ToLookup(u => u.ObjectiveId);
        var people = flagged.Select(o => o.EmployeeId).Distinct().ToList();
        var talking = (await db.OneOnOneSeries.AsNoTracking()
            .Where(s => s.ManagerEmployeeId == employeeId && s.EndedAt == null && people.Contains(s.ReportEmployeeId))
            .Select(s => s.ReportEmployeeId).ToListAsync(token)).ToHashSet();

        foreach (var person in flagged.GroupBy(o => o.PlanId).OrderByDescending(g => g.Max(o => o.StatusSince)))
        {
            var first = person.First();
            var name = FirstName(first.EmployeeDisplayName);
            var off = person.Count(o => o.CurrentStatus == ObjectiveStatus.OffTrack);
            var risk = person.Count() - off;
            var title = off > 0 && risk > 0 ? $"{name} has {off} off track and {risk} at risk"
                : person.Count() == 1 ? $"{name}'s goal is {(off > 0 ? "off track" : "at risk")}"
                : $"{name}'s {person.Count()} goals are {(off > 0 ? "off track" : "at risk")}";
            var updated = person.Max(o => o.LastProgressAt);
            var quote = person.SelectMany(o => notes[o.Id]).OrderByDescending(n => n.RecordedAt).FirstOrDefault()?.ContextNote;
            var actions = new List<FusionWorkActionDto>();
            if (talking.Contains(first.EmployeeId))
                actions.Add(new("Talk it over", $"/cycles/{cycle.Id}/plans/{first.PlanId}/attention/talk-it-over",
                    Done: new($"On the agenda for your next 1:1 with {name}")));
            actions.Add(new("Ask for an update", $"/cycles/{cycle.Id}/plans/{first.PlanId}/attention/ask-for-update", Primary: true,
                Done: new($"{name} is asked for an update", $"{name} is told; the update shows on Goals")));
            items.Add(new FusionWorkItemDto(Id("goals-off-track", first.PlanId), Module, "goals-off-track", title,
                updated is DateTime at ? $"Last update {Day(at)}" : "No update yet",
                null, PerformanceNotificationTemplates.PlanPath(cycle.Id, first.PlanId),
                new FusionWorkSubjectDto(first.EmployeeDisplayName, first.EmployeeId), Sections.Plan)
            {
                Lines = person.Select(o =>
                {
                    var word = o.CurrentStatus == ObjectiveStatus.OffTrack ? "Off track" : "At risk";
                    return new FusionWorkLineDto(o.Title, o.StatusSince is DateTime since ? $"{word} since {Day(since)}" : word,
                        o.CurrentStatus == ObjectiveStatus.OffTrack ? "bad" : "warn");
                }).ToList(),
                Quote = quote,
                Actions = actions,
            });
        }
    }

    private static string Day(DateTime at) => at.ToString("d MMM", System.Globalization.CultureInfo.InvariantCulture);

    private static string Goals(int count) => count == 1 ? "1 goal" : $"{count} goals";

    /// <summary>
    /// The year's mid-year check-in (B-680): for two weeks from its day, each person the caller has 1:1s with, until the
    /// check-in is on a 1:1 of theirs on or after that day. Put on the next 1:1's agenda in place. People without 1:1s
    /// already have their own row to book one.
    /// </summary>
    private async Task MidYearCheckInAsync(PerformanceCycle cycle, Guid employeeId, DateOnly today, List<FusionWorkItemDto> items,
        CancellationToken token)
    {
        if (MidYearCheckIn.Window(cycle, today) is not { } window) return;
        var (opens, due) = window;
        var series = await db.OneOnOneSeries.AsNoTracking()
            .Where(s => s.ManagerEmployeeId == employeeId && s.EndedAt == null).ToListAsync(token);
        if (series.Count == 0) return;
        var ids = series.Select(s => s.Id).ToList();
        var from = opens.ToDateTime(TimeOnly.MinValue);
        var meetings = (await db.OneOnOneMeetings.AsNoTracking().Include(m => m.Agenda)
            .Where(m => ids.Contains(m.SeriesId) && m.ScheduledAt >= from).ToListAsync(token)).ToLookup(m => m.SeriesId);
        foreach (var one in series.OrderBy(s => s.ReportName))
        {
            if (meetings[one.Id].Any(m => MidYearCheckIn.Covers(m, opens))) continue;
            var name = FirstName(one.ReportName);
            var next = meetings[one.Id].Where(m => m.State == Domain.Conversations.OneOnOneMeetingState.Upcoming).MinBy(m => m.ScheduledAt);
            items.Add(new FusionWorkItemDto(Id("mid-year-check-in", one.Id), Module, "mid-year-check-in", $"Mid-year check-in with {name}",
                next is null ? "No 1:1 coming up" : $"Next 1:1 {Day(next.ScheduledAt)}", due, PerformanceNotificationTemplates.OneOnOnePath(one.Id),
                new FusionWorkSubjectDto(one.ReportName, one.ReportEmployeeId), Sections.OneOnOnes)
            {
                Actions = next is null ? null :
                [
                    new("Put it on the agenda", $"/one-on-ones/with/{one.ReportEmployeeId}/mid-year-check-in", Primary: true,
                        Done: new($"On the agenda for your 1:1 with {name} on {Day(next.ScheduledAt)}")),
                ],
            });
        }
    }

    /// <summary>
    /// The caller's direct reports, by Core HR, with no 1:1s together yet (D-39, D-84): booked in place at a time both are
    /// free. Without a time zone from Identity the row still shows and opens 1:1s, with no times offered.
    /// </summary>
    private async Task OneOnOnesToBookAsync(Guid employeeId, List<FusionWorkItemDto> items, CancellationToken token)
    {
        if (workforce is null) return;
        var now = PerformanceClock.UtcNow;
        IReadOnlyList<WorkforceSnapshot> reports;
        WorkforceSnapshot? me;
        try
        {
            reports = (await workforce.GetDirectReportsAsync(now, [employeeId], token)).Where(r => r.IsActive && r.EmployeeId != employeeId).ToList();
            if (reports.Count == 0) return;
            me = (await workforce.ResolveAsync(now, [employeeId], token)).SingleOrDefault(p => p.EmployeeId == employeeId);
        }
        catch (HttpRequestException) { return; }
        if (me is null) return;
        var reportIds = reports.Select(r => r.EmployeeId).ToList();
        var meeting = (await db.OneOnOneSeries.AsNoTracking()
            .Where(s => s.ManagerEmployeeId == employeeId && s.EndedAt == null && reportIds.Contains(s.ReportEmployeeId))
            .Select(s => s.ReportEmployeeId).ToListAsync(token)).ToHashSet();
        var unbooked = reports.Where(r => !meeting.Contains(r.EmployeeId)).OrderBy(r => r.DisplayName).ToList();
        if (unbooked.Count == 0) return;
        string? zoneId = null;
        if (audience is not null)
        {
            try
            {
                var read = await audience.ReadAsync(unbooked.Select(r => r.EmployeeId).ToList(), token);
                zoneId = read.TimeZone;
                // Only people who have joined Fusion (B-609): an invitation not yet accepted isn't someone to book with.
                var joined = read.Recipients.Select(recipient => recipient.EmployeeId).ToHashSet();
                unbooked = unbooked.Where(r => joined.Contains(r.EmployeeId)).ToList();
                if (unbooked.Count == 0) return;
            }
            catch (HttpRequestException) { }
        }
        var zone = OneOnOneFreeTimes.Zone(zoneId);
        IReadOnlyList<int>? workingDays = null;
        if (zoneId is not null)
        {
            try { workingDays = await workforce.GetWorkingDaysAsync(token); }
            catch (HttpRequestException) { }
        }
        foreach (var report in unbooked)
        {
            var slots = workingDays is null ? [] : await OneOnOneFreeTimes.ForAsync(db, zone, workingDays, me, report, now, token);
            items.Add(new FusionWorkItemDto(Id("one-on-one-book", report.EmployeeId), Module, "one-on-one-book",
                $"No 1:1s with {FirstName(report.DisplayName)} yet", slots.Count > 0 ? "Times you're both free" : null, null,
                PerformanceNotificationTemplates.OneOnOnesPath, new FusionWorkSubjectDto(report.DisplayName, report.EmployeeId), Sections.OneOnOnes)
            {
                Booking = slots.Count > 0
                    ? new FusionWorkBookingDto(slots, $"/one-on-ones/with/{report.EmployeeId}/book",
                        new($"Your 1:1 with {FirstName(report.DisplayName)} is booked", "It's in both calendars"))
                    : null,
            });
        }
    }

    /// <summary>Open update requests addressed to the caller: one objective opens in record mode, the plan opens the plan.</summary>
    private async Task UpdateRequestsAsync(PerformanceCycle cycle, Guid employeeId, List<FusionWorkItemDto> items, CancellationToken token)
    {
        var open = await (from request in db.UpdateRequests.AsNoTracking()
                          where request.CycleId == cycle.Id && request.EmployeeId == employeeId && request.State == UpdateRequestState.Open
                          join objective in db.Objectives.AsNoTracking() on request.ObjectiveId equals objective.Id into targets
                          from objective in targets.DefaultIfEmpty()
                          orderby request.RequestedAt descending
                          select new { request.Id, request.PlanId, request.ObjectiveId, request.RequestedByEmployeeId, request.RequestedByName, request.RequestedAt, Title = objective == null ? null : objective.Title })
            .ToListAsync(token);
        items.AddRange(open.Select(r => new FusionWorkItemDto(Id("update-request", r.Id), Module, "update-request",
            r.ObjectiveId is null ? "Update progress on your plan" : $"Update progress on {r.Title}",
            $"{r.RequestedByName} asked for an update", null,
            r.ObjectiveId is Guid objectiveId
                ? PerformanceNotificationTemplates.ObjectivePath(cycle.Id, objectiveId, record: true)
                : PerformanceNotificationTemplates.PlanPath(cycle.Id, r.PlanId),
            new FusionWorkSubjectDto(r.RequestedByName, r.RequestedByEmployeeId), Sections.Plan, WaitingSince: r.RequestedAt)));
    }

    /// <summary>Feedback the caller was asked for and hasn't answered or declined, while the request is open. Not cycle-bound.</summary>
    private async Task FeedbackRequestsAsync(Guid employeeId, List<FusionWorkItemDto> items, CancellationToken token)
    {
        var waiting = await db.FeedbackRequests.AsNoTracking()
            .Where(r => r.State == Domain.Conversations.FeedbackRequestState.Open
                && r.Invitees.Any(i => i.EmployeeId == employeeId && i.Status == Domain.Conversations.FeedbackInviteeStatus.Waiting))
            .OrderBy(r => r.DueDate).ToListAsync(token);
        items.AddRange(waiting.Select(r => new FusionWorkItemDto(Id("feedback-request", r.Id), Module, "feedback-request",
            $"Feedback for {r.RequesterName}", r.Question, r.DueDate, PerformanceNotificationTemplates.FeedbackRequestPath(r.Id),
            new FusionWorkSubjectDto(r.RequesterName, r.RequesterEmployeeId), Sections.Feedback, WaitingSince: r.RequestedAt)));
    }

    /// <summary>The caller's open 1:1 action items in an active series, once due within three days or overdue. Not cycle-bound.</summary>
    private async Task OneOnOneActionsAsync(Guid employeeId, DateOnly today, List<FusionWorkItemDto> items, CancellationToken token)
    {
        var horizon = today.AddDays(3);
        var due = await (from action in db.OneOnOneActionItems.AsNoTracking()
                         join series in db.OneOnOneSeries.AsNoTracking() on action.SeriesId equals series.Id
                         where action.OwnerEmployeeId == employeeId && action.DoneAt == null && action.DueDate != null
                               && action.DueDate <= horizon && series.EndedAt == null
                               && (series.ManagerEmployeeId == employeeId || series.ReportEmployeeId == employeeId)
                         orderby action.DueDate
                         select new { ActionId = action.Id, action.Text, action.DueDate, SeriesId = series.Id, series.ManagerEmployeeId, series.ManagerName, series.ReportName })
            .ToListAsync(token);
        items.AddRange(due.Select(a => new FusionWorkItemDto(Id("one-on-one-action", a.ActionId), Module, "one-on-one-action", a.Text,
            $"1:1 with {(a.ManagerEmployeeId == employeeId ? a.ReportName : a.ManagerName)}", a.DueDate,
            PerformanceNotificationTemplates.OneOnOnePath(a.SeriesId), Section: Sections.OneOnOnes)
        {
            // Ticked done in place on Home (D-177): a PUT of { done: true } to this path.
            Actions = [new FusionWorkActionDto("Mark done", $"/one-on-ones/{a.SeriesId}/actions/{a.ActionId}/done", Primary: true)]
        }));
    }

    /// <summary>The round name, and how late the task is once past its current due date.</summary>
    private static string? LateNote(DateOnly? due, DateOnly today)
    {
        var late = ReviewReminderSchedule.DaysLate(due, today);
        return late switch { 0 => null, 1 => "A day late", _ => $"{late} days late" };
    }

    private static string LateContext(string roundName, DateOnly? due, DateOnly today)
    {
        var late = ReviewReminderSchedule.DaysLate(due, today);
        return late switch { 0 => roundName, 1 => $"{roundName} · a day late", _ => $"{roundName} · {late} days late" };
    }

    /// <summary>
    /// Peer input work: each peer answers their open request on Home (D-74), and the person acknowledges a released result.
    /// </summary>
    private async Task PeerWorkAsync(WorkActor actor, DateOnly today, List<FusionWorkItemDto> items, CancellationToken token)
    {
        var me = actor.EmployeeId;
        if (actor.Participates)
        {
            var asked = await (from request in db.PeerRequests.AsNoTracking()
                               join round in db.ReviewRounds.AsNoTracking() on request.ReviewRoundId equals round.Id
                               join review in db.PerformanceReviews.AsNoTracking() on request.ReviewId equals review.Id
                               where round.State == ReviewRoundState.Active && request.PeerEmployeeId == me && request.State == PeerRequestState.Open
                               orderby request.DueDate
                               select new { request.Id, request.SubjectDisplayName, request.DueDate, request.RequestedAt, review.ReviewerDisplayName }).ToListAsync(token);
            items.AddRange(asked.Select(r => new FusionWorkItemDto(Id("peer-input", r.Id), Module, "peer-input",
                $"Peer input on {r.SubjectDisplayName}, asked by {WorkSteps.FirstName(r.ReviewerDisplayName)}", LateNote(r.DueDate, today), r.DueDate,
                PerformanceNotificationTemplates.PeerRequestPath(r.Id), new FusionWorkSubjectDto(r.SubjectDisplayName), Sections.Reviews,
                WaitingSince: r.RequestedAt)));

            var unacknowledged = await (from review in db.PerformanceReviews.AsNoTracking()
                                        join round in db.ReviewRounds.AsNoTracking() on review.ReviewRoundId equals round.Id
                                        where review.SubjectEmployeeId == me && review.State == PerformanceReviewState.Finalized
                                              && review.AcknowledgedAt == null
                                        orderby review.FinalizedAt descending
                                        select new { review.Id, RoundName = round.Name }).ToListAsync(token);
            items.AddRange(unacknowledged.Select(r => new FusionWorkItemDto(Id("acknowledge-result", r.Id), Module, "acknowledge-result",
                $"Read and acknowledge your {r.RoundName}", null, null, PerformanceNotificationTemplates.ReviewPath(r.Id), Section: Sections.Reviews)));

            // Her goals carried into next year's draft plan wait for a keep or drop (D-57, D-74), listed after the result.
            var carried = await (from objective in db.Objectives.AsNoTracking()
                                 join plan in db.EmployeePlans.AsNoTracking() on objective.EmployeePlanId equals plan.Id
                                 join year in db.Cycles.AsNoTracking() on objective.CycleId equals year.Id
                                 where objective.AccountablePersonId == me && objective.OwnershipScope == ObjectiveOwnershipScope.Employee
                                       && objective.CarriedFromObjectiveId != null && objective.State == ObjectiveLifecycleState.Draft
                                       && plan.State == PlanLifecycleState.Draft && year.State == CycleLifecycleState.Draft
                                 orderby objective.CreatedAt
                                 select new { objective.Id, objective.Title, objective.CycleId, YearName = year.Name }).ToListAsync(token);
            items.AddRange(carried.Select(g => new FusionWorkItemDto(Id("carried-goal", g.Id), Module, "carried-goal",
                $"Keep or drop your goal carried into {g.YearName}: {g.Title}", null, null, PerformanceNotificationTemplates.GoalsPath(g.CycleId), Section: Sections.Plan)));
        }
    }

    /// <summary>
    /// The review work queue's own rule: the subject in self-assessment, the reviewer in manager assessment. A reviewer's
    /// reviews to write are listed ready first, then drafts, then the self-reviews that are late (D-185), each with what
    /// it waits on in lines: when the self-review came in or the draft was saved, and how many colleagues answered.
    /// </summary>
    private async Task AssessmentsAsync(WorkActor actor, DateOnly today, List<FusionWorkItemDto> items, CancellationToken token)
    {
        var me = actor.EmployeeId;
        var reviewActor = new ReviewActor(me, false, CanParticipate: actor.Participates, CanReviewReports: actor.ReviewsReports);
        var due = await (from review in ReviewPolicy.Readable(db.PerformanceReviews.AsNoTracking(), reviewActor)
                         join round in db.ReviewRounds.AsNoTracking() on review.ReviewRoundId equals round.Id
                         where round.State == ReviewRoundState.Active
                            && ((review.State == PerformanceReviewState.SelfAssessment && review.SubjectEmployeeId == me
                                    && review.SelfAssessmentEnabled && review.SelfAssessment.SubmittedAt == null)
                                || (review.State == PerformanceReviewState.ManagerAssessment && review.ReviewerEmployeeId == me
                                    && review.ManagerAssessment.SubmittedAt == null)
                                || (review.State == PerformanceReviewState.SelfAssessment && review.ReviewerEmployeeId == me
                                    && review.SubjectEmployeeId != me && review.SelfAssessmentEnabled && review.SelfAssessment.SubmittedAt == null))
                         orderby review.CurrentStageDueDate, review.SubjectDisplayName
                         select new
                         {
                             review.Id, review.State, review.SubjectEmployeeId, review.SubjectDisplayName, review.ReviewerDisplayName,
                             review.CurrentStageDueDate, review.SelfAssessmentEnabled, review.CalibrationEnabled, RoundName = round.Name,
                             SelfDue = review.SelfAssessmentDueDate ?? round.SelfAssessmentDueDate,
                             ManagerDue = review.ManagerAssessmentDueDate ?? round.ManagerAssessmentDueDate,
                             SelfSubmittedAt = review.SelfAssessment.SubmittedAt, DraftSavedAt = review.ManagerAssessment.SavedAt,
                             Mine = review.SubjectEmployeeId == me,
                         })
            .ToListAsync(token);
        var reviewerIds = due.Where(r => !r.Mine).Select(r => r.Id).ToArray();
        var requests = reviewerIds.Length == 0 ? [] : await db.PeerRequests.AsNoTracking().Where(r => reviewerIds.Contains(r.ReviewId))
            .Select(r => new { r.ReviewId, r.State }).ToListAsync(token);
        var written = new List<(int Rank, FusionWorkItemDto Item)>();
        foreach (var review in due)
        {
            var self = review.Mine;
            if (self && !actor.Participates || !self && !actor.ReviewsReports) continue;
            if (self)
            {
                items.Add(new(Id("self-assessment", review.Id), Module, "self-assessment", "Write your self-review",
                    LateNote(review.CurrentStageDueDate, today), review.CurrentStageDueDate, PerformanceNotificationTemplates.ReviewPath(review.Id),
                    null, Sections.Reviews, WorkSteps.SelfAssessment(review.ReviewerDisplayName, review.SelfDue, review.ManagerDue, review.CalibrationEnabled)));
                continue;
            }
            var path = PerformanceNotificationTemplates.ReviewPath(review.Id);
            var mine = requests.Where(r => r.ReviewId == review.Id).ToList();
            var peers = mine.Count == 0 ? null : new FusionWorkLineDto($"{mine.Count(r => r.State == PeerRequestState.Answered)} of {mine.Count} peers answered");
            if (review.State == PerformanceReviewState.SelfAssessment)
            {
                // The self-review is only a line once it is late: before that it is the person's to write.
                if (ReviewReminderSchedule.DaysLate(review.CurrentStageDueDate, today) == 0) continue;
                List<FusionWorkLineDto> lines = [new($"Self-review not in, due {Day(review.CurrentStageDueDate)}", null, "warn")];
                if (peers is not null) lines.Add(peers);
                written.Add((2, new FusionWorkItemDto(Id("review-self-late", review.Id), Module, "review-self-late", review.SubjectDisplayName, null,
                    review.CurrentStageDueDate, path, new(review.SubjectDisplayName, review.SubjectEmployeeId), Sections.Reviews, ActionLabel: "Nudge")
                {
                    Lines = lines,
                    Actions = [new FusionWorkActionDto("Nudge", $"/reviews/{review.Id}/nudge-self", true, new($"{WorkSteps.FirstName(review.SubjectDisplayName)} is reminded"))],
                }));
                continue;
            }
            var drafted = review.DraftSavedAt is not null;
            var first = drafted ? $"Your draft, saved {Day(review.DraftSavedAt)}"
                : review.SelfSubmittedAt is not null ? $"Self-review in {Day(review.SelfSubmittedAt)}" : "Ready to write";
            List<FusionWorkLineDto> toWrite = [new(first)];
            if (peers is not null) toWrite.Add(peers);
            written.Add((drafted ? 1 : 0, new FusionWorkItemDto(Id("manager-assessment", review.Id), Module, "manager-assessment", review.SubjectDisplayName,
                null, review.CurrentStageDueDate, path, new(review.SubjectDisplayName, review.SubjectEmployeeId), Sections.Reviews,
                WorkSteps.ManagerAssessment(review.SubjectDisplayName, review.SelfAssessmentEnabled, review.ManagerDue, review.CalibrationEnabled),
                drafted ? "Continue" : "Write review") { Lines = toWrite }));
        }
        items.AddRange(written.OrderBy(w => w.Rank).Select(w => w.Item));
    }

    private static string Day(DateOnly? day) => day?.ToString("ddd d MMM", System.Globalization.CultureInfo.InvariantCulture) ?? "";
    private static string Day(DateTime? at) => at?.ToString("ddd d MMM", System.Globalization.CultureInfo.InvariantCulture) ?? "";

    /// <summary>
    /// HR's part of a running round (D-35): a calibrator hears of flagged reviews to look at (never their own); an
    /// administrator of results to release once nothing is still being written or waiting on a look.
    /// </summary>
    private async Task RoundsAsync(WorkActor actor, List<FusionWorkItemDto> items, CancellationToken token)
    {
        var rounds = await db.ReviewRounds.AsNoTracking().Where(round => round.State == ReviewRoundState.Active)
            .OrderBy(round => round.Name).ToListAsync(token);
        foreach (var round in rounds)
        {
            var state = await CalibrationState.LoadAsync(db, round, null, token);
            if (actor.Calibrates) await FlaggedAsync(round, state, actor, items, token);
            var ready = state.Reviews.Count(state.Ready);
            var waiting = state.Reviews.Count(r => CalibrationState.Writing(r) || state.ToLookAt(r));
            if (actor.Administers && ready > 0 && waiting == 0)
                items.Add(new(Id("round-release", round.Id), Module, "round-release",
                    ready == 1 ? "1 result to release" : $"{ready} results to release", round.Name, null,
                    PerformanceNotificationTemplates.YearPath, Section: Sections.Reviews, Steps: WorkSteps.RoundRelease(round.CalibrationEnabled)));
        }
    }

    /// <summary>
    /// Each flagged review the calibrator hasn't looked at (never their own), answered in place like a plan (B-497): who,
    /// the manager's level and why it's flagged, the manager's words, and Keep in one click. Changing the level needs a
    /// reason, so it stays on the calibration page ("Look at it").
    /// </summary>
    private async Task FlaggedAsync(ReviewRound round, CalibrationState state, WorkActor actor, List<FusionWorkItemDto> items, CancellationToken token)
    {
        var flagged = state.Reviews.Where(r => state.ToLookAt(r) && r.SubjectEmployeeId != actor.EmployeeId)
            .OrderBy(r => r.SubjectDisplayName, StringComparer.OrdinalIgnoreCase).ToList();
        if (flagged.Count == 0) return;
        var words = await GetCalibrationHandler.ManagerWordsAsync(db, flagged.Select(r => r.Id).ToArray(), round.Id, token);
        string Level(int value) => state.Levels.FirstOrDefault(l => l.Value == value)?.Label ?? value.ToString();
        foreach (var review in flagged)
        {
            var first = FirstName(review.SubjectDisplayName);
            var manager = FirstName(review.ReviewerDisplayName);
            var rating = state.Original(review);
            var level = Level(rating);
            var flag = state.Flags[review.Id];
            var why = flag.Kind switch
            {
                CalibrationFlagKind.Goals => $"their goals came out at {Math.Round((flag.Grade ?? 0) * 100)}%",
                CalibrationFlagKind.Moved when flag.LastRating is int last => last > rating
                    ? $"down from {Level(last)} last year" : $"up from {Level(last)} last year",
                CalibrationFlagKind.RatesHigh => $"{manager} rates higher than most managers",
                CalibrationFlagKind.RatesLow => $"{manager} rates lower than most managers",
                _ => "flagged for a look",
            };
            var version = state.Subject(review)?.Version ?? 0;
            items.Add(new FusionWorkItemDto(Id("calibration", review.Id), Module, "calibration",
                $"{manager} rated {first} {level}", $"{char.ToUpperInvariant(why[0])}{why[1..]} · {round.Name}", null,
                PerformanceNotificationTemplates.CalibrationPath(round.Id), new FusionWorkSubjectDto(review.SubjectDisplayName, review.SubjectEmployeeId),
                Sections.Reviews,
                Decision: new FusionWorkDecisionDto($"/review-rounds/{round.Id}/calibration/subjects/{review.Id}/keep?version={version}", null,
                    ApproveLabel: $"Keep {level}", Approved: new FusionWorkDoneDto($"{first} stays at {level}", $"{manager} is told")))
            {
                Quote = words.GetValueOrDefault(review.Id),
            });
        }
    }
}
