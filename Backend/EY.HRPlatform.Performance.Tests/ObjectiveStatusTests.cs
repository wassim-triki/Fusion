using EY.HRPlatform.Performance.Domain.Audit;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Notifications;
using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Domain.Plans;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Domain.Progress;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Features.Failures;
using EY.HRPlatform.Performance.Features.Goals;
using EY.HRPlatform.Performance.Features.Plans;
using EY.HRPlatform.Performance.Features.Progress;
using EY.HRPlatform.Performance.Features.Work;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Api;
using EY.HRPlatform.SharedKernel.Results;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>
/// D-05/D-10: one check-in per update carrying the owner's status, the reason for a risky status, and the
/// responsible reviewer's attention item, notification and acknowledgement. Nour owns the plan; Lina reviews it.
/// </summary>
public sealed class ObjectiveStatusTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);
    private static readonly PlanSubmissionFacts Ready = new(2, true, 100m, true, false, PlanAlignmentPolicy.Optional);

    private sealed record World(TestStore Store, FakeCoreWorkforceClient Workforce, Guid CycleId, Guid PlanId,
        Guid ManualId, Guid MilestonesId, Guid[] Milestones, Guid Nour, Guid Lina);

    private static async Task<World> ArrangeAsync()
    {
        var store = TestStore.ForNewTenant();
        var workforce = new FakeCoreWorkforceClient();
        var tenant = store.TenantId;
        var cycle = PerformanceCycle.CreateDraft(tenant, "FY2026", Start, End, Start.AddDays(30)).Activated();
        var nour = workforce.Add("Nour Trabelsi").EmployeeId;
        var lina = workforce.Add("Lina Haddad").EmployeeId;
        await using var db = store.NewContext();
        db.Cycles.Add(cycle);
        var participant = Participant.Create(tenant, cycle.Id, nour, "Nour Trabelsi", "Engineer", null, "Platform", lina, "Lina Haddad", false, Start);
        db.Participants.Add(participant);
        var plan = EmployeePlan.Create(tenant, cycle.Id, participant.Id, nour, "Nour Trabelsi", "Platform", lina, "Lina Haddad");
        db.EmployeePlans.Add(plan);
        var manual = Objective.CreateEmployee(tenant, cycle.Id, plan.Id, nour, "Integrate the vendor API", null, null,
            Start, End, ObjectiveMeasurement.ManualPercentage(), 50m, null, null, Start, End);
        var steps = new[]
        {
            ObjectiveMilestone.Create(tenant, "Sandbox", 40m, null),
            ObjectiveMilestone.Create(tenant, "Refunds", 30m, null),
            ObjectiveMilestone.Create(tenant, "Cut-over", 30m, null),
        };
        var milestones = Objective.CreateEmployee(tenant, cycle.Id, plan.Id, nour, "Ship the gateway", null, null,
            Start, End, ObjectiveMeasurement.WeightedMilestones(steps), 50m, null, null, Start, End);
        db.Objectives.AddRange(manual, milestones);
        plan.Submit(nour, Ready);
        plan.Approve(lina);
        await db.SaveChangesAsync();
        return new World(store, workforce, cycle.Id, plan.Id, manual.Id, milestones.Id,
            milestones.Measurement!.Milestones.Select(m => m.Id).ToArray(), nour, lina);
    }

    private static SubmitProgressRequest CheckIn(decimal? pct = null, ObjectiveStatus? status = ObjectiveStatus.OnTrack,
        string? note = null, IReadOnlyList<MilestoneChangeInput>? milestones = null)
        => new(pct, null, milestones, status, note, false, null);

    private static async Task<Result<ObjectiveProgressDto>> SubmitAsync(World w, Guid objectiveId, SubmitProgressRequest request, Guid? caller = null)
    {
        await using var db = w.Store.NewContext();
        var version = (await db.Objectives.AsNoTracking().SingleAsync(o => o.Id == objectiveId)).Version;
        return await new SubmitProgressHandler(db, w.Workforce, w.Store.Tenant, new TestPerformanceAudit(db),
                new TestEvidenceStore(Guid.NewGuid()), new PerformanceNotifications(db))
            .Handle(new SubmitProgressCommand(w.CycleId, objectiveId, request with { ExpectedVersion = version },
                new ProgressActorContext(caller ?? w.Nour, IsAdmin: false, CanReviewReports: true)), default);
    }

    private static async Task<Result<GoalDetailDto>> AcknowledgeAsync(World w, Guid caller, bool canReview = true, bool admin = false, Guid? objectiveId = null)
    {
        await using var db = w.Store.NewContext();
        var id = objectiveId ?? w.ManualId;
        var version = (await db.Objectives.AsNoTracking().SingleAsync(o => o.Id == id)).Version;
        return await new AcknowledgeObjectiveStatusHandler(db, w.Workforce, w.Store.Tenant, new TestPerformanceAudit(db))
            .Handle(new AcknowledgeObjectiveStatusCommand(w.CycleId, id, new GoalActorContext(caller, admin, false, canReview, false), version), default);
    }

    private static async Task<IReadOnlyList<FusionWorkItemDto>> WorkAsync(World w, Guid employee)
    {
        await using var db = w.Store.NewContext();
        var result = await new GetWorkItemsHandler(db).Handle(new GetWorkItemsQuery(new WorkActor(employee, Guid.NewGuid(), true, true, false, false)), default);
        return result.Value;
    }

    private static async Task<List<PerformanceNotification>> NotificationsAsync(World w, PerformanceNotificationKind kind)
    {
        await using var db = w.Store.NewContext();
        return await db.Notifications.AsNoTracking().Where(n => n.Kind == kind).ToListAsync();
    }

    // ── Check-ins (2.1) ───────────────────────────────────────────────────

    [Fact]
    public async Task Several_milestones_are_one_check_in()
    {
        var w = await ArrangeAsync();
        var result = await SubmitAsync(w, w.MilestonesId, CheckIn(milestones:
            [new(w.Milestones[0], true), new(w.Milestones[1], true)]));
        Assert.True(result.IsSuccess, result.IsFailure ? result.Error.Message : null);
        Assert.Equal(70m, result.Value.DerivedProgress);
        var entry = Assert.Single(result.Value.History);
        Assert.Equal(ProgressEventKind.MilestonesChanged, entry.Kind);
        Assert.Equal(2, entry.MilestoneChanges.Count);
        Assert.Equal(ObjectiveStatus.OnTrack, entry.Status);
    }

    [Fact]
    public async Task The_reviewer_cannot_check_in_for_the_owner()
    {
        var w = await ArrangeAsync();
        Assert.Equal(PerformanceErrors.Codes.ProgressUpdateForbidden, (await SubmitAsync(w, w.ManualId, CheckIn(40m), w.Lina)).Error.Code);
    }

    // ── Status and acknowledgement (2.2) ──────────────────────────────────

    [Fact]
    public async Task Going_at_risk_notifies_the_reviewer_once_and_worsening_notifies_again()
    {
        var w = await ArrangeAsync();
        Assert.True((await SubmitAsync(w, w.ManualId, CheckIn(30m, ObjectiveStatus.AtRisk, "Vendor sandbox moved"))).IsSuccess);
        Assert.True((await SubmitAsync(w, w.ManualId, CheckIn(35m, ObjectiveStatus.AtRisk, "Still waiting"))).IsSuccess);
        var once = Assert.Single(await NotificationsAsync(w, PerformanceNotificationKind.ObjectiveAtRisk));
        Assert.Equal(w.Lina, once.RecipientEmployeeId);
        Assert.Equal("Nour Trabelsi's objective is at risk", once.EnglishTitle());

        Assert.True((await SubmitAsync(w, w.ManualId, CheckIn(35m, ObjectiveStatus.OffTrack, "Blocked"))).IsSuccess);
        Assert.Equal(2, (await NotificationsAsync(w, PerformanceNotificationKind.ObjectiveAtRisk)).Count);
    }

    [Fact]
    public async Task The_responsible_reviewer_acknowledges_and_the_owner_sees_it()
    {
        var w = await ArrangeAsync();
        Assert.True((await SubmitAsync(w, w.ManualId, CheckIn(30m, ObjectiveStatus.AtRisk, "Vendor sandbox moved"))).IsSuccess);
        var acknowledged = await AcknowledgeAsync(w, w.Lina);
        Assert.True(acknowledged.IsSuccess, acknowledged.IsFailure ? acknowledged.Error.Message : null);
        Assert.False(acknowledged.Value.CanAcknowledgeStatus);
        Assert.Equal("Lina Haddad", acknowledged.Value.Status!.AcknowledgedBy!.Name);

        await using var db = w.Store.NewContext();
        var owner = await new GetGoalDetailHandler(db, w.Workforce)
            .Handle(new GetGoalDetailQuery(w.CycleId, w.ManualId, new GoalActorContext(w.Nour, false, false, false, false)), default);
        Assert.Equal(ObjectiveStatus.AtRisk, owner.Value.Status!.Value);
        Assert.Equal("Vendor sandbox moved", owner.Value.Status.Reason);
        Assert.NotNull(owner.Value.Status.AcknowledgedAt);
        await AuditAssertions.RecordedAsync(db, PerformanceAuditActions.ObjectiveStatusAcknowledged, w.ManualId, w.CycleId);
    }

    [Fact]
    public async Task Only_the_responsible_reviewer_acknowledges()
    {
        var w = await ArrangeAsync();
        Assert.True((await SubmitAsync(w, w.ManualId, CheckIn(30m, ObjectiveStatus.OffTrack, "Blocked"))).IsSuccess);
        Assert.Equal(PerformanceErrors.Codes.ObjectiveStatusAcknowledgeForbidden, (await AcknowledgeAsync(w, Guid.NewGuid())).Error.Code);
        Assert.Equal(PerformanceErrors.Codes.ObjectiveStatusAcknowledgeForbidden, (await AcknowledgeAsync(w, Guid.NewGuid(), canReview: false, admin: true)).Error.Code);
        Assert.Equal(PerformanceErrors.Codes.ObjectiveStatusAcknowledgeForbidden, (await AcknowledgeAsync(w, w.Nour)).Error.Code);
    }

    [Fact]
    public async Task A_cross_tenant_acknowledgement_is_not_found()
    {
        var w = await ArrangeAsync();
        var other = await ArrangeAsync();
        Assert.True((await SubmitAsync(w, w.ManualId, CheckIn(30m, ObjectiveStatus.AtRisk, "Slipping"))).IsSuccess);
        await using var db = other.Store.NewContext();
        var result = await new AcknowledgeObjectiveStatusHandler(db, other.Workforce, other.Store.Tenant, new TestPerformanceAudit(db))
            .Handle(new AcknowledgeObjectiveStatusCommand(w.CycleId, w.ManualId, new GoalActorContext(other.Lina, false, false, true, false), 0), default);
        Assert.True(result.IsFailure);
        Assert.Contains("NotFound", result.Error.Code);
    }

    [Fact]
    public async Task Status_is_hidden_from_a_colleague()
    {
        var w = await ArrangeAsync();
        Assert.True((await SubmitAsync(w, w.ManualId, CheckIn(30m, ObjectiveStatus.AtRisk, "Slipping"))).IsSuccess);
        await using var db = w.Store.NewContext();
        var colleague = await new GetGoalDetailHandler(db, w.Workforce)
            .Handle(new GetGoalDetailQuery(w.CycleId, w.ManualId, new GoalActorContext(Guid.NewGuid(), false, false, false, false)), default);
        Assert.True(colleague.IsFailure || colleague.Value.Status is null);
    }

    // ── Attention work item (2.3) ─────────────────────────────────────────

    private static async Task<Result<OffTrackAnsweredDto>> AnswerAsync(World w, Guid caller, OffTrackAnswer answer,
        TestStore? store = null)
    {
        await using var db = (store ?? w.Store).NewContext();
        return await new AnswerOffTrackHandler(db, new TestPerformanceAudit(db), new PerformanceNotifications(db))
            .Handle(new AnswerOffTrackCommand(w.CycleId, w.PlanId, answer, new PlanActorContext(caller, false, true), "Lina Haddad"), default);
    }

    [Fact]
    public async Task Only_the_reviewer_answers_and_never_across_tenants()
    {
        var w = await ArrangeAsync();
        Assert.True((await SubmitAsync(w, w.ManualId, CheckIn(30m, ObjectiveStatus.OffTrack, "Blocked"))).IsSuccess);
        Assert.True((await AnswerAsync(w, w.Nour, OffTrackAnswer.AskForUpdate)).IsFailure);
        Assert.True((await AnswerAsync(w, Guid.NewGuid(), OffTrackAnswer.AskForUpdate)).IsFailure);
        var elsewhere = TestStore.ForNewTenant();
        var foreign = await AnswerAsync(w, w.Lina, OffTrackAnswer.AskForUpdate, elsewhere);
        Assert.True(foreign.IsFailure);
        // Talking it over needs 1:1s together; without them nothing is answered.
        Assert.True((await AnswerAsync(w, w.Lina, OffTrackAnswer.TalkItOver)).IsFailure);
        Assert.Single(await WorkAsync(w, w.Lina), i => i.Kind == "goals-off-track");
    }
}
