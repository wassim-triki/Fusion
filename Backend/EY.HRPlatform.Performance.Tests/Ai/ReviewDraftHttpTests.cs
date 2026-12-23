using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Audit;
using EY.HRPlatform.Performance.Domain.Conversations;
using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Ai;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.EntityFrameworkCore;
using static EY.HRPlatform.Performance.Tests.TestHelpers.CalibrationWorld;

namespace EY.HRPlatform.Performance.Tests.Ai;

/// <summary>
/// The review draft (W4) and self-reflection starter (W5): sources per lens, cited sentences only, no ratings,
/// a quiet abstention, the writers' authority, AI availability, and an audit without content (D-26 to D-28).
/// </summary>
public sealed class ReviewDraftHttpTests
{
    private static readonly EffectivePermissionGrant[] Reviewer = [new(PerformancePermissions.CycleView, PermissionScopes.DirectReports)];
    private static readonly EffectivePermissionGrant[] Employee =
        [new(PerformancePermissions.CycleView, PermissionScopes.Self), new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self)];
    private static readonly EffectivePermissionGrant[] Admin =
        [new(PerformancePermissions.CycleView, PermissionScopes.Tenant), new(PerformancePermissions.CycleManage, PermissionScopes.Tenant)];

    /// <summary>Aicha's year: two objectives, Fares's shared feedback, his manager-only note to Mariam, and praise. Five sources for Mariam, four for Aicha.</summary>
    private static async Task<(World World, PerformanceReview Aicha)> ArrangeAsync(PerformanceApiFactory factory, bool selfAssessment = false,
        bool year = true)
    {
        await using var db = factory.Store.NewContext();
        var world = await SeedAsync(db, factory.Store, [new("Aicha Bouazizi", "Mariam Gharbi")], start: DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-60)),
            selfAssessment: selfAssessment, managerQuestion: "What should they focus on next year?");
        var aicha = world.Reviews[0];
        if (!year)
        {
            await PlanAsync(db, world, aicha, ("Automate the regression suite", 100m, 92m));
            return (world, aicha);
        }
        await PlanAsync(db, world, aicha, ("Automate the regression suite", 60m, 92m), ("Ship the release dashboard", 40m, 50m));
        var fares = Guid.NewGuid();
        var value = Competency.Create(factory.Store.TenantId, "Ownership");
        db.AddRange(value,
            Feedback.Give(Guid.NewGuid(), factory.Store.TenantId, fares, "Fares Lachheb", aicha.SubjectEmployeeId, "Aicha Bouazizi", FeedbackVisibility.Shared,
                aicha.ReviewerEmployeeId, "Mariam Gharbi", FeedbackSubject.None, "SHARED: the nightly suite caught the payments regression.", DateTime.UtcNow.AddDays(-20)),
            Feedback.Give(Guid.NewGuid(), factory.Store.TenantId, fares, "Fares Lachheb", aicha.SubjectEmployeeId, "Aicha Bouazizi", FeedbackVisibility.ManagerOnly,
                aicha.ReviewerEmployeeId, "Mariam Gharbi", FeedbackSubject.None, "MANAGER-ONLY: hand-offs ran late twice.", DateTime.UtcNow.AddDays(-10)),
            Praise.Give(Guid.NewGuid(), factory.Store.TenantId, fares, "Fares Lachheb", value.Id, "Owned the release end to end.",
                [(aicha.SubjectEmployeeId, "Aicha Bouazizi")], DateTime.UtcNow.AddDays(-5)));
        await db.SaveChangesAsync();
        return (world, aicha);
    }

    private static object Answer(params (string Text, int[] Sources)[] sentences) => new
    {
        contractVersion = "review-draft/1",
        disposition = "draft",
        sentences = sentences.Select(sentence => new { text = sentence.Text, sources = sentence.Sources }),
    };

    private static async Task<JsonElement> Data(HttpResponseMessage response) => await ReviewQuestionLibraryTests.ReadDataAsync(response);

    [Fact]
    public async Task The_reviewer_gets_cited_sentences_with_private_sources_marked_and_never_a_rating()
    {
        await using var factory = new PerformanceApiFactory();
        var (world, aicha) = await ArrangeAsync(factory);
        factory.Ai.Answer = Answer(
            ("Aicha moved regression testing to a nightly suite.", [1]),
            ("Colleagues credit the suite with catching a payments regression, though hand-offs ran late.", [3, 4, 5]),
            ("Her potential is clearly high.", [1]),
            ("She exceeded every target.", [99]));
        using var mariam = factory.CreateAuthenticatedClient(employeeId: aicha.ReviewerEmployeeId, permissions: Reviewer);
        var draft = await Data(await mariam.PostAsJsonAsync($"/api/performance/reviews/{aicha.Id}/draft", new { kind = "summary" }));

        Assert.Equal(("Drafted", 5, 1), (draft.GetProperty("outcome").GetString(), draft.GetProperty("sourceCount").GetInt32(),
            draft.GetProperty("privateSentenceCount").GetInt32()));
        var sentences = draft.GetProperty("sentences").EnumerateArray().ToArray();
        Assert.Equal(2, sentences.Length);
        Assert.Contains(sentences[1].GetProperty("sources").EnumerateArray(), source => !source.GetProperty("subjectVisible").GetBoolean()
            && source.GetProperty("kind").GetString() == "feedback");
        var input = JsonSerializer.Serialize(factory.Ai.Requests.Single().Input);
        Assert.Contains("MANAGER-ONLY", input);
        Assert.DoesNotContain(aicha.Id.ToString(), input);

        await using var db = factory.Store.NewContext();
        var audit = await db.AuditEntries.SingleAsync(entry => entry.Action == PerformanceAuditActions.AiGenerated);
        Assert.Contains("review draft", audit.Summary);
        Assert.Contains("\"sources\":5", audit.Summary);
        Assert.DoesNotContain("nightly", audit.Summary);
        Assert.DoesNotContain("SHARED", audit.Summary);
    }

    [Fact]
    public async Task The_person_starts_from_what_they_may_see_in_their_own_voice()
    {
        await using var factory = new PerformanceApiFactory();
        var (_, aicha) = await ArrangeAsync(factory, selfAssessment: true);
        factory.Ai.Answer = Answer(("I moved regression testing to a nightly suite.", [1]), ("The suite caught the payments regression.", [3]));
        using var self = factory.CreateAuthenticatedClient(employeeId: aicha.SubjectEmployeeId, permissions: Employee);
        var draft = await Data(await self.PostAsJsonAsync($"/api/performance/reviews/{aicha.Id}/draft", new { kind = "summary" }));
        Assert.Equal((4, 0), (draft.GetProperty("sourceCount").GetInt32(), draft.GetProperty("privateSentenceCount").GetInt32()));
        var input = JsonSerializer.Serialize(factory.Ai.Requests.Single().Input);
        Assert.DoesNotContain("MANAGER-ONLY", input);
        Assert.Contains("\"lens\":\"self\"", input);
        // The person drafts only their own questions (D-68); any other question isn't there for them.
        using var question = await self.PostAsJsonAsync($"/api/performance/reviews/{aicha.Id}/draft", new { kind = "question", questionId = Guid.NewGuid() });
        Assert.Equal(HttpStatusCode.NotFound, question.StatusCode);
    }

    [Fact]
    public async Task The_person_keeps_words_on_each_goal_and_drafts_them_for_that_goal_only()
    {
        await using var factory = new PerformanceApiFactory();
        var (_, aicha) = await ArrangeAsync(factory, selfAssessment: true);
        Guid goal;
        await using (var db = factory.Store.NewContext())
            goal = await db.Objectives.Where(item => item.Title == "Automate the regression suite").Select(item => item.Id).SingleAsync();
        using var self = factory.CreateAuthenticatedClient(employeeId: aicha.SubjectEmployeeId, permissions: Employee);

        var review = await Data(await self.GetAsync($"/api/performance/reviews/{aicha.Id}"));
        using (var saved = await self.PutAsJsonAsync($"/api/performance/reviews/{aicha.Id}/self-assessment", new
        {
            expectedVersion = review.GetProperty("version").GetUInt32(),
            summary = "",
            items = new[] { new { kind = "Objective", itemId = goal, reflection = "The nightly suite runs on every branch now." } },
        }))
            Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
        review = await Data(await self.GetAsync($"/api/performance/reviews/{aicha.Id}"));
        Assert.Contains(review.GetProperty("items").EnumerateArray(), item => item.GetProperty("itemId").GetGuid() == goal
            && item.GetProperty("selfReflection").GetString() == "The nightly suite runs on every branch now.");

        factory.Ai.Answer = Answer(("I moved regression testing to a nightly suite.", [1]), ("It runs on every branch.", [1]));
        var draft = await Data(await self.PostAsJsonAsync($"/api/performance/reviews/{aicha.Id}/draft", new { kind = "goal", objectiveId = goal }));
        Assert.Equal("Drafted", draft.GetProperty("outcome").GetString());
        Assert.Contains("your goal \\u0022Automate the regression suite\\u0022", JsonSerializer.Serialize(factory.Ai.Requests.Single().Input));
        // A goal that isn't in this review isn't there for them.
        using var other = await self.PostAsJsonAsync($"/api/performance/reviews/{aicha.Id}/draft", new { kind = "goal", objectiveId = Guid.NewGuid() });
        Assert.Equal(HttpStatusCode.NotFound, other.StatusCode);
    }

    [Fact]
    public async Task The_writer_drafts_from_what_they_tick_and_only_from_this_review_year()
    {
        await using var factory = new PerformanceApiFactory();
        var (_, aicha) = await ArrangeAsync(factory);
        var path = $"/api/performance/reviews/{aicha.Id}/draft";
        using var mariam = factory.CreateAuthenticatedClient(employeeId: aicha.ReviewerEmployeeId, permissions: Reviewer);
        var year = (await Data(await mariam.GetAsync($"/api/performance/reviews/{aicha.Id}/year"))).EnumerateArray().ToArray();
        var praise = year.Single(item => item.GetProperty("kind").GetString() == "praise").GetProperty("key").GetString();

        factory.Ai.Answer = Answer(("Aicha owned the release end to end.", [3]));
        var draft = await Data(await mariam.PostAsJsonAsync(path, new { kind = "summary", from = new[] { praise } }));
        Assert.Equal(("Drafted", 1), (draft.GetProperty("outcome").GetString(), draft.GetProperty("sourceCount").GetInt32()));
        var input = JsonSerializer.Serialize(factory.Ai.Requests.Single().Input);
        Assert.Contains("Owned the release", input);
        Assert.DoesNotContain("nightly", input);

        // Something from another person's year isn't there for them.
        using var other = await mariam.PostAsJsonAsync(path, new { kind = "summary", from = new[] { $"praise:{Guid.NewGuid():N}" } });
        Assert.Equal(HttpStatusCode.NotFound, other.StatusCode);
    }

    [Fact]
    public async Task Each_goal_and_question_gets_at_most_two_things_from_the_year_and_strangers_get_nothing()
    {
        await using var factory = new PerformanceApiFactory();
        var (_, aicha) = await ArrangeAsync(factory);
        var path = $"/api/performance/reviews/{aicha.Id}/year/picks";
        Guid goal, about;
        await using (var db = factory.Store.NewContext())
        {
            var objective = await db.Objectives.SingleAsync(item => item.Title == "Automate the regression suite");
            goal = objective.Id;
            var said = Feedback.Give(Guid.NewGuid(), factory.Store.TenantId, Guid.NewGuid(), "Sonia Trabelsi", aicha.SubjectEmployeeId, "Aicha Bouazizi",
                FeedbackVisibility.Shared, aicha.ReviewerEmployeeId, "Mariam Gharbi",
                new FeedbackSubject(FeedbackSubjectKind.Objective, objective.CycleId, objective.Id, objective.Title), "The suite saved my release.", DateTime.UtcNow.AddDays(-30));
            about = said.Id;
            db.Add(said);
            await db.SaveChangesAsync();
        }
        // Mariam's year: two goals, then praise (3), the manager-only note (4), the shared feedback (5) and Sonia's (6).
        factory.Ai.Answer = new { contractVersion = "review-picks/1", picks = new[] { new { question = 1, sources = new[] { 4, 99, 5 } } } };
        using var mariam = factory.CreateAuthenticatedClient(employeeId: aicha.ReviewerEmployeeId, permissions: Reviewer);
        var picks = (await Data(await mariam.GetAsync(path))).EnumerateArray().ToArray();

        var question = picks.Single(pick => pick.GetProperty("kind").GetString() == "Question");
        var keys = question.GetProperty("keys").EnumerateArray().Select(key => key.GetString()!).ToArray();
        Assert.Equal(2, keys.Length);
        Assert.All(keys, key => Assert.StartsWith("feedback:", key));
        // A goal gets what was said about it; a goal without a written update brings nothing of its own.
        Assert.Equal([$"feedback:{about:N}"], picks.Single(pick => pick.GetProperty("id").GetGuid() == goal)
            .GetProperty("keys").EnumerateArray().Select(key => key.GetString()!));

        // Opening the review again brings the same picks without another request (B-824).
        Assert.Equal(1, factory.Ai.Requests.Count);
        var again = (await Data(await mariam.GetAsync(path))).EnumerateArray().Single(pick => pick.GetProperty("kind").GetString() == "Question");
        Assert.Equal(keys, again.GetProperty("keys").EnumerateArray().Select(key => key.GetString()!));
        Assert.Equal(1, factory.Ai.Requests.Count);

        using var stranger = factory.CreateAuthenticatedClient(employeeId: Guid.NewGuid(), permissions: Reviewer);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.GetAsync(path)).StatusCode);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task One_on_one_notes_reach_both_lenses_but_private_notes_and_peer_answers_only_the_reviewer(bool self)
    {
        await using var factory = new PerformanceApiFactory();
        var (_, aicha) = await ArrangeAsync(factory, selfAssessment: self);
        await using (var db = factory.Store.NewContext())
        {
            var (series, meeting) = OneOnOneSeries.Start(factory.Store.TenantId, aicha.ReviewerEmployeeId, aicha.SubjectEmployeeId,
                OneOnOneCadence.EveryTwoWeeks, aicha.ReviewerEmployeeId, DateTime.UtcNow.AddDays(-14), DateTime.UtcNow.AddDays(-30), "Mariam Gharbi", "Aicha Bouazizi");
            var talked = Guid.NewGuid();
            meeting.AddAgendaItem(talked, "Vendor delays", aicha.ReviewerEmployeeId, null, out _);
            meeting.SetItemNote(talked, "SHARED-NOTE: agreed to raise vendor delays earlier.", 0, false, DateTime.UtcNow);
            var mine = OneOnOnePrivateNote.Create(factory.Store.TenantId, meeting.Id, aicha.ReviewerEmployeeId);
            mine.Set("PRIVATE-NOTE: watch the hand-offs.", 0);
            var hers = OneOnOnePrivateNote.Create(factory.Store.TenantId, meeting.Id, aicha.SubjectEmployeeId);
            hers.Set("HER-PRIVATE-NOTE: ask about the lead role.", 0);
            var question = Guid.NewGuid();
            var peer = PeerRequest.Create(aicha, Guid.NewGuid(), "Walid Jaziri", null, DateTime.UtcNow.AddDays(-3));
            peer.Send(peer.PeerEmployeeId, new Dictionary<Guid, string?> { [question] = "PEER-ANSWER: steady under pressure." }, [question], DateTime.UtcNow);
            db.AddRange(series, meeting, mine, hers, peer);
            await db.SaveChangesAsync();
        }
        factory.Ai.Answer = Answer(("One.", [1]), ("Two.", [2]));
        using var client = self
            ? factory.CreateAuthenticatedClient(employeeId: aicha.SubjectEmployeeId, permissions: Employee)
            : factory.CreateAuthenticatedClient(employeeId: aicha.ReviewerEmployeeId, permissions: Reviewer);
        await Data(await client.PostAsJsonAsync($"/api/performance/reviews/{aicha.Id}/draft", new { kind = "summary" }));

        var input = JsonSerializer.Serialize(factory.Ai.Requests.Single().Input);
        Assert.Contains("SHARED-NOTE", input);
        Assert.DoesNotContain("HER-PRIVATE-NOTE", input);
        Assert.Equal(!self, input.Contains("PRIVATE-NOTE: watch"));
        Assert.Equal(!self, input.Contains("PEER-ANSWER"));
    }

    [Fact]
    public async Task Only_the_writers_may_draft_and_only_while_AI_is_available()
    {
        await using var factory = new PerformanceApiFactory();
        var (_, aicha) = await ArrangeAsync(factory);
        var path = $"/api/performance/reviews/{aicha.Id}/draft";
        using (var hr = factory.CreateAuthenticatedClient(employeeId: Guid.NewGuid(), permissions: Admin))
            Assert.Equal(HttpStatusCode.NotFound, (await hr.PostAsJsonAsync(path, new { kind = "summary" })).StatusCode);
        using (var stranger = factory.CreateAuthenticatedClient(employeeId: Guid.NewGuid(), permissions: Reviewer))
            Assert.Equal(HttpStatusCode.NotFound, (await stranger.PostAsJsonAsync(path, new { kind = "summary" })).StatusCode);
        // The subject while the manager writes: not their turn.
        using (var subject = factory.CreateAuthenticatedClient(employeeId: aicha.SubjectEmployeeId, permissions: Employee))
            Assert.Equal(HttpStatusCode.Conflict, (await subject.PostAsJsonAsync(path, new { kind = "summary" })).StatusCode);

        using var mariam = factory.CreateAuthenticatedClient(employeeId: aicha.ReviewerEmployeeId, permissions: Reviewer);
        factory.Ai.Failure = new AiProviderException(AiFailureCategory.Timeout, "slow");
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await mariam.PostAsJsonAsync(path, new { kind = "summary" })).StatusCode);
        await using (var db = factory.Store.NewContext())
            Assert.Contains("Failed", (await db.AuditEntries.SingleAsync(entry => entry.Action == PerformanceAuditActions.AiGenerated)).Summary);

        factory.Ai.Failure = null;
        await using (var db = factory.Store.NewContext())
        {
            var settings = CycleSettings.CreateDefault(factory.Store.TenantId);
            settings.Update(settings.DefaultMeasurementMethod, 3, 6, 30, settings.PlanAlignmentPolicy, ai: new(ReviewDrafts: false));
            db.CycleSettings.Add(settings);
            await db.SaveChangesAsync();
        }
        var calls = factory.Ai.Requests.Count;
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await mariam.PostAsJsonAsync(path, new { kind = "summary" })).StatusCode);
        Assert.Equal(calls, factory.Ai.Requests.Count);
    }
}
