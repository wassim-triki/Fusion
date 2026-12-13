using EY.HRPlatform.Performance.Domain.Audit;
using EY.HRPlatform.Performance.Domain.Conversations;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Notifications;
using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Domain.Plans;
using EY.HRPlatform.Performance.Domain.Progress;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Features.Cycles;
using EY.HRPlatform.Performance.Features.Security.Policies;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>
/// The year's domain (B-405 slice 2, D-34, D-55, D-58): one phase rule that never goes backwards, HR moving the year on
/// with a dry run, the steps with who is in each, and nudges that reach only the nudger's own people.
/// </summary>
public sealed class YearTests
{
    private static readonly DateOnly Today = DateOnly.FromDateTime(DateTime.UtcNow);
    private static readonly DateOnly Start = Today.AddDays(-10);
    private static readonly DateOnly End = Today.AddMonths(11);

    [Fact]
    public async Task The_year_places_each_person_in_their_furthest_step_at_the_viewers_reach()
    {
        var w = await World.ArrangeAsync();
        await using var db = w.Store.NewContext();
        var hr = new CycleVisibilityActor(Guid.NewGuid(), true, "Tenant");
        var year = (await new GetYearHandler(db).Handle(new(w.Cycle.Id, hr), default)).Value;

        Assert.Equal(CyclePhase.Planning, year.Phase);
        Assert.Equal(YearComposer.ScopeCompany, year.Scope);
        Assert.Equal(4, year.Steps.Count);
        Assert.Equal([CyclePhase.Planning, CyclePhase.Execution, CyclePhase.Review, CyclePhase.ResultsOut], year.Steps.Select(s => s.Phase));
        Assert.Equal([YearStepState.Current, YearStepState.Ahead, YearStepState.Ahead, YearStepState.Ahead], year.Steps.Select(s => s.State));
        var planning = year.Steps[0];
        Assert.Equal(["Nour", "Sami"], Names(planning));
        Assert.Equal(YearStandings.NotStarted, Standing(planning, "Nour"));
        Assert.Equal(YearStandings.Submitted, Standing(planning, "Sami"));
        Assert.Equal(["Yasmine"], Names(year.Steps[1]));
        Assert.Equal(YearStandings.Never, Standing(year.Steps[1], "Yasmine"));
        Assert.True(year.Steps[1].Estimated);
        Assert.Equal(cycle(w).PlanningDeadline.AddDays(1), year.Steps[1].Start);

        // HR's next move: close planning today, for the two people without an approved plan.
        var move = Assert.IsType<YearMoveDto>(year.NextMove);
        Assert.Equal(YearComposer.MoveClosePlanning, move.Kind);
        Assert.Equal(CyclePhase.Execution, move.To);
        Assert.True(move.CanMove);
        Assert.Equal(Today, move.PlanningDeadline);
        Assert.Equal(["Nour", "Sami"], move.People.Select(p => p.Name));

        // A manager sees their own people by name; an employee sees only themselves; neither sees a move.
        var lina = (await new GetYearHandler(db).Handle(new(w.Cycle.Id, new CycleVisibilityActor(w.Lina, false, null)), default)).Value;
        Assert.Equal(YearComposer.ScopeTeam, lina.Scope);
        Assert.Equal(["Nour", "Sami"], Names(lina.Steps[0]));
        Assert.Empty(Names(lina.Steps[1]));
        Assert.Null(lina.Me);
        Assert.Null(lina.NextMove);
        var nour = (await new GetYearHandler(db).Handle(new(w.Cycle.Id, new CycleVisibilityActor(w.Nour, false, null)), default)).Value;
        Assert.Equal(YearComposer.ScopeYou, nour.Scope);
        Assert.Equal(1, nour.Total);
        Assert.Equal(["Nour"], Names(nour.Steps[0]));
        var sami = (await new GetYearHandler(db).Handle(new(w.Cycle.Id, new CycleVisibilityActor(w.Sami, false, null)), default)).Value;
        Assert.Equal((w.Sami, CyclePhase.Planning, YearStandings.Submitted, w.Lina, "Lina"),
            (sami.Me!.EmployeeId, sami.Me.Step, sami.Me.Standing, sami.Me.ManagerEmployeeId, sami.Me.ManagerName));

        static PerformanceCycle cycle(World w) => w.Cycle;
    }

    [Fact]
    public async Task HR_moves_the_year_on_as_previewed_and_a_stale_or_wrong_step_is_refused()
    {
        var w = await World.ArrangeAsync();
        await using var db = w.Store.NewContext();
        var hr = new CycleVisibilityActor(Guid.NewGuid(), true, "Tenant");
        var audit = new TestPerformanceAudit(db);
        var handler = new MoveYearOnHandler(db, audit, new NoSender());

        var wrongStep = await handler.Handle(new(w.Cycle.Id, CyclePhase.Review, w.Cycle.Version, hr), default);
        Assert.Equal("Cycle.NotMovable", wrongStep.Error.Code);
        var stale = await handler.Handle(new(w.Cycle.Id, CyclePhase.Execution, w.Cycle.Version + 1, hr), default);
        Assert.Equal("Performance.Stale", stale.Error.Code);

        var moved = await handler.Handle(new(w.Cycle.Id, CyclePhase.Execution, w.Cycle.Version, hr), default);
        Assert.True(moved.IsSuccess);
        Assert.Equal(CyclePhase.Execution, moved.Value.Phase);
        Assert.Equal(Today, moved.Value.PlanningClosedOn);
        Assert.Equal(YearStepState.Done, moved.Value.Steps[0].State);
        Assert.Equal(Today, moved.Value.Steps[0].End);
        // The people still in Planning stay there to finish; the year's next move is now the round's launch.
        Assert.Equal(2, moved.Value.Steps[0].Count);
        Assert.Equal(YearComposer.MoveLaunchRound, moved.Value.NextMove!.Kind);
        Assert.False(moved.Value.NextMove.CanMove);
        Assert.Equal(YearComposer.BlockerNoDraftRound, moved.Value.NextMove.Blocker);
        Assert.Equal(1, await db.AuditEntries.CountAsync(e => e.Action == PerformanceAuditActions.CyclePlanningClosed && e.ResourceId == w.Cycle.Id));

        var again = await handler.Handle(new(w.Cycle.Id, CyclePhase.Execution, moved.Value.Version, hr), default);
        Assert.Equal("Cycle.NotMovable", again.Error.Code);
    }

    [Fact]
    public async Task A_nudge_reaches_the_nudgers_own_people_and_tells_whoever_holds_the_step()
    {
        var w = await World.ArrangeAsync();
        await using var db = w.Store.NewContext();
        var handler = new NudgeHandler(db, new TestPerformanceAudit(db), new PerformanceNotifications(db));

        // Lina manages Nour (not started: Nour is told) and Sami (submitted: the plan waits on Lina herself, so nobody else is told).
        var byLina = await handler.Handle(new(w.Cycle.Id, [w.Nour, w.Sami, w.Yasmine, w.Lina], [], new CycleVisibilityActor(w.Lina, false, null)), default);
        Assert.True(byLina.IsSuccess);
        Assert.Equal(1, byLina.Value.Nudged);
        Assert.Equal(new HashSet<Guid> { w.Sami, w.Yasmine, w.Lina }, byLina.Value.Skipped.ToHashSet());
        var toNour = Assert.Single(await db.Notifications.Where(n => n.RecipientEmployeeId == w.Nour).ToListAsync());
        Assert.Equal(PerformanceNotificationKind.YearNudge, toNour.Kind);
        Assert.Equal("YearNudge.plan", toNour.TitleKey);
        Assert.Equal("Lina", toNour.ActorName);

        // HR reaches everyone: Sami's submitted plan nudges Lina, Yasmine's quiet goals nudge Yasmine.
        var byHr = await handler.Handle(new(w.Cycle.Id, [w.Sami, w.Yasmine], [], new CycleVisibilityActor(Guid.NewGuid(), true, "Tenant")), default);
        Assert.Equal(2, byHr.Value.Nudged);
        Assert.Equal("YearNudge.approve", (await db.Notifications.SingleAsync(n => n.RecipientEmployeeId == w.Lina)).TitleKey);
        Assert.Equal("YearNudge.progress", (await db.Notifications.SingleAsync(n => n.RecipientEmployeeId == w.Yasmine)).TitleKey);
        Assert.Equal(3, await db.AuditEntries.CountAsync(e => e.Action == PerformanceAuditActions.YearNudged));

        // Anyone may nudge whoever holds their own step (D-49): Sami's plan waits on Lina; Nour's own plan is Nour's to write.
        var bySami = await handler.Handle(new(w.Cycle.Id, [w.Sami], [], new CycleVisibilityActor(w.Sami, false, null)), default);
        Assert.Equal(1, bySami.Value.Nudged);
        Assert.Equal(2, await db.Notifications.CountAsync(n => n.RecipientEmployeeId == w.Lina));
        var byNour = await handler.Handle(new(w.Cycle.Id, [w.Nour, w.Yasmine], [], new CycleVisibilityActor(w.Nour, false, null)), default);
        Assert.Equal(0, byNour.Value.Nudged);
        Assert.Equal(new HashSet<Guid> { w.Nour, w.Yasmine }, byNour.Value.Skipped.ToHashSet());

        // By standing, a nudge reaches everyone in it at the caller's reach, not only the faces on screen.
        var notStarted = await handler.Handle(new(w.Cycle.Id, [], [YearStandings.NotStarted, YearStandings.Never], new CycleVisibilityActor(w.Lina, false, null)), default);
        Assert.Equal(1, notStarted.Value.Nudged);
        Assert.Equal(2, await db.Notifications.CountAsync(n => n.RecipientEmployeeId == w.Nour));
        Assert.Equal(1, await db.Notifications.CountAsync(n => n.RecipientEmployeeId == w.Yasmine));
        var empty = await handler.Handle(new(w.Cycle.Id, [], [], new CycleVisibilityActor(w.Lina, false, null)), default);
        Assert.True(empty.IsFailure);
    }

    [Fact]
    public async Task A_count_opens_its_people_at_the_viewers_reach_and_no_further()
    {
        var w = await World.ArrangeAsync();
        await using var db = w.Store.NewContext();
        var handler = new GetYearPeopleHandler(db);
        string[] planning = [YearStandings.NotStarted, YearStandings.Submitted, YearStandings.Never];

        var hr = (await handler.Handle(new(w.Cycle.Id, planning, new CycleVisibilityActor(Guid.NewGuid(), true, "Tenant")), default)).Value;
        Assert.Equal(["Nour", "Sami", "Yasmine"], hr.Select(p => p.Name));
        Assert.Equal("Karim", hr.Single(p => p.Name == "Yasmine").ManagerName);
        var onlyNever = (await handler.Handle(new(w.Cycle.Id, [YearStandings.Never], new CycleVisibilityActor(Guid.NewGuid(), true, "Tenant")), default)).Value;
        Assert.Equal(["Yasmine"], onlyNever.Select(p => p.Name));

        // A manager gets their own people, never another manager's; an employee only themselves.
        var lina = (await handler.Handle(new(w.Cycle.Id, planning, new CycleVisibilityActor(w.Lina, false, null)), default)).Value;
        Assert.Equal(["Nour", "Sami"], lina.Select(p => p.Name));
        var nour = (await handler.Handle(new(w.Cycle.Id, planning, new CycleVisibilityActor(w.Nour, false, null)), default)).Value;
        Assert.Equal(["Nour"], nour.Select(p => p.Name));

        // Another company's administrator finds no such year.
        await using var elsewhere = w.Store.NewContext(new TestTenantContext(Guid.NewGuid()));
        var other = await new GetYearPeopleHandler(elsewhere).Handle(new(w.Cycle.Id, planning, new CycleVisibilityActor(Guid.NewGuid(), true, "Tenant")), default);
        Assert.True(other.IsFailure);
    }

    [Fact]
    public async Task A_manager_reads_their_people_by_goal_state_and_hr_the_company_goals_that_came_along()
    {
        var w = await World.ArrangeAsync();
        var tenant = w.Store.TenantId;
        await using (var arrange = w.Store.NewContext())
        {
            var plan = await arrange.EmployeePlans.SingleAsync(p => p.EmployeeId == w.Yasmine);
            Objective Goal(string title, ObjectiveStatus status)
            {
                var goal = Objective.CreateEmployee(tenant, w.Cycle.Id, plan.Id, w.Yasmine, title, null, null, Start, End,
                    ObjectiveMeasurement.ManualPercentage(), 50m, Start, End, Start, End);
                goal.ReportStatus(status, DateTime.UtcNow);
                return goal;
            }
            var last = PerformanceCycle.CreateDraft(tenant, "2025", Start.AddYears(-1), Start.AddDays(-1), Start.AddYears(-1).AddDays(20)).Activated();
            last.Close();
            var company = Objective.CreateStrategic(tenant, last.Id, "Grow the company", null, w.Karim, last.StartDate, last.EndDate,
                ObjectiveMeasurement.ManualPercentage(), last.StartDate, last.EndDate);
            company.Publish();
            arrange.Cycles.Add(last);
            arrange.Objectives.AddRange(Goal("Ship the API", ObjectiveStatus.OffTrack), Goal("Write the runbooks", ObjectiveStatus.AtRisk),
                company, company.CarryInto(w.Cycle.Id, null, Start, End));
            await arrange.SaveChangesAsync();
        }
        await using var db = w.Store.NewContext();

        var karim = (await new GetYearHandler(db).Handle(new(w.Cycle.Id, new CycleVisibilityActor(w.Karim, false, null)), default)).Value;
        var yasmine = Assert.Single(karim.Steps[1].Groups.SelectMany(g => g.People));
        Assert.Equal((YearStandings.Never, ObjectiveStatus.OffTrack, "Ship the API", 0),
            (yasmine.Standing, yasmine.GoalState, yasmine.GoalTitle, yasmine.MoreGoals));
        Assert.Null(karim.CompanyGoals);

        var hr = (await new GetYearHandler(db).Handle(new(w.Cycle.Id, new CycleVisibilityActor(Guid.NewGuid(), true, "Tenant")), default)).Value;
        var goals = Assert.IsType<YearCompanyGoalsDto>(hr.CompanyGoals);
        Assert.Equal((0, "2025", "Grow the company"), (goals.Published, goals.FromYear, Assert.Single(goals.Carried).Title));
        // The company never reads a person's goal state.
        Assert.All(hr.Steps.SelectMany(s => s.Groups).SelectMany(g => g.People), p => Assert.Null(p.GoalState));
    }

    private static string[] Names(YearStepDto step) => step.Groups.SelectMany(g => g.People).Select(p => p.Name).OrderBy(n => n).ToArray();

    private static string Standing(YearStepDto step, string name) => step.Groups.Single(g => g.People.Any(p => p.Name == name)).Standing;

    private sealed class NoSender : ISender
    {
        public Task<TResponse> Send<TResponse>(IRequest<TResponse> request, CancellationToken cancellationToken = default) => throw new NotSupportedException();
        public Task Send<TRequest>(TRequest request, CancellationToken cancellationToken = default) where TRequest : IRequest => throw new NotSupportedException();
        public Task<object?> Send(object request, CancellationToken cancellationToken = default) => throw new NotSupportedException();
        public IAsyncEnumerable<TResponse> CreateStream<TResponse>(IStreamRequest<TResponse> request, CancellationToken cancellationToken = default) => throw new NotSupportedException();
        public IAsyncEnumerable<object?> CreateStream(object request, CancellationToken cancellationToken = default) => throw new NotSupportedException();
    }

    [Fact]
    public async Task HR_nudges_the_managers_without_a_recent_1on1_and_only_HR_may()
    {
        var w = await World.ArrangeAsync();
        await using var db = w.Store.NewContext();
        var now = DateTime.UtcNow;
        // Lina met Nour last week but not Sami; Karim met Yasmine: only Lina has someone she hasn't met in six weeks.
        foreach (var (manager, report, name) in new[] { (w.Lina, w.Nour, "Lina"), (w.Karim, w.Yasmine, "Karim") })
        {
            var (series, meeting) = OneOnOneSeries.Start(w.Store.TenantId, manager, report, OneOnOneCadence.Weekly, manager, now.AddDays(-7), now.AddDays(-8), name, "Report");
            meeting.Complete(series, manager, now.AddDays(-7));
            db.AddRange(series, meeting);
        }
        await db.SaveChangesAsync();
        var lapsed = await ManagersWithoutOneOnOne.ListAsync(db, w.Cycle.Id, Today, default);
        Assert.Equal((w.Lina, 1), (Assert.Single(lapsed).EmployeeId, lapsed[0].People));

        var handler = new NudgeManagersHandler(db, new TestPerformanceAudit(db), new PerformanceNotifications(db));
        var refused = await handler.Handle(new(w.Cycle.Id, new CycleVisibilityActor(w.Lina, false, null)), default);
        Assert.True(refused.IsFailure);
        Assert.Empty(await db.Notifications.ToListAsync());

        var sent = await handler.Handle(new(w.Cycle.Id, new CycleVisibilityActor(Guid.NewGuid(), true, "Tenant")), default);
        Assert.Equal(1, sent.Value.Nudged);
        var told = Assert.Single(await db.Notifications.ToListAsync());
        Assert.Equal((w.Lina, "YearNudge.oneOnOne"), (told.RecipientEmployeeId, told.TitleKey));

        // Another company never finds the year.
        await using var other = w.Store.NewContext(new TestTenantContext(Guid.NewGuid()));
        Assert.True((await new NudgeManagersHandler(other, new TestPerformanceAudit(other), new PerformanceNotifications(other))
            .Handle(new(w.Cycle.Id, new CycleVisibilityActor(Guid.NewGuid(), true, "Tenant")), default)).IsFailure);
    }

    /// <summary>Lina manages Nour (no plan) and Sami (plan submitted); Yasmine, under Karim, has an approved plan nobody updated.</summary>
    public sealed record World(TestStore Store, PerformanceCycle Cycle, Guid Lina, Guid Nour, Guid Sami, Guid Karim, Guid Yasmine)
    {
        public static async Task<World> ArrangeAsync(TestStore? store = null)
        {
            store ??= TestStore.ForNewTenant();
            var tenant = store.TenantId;
            var cycle = PerformanceCycle.CreateDraft(tenant, "2026", Start, End, Today.AddDays(20)).Activated();
            Guid lina = Guid.NewGuid(), nour = Guid.NewGuid(), sami = Guid.NewGuid(), karim = Guid.NewGuid(), yasmine = Guid.NewGuid();
            var pNour = Participant.Create(tenant, cycle.Id, nour, "Nour", null, null, "Product", lina, "Lina", false, Start);
            var pSami = Participant.Create(tenant, cycle.Id, sami, "Sami", null, null, "Product", lina, "Lina", false, Start);
            var pYasmine = Participant.Create(tenant, cycle.Id, yasmine, "Yasmine", null, null, "Engineering", karim, "Karim", false, Start);
            var samiPlan = EmployeePlan.Create(tenant, cycle.Id, pSami.Id, sami, "Sami", "Product", lina, "Lina");
            samiPlan.Submit(sami, new PlanSubmissionFacts(1, true, 100m, false, true, PlanAlignmentPolicy.Optional));
            var yasminePlan = EmployeePlan.Create(tenant, cycle.Id, pYasmine.Id, yasmine, "Yasmine", "Engineering", karim, "Karim");
            yasminePlan.Submit(yasmine, new PlanSubmissionFacts(1, true, 100m, false, true, PlanAlignmentPolicy.Optional));
            yasminePlan.Approve(karim);
            await using var db = store.NewContext();
            db.Cycles.Add(cycle);
            db.Participants.AddRange(pNour, pSami, pYasmine);
            db.EmployeePlans.AddRange(samiPlan, yasminePlan);
            await db.SaveChangesAsync();
            return new(store, cycle, lina, nour, sami, karim, yasmine);
        }
    }
}
