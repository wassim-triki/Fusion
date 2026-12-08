using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Domain.Notifications;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Features.Reviews;
using EY.HRPlatform.Performance.Features.Settings;
using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

public sealed class ReviewRoundsTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);
    private static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow);

    [Fact]
    public async Task Create_requires_active_cycle_and_copies_defaults_and_confirmed_roster_responsibility()
    {
        var draftStore = TestStore.ForNewTenant();
        var cycle = PerformanceCycle.CreateDraft(draftStore.TenantId, "FY26", Start, End, Start.AddDays(30));
        await using (var db = draftStore.NewContext())
        {
            db.Cycles.Add(cycle);
            await db.SaveChangesAsync();
            var rejected = await new CreateReviewRoundHandler(db, draftStore.Tenant, new TestPerformanceAudit(db), new FakeCoreWorkforceClient())
                .Handle(new(cycle.Id, new("Mid-year", Start, End)), default);
            Assert.True(rejected.IsFailure);
        }

        var store = TestStore.ForNewTenant();
        cycle = PerformanceCycle.CreateDraft(store.TenantId, "FY26", Start, End, Start.AddDays(30));
        cycle.Activated();
        var participant = Participant.Create(store.TenantId, cycle.Id, Guid.NewGuid(), "Subject", null, null, null,
            Guid.NewGuid(), "Recorded reviewer", false, Start, ReviewerBasis.CoreManagerAtCycleStart);
        await using (var db = store.NewContext())
        {
            db.Cycles.Add(cycle);
            db.Participants.Add(participant);
            db.CycleSettings.Add(CycleSettings.CreateDefault(store.TenantId));
            await db.SaveChangesAsync();
        }
        await using (var db = store.NewContext())
        {
            var result = await new CreateReviewRoundHandler(db, store.Tenant, new TestPerformanceAudit(db), new FakeCoreWorkforceClient())
                .Handle(new(cycle.Id, new("Mid-year", Start, End)), default);
            Assert.True(result.IsSuccess);
            Assert.True(result.Value.SelfAssessmentEnabled);
            Assert.True(result.Value.ObjectiveRatingsEnabled);
            Assert.False(result.Value.CalibrationEnabled);
            var subject = Assert.Single(result.Value.Subjects);
            Assert.Equal(participant.EmployeeId, subject.SubjectEmployeeId);
            Assert.Equal(participant.ManagerEmployeeId, subject.ReviewerEmployeeId);
            Assert.Equal(ReviewerBasis.CoreManagerAtCycleStart, subject.ReviewerBasis);
        }
    }

    [Fact]
    public async Task Launch_is_idempotent_freezes_scale_starts_manager_stage_and_keeps_deadlines_advisory()
    {
        var store = TestStore.ForNewTenant();
        var cycle = PerformanceCycle.CreateDraft(store.TenantId, "FY26", Start, End, Start.AddDays(30)).Activated();
        var workforce = new FakeCoreWorkforceClient();
        var subject = workforce.Add("Subject");
        var reviewer = workforce.Add("Reviewer");
        var orgUnitId = Guid.NewGuid();
        workforce.ById[subject.EmployeeId] = subject with
        {
            DisplayName = "Subject at launch",
            JobTitle = "Principal Engineer",
            OrgUnit = new WorkforceOrgSnapshot(orgUnitId, "Product Engineering"),
        };
        workforce.ById[reviewer.EmployeeId] = reviewer with { DisplayName = "Reviewer at launch" };
        var participant = Participant.Create(store.TenantId, cycle.Id, subject.EmployeeId, subject.DisplayName, null, null, null,
            reviewer.EmployeeId, reviewer.DisplayName, false, Start);
        var settings = CycleSettings.CreateDefault(store.TenantId);
        settings.Update(settings.DefaultMeasurementMethod, settings.SuggestedObjectiveCountMin,
            settings.SuggestedObjectiveCountMax, settings.PlanningDeadlineOffsetDays, settings.PlanAlignmentPolicy,
            defaultSelfAssessmentEnabled: false);
        var scale = RatingScale.CreateDefault(store.TenantId);
        var originalScale = scale.CreateNextVersion(RatingScaleDefaults.Levels);
        var competency = Competency.Create(store.TenantId, "Develops others", "Builds capability in the team.", ["Coaches colleagues"]);
        ReviewRound round;
        await using var db = store.NewContext();
        db.Cycles.Add(cycle);
        db.Participants.Add(participant);
        db.CycleSettings.Add(settings);
        db.RatingScales.Add(scale);
        db.RatingScaleVersions.Add(originalScale);
        db.Competencies.Add(competency);
        await db.SaveChangesAsync();

        var create = await new CreateReviewRoundHandler(db, store.Tenant, new TestPerformanceAudit(db), new FakeCoreWorkforceClient())
            .Handle(new(cycle.Id, new("Mid-year", Start, End)), default);
        Assert.True(create.IsSuccess);
        var update = create.Value;
        round = await db.ReviewRounds.SingleAsync(r => r.Id == update.Id);
        round.UpdateDraft(cycle, round.Name, round.PeriodStart, round.PeriodEnd,
            round.SelfAssessmentEnabled, round.ObjectiveRatingsEnabled, round.CalibrationEnabled,
            Today.AddDays(5), Today.AddDays(6), System.Text.Json.JsonSerializer.Serialize(new[] { competency.Id }));
        await db.SaveChangesAsync();

        var handler = new LaunchReviewRoundHandler(db, store.Tenant, workforce,
            new TestPerformanceAudit(db), new PerformanceNotifications(db));
        var staleLaunch = await handler.Handle(new(round.Id, round.Version + 1), default);
        Assert.Equal("Performance.Stale", staleLaunch.Error.Code);
        Assert.Equal(0, await db.PerformanceReviews.CountAsync());
        var launched = await handler.Handle(new(round.Id, round.Version), default);
        Assert.True(launched.IsSuccess);
        Assert.Equal(ReviewRoundState.Active, launched.Value.State);
        Assert.Equal(1, launched.Value.ReviewCount);
        var review = await db.PerformanceReviews.SingleAsync();
        Assert.Equal(PerformanceReviewState.ManagerAssessment, review.State);
        Assert.Equal("Subject at launch", review.SubjectDisplayName);
        Assert.Equal("Principal Engineer", review.SubjectJobTitle);
        Assert.Equal(orgUnitId, review.SubjectOrgUnitId);
        Assert.Equal("Product Engineering", review.SubjectOrgUnitName);
        Assert.Equal("Reviewer at launch", review.ReviewerDisplayName);
        Assert.Equal(ReviewerBasis.CoreManagerAtCycleStart, review.ReviewerBasis);
        Assert.Equal(Today.AddDays(6), review.CurrentStageDueDate);
        Assert.Equal(originalScale.Id, review.RatingScaleVersionId);
        Assert.Contains("Exceptional", review.RatingScaleSnapshotJson);
        Assert.Contains(originalScale.Id.ToString(), (await db.ReviewRounds.SingleAsync()).ConfigSnapshotJson);
        var snapshot = (await db.ReviewRounds.SingleAsync()).ConfigSnapshotJson;
        Assert.Contains("Develops others", snapshot);
        Assert.NotNull((await db.Competencies.SingleAsync()).FirstUsedAt);
        var blockedDelete = await new DeleteCompetencyHandler(db, new TestPerformanceAudit(db)).Handle(new(competency.Id, new(competency.Version)), default);
        Assert.Equal("Competency.InUse", blockedDelete.Error.Code);
        await new ArchiveCompetencyHandler(db, new TestPerformanceAudit(db)).Handle(new(competency.Id, new(competency.Version)), default);
        Assert.Equal(snapshot, (await db.ReviewRounds.SingleAsync()).ConfigSnapshotJson);
        Assert.Contains("Coaches colleagues", (await db.ReviewRounds.SingleAsync()).ConfigSnapshotJson);
        var message = await db.OutboxMessages.SingleAsync();
        Assert.Equal(PerformanceNotificationKind.ManagerAssessmentOpened, message.Kind);
        Assert.Equal(reviewer.EmployeeId, message.RecipientEmployeeId);
        var email = (await db.Notifications.SingleAsync(n => n.DedupeKey == message.DedupeKey)).EnglishEmail();
        Assert.Contains($"http://localhost:3000/performance/reviews/{review.Id}", email.Text);

        var changedScale = scale.CreateNextVersion([
            new RatingScaleLevel(1, "Low", null), new RatingScaleLevel(2, "Developing", null),
            new RatingScaleLevel(3, "Effective", null), new RatingScaleLevel(4, "Strong", null), new RatingScaleLevel(5, "High", null),
        ]);
        db.RatingScaleVersions.Add(changedScale);
        await db.SaveChangesAsync();
        var retry = await handler.Handle(new(round.Id, 0), default);
        Assert.True(retry.IsSuccess);
        Assert.Equal(1, retry.Value.ReviewCount);
        Assert.Equal(1, await db.PerformanceReviews.CountAsync());
        Assert.Equal(1, await db.OutboxMessages.CountAsync());
        Assert.Equal(3, await db.AuditEntries.CountAsync());
        Assert.Equal(originalScale.Id, review.RatingScaleVersionId);

        // Time passes: the due date is behind us, and the work stays open (advisory deadlines).
        db.Entry(review).Property(r => r.CurrentStageDueDate).CurrentValue = Today.AddDays(-2);
        await db.SaveChangesAsync();
        var status = await new GetReviewRoundStatusHandler(db).Handle(new(round.Id), default);
        Assert.True(status.IsSuccess);
        Assert.Equal(1, status.Value.OverdueManagerAssessments);
        var work = await new GetReviewWorkHandler(db).Handle(new(cycle.Id, reviewer.EmployeeId, false, true), default);
        Assert.True(work.IsSuccess);
        var item = Assert.Single(work.Value);
        Assert.Equal(PerformanceReviewState.ManagerAssessment, item.State);
        Assert.Equal(Today.AddDays(-2), item.DueDate);

        // A submitted assessment stays on the reviewer's list until finalization, no longer waiting on them.
        Assert.True(review.SubmitManagerAssessment(reviewer.EmployeeId, "Met the goals.", 4, DateTime.UtcNow));
        await db.SaveChangesAsync();
        var afterSubmit = await new GetReviewWorkHandler(db).Handle(new(cycle.Id, reviewer.EmployeeId, false, true), default);
        var submitted = Assert.Single(afterSubmit.Value);
        Assert.Equal(PerformanceReviewState.ReadyToFinalize, submitted.State);
        Assert.False(submitted.IsAssignedToCaller);
    }
}
