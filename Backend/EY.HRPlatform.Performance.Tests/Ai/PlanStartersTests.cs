using EY.HRPlatform.Performance.Features.Ai;
using EY.HRPlatform.Performance.Features.Goals;
using EY.HRPlatform.Performance.Infrastructure.Ai;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Ai;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;

namespace EY.HRPlatform.Performance.Tests.Ai;

/// <summary>AI starters for an empty plan (D-59): the caller's own plan, while it is theirs to write, and nothing else.</summary>
public sealed class PlanStartersTests
{
    [Fact]
    public async Task Starters_are_for_the_callers_own_plan_while_it_is_theirs_to_write()
    {
        var w = await YearTests.World.ArrangeAsync();
        await using var db = w.Store.NewContext();
        var ai = new FakePerformanceAiProvider
        {
            Answer = new
            {
                contractVersion = PlanStarterVersions.Contract,
                starters = new object[]
                {
                    new { title = "Cut the regression run in half", parentKey = (string?)null },
                    new { title = "  ", parentKey = (string?)null },
                    // A parent the caller was never offered is dropped; the goal stays, standing alone.
                    new { title = "Mentor a junior tester", parentKey = "t9" },
                    new { title = "cut the regression run in half", parentKey = (string?)null },
                },
            },
        };
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var kept = new KeptAiAnswers(cache);
        SuggestPlanStartersHandler Handler(Infrastructure.Persistence.PerformanceDbContext context, Guid tenant) => new(context,
            new FakeCoreWorkforceClient(), new TestTenantContext(tenant), ai, new TestPerformanceAudit(context), kept,
            NullLogger<SuggestPlanStartersHandler>.Instance);
        static GoalActorContext As(Guid employee) => new(employee, IsAdmin: false, HasOrgManageGrant: false);

        // Nour is in the year with no plan yet: hers to start.
        var nour = await Handler(db, w.Store.TenantId).Handle(new(w.Cycle.Id, As(w.Nour)), default);
        Assert.True(nour.IsSuccess);
        Assert.Equal(["Cut the regression run in half", "Mentor a junior tester"], nour.Value.Select(s => s.Title));
        Assert.All(nour.Value, starter => Assert.Null(starter.ParentObjectiveId));
        // Short of three ideas a kind, it asks once more for what's missing and then settles for what it has (B-750, B-824).
        Assert.Equal(2, ai.Requests.Count);

        // Opening the page again shows the same ideas without asking (B-824).
        var again = await Handler(db, w.Store.TenantId).Handle(new(w.Cycle.Id, As(w.Nour)), default);
        Assert.Equal(nour.Value, again.Value);
        Assert.Equal(2, ai.Requests.Count);

        // Sami's plan is with his manager, Lina isn't in the year, and nobody without an employee record has a plan:
        // none of them reaches the model.
        Assert.True((await Handler(db, w.Store.TenantId).Handle(new(w.Cycle.Id, As(w.Sami)), default)).IsFailure);
        Assert.True((await Handler(db, w.Store.TenantId).Handle(new(w.Cycle.Id, As(w.Lina)), default)).IsFailure);
        Assert.True((await Handler(db, w.Store.TenantId).Handle(new(w.Cycle.Id, As(Guid.Empty)), default)).IsFailure);

        // Another company never finds the year.
        var elsewhere = Guid.NewGuid();
        await using var other = w.Store.NewContext(new TestTenantContext(elsewhere));
        Assert.True((await Handler(other, elsewhere).Handle(new(w.Cycle.Id, As(w.Nour)), default)).IsFailure);
        Assert.Equal(2, ai.Requests.Count);
    }

    [Fact]
    public async Task A_failed_follow_up_keeps_the_ideas_already_received()
    {
        var w = await YearTests.World.ArrangeAsync();
        await using var db = w.Store.NewContext();
        var ai = new FakePerformanceAiProvider
        {
            Answer = new { contractVersion = PlanStarterVersions.Contract, starters = new[] { new { title = "Cut the regression run in half", parentKey = (string?)null } } },
            Failure = new AiProviderException(AiFailureCategory.RateLimited, "busy"),
            AnswersBeforeFailure = 1,
        };
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var kept = new KeptAiAnswers(cache);
        var handler = new SuggestPlanStartersHandler(db, new FakeCoreWorkforceClient(), new TestTenantContext(w.Store.TenantId), ai,
            new TestPerformanceAudit(db), kept, NullLogger<SuggestPlanStartersHandler>.Instance);
        var command = new SuggestPlanStartersCommand(w.Cycle.Id, new GoalActorContext(w.Nour, IsAdmin: false, HasOrgManageGrant: false));

        var first = await handler.Handle(command, default);
        Assert.Equal(["Cut the regression run in half"], first.Value.Select(s => s.Title));

        // Kept for a while like any answer: opening the page again right away costs nothing.
        var asked = ai.Requests.Count;
        Assert.Equal(first.Value, (await handler.Handle(command, default)).Value);
        Assert.Equal(asked, ai.Requests.Count);
    }

    [Fact]
    public async Task Leaving_the_page_does_not_lose_the_request_and_two_pages_share_one()
    {
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var kept = new KeptAiAnswers(cache);
        var answer = new TaskCompletionSource<string>();
        var asked = 0;
        Task<string> Ask() { asked++; return answer.Task; }
        using var leaving = new CancellationTokenSource();

        var left = kept.GetOrAskAsync("key", Ask, _ => TimeSpan.FromHours(1), leaving.Token);
        var second = kept.GetOrAskAsync("key", Ask, _ => TimeSpan.FromHours(1), default);
        await leaving.CancelAsync();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => left);
        answer.SetResult("ideas");

        Assert.Equal(("ideas", false), await second);
        Assert.Equal(("ideas", false), await kept.GetOrAskAsync("key", Ask, _ => TimeSpan.FromHours(1), default));
        Assert.Equal(1, asked);
    }
}
