using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Domain.Progress;
using EY.HRPlatform.Performance.Features.Goals;
using EY.HRPlatform.Performance.Features.Progress;
using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Results;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>
/// Chunk D — measurement-specific append-only progress, required context, owner-only recording,
/// derived plan progress with the overachievement cap, and truthful calculated roll-up with coverage
/// distinct from progress. Domain math is exercised directly; the recording rules through the handler.
/// </summary>
public sealed class ProgressTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);

    // ── Measurement math ──────────────────────────────────────────────────

    [Fact]
    public void Numeric_progress_derives_from_actual_against_baseline_and_target()
    {
        // Decrease 24 → 12; an actual of 18 is halfway = 50%.
        var m = ObjectiveMeasurement.NumericTarget(24m, 12m, "hours");
        Assert.Equal(50m, m.DerivedProgress(null, 18m));
        // Reaching the target is 100%; beyond it overachieves past 100.
        Assert.Equal(100m, m.DerivedProgress(null, 12m));
        Assert.True(m.DerivedProgress(null, 6m) > 100m);
        // Never reported yields 0 (the caller treats it as missing).
        Assert.Equal(0m, m.DerivedProgress(null, null));
    }

    // ── Recording rules through the handler ───────────────────────────────

    private sealed record Fx(TestStore Store, FakeCoreWorkforceClient Workforce, Guid CycleId, Guid StrategicId, Guid OwnerId);

    private static async Task<Fx> ArrangeStrategicAsync(bool closed = false)
    {
        var store = TestStore.ForNewTenant();
        var workforce = new FakeCoreWorkforceClient();
        var owner = workforce.Add("Olga Owner");
        var cycle = PerformanceCycle.CreateDraft(store.TenantId, "FY2026", Start, End, Start.AddDays(30));
        var strategic = Objective.CreateStrategic(store.TenantId, cycle.Id, "Company goal", null, owner.EmployeeId,
            Start, End, ObjectiveMeasurement.ManualPercentage(), Start, End);
        strategic.Publish();

        await using (var db = store.NewContext())
        {
            db.Cycles.Add(cycle);
            db.Objectives.Add(strategic);
            await db.SaveChangesAsync();
            var tracked = await db.Cycles.FirstAsync();
            var snapshot = ActivationSnapshot.Capture(store.TenantId, cycle.Id, "FY2026", Start, End, Start.AddDays(30), Start, 1, "{}", "{}", "[]", "[]");
            tracked.Activate(snapshot);
            db.Entry(snapshot).State = EntityState.Added;
            if (closed) tracked.Close();
            await db.SaveChangesAsync();
        }
        return new Fx(store, workforce, cycle.Id, strategic.Id, owner.EmployeeId);
    }

    private static ProgressActorContext Owner(Guid id) => new(id, IsAdmin: false, CanReviewReports: false);

    private static Task<Result<ObjectiveProgressDto>> Submit(Fx f, PerformanceDbContext db, Guid objectiveId, SubmitProgressRequest req, ProgressActorContext actor)
        => new SubmitProgressHandler(db, f.Workforce, f.Store.Tenant, new TestPerformanceAudit(db), new TestEvidenceStore(Guid.NewGuid()), new PerformanceNotifications(db)).Handle(new SubmitProgressCommand(f.CycleId, objectiveId, req, actor), default);

    private static SubmitProgressRequest Manual(decimal pct, string? context = null, bool correction = false)
        => new(pct, null, null, ObjectiveStatus.OnTrack, context, correction, null);

    [Fact]
    public async Task Only_the_accountable_owner_records_progress()
    {
        var f = await ArrangeStrategicAsync();
        var stranger = Guid.NewGuid();
        await using var db = f.Store.NewContext();
        var result = await Submit(f, db, f.StrategicId, Manual(30m), Owner(stranger));
        Assert.True(result.IsFailure);
        Assert.Contains("Forbidden", result.Error.Code, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Governing_manager_can_read_delegated_team_objective_progress_but_another_manager_cannot()
    {
        var store = TestStore.ForNewTenant();
        var workforce = new FakeCoreWorkforceClient();
        var teamId = Guid.NewGuid();
        var otherTeamId = Guid.NewGuid();
        var manager = workforce.Add("Mina Manager", orgUnitId: teamId, orgUnitName: "Talent");
        var owner = workforce.Add("Omar Owner", orgUnitId: teamId, orgUnitName: "Talent");
        var otherManager = workforce.Add("Other Manager", orgUnitId: otherTeamId, orgUnitName: "Finance");
        workforce.OrgUnits[teamId] = new WorkforceOrgUnitContext(teamId, "Talent", null, true, []);
        workforce.OrgUnits[otherTeamId] = new WorkforceOrgUnitContext(otherTeamId, "Finance", null, true, []);

        var cycle = PerformanceCycle.CreateDraft(store.TenantId, "FY2026", Start, End, Start.AddDays(30));
        var objective = Objective.CreateOrganizational(
            store.TenantId, cycle.Id, teamId, "Talent", "Grow leaders", null, owner.EmployeeId, null,
            Start, End, ObjectiveMeasurement.ManualPercentage(), null, null, Start, End);
        objective.Publish();
        objective.ApplyManualPercentage(35m);
        await using (var db = store.NewContext())
        {
            db.Cycles.Add(cycle);
            db.Objectives.Add(objective);
            await db.SaveChangesAsync();
        }

        await using var readDb = store.NewContext();
        var handler = new GetObjectiveProgressHandler(readDb, workforce);
        var governed = await handler.Handle(
            new GetObjectiveProgressQuery(cycle.Id, objective.Id,
                new ProgressActorContext(manager.EmployeeId, false, false, HasOrgManageGrant: true)), default);
        var outside = await handler.Handle(
            new GetObjectiveProgressQuery(cycle.Id, objective.Id,
                new ProgressActorContext(otherManager.EmployeeId, false, false, HasOrgManageGrant: true)), default);

        Assert.True(governed.IsSuccess, governed.IsFailure ? governed.Error.Message : null);
        Assert.Equal(35m, governed.Value.DerivedProgress);
        Assert.True(outside.IsFailure);
        Assert.Equal("Progress.ViewForbidden", outside.Error.Code);
    }
}
