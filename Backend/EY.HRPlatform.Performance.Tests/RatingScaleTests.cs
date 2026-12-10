using EY.HRPlatform.Performance.Domain.Audit;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Features.Failures;
using EY.HRPlatform.Performance.Features.Settings;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

public sealed class RatingScaleTests
{
    [Fact]
    public async Task First_read_creates_five_level_default_and_review_defaults()
    {
        var store = TestStore.ForNewTenant();
        await using (var db = store.NewContext())
        {
            var scale = await new GetRatingScaleHandler(db, store.Tenant).Handle(new(), default);
            Assert.Equal(1, scale.Value.ScaleVersion);
            Assert.Equal(new[] { "Needs improvement", "Developing", "Effective", "Strong", "Exceptional" },
                scale.Value.Levels.Select(level => level.Label));
        }
        await using (var db = store.NewContext())
        {
            var settings = await new GetCycleSettingsHandler(db, store.Tenant).Handle(new(), default);
            Assert.True(settings.Value.DefaultSelfAssessmentEnabled);
            Assert.True(settings.Value.DefaultObjectiveRatingsEnabled);
            Assert.False(settings.Value.DefaultCalibrationEnabled);
        }
    }

    [Fact]
    public async Task A_save_rewrites_the_unused_version_and_adds_one_once_a_round_rates_on_it()
    {
        var store = TestStore.ForNewTenant();
        Guid firstVersionId;
        await using (var db = store.NewContext())
        {
            var get = await new GetRatingScaleHandler(db, store.Tenant).Handle(new(), default);
            firstVersionId = (await db.RatingScaleVersions.SingleAsync()).Id;
            var levels = new[] { new RatingScaleLevelDto(1, "Below", null), new(2, "Meeting", null), new(3, "Exceeds", "Consistently exceeds") };
            var saved = await new UpdateRatingScaleHandler(db, store.Tenant, new TestPerformanceAudit(db))
                .Handle(new(new UpdateRatingScaleRequest(levels) { ExpectedVersion = get.Value.Version }), default);
            Assert.True(saved.IsSuccess);
            Assert.Equal(1, saved.Value.ScaleVersion);
            Assert.Equal("Below", saved.Value.Levels[0].Label);
            Assert.Equal(1, await db.RatingScaleVersions.CountAsync());
            Assert.True(await db.AuditEntries.AnyAsync(e => e.ResourceType == "RatingScale" && e.Action == PerformanceAuditActions.RatingScaleChanged));

            var start = new DateOnly(2026, 1, 1);
            var cycle = PerformanceCycle.CreateDraft(store.TenantId, "FY26", start, start.AddYears(1).AddDays(-1), start.AddDays(30)).Activated();
            var round = ReviewRound.CreateDraft(store.TenantId, cycle, "Year-end", start, start.AddMonths(11), false, false, false);
            round.Launch("{}", firstVersionId, DateTime.UtcNow);
            db.Cycles.Add(cycle);
            db.ReviewRounds.Add(round);
            await db.SaveChangesAsync();

            var again = await new UpdateRatingScaleHandler(db, store.Tenant, new TestPerformanceAudit(db))
                .Handle(new(new UpdateRatingScaleRequest(levels.Select(l => l with { Label = l.Label + "!" }).ToArray())
                { ExpectedVersion = saved.Value.Version }), default);
            Assert.True(again.IsSuccess);
            Assert.Equal(2, again.Value.ScaleVersion);
        }
        await using (var db = store.NewContext())
        {
            var old = await db.RatingScaleVersions.SingleAsync(v => v.Id == firstVersionId);
            Assert.Equal("Below", old.Levels[0].Label);
        }
    }
}
