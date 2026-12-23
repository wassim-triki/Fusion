using EY.HRPlatform.Performance.Domain.Audit;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Notifications;
using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Domain.Plans;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Features.Cycles;
using EY.HRPlatform.Performance.Features.Failures;
using EY.HRPlatform.Performance.Features.Plans;
using EY.HRPlatform.Performance.Features.Progress;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>Lina (responsible reviewer) asks Nour (plan owner) for an update; Nour's own progress resolves it.</summary>
public sealed class UpdateRequestTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);
    private static readonly PlanSubmissionFacts Ready = new(1, true, 100m, true, false, PlanAlignmentPolicy.Optional);

    private sealed record World(TestStore Store, FakeCoreWorkforceClient Workforce, Guid CycleId, Guid PlanId,
        Guid ObjectiveId, Guid OtherObjectiveId, Guid Nour, Guid Lina, Guid DraftPlanId);

    private static async Task<World> ArrangeAsync()
    {
        var store = TestStore.ForNewTenant();
        var workforce = new FakeCoreWorkforceClient();
        var tenant = store.TenantId;
        var cycle = PerformanceCycle.CreateDraft(tenant, "FY2026", Start, End, Start.AddDays(30)).Activated();
        var nour = Guid.NewGuid();
        var lina = Guid.NewGuid();
        await using var db = store.NewContext();
        db.Cycles.Add(cycle);
        var participant = Participant.Create(tenant, cycle.Id, nour, "Nour", "Analyst", null, "Finance", lina, "Lina", false, Start);
        db.Participants.Add(participant);
        var plan = EmployeePlan.Create(tenant, cycle.Id, participant.Id, nour, "Nour", "Finance", lina, "Lina");
        db.EmployeePlans.Add(plan);
        var objective = Objective.CreateEmployee(tenant, cycle.Id, plan.Id, nour, "Close the books faster", null, null,
            Start, End, ObjectiveMeasurement.ManualPercentage(), 60m, null, null, Start, End);
        var other = Objective.CreateEmployee(tenant, cycle.Id, plan.Id, nour, "Automate reconciliations", null, null,
            Start, End, ObjectiveMeasurement.ManualPercentage(), 40m, null, null, Start, End);
        db.Objectives.AddRange(objective, other);
        plan.Submit(nour, Ready);
        plan.Approve(lina);

        var draftOwner = Guid.NewGuid();
        var draftParticipant = Participant.Create(tenant, cycle.Id, draftOwner, "Dina", "Analyst", null, "Finance", lina, "Lina", false, Start);
        db.Participants.Add(draftParticipant);
        var draft = EmployeePlan.Create(tenant, cycle.Id, draftParticipant.Id, draftOwner, "Dina", "Finance", lina, "Lina");
        db.EmployeePlans.Add(draft);
        await db.SaveChangesAsync();
        return new World(store, workforce, cycle.Id, plan.Id, objective.Id, other.Id, nour, lina, draft.Id);
    }

    private static PlanActorContext As(Guid employee) => new(employee, IsAdmin: false, CanReviewReports: true);

    private static Task<SharedKernel.Results.Result<UpdateRequestDto>> Request(World w, PerformanceDbContext db, Guid caller,
        Guid? objectiveId, string? note = null, Guid? planId = null)
        => new CreateUpdateRequestHandler(db, new TestPerformanceAudit(db), new PerformanceNotifications(db))
            .Handle(new CreateUpdateRequestCommand(w.CycleId, planId ?? w.PlanId, objectiveId, note, As(caller), "Lina"), default);

    private static Task<SharedKernel.Results.Result<ObjectiveProgressDto>> Progress(World w, PerformanceDbContext db, Guid caller, Guid objectiveId, decimal pct)
        => new SubmitProgressHandler(db, w.Workforce, w.Store.Tenant, new TestPerformanceAudit(db), new TestEvidenceStore(Guid.NewGuid()), new PerformanceNotifications(db))
            .Handle(new SubmitProgressCommand(w.CycleId, objectiveId, new SubmitProgressRequest(pct, null, null, EY.HRPlatform.Performance.Domain.Progress.ObjectiveStatus.OnTrack, "Weekly update", false, null),
                new ProgressActorContext(caller, IsAdmin: false, CanReviewReports: true)), default);

    [Fact]
    public async Task Only_the_responsible_reviewer_requests_and_only_on_an_approved_plan()
    {
        var w = await ArrangeAsync();
        await using var db = w.Store.NewContext();

        Assert.Equal(PerformanceErrors.Codes.UpdateRequestForbidden, (await Request(w, db, Guid.NewGuid(), w.ObjectiveId)).Error.Code);
        Assert.Equal(PerformanceErrors.Codes.UpdateRequestForbidden, (await Request(w, db, w.Nour, w.ObjectiveId)).Error.Code);
        var noGrant = new PlanActorContext(w.Lina, IsAdmin: false, CanReviewReports: false);
        var deniedWithoutGrant = await new CreateUpdateRequestHandler(db, new TestPerformanceAudit(db), new PerformanceNotifications(db))
            .Handle(new CreateUpdateRequestCommand(w.CycleId, w.PlanId, w.ObjectiveId, null, noGrant, "Lina"), default);
        Assert.Equal(PerformanceErrors.Codes.UpdateRequestForbidden, deniedWithoutGrant.Error.Code);
        Assert.Equal(PerformanceErrors.Codes.UpdateRequestNotAllowed, (await Request(w, db, w.Lina, null, planId: w.DraftPlanId)).Error.Code);
        Assert.Equal(PerformanceErrors.Codes.UpdateRequestInvalid, (await Request(w, db, w.Lina, w.ObjectiveId, new string('x', 501))).Error.Code);

        var created = await Request(w, db, w.Lina, w.ObjectiveId, "Please add this week's numbers.");
        Assert.True(created.IsSuccess);
        Assert.Equal((UpdateRequestState.Open, "Close the books faster", "Lina"), (created.Value.State, created.Value.ObjectiveTitle, created.Value.RequestedByName));
        // The asker's id travels with their name, so their face shows their photo (B-483).
        Assert.Equal(w.Lina, created.Value.RequestedByEmployeeId);
        var notice = Assert.Single(await db.OutboxMessages.Where(m => m.Kind == PerformanceNotificationKind.UpdateRequested).ToListAsync());
        Assert.Equal(w.Nour, notice.RecipientEmployeeId);
        Assert.Equal(1, await db.AuditEntries.CountAsync(e => e.Action == PerformanceAuditActions.UpdateRequested));
    }

    [Fact]
    public async Task An_update_that_answers_the_request_and_goes_at_risk_tells_the_reviewer_once()
    {
        var w = await ArrangeAsync();
        await using var db = w.Store.NewContext();
        Assert.True((await Request(w, db, w.Lina, w.ObjectiveId)).IsSuccess);
        Assert.True((await new SubmitProgressHandler(db, w.Workforce, w.Store.Tenant, new TestPerformanceAudit(db), new TestEvidenceStore(Guid.NewGuid()), new PerformanceNotifications(db))
            .Handle(new SubmitProgressCommand(w.CycleId, w.ObjectiveId, new SubmitProgressRequest(20m, null, null, EY.HRPlatform.Performance.Domain.Progress.ObjectiveStatus.AtRisk, "Blocked", false, null),
                new ProgressActorContext(w.Nour, IsAdmin: false, CanReviewReports: false)), default)).IsSuccess);
        Assert.Equal(UpdateRequestState.Satisfied, (await db.UpdateRequests.SingleAsync()).State);
        Assert.Equal(PerformanceNotificationKind.ObjectiveAtRisk, (await db.Notifications.SingleAsync(n => n.RecipientEmployeeId == w.Lina)).Kind);
    }

    [Fact]
    public async Task The_owner_and_reviewer_see_requests_others_do_not()
    {
        var w = await ArrangeAsync();
        await using var db = w.Store.NewContext();
        await Request(w, db, w.Lina, w.ObjectiveId);
        var list = new ListUpdateRequestsHandler(db);
        Assert.Single((await list.Handle(new(w.CycleId, w.PlanId, As(w.Nour)), default)).Value);
        Assert.Single((await list.Handle(new(w.CycleId, w.PlanId, As(w.Lina)), default)).Value);
        Assert.Equal(PerformanceErrors.Codes.UpdateRequestForbidden, (await list.Handle(new(w.CycleId, w.PlanId, As(Guid.NewGuid())), default)).Error.Code);
    }
}
