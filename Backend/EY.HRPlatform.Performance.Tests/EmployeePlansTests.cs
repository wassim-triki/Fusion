using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Domain.Plans;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Features.Plans;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Results;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>
/// Chunk C — employee plan authoring, the whole-plan submission gate, manager decision, lock
/// immutability, and the governed exceptional-approval escape hatch. Exercises the handlers over
/// the shared in-memory store the way the API does (a fresh context per request).
/// </summary>
public sealed class EmployeePlansTests
{
    private static readonly DateOnly CycleStart = new(2026, 1, 1);
    private static readonly DateOnly CycleEnd = new(2026, 12, 31);

    private sealed record Fixture(
        TestStore Store,
        FakeCoreWorkforceClient Workforce,
        Guid CycleId,
        Guid StrategicId,
        Guid EmployeeId,
        Guid ManagerId,
        Guid ParticipantId);

    private static async Task<Fixture> ArrangeAsync(bool standaloneAllowed = true, bool active = true, PlanAlignmentPolicy? alignmentPolicy = null, (int Min, int Max)? objectives = null)
    {
        var store = TestStore.ForNewTenant();
        var workforce = new FakeCoreWorkforceClient();
        var coo = workforce.Add("Coralie Ops");
        var manager = workforce.Add("Mo Manager");
        var employee = workforce.Add("Emma Employee");

        var cycle = PerformanceCycle.CreateDraft(store.TenantId, "FY2026", CycleStart, CycleEnd, CycleStart.AddDays(30));
        var strategic = Objective.CreateStrategic(store.TenantId, cycle.Id, "Grow the company", null, coo.EmployeeId,
            CycleStart, CycleEnd, ObjectiveMeasurement.ManualPercentage(), CycleStart, CycleEnd);
        strategic.Publish();

        var participant = Participant.Create(store.TenantId, cycle.Id, employee.EmployeeId, "Emma Employee", "Engineer",
            Guid.NewGuid(), "Engineering", manager.EmployeeId, "Mo Manager", byExplicitInclusion: false, reviewerAsOf: cycle.StartDate);

        await using (var db = store.NewContext())
        {
            db.Cycles.Add(cycle);
            db.Objectives.Add(strategic);
            db.Participants.Add(participant);
            var settings = SettingsWith(store.TenantId, standaloneAllowed);
            if (alignmentPolicy is { } policy) settings.Update(settings.DefaultMeasurementMethod, objectives?.Min ?? 1, objectives?.Max ?? 6, 30, policy);
            db.CycleSettings.Add(settings);
            await db.SaveChangesAsync();
            if (!active)
                return new Fixture(store, workforce, cycle.Id, strategic.Id, employee.EmployeeId, manager.EmployeeId, participant.Id);

            var tracked = await db.Cycles.FirstAsync();
            var snapshot = ActivationSnapshot.Capture(store.TenantId, cycle.Id, "FY2026", CycleStart, CycleEnd, CycleStart.AddDays(30), CycleStart, 1, System.Text.Json.JsonSerializer.Serialize(settings.ToSnapshot()), "{}", "[]", "[]");
            tracked.Activate(snapshot);
            db.Entry(snapshot).State = EntityState.Added;
            await db.SaveChangesAsync();
        }

        return new Fixture(store, workforce, cycle.Id, strategic.Id, employee.EmployeeId, manager.EmployeeId, participant.Id);
    }

    private static CycleSettings SettingsWith(Guid tenantId, bool standaloneAllowed)
    {
        var settings = CycleSettings.CreateDefault(tenantId);
        settings.Update(settings.DefaultMeasurementMethod, 1, settings.SuggestedObjectiveCountMax, settings.PlanningDeadlineOffsetDays, settings.PlanAlignmentPolicy);
        if (!standaloneAllowed)
            settings.Update(settings.DefaultMeasurementMethod, 1, settings.SuggestedObjectiveCountMax, settings.PlanningDeadlineOffsetDays, planAlignmentPolicy: PlanAlignmentPolicy.EveryObjectiveConnected);
        return settings;
    }

    private static PlanActorContext Employee(Guid id) => new(id, IsAdmin: false, CanReviewReports: false);
    private static PlanActorContext Manager(Guid id) => new(id, IsAdmin: false, CanReviewReports: true);

    private static AddPlanObjectiveRequest AlignedNumeric(Guid parentId, decimal weight, string title = "Reduce escalation time")
        => new(title, null, parentId, null, null,
            new MeasurementInput(MeasurementMethod.NumericTarget, 24m, 12m, "hours", null), weight);

    private static AddPlanObjectiveRequest Standalone(decimal weight, string title = "Complete operational documentation")
        => new(title, null, null, null, null,
            new MeasurementInput(MeasurementMethod.ManualPercentage, null, null, null, null), weight);

    // ── Handler wiring ────────────────────────────────────────────────────

    private static async Task<EmployeePlanDto> CreatePlanAsync(Fixture f, PlanActorContext actor)
    {
        await using var db = f.Store.NewContext();
        var result = await new CreateMyPlanHandler(db, f.Workforce, f.Store.Tenant).Handle(new CreateMyPlanCommand(f.CycleId, actor), default);
        Assert.True(result.IsSuccess, result.IsFailure ? result.Error.Message : null);
        return result.Value;
    }

    private static async Task<Result<EmployeePlanDto>> AddObjectiveAsync(Fixture f, AddPlanObjectiveRequest request, PlanActorContext actor)
    {
        await using var db = f.Store.NewContext();
        return await new AddPlanObjectiveHandler(db, f.Workforce, f.Store.Tenant).Handle(new AddPlanObjectiveCommand(f.CycleId, request, actor), default);
    }

    private static async Task<Result<EmployeePlanDto>> SubmitAsync(Fixture f, PlanActorContext actor)
    {
        await using var db = f.Store.NewContext();
        var result = await new SubmitMyPlanHandler(db, f.Workforce, f.Store.Tenant, new TestPerformanceAudit(db), new EY.HRPlatform.Performance.Infrastructure.Notifications.PerformanceNotifications(db)).Handle(new SubmitMyPlanCommand(f.CycleId, actor), default);
        if (result.IsSuccess) await AuditAssertions.RecordedAsync(db, "Plan.Submitted", result.Value.Id, f.CycleId);
        return result;
    }

    [Theory]
    [InlineData(PlanAlignmentPolicy.EveryObjectiveConnected)]
    [InlineData(PlanAlignmentPolicy.AtLeastOneConnected)]
    [InlineData(PlanAlignmentPolicy.Optional)]
    public async Task Fully_connected_plan_can_submit_under_each_policy(PlanAlignmentPolicy policy)
    {
        var f = await ArrangeAsync(alignmentPolicy: policy);
        await CreatePlanAsync(f, Employee(f.EmployeeId));
        Assert.True((await AddObjectiveAsync(f, AlignedNumeric(f.StrategicId, 100m), Employee(f.EmployeeId))).IsSuccess);
        Assert.True((await SubmitAsync(f, Employee(f.EmployeeId))).IsSuccess);
    }

    [Fact]
    public async Task A_plan_holds_as_many_objectives_as_the_cycle_set_at_launch()
    {
        var f = await ArrangeAsync(alignmentPolicy: PlanAlignmentPolicy.Optional, objectives: (2, 2));
        await CreatePlanAsync(f, Employee(f.EmployeeId));
        Assert.True((await AddObjectiveAsync(f, AlignedNumeric(f.StrategicId, 100m), Employee(f.EmployeeId))).IsSuccess);
        var tooFew = await SubmitAsync(f, Employee(f.EmployeeId));
        Assert.True(tooFew.IsFailure);
        Assert.Contains("at least 2", tooFew.Error.Message);
    }

    // ── Planning opens at activation ──────────────────────────────────────

    // ── Authoring ownership & uniqueness ──────────────────────────────────

    [Fact]
    public async Task Manager_cannot_author_into_the_employee_plan()
    {
        var f = await ArrangeAsync();
        await CreatePlanAsync(f, Employee(f.EmployeeId));

        // Authoring is self-scoped: the add endpoint only ever targets the caller's own plan, so a
        // manager cannot reach the employee's plan to insert an objective, and the employee's plan is
        // left untouched.
        var result = await AddObjectiveAsync(f, AlignedNumeric(f.StrategicId, 100m), Manager(f.ManagerId));
        Assert.True(result.IsFailure);

        await using var db = f.Store.NewContext();
        Assert.Equal(0, await db.Objectives.CountAsync(o => o.EmployeePlanId != null));
    }

    // ── Submission gate ───────────────────────────────────────────────────

    // ── Manager decision & lock ───────────────────────────────────────────

    private static async Task SubmitReadyPlanAsync(Fixture f)
    {
        await CreatePlanAsync(f, Employee(f.EmployeeId));
        Assert.True((await AddObjectiveAsync(f, AlignedNumeric(f.StrategicId, 100m), Employee(f.EmployeeId))).IsSuccess);
        var submit = await SubmitAsync(f, Employee(f.EmployeeId));
        Assert.True(submit.IsSuccess, submit.IsFailure ? submit.Error.Message : null);
    }

    [Fact]
    public async Task Only_the_responsible_manager_can_approve()
    {
        var f = await ArrangeAsync();
        await SubmitReadyPlanAsync(f);
        var planId = await LoadPlanIdAsync(f);

        // A different manager cannot approve.
        await using (var db = f.Store.NewContext())
        {
            var stranger = await new ApprovePlanHandler(db, f.Workforce, f.Store.Tenant, new TestPerformanceAudit(db), new EY.HRPlatform.Performance.Infrastructure.Notifications.PerformanceNotifications(db))
                .Handle(new ApprovePlanCommand(f.CycleId, planId, Manager(Guid.NewGuid())), default);
            Assert.True(stranger.IsFailure);
        }

        // The responsible manager approves, locking the plan.
        await using (var db = f.Store.NewContext())
        {
            var approved = await new ApprovePlanHandler(db, f.Workforce, f.Store.Tenant, new TestPerformanceAudit(db), new EY.HRPlatform.Performance.Infrastructure.Notifications.PerformanceNotifications(db))
                .Handle(new ApprovePlanCommand(f.CycleId, planId, Manager(f.ManagerId)), default);
            Assert.True(approved.IsSuccess, approved.IsFailure ? approved.Error.Message : null);
            Assert.Equal(PlanLifecycleState.Approved, approved.Value.State);
            Assert.True(approved.Value.IsLocked);
            Assert.Equal(PlanApprovalKind.Normal, approved.Value.ApprovalKind);
            await AuditAssertions.RecordedAsync(db, "Plan.Approved", planId, f.CycleId);
        }
    }

    [Fact]
    public async Task Return_requires_feedback_and_sends_the_plan_back_to_draft()
    {
        var f = await ArrangeAsync();
        await SubmitReadyPlanAsync(f);
        var planId = await LoadPlanIdAsync(f);

        await using (var db = f.Store.NewContext())
        {
            var empty = await new ReturnPlanHandler(db, f.Workforce, f.Store.Tenant, new TestPerformanceAudit(db), new EY.HRPlatform.Performance.Infrastructure.Notifications.PerformanceNotifications(db))
                .Handle(new ReturnPlanCommand(f.CycleId, planId, new ReturnPlanRequest("  "), Manager(f.ManagerId)), default);
            Assert.True(empty.IsFailure);
        }

        await using (var db = f.Store.NewContext())
        {
            var returned = await new ReturnPlanHandler(db, f.Workforce, f.Store.Tenant, new TestPerformanceAudit(db), new EY.HRPlatform.Performance.Infrastructure.Notifications.PerformanceNotifications(db))
                .Handle(new ReturnPlanCommand(f.CycleId, planId, new ReturnPlanRequest("Sharpen the second objective."), Manager(f.ManagerId)), default);
            Assert.True(returned.IsSuccess, returned.IsFailure ? returned.Error.Message : null);
            Assert.Equal(PlanLifecycleState.Draft, returned.Value.State);
            await AuditAssertions.RecordedAsync(db, "Plan.Returned", planId, f.CycleId);
            Assert.Contains(returned.Value.History, h => h.Kind == PlanDecisionKind.Returned && h.Feedback == "Sharpen the second objective.");
        }
    }

    [Fact]
    public async Task Approved_plan_is_locked_and_the_employee_cannot_edit_it()
    {
        var f = await ArrangeAsync();
        await SubmitReadyPlanAsync(f);
        var planId = await LoadPlanIdAsync(f);
        await using (var db = f.Store.NewContext())
            await new ApprovePlanHandler(db, f.Workforce, f.Store.Tenant, new TestPerformanceAudit(db), new EY.HRPlatform.Performance.Infrastructure.Notifications.PerformanceNotifications(db)).Handle(new ApprovePlanCommand(f.CycleId, planId, Manager(f.ManagerId)), default);

        // Adding another objective after lock is refused (authoring is Draft-only).
        var add = await AddObjectiveAsync(f, Standalone(10m), Employee(f.EmployeeId));
        Assert.True(add.IsFailure);
        Assert.Contains("Forbidden", add.Error.Code, StringComparison.OrdinalIgnoreCase);
    }

    // ── Exceptional approval ──────────────────────────────────────────────

    // ── Cycle state ───────────────────────────────────────────────────────

    private static async Task<Guid> LoadPlanIdAsync(Fixture f)
    {
        await using var db = f.Store.NewContext();
        var plan = await db.EmployeePlans.AsNoTracking().FirstAsync(p => p.CycleId == f.CycleId && p.EmployeeId == f.EmployeeId);
        return plan.Id;
    }
}
