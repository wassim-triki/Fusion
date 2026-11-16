using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Json.Nodes;
using EY.HRPlatform.Performance.Features.Assistant;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Assistant;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.Extensions.Logging.Abstractions;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>
/// Performance's skills for Ask Fusion (B-502): offered only to people who may enter Performance, each reading
/// Performance's own endpoints through the Gateway as the asker; praise is drafted, never posted.
/// </summary>
public sealed class AssistantSkillsTests
{
    private static readonly EffectivePermissionGrant[] Employee = [new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self)];

    private readonly FakeGateway fake = new();

    private AssistantSkillHost Host() => new(
        [new PerformanceSearchTextSkill(fake.Client()), new DraftPraiseSkill(fake.Client(), new PerformanceReads(fake.Client()))],
        new PerformanceAssistantModule(), NullLogger<AssistantSkillHost>.Instance);

    private static readonly string[] Asking = [ModuleEntitlements.Performance, ModuleEntitlements.Assistant];

    [Fact]
    public async Task Only_someone_who_may_enter_Performance_is_offered_its_skills()
    {
        await using var factory = new PerformanceApiFactory();
        var rim = factory.Core.Add("Rim Mahjoub").EmployeeId;

        var manifest = await factory.CreateAuthenticatedClient(employeeId: rim, permissions: Employee, modules: Asking)
            .GetFromJsonAsync<JsonObject>("/api/performance/assistant/skills");
        Assert.Equal(["goals", "team_goals", "one_on_ones", "search_text", "draft_praise"],
            manifest!["data"]!["skills"]!.AsArray().Select(skill => skill!["name"]!.GetValue<string>()));
        Assert.Contains(manifest["data"]!["pages"]!.AsArray(), page => page!["id"]!.GetValue<string>() == "oneOnOnes");

        // Without Performance, or in a company without Ask Fusion (B-503): nothing, even called directly.
        foreach (var modules in new[] { new[] { ModuleEntitlements.Assistant }, new[] { ModuleEntitlements.Performance } })
        {
            var outsider = factory.CreateAuthenticatedClient(employeeId: rim, permissions: Employee, modules: modules);
            Assert.Equal(HttpStatusCode.Forbidden, (await outsider.GetAsync("/api/performance/assistant/skills")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await outsider.PostAsJsonAsync("/api/performance/assistant/skills/goals", new { arguments = new { } })).StatusCode);
        }
        Assert.Equal(HttpStatusCode.NotFound, (await factory.CreateAuthenticatedClient(employeeId: rim, permissions: Employee, modules: Asking)
            .PostAsJsonAsync("/api/performance/assistant/skills/no_such_skill", new { arguments = new { } })).StatusCode);
    }

    [Fact]
    public async Task What_people_wrote_is_shown_as_quotes_that_open_where_they_live()
    {
        var (cycle, objective, series) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        fake.Answer("/api/performance/search/text?q=launch", new JsonObject
        {
            ["available"] = true,
            ["hits"] = new JsonArray(
                new JsonObject { ["kind"] = "praise", ["text"] = "Great launch, Rim!", ["who"] = "Leila Baccouche", ["about"] = "Rim Mahjoub", ["at"] = "2026-11-10T09:00:00Z" },
                new JsonObject { ["kind"] = "update", ["text"] = "Launch moved a week", ["about"] = "Ship v2", ["at"] = "2026-11-12T09:00:00Z", ["cycleId"] = cycle.ToString(), ["objectiveId"] = objective.ToString() },
                new JsonObject { ["kind"] = "agenda", ["text"] = "Launch retro", ["about"] = "Karim Haddad", ["at"] = "2026-11-13T09:00:00Z", ["seriesId"] = series.ToString() },
                // An id that isn't one never becomes part of a link.
                new JsonObject { ["kind"] = "goal", ["text"] = "Launch v3", ["cycleId"] = "../../x", ["objectiveId"] = objective.ToString(), ["at"] = "2026-11-01T00:00:00Z" }),
        }.ToJsonString());

        var result = await Host().RunAsync(new ClaimsPrincipal(), "search_text", new JsonObject { ["query"] = "launch" }, CancellationToken.None);

        var quotes = Assert.IsType<QuotesBlock>(result!.Block).Quotes;
        Assert.Equal(("praise", "Leila Baccouche", "Rim Mahjoub", "2026-11-10", "/performance/feedback"), (quotes[0].Kind, quotes[0].Who, quotes[0].About, quotes[0].Date, quotes[0].Href));
        Assert.Equal($"/performance/cycles/{cycle}/objectives/{objective}", quotes[1].Href);
        Assert.Equal($"/performance/one-on-ones/{series}", quotes[2].Href);
        Assert.Equal("/performance/feedback", quotes[3].Href);
        Assert.Contains("Great launch, Rim!", result.Model!.ToJsonString(), StringComparison.Ordinal);
        Assert.All(fake.Calls, call => Assert.Equal("Bearer asker-token", call.Authorization));

        // Without the model text search is off, not empty-handed by mistake.
        fake.Answer("/api/performance/search/text?q=launch", """{"available":false,"hits":[]}""");
        var off = await Host().RunAsync(new ClaimsPrincipal(), "search_text", new JsonObject { ["query"] = "launch" }, CancellationToken.None);
        Assert.Equal((SkillStates.Empty, true), (off!.State, off.Model!["search_off"]!.GetValue<bool>()));
    }

    [Fact]
    public async Task Praise_is_drafted_for_the_asker_to_post_and_someone_who_may_not_give_it_gets_no_draft()
    {
        fake.Answer("/api/performance/values", """[{"id":"v-care","name":"Care"},{"id":"v-bold","name":"Be bold"}]""");
        fake.Answer("/api/corehr/employees/people/aicha", """{"identity":{"employeeKey":"aicha","employeeId":"e-aicha","displayName":"Aicha Bouazizi"},"work":{}}""");
        var args = new JsonObject { ["employee_keys"] = new JsonArray("aicha"), ["value"] = "be bold", ["message"] = "Thank you for leading the launch." };

        var praise = Assert.IsType<PraiseDraftBlock>((await Host().RunAsync(new ClaimsPrincipal(), "draft_praise", args, CancellationToken.None))!.Draft);
        Assert.Equal(("v-bold", "Thank you for leading the launch.", "aicha"), (praise.ValueId, praise.Message, Assert.Single(praise.People).EmployeeKey));
        Assert.Empty(fake.Posts);

        // Performance refuses anyone who may not give praise; then there is no draft at all.
        fake.Answer("/api/performance/values", "{}", HttpStatusCode.Forbidden);
        var refused = await Host().RunAsync(new ClaimsPrincipal(), "draft_praise", new JsonObject { ["employee_keys"] = new JsonArray("aicha"), ["message"] = "Thanks!" }, CancellationToken.None);
        Assert.Equal((SkillStates.Refused, null), (refused!.State, refused.Draft));
    }
}
