using EY.HRPlatform.Performance.Features.Plans;
using EY.HRPlatform.Performance.Domain.Common;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Domain.Plans;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Features.Cycles;
using EY.HRPlatform.Performance.Features.Population;
using EY.HRPlatform.Performance.Features.Work;
using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>Setting up a year and launching it (D-57, D-91): who's in, what comes along, the year before ending.</summary>
public sealed class BehaviorTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);

    private static YearPlanInput Plan(DateOnly start, DateOnly end, IReadOnlyList<Guid>? dropped = null)
        => new(end.AddDays(-45), end.AddDays(-14), start.AddMonths(6), end.AddDays(-30), end.AddDays(-25), end.AddDays(-20), true, dropped ?? []);

    /// <summary>A planned draft year that runs from <paramref name="start"/> for a year.</summary>
    private static PerformanceCycle Draft(Guid tenant, string name, DateOnly start, IReadOnlyList<Guid>? dropped = null)
    {
        var end = start.AddYears(1).AddDays(-1);
        var cycle = PerformanceCycle.CreateDraft(tenant, name, start, end, start.AddDays(30));
        var plan = Plan(start, end, dropped);
        cycle.PlanYear(plan.ReviewOpensOn, plan.ResultsOutOn, plan.MidYearCheckInOn, plan.SelfReviewsDueOn, plan.ManagerReviewsDueOn, plan.CalibrationOn, plan.JoinersJoin,
            plan.DroppedCompanyGoalIds!);
        return cycle;
    }

    private static Task<SharedKernel.Results.Result<YearLaunchDto>> LaunchAsync(TestStore store, FakeCoreWorkforceClient workforce, Guid cycleId,
        uint version)
    {
        var db = store.NewContext();
        return new LaunchYearHandler(db, store.Tenant, new PopulationResolutionService(workforce), new TestPerformanceAudit(db), new PerformanceNotifications(db))
            .Handle(new LaunchYearCommand(cycleId, version, Guid.Empty), default);
    }

    private static async Task<uint> VersionAsync(TestStore store, Guid cycleId)
    {
        await using var db = store.NewContext();
        return (await db.Cycles.AsNoTracking().SingleAsync(c => c.Id == cycleId)).Version;
    }

    [Fact]
    public async Task Launch_brings_everyone_in_core_hr_with_a_manager_and_freezes_a_snapshot()
    {
        var store = TestStore.ForNewTenant();
        var workforce = new FakeCoreWorkforceClient();
        var unit = Guid.NewGuid();
        var manager = Guid.NewGuid();
        workforce.Add("Amina", orgUnitId: unit, managerId: manager);
        workforce.Add("Rania", orgUnitId: unit); // no manager: left out, she can't be reviewed
        var cycle = Draft(store.TenantId, "FY2026", Start);
        await using (var db = store.NewContext())
        {
            db.CycleSettings.Add(CycleSettings.CreateDefault(store.TenantId));
            db.Cycles.Add(cycle);
            await db.SaveChangesAsync();
        }

        var launched = await LaunchAsync(store, workforce, cycle.Id, await VersionAsync(store, cycle.Id));

        Assert.True(launched.IsSuccess, launched.IsFailure ? launched.Error.Message : null);
        Assert.Equal(1, launched.Value.People);
        await using (var db = store.NewContext())
        {
            var active = await db.Cycles.Include(c => c.ActivationSnapshot).AsNoTracking().SingleAsync();
            Assert.Equal(CycleLifecycleState.Active, active.State);
            Assert.Equal(1, active.ActivationSnapshot!.ConfirmedParticipantCount);
            var participant = await db.Participants.AsNoTracking().SingleAsync();
            Assert.Equal(manager, participant.ManagerEmployeeId);
            Assert.Equal(ReviewerBasis.CoreManagerAtCycleStart, participant.ReviewerBasis);
            await AuditAssertions.RecordedAsync(db, "Cycle.Activated", cycle.Id, cycle.Id);
            // Everyone in is told, once.
            Assert.Single(await db.OutboxMessages.IgnoreQueryFilters().Where(m => m.Kind == Domain.Notifications.PerformanceNotificationKind.YearLaunched).ToListAsync());
        }
    }

    [Fact]
    public async Task First_year_company_goals_are_kept_in_the_draft_and_published_on_launch_and_teams_are_asked_for_theirs()
    {
        var store = TestStore.ForNewTenant();
        var workforce = new FakeCoreWorkforceClient();
        var resolver = new PopulationResolutionService(workforce);
        var owner = workforce.Add("Nadia", orgUnitId: Guid.NewGuid(), managerId: Guid.NewGuid()).EmployeeId;
        // Karim leads Structures: both its people report to him.
        var karim = workforce.Add("Karim", orgUnitId: Guid.NewGuid(), orgUnitName: "Direction", managerId: Guid.NewGuid()).EmployeeId;
        var structures = Guid.NewGuid();
        var yasmine = workforce.Add("Yasmine", orgUnitId: structures, orgUnitName: "Structures", managerId: karim).EmployeeId;
        workforce.Add("Omar", orgUnitId: structures, orgUnitName: "Structures", managerId: karim);
        var goal = new SetupCompanyGoalInput("Win more repeat work", owner,
            new MeasurementInput(MeasurementMethod.NumericTarget, 40m, 60m, "%", null));
        var plan = Plan(Start, End);
        var deadline = Start.AddDays(30);
        Guid cycleId;
        await using (var db = store.NewContext())
        {
            var created = await new CreateCycleHandler(db, store.Tenant, resolver).Handle(new CreateCycleCommand(
                new CreateCycleRequest("FY2026", Start, End, deadline) { Plan = plan }), default);
            Assert.True(created.IsSuccess, created.IsFailure ? created.Error.Message : null);
            cycleId = created.Value.Id;
        }
        await using (var db = store.NewContext())
        {
            var request = new UpdateCycleRequest("FY2026", Start, End, deadline)
            {
                ExpectedVersion = await VersionAsync(store, cycleId),
                Plan = plan with { NewCompanyGoals = [goal] },
            };
            var updated = await new UpdateCycleHandler(db, store.Tenant, resolver).Handle(new UpdateCycleCommand(cycleId, request), default);
            Assert.True(updated.IsSuccess, updated.IsFailure ? updated.Error.Message : null);
        }
        var otherTenant = TestTenantContext.WithTenant(Guid.NewGuid());
        await using (var db = store.NewContext(otherTenant))
        {
            var request = new UpdateCycleRequest("FY2026", Start, End, deadline)
            {
                ExpectedVersion = await VersionAsync(store, cycleId),
                Plan = plan with { NewCompanyGoals = [] },
            };
            var updated = await new UpdateCycleHandler(db, otherTenant, resolver).Handle(new UpdateCycleCommand(cycleId, request), default);
            Assert.True(updated.IsFailure);
            Assert.Empty(await db.Objectives.ToListAsync());
        }
        await using (var db = store.NewContext())
        {
            var setup = await new GetYearSetupHandler(db, store.Tenant, resolver, workforce).Handle(new GetYearSetupQuery(), default);
            var draftGoal = await db.Objectives.SingleAsync();
            Assert.Equal(goal with { Id = draftGoal.Id }, Assert.Single(setup.Value.NewCompanyGoals));
            Assert.Equal(ObjectiveLifecycleState.Draft, draftGoal.State);
        }

        var launched = await LaunchAsync(store, workforce, cycleId, await VersionAsync(store, cycleId));

        Assert.True(launched.IsSuccess, launched.IsFailure ? launched.Error.Message : null);
        Assert.Equal(1, launched.Value.CompanyGoals);
        await using var check = store.NewContext();
        var published = Assert.Single(await YearSetup.CompanyGoalsAsync(check, cycleId, default));
        Assert.Equal((goal.Title, owner), (published.Title, published.AccountablePersonId));
        Assert.Equal(MeasurementMethod.NumericTarget, published.Measurement!.Method);

        // Each reader's email (D-167): Karim is asked for Structures' goal, Nadia owns hers, Yasmine writes her plan.
        var told = await check.Notifications.IgnoreQueryFilters().AsNoTracking()
            .Where(n => n.Kind == Domain.Notifications.PerformanceNotificationKind.YearLaunched).ToListAsync();
        var toKarim = told.Single(n => n.RecipientEmployeeId == karim);
        Assert.Equal("YearLaunched.teamGoal", toKarim.TitleKey);
        Assert.Contains("Structures", toKarim.ValuesJson);
        Assert.Contains("Win more repeat work", toKarim.ValuesJson);
        Assert.Equal("YearLaunched.owner", told.Single(n => n.RecipientEmployeeId == owner).TitleKey);
        Assert.Equal("YearLaunched.reports", told.Single(n => n.RecipientEmployeeId == yasmine).TitleKey);

        // Karim's Home asks him first for the team's goal, with the two people waiting on it.
        var work = await new GetWorkItemsHandler(check).Handle(
            new GetWorkItemsQuery(new WorkActor(karim, Guid.NewGuid(), true, true, false, false)), default);
        var ask = Assert.Single(work.Value, item => item.Kind == "team-goal");
        Assert.Equal("Write the team goal for Structures", ask.Title);
        Assert.Equal(2, ask.People!.Count);
    }

    [Fact]
    public async Task Launch_ends_last_year_and_carries_its_unfinished_goals_and_kept_company_goals()
    {
        var store = TestStore.ForNewTenant();
        var tenant = store.TenantId;
        var workforce = new FakeCoreWorkforceClient();
        var lina = workforce.Add("Lina", orgUnitId: Guid.NewGuid(), managerId: Guid.NewGuid()).EmployeeId;
        var nour = workforce.Add("Nour", orgUnitId: Guid.NewGuid(), managerId: lina).EmployeeId;
        var lastStart = new DateOnly(2025, 1, 1);
        var lastEnd = new DateOnly(2025, 12, 31);
        var last = PerformanceCycle.CreateDraft(tenant, "FY2025", lastStart, lastEnd, lastStart.AddDays(30)).Activated();
        var kept = Objective.CreateStrategic(tenant, last.Id, "Grow repeat business", null, lina, lastStart, lastEnd,
            ObjectiveMeasurement.NumericTarget(0m, 10m, "clients"), lastStart, lastEnd);
        kept.Publish();
        var dropped = Objective.CreateStrategic(tenant, last.Id, "Open the Sousse office", null, lina, lastStart, lastEnd,
            ObjectiveMeasurement.ManualPercentage(), lastStart, lastEnd);
        dropped.Publish();
        var participant = Participant.Create(tenant, last.Id, nour, "Nour", "Engineer", null, "Platform", lina, "Lina", false, lastStart);
        var plan = EmployeePlan.Create(tenant, last.Id, participant.Id, nour, "Nour", "Platform", lina, "Lina");
        var unfinished = Objective.CreateEmployee(tenant, last.Id, plan.Id, nour, "Automate the regression suite", null, null, lastStart, lastEnd,
            ObjectiveMeasurement.NumericTarget(20m, 85m, "%"), 50m, null, null, lastStart, lastEnd);
        unfinished.ApplyNumericActual(66m);
        var done = Objective.CreateEmployee(tenant, last.Id, plan.Id, nour, "Document the runbooks", null, null, lastStart, lastEnd,
            ObjectiveMeasurement.ManualPercentage(), 50m, null, null, lastStart, lastEnd);
        done.ApplyManualPercentage(100m);
        plan.Submit(nour, new PlanSubmissionFacts(2, true, 100m, true, false, PlanAlignmentPolicy.Optional));
        plan.Approve(lina);
        var next = Draft(tenant, "FY2026", Start, [dropped.Id]);
        await using (var db = store.NewContext())
        {
            db.Cycles.AddRange(last, next);
            db.Objectives.AddRange(kept, dropped, unfinished, done);
            db.Participants.Add(participant);
            db.EmployeePlans.Add(plan);
            await db.SaveChangesAsync();
        }

        var launched = await LaunchAsync(store, workforce, next.Id, await VersionAsync(store, next.Id));

        Assert.True(launched.IsSuccess, launched.IsFailure ? launched.Error.Message : null);
        Assert.Equal(last.Id, launched.Value.EndedCycleId);
        await using var check = store.NewContext();
        Assert.Equal(CycleLifecycleState.Closed, (await check.Cycles.AsNoTracking().SingleAsync(c => c.Id == last.Id)).State);
        // The kept company goal comes along as a draft; the dropped one stays behind.
        var company = await check.Objectives.AsNoTracking().Where(o => o.CycleId == next.Id && o.OwnershipScope == ObjectiveOwnershipScope.Company).ToListAsync();
        var carriedCompany = Assert.Single(company);
        Assert.Equal(kept.Id, carriedCompany.CarriedFromObjectiveId);
        Assert.Equal(ObjectiveLifecycleState.Draft, carriedCompany.State);
        // Nour's unfinished goal waits in his draft, picking up where it stood; the finished one doesn't come.
        var draftPlan = await check.EmployeePlans.AsNoTracking().SingleAsync(p => p.CycleId == next.Id);
        Assert.Equal(nour, draftPlan.EmployeeId);
        Assert.Equal(PlanLifecycleState.Draft, draftPlan.State);
        var goal = Assert.Single(await check.Objectives.AsNoTracking().Where(o => o.EmployeePlanId == draftPlan.Id).ToListAsync());
        Assert.Equal(unfinished.Id, goal.CarriedFromObjectiveId);
        Assert.Equal(66m, goal.Measurement!.Baseline);
        Assert.Equal(100m, goal.PlanWeight);
        Assert.Equal(1, launched.Value.CarriedGoals);

        // Nour's plan says where the goal came from and how far it got there (B-444).
        var nextCycle = await check.Cycles.AsNoTracking().SingleAsync(c => c.Id == next.Id);
        var shown = await PlansComposer.BuildPlanAsync(check, workforce, nextCycle, await check.EmployeePlans.AsNoTracking().SingleAsync(p => p.Id == draftPlan.Id),
            PlanRules.Unset with { AlignmentPolicy = PlanAlignmentPolicy.Optional }, new PlanActorContext(nour, IsAdmin: false, CanReviewReports: false), default);
        var carried = Assert.Single(shown.Objectives).CarriedFrom;
        Assert.Equal(("FY2025", Math.Round(unfinished.DerivedProgress)), (carried!.CycleName, carried.Progress));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task A_joiner_joins_the_running_year_once_and_is_told_only_when_the_year_takes_joiners(bool joinersJoin)
    {
        var store = TestStore.ForNewTenant();
        var workforce = new FakeCoreWorkforceClient();
        var lina = workforce.Add("Lina", orgUnitId: Guid.NewGuid(), managerId: Guid.NewGuid()).EmployeeId;
        workforce.Add("Nour", orgUnitId: Guid.NewGuid(), managerId: lina);
        var year = PerformanceCycle.CreateDraft(store.TenantId, "FY2026", Start, End, Start.AddDays(30));
        var plan = Plan(Start, End);
        year.PlanYear(plan.ReviewOpensOn, plan.ResultsOutOn, plan.MidYearCheckInOn, plan.SelfReviewsDueOn, plan.ManagerReviewsDueOn, plan.CalibrationOn, joinersJoin, []);
        await using (var db = store.NewContext())
        {
            db.Cycles.Add(year);
            await db.SaveChangesAsync();
        }
        Assert.True((await LaunchAsync(store, workforce, year.Id, await VersionAsync(store, year.Id))).IsSuccess);
        var rania = workforce.Add("Rania", orgUnitId: Guid.NewGuid(), managerId: lina).EmployeeId;

        async Task<int> ScanAsync()
        {
            await using var db = store.NewContext();
            return await YearJoinersScanner.AddJoinersAsync(db, new PopulationResolutionService(workforce), new TestPerformanceAudit(db),
                new PerformanceNotifications(db), new DateOnly(2026, 3, 2), default);
        }

        Assert.Equal(joinersJoin ? 1 : 0, await ScanAsync());
        Assert.Equal(0, await ScanAsync());
        await using var check = store.NewContext();
        Assert.Equal(joinersJoin, await check.Participants.AnyAsync(p => p.CycleId == year.Id && p.EmployeeId == rania));
        Assert.Equal(joinersJoin ? 1 : 0, await check.OutboxMessages.IgnoreQueryFilters()
            .CountAsync(m => m.Kind == Domain.Notifications.PerformanceNotificationKind.YearLaunched && m.RecipientEmployeeId == rania));
    }

    [Fact]
    public async Task Leave_out_rules_and_exceptions_by_name_decide_who_launches()
    {
        var store = TestStore.ForNewTenant();
        var workforce = new FakeCoreWorkforceClient();
        var company = Guid.NewGuid();
        var engineering = Guid.NewGuid();
        var platform = Guid.NewGuid(); // under Engineering
        var sales = Guid.NewGuid();
        workforce.OrgUnits[engineering] = new WorkforceOrgUnitContext(engineering, "Engineering", company, true, [company]);
        workforce.OrgUnits[platform] = new WorkforceOrgUnitContext(platform, "Platform", engineering, true, [engineering, company]);
        workforce.OrgUnits[sales] = new WorkforceOrgUnitContext(sales, "Sales", company, true, [company]);
        workforce.OrgUnits[company] = new WorkforceOrgUnitContext(company, "Carthage", null, true, []);
        var manager = Guid.NewGuid();
        WorkforceSnapshot In(string name, Guid unit, string unitName) => workforce.Add(name, orgUnitId: unit, orgUnitName: unitName, managerId: manager);
        In("Amina", sales, "Sales");
        var nadia = In("Nadia", sales, "Sales");
        workforce.Add("Nour", orgUnitId: sales, orgUnitName: "Sales", managerId: nadia.EmployeeId); // Nadia's team: her and Nour, left out together
        workforce.Replace(In("Lotfi", sales, "Sales") with { EmploymentType = "Contractor" });
        var hela = workforce.Replace(In("Hela", sales, "Sales") with { EmploymentType = "contractor" });
        var wafa = workforce.Replace(In("Wafa", sales, "Sales") with { Leave = new WorkforceLeaveSnapshot(Start.AddDays(-10), Start.AddMonths(4), null, false) });
        var rim = In("Rim", platform, "Platform"); // in a unit under the ruled one
        var sana = In("Sana", sales, "Sales");
        workforce.Replace(In("Omar", sales, "Sales") with { EmploymentStart = Start.AddDays(-3) });
        var cycle = Draft(store.TenantId, "FY2026", Start);
        var definition = PopulationDefinition.Create(store.TenantId, cycle.Id, Start);
        definition.SetWhoIsIn(
            new[] { "employmentType:Contractor", "onLeave", $"unit:{engineering}", $"team:{nadia.EmployeeId}", $"startedAfter:{Start.AddDays(-7):yyyy-MM-dd}" }.Select(LeaveOutRule.Parse),
            [(hela.EmployeeId, true, "Runs the finance close"), (sana.EmployeeId, false, "On secondment until June")]);
        await using (var db = store.NewContext())
        {
            db.CycleSettings.Add(CycleSettings.CreateDefault(store.TenantId));
            db.Cycles.Add(cycle);
            db.PopulationDefinitions.Add(definition);
            await db.SaveChangesAsync();
        }

        await using (var read = store.NewContext())
        {
            var setup = await new GetYearSetupHandler(read, store.Tenant, new PopulationResolutionService(workforce), workforce)
                .Handle(new GetYearSetupQuery(), default);
            Assert.True(setup.IsSuccess, setup.IsFailure ? setup.Error.Message : null);
            Assert.Equal(2, setup.Value.PeopleCount);
            Assert.Equal(9, setup.Value.Everyone.Count); // everyone who can be in, with their facts
            Assert.True(setup.Value.Everyone.Single(p => p.EmployeeId == wafa.EmployeeId).OnLeave);
            // Where each person sits and who reviews them, with the units above them for the page's tree (B-708).
            var rimOnPage = setup.Value.Everyone.Single(p => p.EmployeeId == rim.EmployeeId);
            Assert.Equal((platform, manager), (rimOnPage.UnitId!.Value, rimOnPage.ManagerId!.Value));
            Assert.Contains(setup.Value.Units, u => u.Id == platform && u.ParentId == engineering);
            Assert.Contains(setup.Value.Units, u => u.Id == company && u.ParentId == null);
            Assert.Equal(5, setup.Value.LeaveOut.Count);
            Assert.Contains(setup.Value.Exceptions, e => e.EmployeeId == hela.EmployeeId && e.In && e.Reason == "Runs the finance close");
        }

        var launched = await LaunchAsync(store, workforce, cycle.Id, await VersionAsync(store, cycle.Id));

        Assert.True(launched.IsSuccess, launched.IsFailure ? launched.Error.Message : null);
        await using var check = store.NewContext();
        var names = (await check.Participants.AsNoTracking().Select(p => p.DisplayName).ToListAsync()).Order().ToList();
        // Amina has no rule; Hela is a contractor brought in by name. Lotfi (contractor), Wafa (on leave on day one), Rim
        // (a unit under Engineering), Nadia and Nour (Nadia's team), Omar (started after the date) and Sana (out by name) stay out.
        Assert.Equal(["Amina", "Hela"], names);
    }

    [Fact]
    public async Task Cycles_are_tenant_isolated_and_fail_closed()
    {
        var store = TestStore.ForNewTenant();

        await using (var db = store.NewContext())
        {
            db.Cycles.Add(PerformanceCycle.CreateDraft(store.TenantId, "FY2026", Start, End, Start.AddDays(30)));
            await db.SaveChangesAsync();
            Assert.Single(await db.Cycles.ToListAsync());
        }

        // A different tenant sees nothing in the same store.
        await using (var db = store.NewContext(TestTenantContext.WithTenant(Guid.NewGuid())))
        {
            Assert.Empty(await db.Cycles.ToListAsync());
        }

        // An unresolved tenant context is fail-closed.
        await using (var db = store.NewContext(TestTenantContext.Unresolved()))
        {
            Assert.Empty(await db.Cycles.ToListAsync());
        }
    }
}
