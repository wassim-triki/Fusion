using EY.HRPlatform.Performance.Domain.Audit;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Development;
using EY.HRPlatform.Performance.Domain.Notifications;
using EY.HRPlatform.Performance.Domain.Plans;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Features.Development;
using EY.HRPlatform.Performance.Features.Failures;
using EY.HRPlatform.Performance.Features.People;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Results;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>
/// D-34/S-08: Nour and her reviewer Lina keep Nour's development goals together, without approval; her Core HR
/// manager Karim and administrators read them; open goals carry from FY2025 into FY2026.
/// </summary>
public sealed class DevelopmentPlanTests
{
    private static readonly DateOnly PastStart = new(2025, 1, 1);
    private static readonly DateOnly PastEnd = new(2025, 12, 31);
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);

    private sealed record World(TestStore Store, FakeCoreWorkforceClient Workforce, Guid PastCycleId, Guid CycleId,
        Guid Nour, Guid Lina, Guid Karim, Guid CompetencyId, Guid RetiredCompetencyId);

    private static async Task<World> ArrangeAsync(bool pastCycle = false)
    {
        var store = TestStore.ForNewTenant();
        var workforce = new FakeCoreWorkforceClient();
        var tenant = store.TenantId;
        var karim = workforce.Add("Karim Haddad").EmployeeId;
        var nour = workforce.Add("Nour Trabelsi", managerId: karim).EmployeeId;
        var lina = workforce.Add("Lina Ben Ali").EmployeeId;
        var past = PerformanceCycle.CreateDraft(tenant, "FY2025", PastStart, PastEnd, PastStart.AddDays(30)).Activated();
        var cycle = PerformanceCycle.CreateDraft(tenant, "FY2026", Start, End, Start.AddDays(30)).Activated();
        var collaboration = Competency.Create(tenant, "Collaboration", "Works across teams", []);
        var retired = Competency.Create(tenant, "Old value", "Retired", []);
        retired.Archive();
        await using var db = store.NewContext();
        db.Cycles.AddRange(past, cycle);
        db.Competencies.AddRange(collaboration, retired);
        if (pastCycle)
            db.Participants.Add(Participant.Create(tenant, past.Id, nour, "Nour Trabelsi", "Engineer", null, "Platform", lina, "Lina Ben Ali", false, PastStart));
        db.Participants.Add(Participant.Create(tenant, cycle.Id, nour, "Nour Trabelsi", "Engineer", null, "Platform", lina, "Lina Ben Ali", false, Start));
        await db.SaveChangesAsync();
        return new World(store, workforce, past.Id, cycle.Id, nour, lina, karim, collaboration.Id, retired.Id);
    }

    private static PersonSummaryViewer As(Guid id, bool reviews = true, bool admin = false) => new(id, reviews, admin);

    private static DevelopmentGoalInput Goal(string title = "Lead a design review", Guid? competency = null, uint version = 0,
        DevelopmentGoalStatus status = DevelopmentGoalStatus.NotStarted, DateOnly? target = null, params string[] actions)
        => new(title, competency, actions, target, status) { ExpectedVersion = version };

    private static async Task<T> Run<T>(World w, Func<PerformanceDbContext, Task<T>> act)
    {
        await using var db = w.Store.NewContext();
        return await act(db);
    }

    private static Task<Result<DevelopmentPlanDto>> GetAsync(World w, PersonSummaryViewer viewer, Guid? cycleId = null)
        => Run(w, db => new GetDevelopmentPlanHandler(db, w.Workforce).Handle(new GetDevelopmentPlanQuery(cycleId ?? w.CycleId, w.Nour, viewer), default));

    private static Task<Result<DevelopmentPlanDto>> AddAsync(World w, PersonSummaryViewer viewer, DevelopmentGoalInput input, Guid? cycleId = null, Guid? employee = null)
        => Run(w, db => new AddDevelopmentGoalHandler(db, w.Workforce, new TestPerformanceAudit(db), new PerformanceNotifications(db))
            .Handle(new AddDevelopmentGoalCommand(cycleId ?? w.CycleId, employee ?? w.Nour, input, viewer), default));

    private static T Ok<T>(Result<T> result)
    {
        Assert.True(result.IsSuccess, result.IsFailure ? result.Error.Message : null);
        return result.Value;
    }

    // ── The aggregate (4.1) ───────────────────────────────────────────────

    // ── Endpoints (4.2) ───────────────────────────────────────────────────

    [Fact]
    public async Task The_first_goal_creates_the_plan_without_an_objective_plan()
    {
        var w = await ArrangeAsync();
        var plan = Ok(await AddAsync(w, As(w.Nour, reviews: false), Goal(competency: w.CompetencyId, target: new(2026, 3, 31), actions: ["Pick a service", "Run it"])));
        Assert.True(plan.Exists);
        var goal = Assert.Single(plan.Goals);
        Assert.Equal("Collaboration", goal.CompetencyName);
        Assert.Equal(["Pick a service", "Run it"], goal.Actions);
        Assert.Equal(DevelopmentGoalStatus.NotStarted, goal.Status);
        Assert.Equal(4, plan.Room);
        Assert.Empty(await Run(w, db => db.EmployeePlans.ToListAsync()));
        await Run(w, async db => { await AuditAssertions.RecordedAsync(db, PerformanceAuditActions.DevelopmentGoalAdded, (await db.DevelopmentPlans.SingleAsync()).Id, w.CycleId); return 0; });
    }

    [Fact]
    public async Task Drafting_tells_nobody_and_once_the_plan_is_put_forward_each_person_hears_when_the_other_adds_a_goal()
    {
        var w = await ArrangeAsync();
        var drafted = Ok(await AddAsync(w, As(w.Nour, reviews: false), Goal("Read the platform runbook")));
        var plan = await Run(w, async db =>
        {
            var participant = await db.Participants.SingleAsync(p => p.CycleId == w.CycleId);
            var goals = EmployeePlan.Create(w.Store.TenantId, w.CycleId, participant.Id, w.Nour, "Nour Trabelsi", "Platform", w.Lina, "Lina Ben Ali");
            db.EmployeePlans.Add(goals);
            await db.SaveChangesAsync();
            return goals;
        });
        drafted = Ok(await AddAsync(w, As(w.Nour, reviews: false), Goal("Pair on an incident", version: drafted.Version)));
        Assert.Empty(await Run(w, db => db.Notifications.AsNoTracking().ToListAsync()));

        await Run(w, async db =>
        {
            var goals = await db.EmployeePlans.Include(p => p.Decisions).SingleAsync(p => p.Id == plan.Id);
            goals.Submit(w.Nour, new PlanSubmissionFacts(1, true, 100m, true, false, PlanAlignmentPolicy.AtLeastOneConnected));
            foreach (var entry in db.ChangeTracker.Entries<PlanDecision>().Where(e => e.State == EntityState.Modified)) entry.State = EntityState.Added;
            return await db.SaveChangesAsync();
        });
        var put = Ok(await AddAsync(w, As(w.Nour, reviews: false), Goal(version: drafted.Version)));
        Ok(await AddAsync(w, As(w.Lina), Goal("Present at the forum", version: put.Version)));
        var told = await Run(w, db => db.Notifications.AsNoTracking().Where(n => n.Kind == PerformanceNotificationKind.DevelopmentGoalAdded).ToListAsync());
        Assert.Contains(told, n => n.RecipientEmployeeId == w.Lina && n.EnglishTitle() == "Nour Trabelsi added a development goal");
        Assert.Contains(told, n => n.RecipientEmployeeId == w.Nour && n.Href.StartsWith("/performance/goals?cycle=", StringComparison.Ordinal));
        Assert.Equal(2, told.Count);
    }

    [Fact]
    public async Task Someone_outside_the_cycle_cannot_add_a_goal()
    {
        var w = await ArrangeAsync();
        var outsider = w.Workforce.Add("Sami Outsider").EmployeeId;
        var result = await AddAsync(w, As(outsider, reviews: false), Goal(), employee: outsider);
        Assert.Equal(PerformanceErrors.Codes.DevelopmentNotParticipant, result.Error.Code);
    }

    [Fact]
    public async Task Readers_read_and_only_editors_write()
    {
        var w = await ArrangeAsync();
        Ok(await AddAsync(w, As(w.Nour, reviews: false), Goal()));

        var asAdmin = Ok(await GetAsync(w, As(Guid.NewGuid(), reviews: false, admin: true)));
        Assert.False(asAdmin.CanEdit);
        Assert.Single(asAdmin.Goals);
        Assert.False(Ok(await GetAsync(w, As(w.Karim))).CanEdit);
        Assert.True(Ok(await GetAsync(w, As(w.Lina))).CanEdit);

        Assert.Equal(PerformanceErrors.Codes.DevelopmentForbidden,
            (await AddAsync(w, As(Guid.NewGuid(), reviews: false, admin: true), Goal(version: asAdmin.Version))).Error.Code);
        Assert.Equal("DevelopmentPlan.NotFound", (await GetAsync(w, As(Guid.NewGuid()))).Error.Code);
    }

    [Fact]
    public async Task The_owner_needs_the_own_participation_grant_to_write()
    {
        var w = await ArrangeAsync();
        var withoutGrant = As(w.Nour, reviews: false) with { ManagesOwnParticipation = false };
        Assert.Equal(PerformanceErrors.Codes.DevelopmentForbidden, (await AddAsync(w, withoutGrant, Goal())).Error.Code);
        var read = Ok(await GetAsync(w, withoutGrant));
        Assert.False(read.CanEdit);
    }

    [Fact]
    public async Task Another_tenant_sees_no_plan()
    {
        var w = await ArrangeAsync();
        Ok(await AddAsync(w, As(w.Nour), Goal()));
        var other = await ArrangeAsync();
        var result = await Run(other, db => new GetDevelopmentPlanHandler(db, other.Workforce)
            .Handle(new GetDevelopmentPlanQuery(w.CycleId, w.Nour, As(w.Nour)), default));
        Assert.Equal("DevelopmentPlan.NotFound", result.Error.Code);
    }
}
