using EY.HRPlatform.Performance.Domain.Audit;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Features.Cycles;
using EY.HRPlatform.Performance.Features.Settings;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>
/// D-125 (B-478): someone whose employment ends while the year runs leaves it from that day. They drop out of every read
/// of the year's people, a review still being written closes with the reason, and their history stays.
/// </summary>
public sealed class YearLeaversTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly Today = new(2026, 6, 15);

    [Fact]
    public async Task A_leaver_leaves_the_year_once_and_their_open_review_closes_with_the_reason()
    {
        var store = TestStore.ForNewTenant();
        var workforce = new FakeCoreWorkforceClient();
        var lina = workforce.Add("Lina", orgUnitId: Guid.NewGuid(), managerId: Guid.NewGuid());
        var nour = workforce.Add("Nour", orgUnitId: Guid.NewGuid(), managerId: lina.EmployeeId);
        var tenant = store.TenantId;
        var cycle = PerformanceCycle.CreateDraft(tenant, "FY2026", Start, Start.AddYears(1).AddDays(-1), Start.AddDays(30)).Activated();
        var round = ReviewRound.CreateDraft(tenant, cycle, "Mid-year", Start, Today, false, false, false);
        var version = RatingScale.CreateDefault(tenant).CreateNextVersion(RatingScaleDefaults.Levels);
        Participant In(WorkforceSnapshotFor person) => Participant.Create(tenant, cycle.Id, person.Id, person.Name, null, null, null, lina.EmployeeId, "Lina", false, Start);
        var nourIn = In(new(nour.EmployeeId, "Nour"));
        var linaIn = In(new(lina.EmployeeId, "Lina"));
        // Someone Core HR doesn't answer for stays: only an explicit "no longer employed" counts.
        var unknown = In(new(Guid.NewGuid(), "Ghost"));
        var review = PerformanceReview.Open(tenant, round, ReviewRoundSubject.Create(tenant, round.Id, nourIn, lina.EmployeeId, "Lina"),
            version.Id, version.LevelsJson, DateTime.UtcNow);
        await using (var db = store.NewContext())
        {
            db.Cycles.Add(cycle);
            db.Participants.AddRange(nourIn, linaIn, unknown);
            db.PerformanceReviews.Add(review);
            await db.SaveChangesAsync();
        }

        // The same person in another company's year is untouched.
        var other = TestStore.ForNewTenant();
        var otherCycle = PerformanceCycle.CreateDraft(other.TenantId, "FY2026", Start, Start.AddYears(1).AddDays(-1), Start.AddDays(30)).Activated();
        await using (var db = other.NewContext())
        {
            db.Cycles.Add(otherCycle);
            db.Participants.Add(Participant.Create(other.TenantId, otherCycle.Id, nour.EmployeeId, "Nour", null, null, null, null, null, false, Start));
            await db.SaveChangesAsync();
        }

        workforce.Replace(nour with { IsActive = false });
        async Task<int> ScanAsync()
        {
            await using var db = store.NewContext();
            return await YearJoinersScanner.RemoveLeaversAsync(db, workforce, new TestPerformanceAudit(db), Today, default);
        }
        Assert.Equal(1, await ScanAsync());
        Assert.Equal(0, await ScanAsync());

        await using var check = store.NewContext();
        // Out of every read of the year's people…
        var inYear = (await check.Participants.Where(p => p.CycleId == cycle.Id).Select(p => p.EmployeeId).ToListAsync()).ToHashSet();
        Assert.True(inYear.SetEquals([lina.EmployeeId, unknown.EmployeeId]));
        // …kept as history with the day they left.
        var kept = await check.Participants.IgnoreQueryFilters().SingleAsync(p => p.TenantId == tenant && p.EmployeeId == nour.EmployeeId);
        Assert.Equal(Today, kept.LeftOn);
        var closed = await check.PerformanceReviews.AsNoTracking().SingleAsync(r => r.Id == review.Id);
        Assert.Equal(PerformanceReviewState.Closed, closed.State);
        Assert.Equal("Left the company on 15 Jun 2026", closed.CloseReason);
        Assert.Single(await check.AuditEntries.Where(a => a.Action == PerformanceAuditActions.ParticipantLeft).ToListAsync());

        await using var elsewhere = other.NewContext();
        Assert.Null((await elsewhere.Participants.SingleAsync()).LeftOn);
    }

    private sealed record WorkforceSnapshotFor(Guid Id, string Name);
}
