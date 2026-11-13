using EY.HRPlatform.Performance.Domain.Audit;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Features.Goals;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>
/// Units with no goal yet (D-98, B-406): Platform (Omar, Sami and Nour under Omar) has a published goal; Design (Ines,
/// Rania and Lina under Lina) has none. Its head is whoever most of it reports to: Lina.
/// </summary>
public sealed class UnitsWithoutGoalTests
{
    private static readonly DateOnly Today = DateOnly.FromDateTime(DateTime.UtcNow);

    private sealed record World(TestStore Store, PerformanceCycle Cycle, Guid Platform, Guid Design, Guid Lina, Guid Ceo);

    private static async Task<World> ArrangeAsync()
    {
        var store = TestStore.ForNewTenant();
        var tenant = store.TenantId;
        var cycle = PerformanceCycle.CreateDraft(tenant, "2026", Today.AddDays(-10), Today.AddMonths(11), Today.AddDays(20)).Activated();
        Guid platform = Guid.NewGuid(), design = Guid.NewGuid(), ceo = Guid.NewGuid(), omar = Guid.NewGuid(), lina = Guid.NewGuid();
        Participant P(Guid id, string name, Guid unit, string unitName, Guid manager, string managerName)
            => Participant.Create(tenant, cycle.Id, id, name, null, unit, unitName, manager, managerName, false, cycle.StartDate);
        var goal = Objective.CreateOrganizational(tenant, cycle.Id, platform, "Platform", "Cut incidents by 40%", null, omar, null,
            cycle.StartDate, cycle.EndDate, ObjectiveProgressSource.Direct, ObjectiveMeasurement.ManualPercentage(), null, null, cycle.StartDate, cycle.EndDate);
        goal.Publish();
        await using var db = store.NewContext();
        db.Cycles.Add(cycle);
        db.Participants.AddRange(
            P(omar, "Omar", platform, "Platform", ceo, "Amira"), P(Guid.NewGuid(), "Sami", platform, "Platform", omar, "Omar"), P(Guid.NewGuid(), "Nour", platform, "Platform", omar, "Omar"),
            P(lina, "Lina", design, "Design", ceo, "Amira"), P(Guid.NewGuid(), "Ines", design, "Design", lina, "Lina"), P(Guid.NewGuid(), "Rania", design, "Design", lina, "Lina"));
        db.Objectives.Add(goal);
        await db.SaveChangesAsync();
        return new(store, cycle, platform, design, lina, ceo);
    }

    [Fact]
    public async Task A_unit_without_a_goal_is_listed_with_its_head_and_the_nudge_reaches_only_that_head()
    {
        var w = await ArrangeAsync();
        await using var db = w.Store.NewContext();
        var units = await UnitsWithoutGoal.ListAsync(db, w.Cycle.Id, default);
        var design = Assert.Single(units);
        Assert.Equal((w.Design, "Design", (Guid?)w.Lina, "Lina", 3), (design.OrgUnitId, design.Name, design.HeadEmployeeId, design.HeadName, design.People));

        var handler = new NudgeUnitGoalHandler(db, new TestPerformanceAudit(db), new PerformanceNotifications(db));
        var hr = new GoalActorContext(w.Ceo, IsAdmin: true, HasOrgManageGrant: false);
        var nudged = await handler.Handle(new(w.Cycle.Id, w.Design, hr), default);
        Assert.Equal(1, nudged.Value.Nudged);
        var told = Assert.Single(await db.Notifications.ToListAsync());
        Assert.Equal((w.Lina, "YearNudge.unitGoal"), (told.RecipientEmployeeId, told.TitleKey));
        Assert.Equal(1, await db.AuditEntries.CountAsync(e => e.Action == PerformanceAuditActions.YearNudged));

        // A unit with a goal has nobody to nudge; a manager who doesn't set direction may not nudge at all.
        Assert.True((await handler.Handle(new(w.Cycle.Id, w.Platform, hr), default)).IsFailure);
        Assert.True((await handler.Handle(new(w.Cycle.Id, w.Design, new GoalActorContext(w.Lina, false, true)), default)).IsFailure);
        // Another company never finds the year.
        await using var other = w.Store.NewContext(new TestTenantContext(Guid.NewGuid()));
        Assert.True((await new NudgeUnitGoalHandler(other, new TestPerformanceAudit(other), new PerformanceNotifications(other))
            .Handle(new(w.Cycle.Id, w.Design, hr), default)).IsFailure);
        Assert.Single(await db.Notifications.ToListAsync());
    }
}
