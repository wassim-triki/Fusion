using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using EY.HRPlatform.SharedKernel.Auth;

namespace EY.HRPlatform.Assistant.Tests;

/// <summary>B-147 build 1: who may ask, that every lookup runs as the asker, and that answers show only what lookups returned.</summary>
public sealed class AskFusionTests : IDisposable
{
    private readonly AssistantApiFactory factory = new();
    private static readonly Guid Company = Guid.NewGuid();

    public void Dispose() => factory.Dispose();

    private static object Question(string text = "Whose work anniversaries are coming up?", string? page = null) => new { question = text, page, history = Array.Empty<object>() };

    private async Task<List<JsonObject>> AskAsync(string token, object? body = null)
    {
        var response = await factory.Client(token).PostAsJsonAsync("/api/assistant/ask", body ?? Question());
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var lines = (await response.Content.ReadAsStringAsync()).Split('\n', StringSplitOptions.RemoveEmptyEntries);
        return lines.Select(line => JsonNode.Parse(line)!.AsObject()).ToList();
    }

    [Fact]
    public async Task Only_a_signed_in_person_of_a_company_with_Core_HR_may_ask()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await factory.Client(null).PostAsJsonAsync("/api/assistant/ask", Question())).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await factory.Client(null).GetAsync("/api/assistant/start")).StatusCode);
        // A Platform session has no company; a company without Core HR has nothing to answer from.
        Assert.Equal(HttpStatusCode.Forbidden, (await factory.Client(AssistantApiFactory.Token(null)).PostAsJsonAsync("/api/assistant/ask", Question())).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await factory.Client(AssistantApiFactory.Token(Company, [ModuleEntitlements.Performance])).GetAsync("/api/assistant/start")).StatusCode);
        // Seeing Fusion as someone stays read-only, here too.
        Assert.Equal(HttpStatusCode.Forbidden, (await factory.Client(AssistantApiFactory.Token(Company, viewing: true)).PostAsJsonAsync("/api/assistant/ask", Question())).StatusCode);
        Assert.Empty(factory.Model.Requests);
    }

    [Fact]
    public async Task Every_lookup_goes_through_the_Gateway_with_the_askers_own_sign_in_and_nothing_else()
    {
        var token = AssistantApiFactory.Token(Company);
        factory.Gateway.Answer("/api/corehr/me/around?days=30",
            """[{"kind":"Anniversary","date":"2026-11-15","employeeId":"e1","employeeKey":"aymen","displayName":"Aymen Ben Salem","jobTitle":"Recruitment Partner","photoUrl":null,"years":3}]""");
        factory.Model.Calls(("company_moments", new { days = 30 }));
        factory.Model.Calls(("reply", new { text = "Aymen has 3 years today.", show = new[] { new { lookup = "L1" } }, pages = Array.Empty<string>(), followups = new[] { "Only my team" } }));

        var events = await AskAsync(token);

        Assert.Equal(["lookup", "lookup", "answer"], events.Select(item => item["type"]!.GetValue<string>()));
        Assert.Equal("done", events[1]["state"]!.GetValue<string>());
        var answer = events[2];
        Assert.Equal("Aymen has 3 years today.", answer["text"]!.GetValue<string>());
        var row = answer["blocks"]![0]!["people"]![0]!;
        Assert.Equal(("aymen", 3, "anniversary"), (row["employeeKey"]!.GetValue<string>(), row["years"]!.GetValue<int>(), row["moment"]!.GetValue<string>()));
        Assert.All(factory.Gateway.Calls, call =>
        {
            Assert.Equal($"Bearer {token}", call.Authorization);
            // The company and the person come only from the token: nothing the assistant could set on its own.
            Assert.DoesNotContain(call.Headers, header => header.Equals("X-Tenant-Id", StringComparison.OrdinalIgnoreCase));
        });
        // The answer is written in the asker's language.
        Assert.Contains("Write in French", factory.Model.Requests.First()["messages"]![0]!["content"]!.GetValue<string>());
    }

    [Fact]
    public async Task With_the_company_switch_off_nothing_goes_to_the_AI_provider()
    {
        factory.Gateway.Answer("/api/corehr/settings/assistant", """{"answers":false}""");
        var events = await AskAsync(AssistantApiFactory.Token(Company));
        Assert.Equal("off", Assert.Single(events)["code"]!.GetValue<string>());
        Assert.Empty(factory.Model.Requests);

        var start = await factory.Client(AssistantApiFactory.Token(Company)).GetFromJsonAsync<JsonObject>("/api/assistant/start");
        Assert.Equal("off", start!["data"]!["answers"]!.GetValue<string>());
    }

    [Fact]
    public async Task When_the_switch_cannot_be_read_no_company_data_leaves()
    {
        factory.Gateway.Answer("/api/corehr/settings/assistant", "{}", HttpStatusCode.BadGateway);
        Assert.Equal("unavailable", Assert.Single(await AskAsync(AssistantApiFactory.Token(Company)))["code"]!.GetValue<string>());
        Assert.Empty(factory.Model.Requests);
    }

    [Fact]
    public async Task A_refused_lookup_gives_the_model_nothing_and_the_answer_shows_nothing_from_it()
    {
        factory.Gateway.Answer("/api/corehr/employees/people/someone-else/timeline", "{}", HttpStatusCode.Forbidden);
        factory.Model.Calls(("job_history", new { employee_key = "someone-else" }));
        factory.Model.Calls(("reply", new { text = "You can't see that.", show = new[] { new { lookup = "L1" } }, pages = Array.Empty<string>(), followups = Array.Empty<string>() }));

        var events = await AskAsync(AssistantApiFactory.Token(Company));

        Assert.Equal("refused", events[1]["state"]!.GetValue<string>());
        Assert.Empty(events[2]["blocks"]!.AsArray());
        var toolMessage = factory.Model.Requests.Last()["messages"]!.AsArray().Last(message => message!["role"]!.GetValue<string>() == "tool")!;
        var content = JsonNode.Parse(toolMessage["content"]!.GetValue<string>())!;
        Assert.Null(content["data"]);
        Assert.StartsWith("not allowed", content["result"]!.GetValue<string>());
    }

    [Fact]
    public async Task A_key_that_is_not_an_employee_key_never_becomes_part_of_a_lookup_address()
    {
        factory.Model.Calls(("person", new { employee_key = ".." }), ("job_history", new { employee_key = "x/../../identity" }));
        factory.Model.Calls(("reply", new { text = "Nothing.", show = Array.Empty<object>(), pages = Array.Empty<string>(), followups = Array.Empty<string>() }));

        var events = await AskAsync(AssistantApiFactory.Token(Company), Question("Who is this?", "/core/people/.."));

        Assert.Equal(["empty", "empty"], events.Where(item => item["state"]?.GetValue<string>() is "empty" or "done").Select(item => item["state"]!.GetValue<string>()));
        Assert.DoesNotContain(factory.Gateway.Calls, call => call.PathAndQuery.Contains("/employees", StringComparison.Ordinal));
    }

    [Fact]
    public async Task Another_companys_person_is_not_found_and_the_model_cannot_add_rows_of_its_own()
    {
        // Core HR's tenant filter answers 404 for a key from another company; the page then names nobody.
        var start = await factory.Client(AssistantApiFactory.Token(Company)).GetFromJsonAsync<JsonObject>("/api/assistant/start?page=/core/people/other-company-person");
        Assert.Null(start!["data"]!["context"]);

        factory.Gateway.Answer("/api/corehr/search?q=omar",
            """{"people":[{"employeeKey":"omar","employeeId":"e2","displayName":"Omar Mansour","photoUrl":null,"jobTitle":"VP, Engineering","unitName":"Engineering","place":null,"relation":"Report"}],"peopleTotal":1,"units":[],"places":[],"jobs":[],"reports":[],"orgChart":true}""");
        factory.Model.Calls(("find_people", new { query = "omar" }));
        factory.Model.Calls(("reply", new
        {
            text = "Here they are.",
            show = new object[] { new { lookup = "L1", people = new[] { "omar", "other-company-person" } }, new { lookup = "L9" } },
            pages = new[] { "people", "not-a-page" },
            followups = Array.Empty<string>(),
        }));

        var answer = (await AskAsync(AssistantApiFactory.Token(Company), Question("Who reports to Omar?", "/core/people/other-company-person"))).Last();

        var block = Assert.Single(answer["blocks"]!.AsArray())!;
        Assert.Equal("omar", Assert.Single(block["people"]!.AsArray())!["employeeKey"]!.GetValue<string>());
        Assert.Equal(["people"], answer["pages"]!.AsArray().Select(page => page!.GetValue<string>()));
        Assert.Contains("not on a person's page", factory.Model.Requests.First()["messages"]![0]!["content"]!.GetValue<string>());
    }

    [Fact]
    public async Task A_reply_the_model_wrote_out_as_text_is_still_read_as_a_reply_and_shows_only_lookup_rows()
    {
        factory.Gateway.Answer("/api/corehr/search?q=omar",
            """{"people":[{"employeeKey":"omar","employeeId":"e2","displayName":"Omar Mansour","photoUrl":null,"jobTitle":"VP, Engineering","unitName":"Engineering","place":null,"relation":"Report"}],"peopleTotal":1,"units":[],"places":[],"jobs":[],"reports":[],"orgChart":true}""");
        factory.Model.Calls(("find_people", new { query = "omar" }));
        factory.Model.WroteOut("""{"name": "response", "arguments": {"text":"Omar Mansour leads Engineering.","show":[{"lookup":"L1","people":["omar","made-up"]}]}}""");

        var events = await AskAsync(AssistantApiFactory.Token(Company), Question("Who is Omar?"));

        var answer = events.Last();
        Assert.Equal(("answer", "Omar Mansour leads Engineering."), (answer["type"]!.GetValue<string>(), answer["text"]!.GetValue<string>()));
        Assert.Equal("omar", Assert.Single(answer["blocks"]![0]!["people"]!.AsArray())!["employeeKey"]!.GetValue<string>());
        // Read straight away: no second call to the provider.
        Assert.Equal(2, factory.Model.Requests.Count);
    }
}
