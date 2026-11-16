using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;

namespace EY.HRPlatform.Assistant.Tests;

/// <summary>B-147 build 2b: what people wrote comes from Performance's own search as the asker and is shown as quotes.</summary>
public sealed class AskFusionTextTests : IDisposable
{
    private readonly AssistantApiFactory factory = new();
    private static readonly Guid Company = Guid.NewGuid();

    public void Dispose() => factory.Dispose();

    private async Task<List<JsonObject>> AskAsync(string token, string question)
    {
        var response = await factory.Client(token).PostAsJsonAsync("/api/assistant/ask", new { question, page = (string?)null, history = Array.Empty<object>() });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadAsStringAsync()).Split('\n', StringSplitOptions.RemoveEmptyEntries).Select(line => JsonNode.Parse(line)!.AsObject()).ToList();
    }

    [Fact]
    public async Task Text_is_searched_as_the_asker_and_shown_as_quotes_that_open_where_they_live()
    {
        var token = AssistantApiFactory.Token(Company);
        var (cycle, objective, series) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        factory.Gateway.Answer("/api/performance/search/text?q=launch", new JsonObject
        {
            ["available"] = true,
            ["hits"] = new JsonArray(
                new JsonObject { ["kind"] = "praise", ["text"] = "Great launch, Rim!", ["who"] = "Leila Baccouche", ["about"] = "Rim Mahjoub", ["at"] = "2026-11-10T09:00:00Z" },
                new JsonObject { ["kind"] = "update", ["text"] = "Launch moved a week", ["about"] = "Ship v2", ["at"] = "2026-11-12T09:00:00Z", ["cycleId"] = cycle.ToString(), ["objectiveId"] = objective.ToString() },
                new JsonObject { ["kind"] = "agenda", ["text"] = "Launch retro", ["about"] = "Karim Haddad", ["at"] = "2026-11-13T09:00:00Z", ["seriesId"] = series.ToString() },
                // An id that isn't one never becomes part of a link.
                new JsonObject { ["kind"] = "goal", ["text"] = "Launch v3", ["cycleId"] = "../../x", ["objectiveId"] = objective.ToString(), ["at"] = "2026-11-01T00:00:00Z" }),
        }.ToJsonString());
        factory.Model.Calls(("search_text", new { query = "launch" }));
        factory.Model.Calls(("reply", new { text = "Leila praised Rim for the launch.", show = new[] { new { lookup = "L1" } } }));

        var events = await AskAsync(token, "What did people say about the launch?");

        var quotes = Assert.Single(events.Last()["blocks"]!.AsArray())!;
        Assert.Equal("quotes", quotes["kind"]!.GetValue<string>());
        var rows = quotes["quotes"]!.AsArray();
        Assert.Equal(("praise", "Leila Baccouche", "Rim Mahjoub", "2026-11-10", "/performance/feedback"),
            (rows[0]!["kind"]!.GetValue<string>(), rows[0]!["who"]!.GetValue<string>(), rows[0]!["about"]!.GetValue<string>(), rows[0]!["date"]!.GetValue<string>(), rows[0]!["href"]!.GetValue<string>()));
        Assert.Equal($"/performance/cycles/{cycle}/objectives/{objective}", rows[1]!["href"]!.GetValue<string>());
        Assert.Equal($"/performance/one-on-ones/{series}", rows[2]!["href"]!.GetValue<string>());
        Assert.Equal("/performance/feedback", rows[3]!["href"]!.GetValue<string>());

        // The model read the words as data; the search ran with the asker's own token.
        Assert.Contains("Great launch, Rim!", factory.Model.Requests.Last().ToJsonString(), StringComparison.Ordinal);
        Assert.All(factory.Gateway.Calls, call => Assert.Equal($"Bearer {token}", call.Authorization));
    }

    [Fact]
    public async Task Without_Performance_or_its_model_there_are_no_quotes()
    {
        factory.Gateway.Answer("/api/performance/search/text?q=launch", "{}", HttpStatusCode.Forbidden);
        factory.Model.Calls(("search_text", new { query = "launch" }));
        factory.Model.Calls(("reply", new { text = "You can't read Performance.", show = new[] { new { lookup = "L1" } } }));
        var refused = await AskAsync(AssistantApiFactory.Token(Company), "What did people say about the launch?");
        Assert.Equal("refused", refused.Single(item => item["type"]!.GetValue<string>() == "lookup" && item["state"]!.GetValue<string>() != "running")["state"]!.GetValue<string>());
        Assert.Empty(refused.Last()["blocks"]!.AsArray());

        factory.Gateway.Answer("/api/performance/search/text?q=launch", """{"available":false,"hits":[]}""");
        factory.Model.Calls(("search_text", new { query = "launch" }));
        factory.Model.Calls(("reply", new { text = "Text search isn't set up.", show = new[] { new { lookup = "L1" } } }));
        var off = await AskAsync(AssistantApiFactory.Token(Company), "What did people say about the launch?");
        Assert.Equal("empty", off.Single(item => item["type"]!.GetValue<string>() == "lookup" && item["state"]!.GetValue<string>() != "running")["state"]!.GetValue<string>());
        Assert.Empty(off.Last()["blocks"]!.AsArray());
    }
}
