using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Notifications;
using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using static EY.HRPlatform.Performance.Tests.TestHelpers.ReviewWorld;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>Slice 4 rounds: components, schedule, launch readiness (B-060), moves after launch and the round page per state.</summary>
public sealed class ReviewRoundSetupTests
{
    private static readonly DateOnly Start = new(2026, 10, 1);
    private static readonly DateOnly End = new(2027, 9, 30);

    private static (PerformanceCycle Cycle, ReviewRound Round) Draft()
    {
        var tenant = Guid.NewGuid();
        var cycle = PerformanceCycle.CreateDraft(tenant, "FY2027", Start, End, Start.AddDays(30)).Activated();
        return (cycle, ReviewRound.CreateDraft(tenant, cycle, "Year-end review", Start, new DateOnly(2027, 8, 31),
            CycleSettings.CreateDefault(tenant)));
    }

    private static ReviewRoundComponents All => new(true, true, true, true, true, false);

    [Fact]
    public async Task A_new_round_starts_with_the_company_questions_picked()
    {
        await using var world = await CreateAsync();
        var round = await Data(await world.Admin.PostAsJsonAsync($"/api/performance/cycles/{world.Cycle.Id}/review-rounds",
            new { name = "Year-end review", periodStart = world.Cycle.StartDate, periodEnd = Today }));
        var library = await Data(await world.Admin.GetAsync("/api/performance/settings/review-questions"));
        Assert.Equal(library.EnumerateArray().Select(q => q.GetProperty("id").GetGuid()).Order(),
            round.GetProperty("questions").EnumerateArray().Select(q => q.GetProperty("questionId").GetGuid()).Order());
        Assert.DoesNotContain("NoQuestions", round.GetProperty("readiness").GetProperty("issues").EnumerateArray().Select(i => i.GetString()));
    }

    [Fact]
    public async Task Setup_reads_readiness_launch_snapshots_questions_and_fixes_dates_and_relaunch_is_idempotent()
    {
        await using var world = await CreateAsync();
        var draft = await world.CreateRoundAsync();
        Assert.Equal("Draft", draft.GetProperty("state").GetString());
        Assert.True(draft.GetProperty("peerInputEnabled").GetBoolean());
        Assert.Equal(6, draft.GetProperty("questions").GetArrayLength());
        var readiness = draft.GetProperty("readiness");
        Assert.True(readiness.GetProperty("ready").GetBoolean(), readiness.ToString());
        Assert.Equal(4, readiness.GetProperty("launchCount").GetInt32());
        var schedule = draft.GetProperty("schedule");
        Assert.Equal(Today.AddDays(14), DateOnly.Parse(schedule.GetProperty("selfAssessment").GetProperty("date").GetString()!));
        Assert.True(schedule.GetProperty("selfAssessment").GetProperty("followsDefault").GetBoolean());
        Assert.Equal(Today.AddDays(21), DateOnly.Parse(schedule.GetProperty("managerAssessment").GetProperty("date").GetString()!));

        // Questions on with nothing picked for the person or manager: readiness says so and launch refuses.
        var bare = await world.UpdateRoundAsync(draft, questionIds: draft.GetProperty("questions").EnumerateArray()
            .Where(q => q.GetProperty("audience").GetString() == "Peer").Select(q => q.GetProperty("questionId").GetGuid()).ToArray());
        Assert.Contains("NoQuestions", bare.GetProperty("readiness").GetProperty("issues").EnumerateArray().Select(i => i.GetString()));
        var refused = await Failure(await world.Admin.PostAsJsonAsync($"/api/performance/review-rounds/{bare.GetProperty("id").GetGuid()}/launch",
            new { expectedVersion = bare.GetProperty("version").GetUInt32() }));
        Assert.Equal(HttpStatusCode.Conflict, refused.Status);
        Assert.Equal("ReviewRound.NotReady", refused.Code);

        var library = await Data(await world.Admin.GetAsync("/api/performance/settings/review-questions"));
        var ids = library.EnumerateArray().GroupBy(q => q.GetProperty("audience").GetString()).SelectMany(g => g.Take(2))
            .Select(q => q.GetProperty("id").GetGuid()).ToArray();
        draft = await world.UpdateRoundAsync(bare, questionIds: ids);
        var launched = await world.LaunchAsync(draft);
        Assert.Equal(4, launched.GetProperty("reviewCount").GetInt32());
        var again = await Data(await world.Admin.PostAsJsonAsync($"/api/performance/review-rounds/{draft.GetProperty("id").GetGuid()}/launch",
            new { expectedVersion = 0u }));
        Assert.Equal(launched.GetProperty("reviewIds").EnumerateArray().Select(i => i.GetGuid()).Order(),
            again.GetProperty("reviewIds").EnumerateArray().Select(i => i.GetGuid()).Order());

        await using (var db = world.Factory.Store.NewContext())
        {
            var roundId = draft.GetProperty("id").GetGuid();
            var snapshots = db.ReviewQuestionSnapshots.Where(q => q.ReviewRoundId == roundId).ToList();
            Assert.Equal(6, snapshots.Count);
            Assert.All(db.ReviewQuestions.Where(q => ids.Contains(q.Id)).ToList(), q => Assert.NotNull(q.FirstUsedAt));
            var round = db.ReviewRounds.Single(r => r.Id == roundId);
            Assert.Equal(Today.AddDays(14), round.SelfAssessmentDueDate);
            Assert.Equal(Today.AddDays(14), round.PeerInputDueDate);
            Assert.Equal(Today.AddDays(21), round.ManagerAssessmentDueDate);
            var review = db.PerformanceReviews.First(r => r.ReviewRoundId == roundId);
            Assert.Equal(Today.AddDays(14), review.CurrentStageDueDate);
            Assert.True(review.PeerInputEnabled && review.QuestionsEnabled && review.PotentialEnabled);
        }

        // Rewording a question after launch leaves the round's wording alone.
        var used = library.EnumerateArray().First(q => q.GetProperty("id").GetGuid() == ids[0]);
        var current = (await Data(await world.Admin.GetAsync("/api/performance/settings/review-questions")))
            .EnumerateArray().Single(q => q.GetProperty("id").GetGuid() == ids[0]);
        await Data(await world.Admin.PutAsJsonAsync($"/api/performance/settings/review-questions/{ids[0]}",
            new { expectedVersion = current.GetProperty("version").GetUInt32(), text = "A brand new wording for this question" }));
        var active = await Data(await world.Admin.GetAsync($"/api/performance/review-rounds/{draft.GetProperty("id").GetGuid()}"));
        Assert.Contains(active.GetProperty("questions").EnumerateArray(), q => q.GetProperty("text").GetString() == used.GetProperty("text").GetString());
    }

    [Fact]
    public async Task HR_moves_due_dates_for_the_round_and_for_one_review_with_a_reason()
    {
        await using var world = await CreateAsync();
        var draft = await world.CreateRoundAsync();
        await world.LaunchAsync(draft);
        var roundId = draft.GetProperty("id").GetGuid();
        var round = await Data(await world.Admin.GetAsync($"/api/performance/review-rounds/{roundId}"));
        var meriem = world.ReviewOf(draft, world.Tarek);
        uint ReviewVersion(Guid id) { using var db = world.Factory.Store.NewContext(); return db.PerformanceReviews.Single(r => r.Id == id).Version; }

        // One review first: Tarek is back from leave.
        var personal = Today.AddDays(18);
        var single = await Data(await world.Admin.PostAsJsonAsync($"/api/performance/reviews/{meriem}/due-date",
            new { expectedVersion = ReviewVersion(meriem), dueDate = personal, reason = "Back from sick leave on 17 Sep" }));
        Assert.Equal("SelfAssessment", single.GetProperty("stage").GetString());

        var noReason = await Failure(await world.Admin.PostAsJsonAsync($"/api/performance/review-rounds/{roundId}/due-dates",
            new { expectedVersion = round.GetProperty("version").GetUInt32(), stage = "SelfAssessment", dueDate = Today.AddDays(16), reason = "" }));
        Assert.Equal(HttpStatusCode.BadRequest, noReason.Status);
        var reviewer = await Failure(await world.As(world.Mariam).PostAsJsonAsync($"/api/performance/review-rounds/{roundId}/due-dates",
            new { expectedVersion = round.GetProperty("version").GetUInt32(), stage = "ManagerAssessment", dueDate = Today.AddDays(25), reason = "More time" }));
        Assert.Equal(HttpStatusCode.Forbidden, reviewer.Status);
        var reviewerOwn = await Failure(await world.As(world.Mariam).PostAsJsonAsync($"/api/performance/reviews/{meriem}/due-date",
            new { expectedVersion = ReviewVersion(meriem), dueDate = Today.AddDays(25), reason = "More time" }));
        Assert.Equal(HttpStatusCode.Forbidden, reviewerOwn.Status);

        var moved = await Data(await world.Admin.PostAsJsonAsync($"/api/performance/review-rounds/{roundId}/due-dates",
            new { expectedVersion = round.GetProperty("version").GetUInt32(), stage = "SelfAssessment", dueDate = Today.AddDays(16),
                reason = "Engineering B lost two days to the release freeze" }));
        Assert.Equal(3, moved.GetProperty("affected").GetInt32());
        await using (var db = world.Factory.Store.NewContext())
        {
            var reviews = db.PerformanceReviews.Where(r => r.ReviewRoundId == roundId).ToList();
            Assert.Equal(personal, reviews.Single(r => r.Id == meriem).SelfAssessmentDueDate);
            Assert.All(reviews.Where(r => r.Id != meriem), r => Assert.Equal(Today.AddDays(16), r.CurrentStageDueDate));
            var notices = db.Notifications.Where(n => n.Kind == PerformanceNotificationKind.ReviewDueDateMoved).ToList();
            // Tarek and Mariam for the single move, then the three others for the round move.
            Assert.Equal(5, notices.Count);
            Assert.Contains(notices, n => n.RecipientEmployeeId == world.Mariam.EmployeeId && n.EnglishTitle().StartsWith("Tarek Ayari's self-assessment"));
            Assert.Contains(db.AuditEntries, a => a.Action == "ReviewRound.DueDateMoved" && a.Summary.Contains("release freeze"));
        }
        var active = await Data(await world.Admin.GetAsync($"/api/performance/review-rounds/{roundId}"));
        Assert.Equal(Today.AddDays(16).ToString("yyyy-MM-dd"), active.GetProperty("selfAssessmentDueDate").GetString());
        var activity = active.GetProperty("activity").EnumerateArray().Select(a => a.GetProperty("kind").GetString()).ToList();
        Assert.Equal(2, activity.Count(k => k == "DueDateMoved"));
        Assert.Contains("Launched", activity);
    }
}
