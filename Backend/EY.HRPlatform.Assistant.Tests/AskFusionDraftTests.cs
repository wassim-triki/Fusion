using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;

namespace EY.HRPlatform.Assistant.Tests;

/// <summary>B-147 build 2: drafts are checked as the asker by the module's own rules, and nothing is made until they confirm.</summary>
public sealed class AskFusionDraftTests : IDisposable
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

    private static string Profile(string key, string id, string name, string? managerKey = null, params string[] reports) => new JsonObject
    {
        ["identity"] = new JsonObject { ["employeeKey"] = key, ["employeeId"] = id, ["displayName"] = name, ["photoUrl"] = null },
        ["work"] = new JsonObject { ["jobTitle"] = "Engineer", ["organizationName"] = "Platform" },
        ["primaryManager"] = managerKey is null ? null : new JsonObject { ["employeeKey"] = managerKey, ["displayName"] = managerKey },
        ["directReports"] = new JsonArray(reports.Select(report => (JsonNode)new JsonObject { ["employeeKey"] = report, ["displayName"] = report }).ToArray()),
        ["directReportCount"] = reports.Length,
    }.ToJsonString();

    [Fact]
    public async Task A_change_is_checked_person_by_person_as_the_asker_and_nothing_is_made()
    {
        var token = AssistantApiFactory.Token(Company);
        factory.Gateway.Answer("/api/corehr/employees/people/tarek", Profile("tarek", "m-tarek", "Tarek Ayari", null, "lina"));
        factory.Gateway.Answer("/api/corehr/employees/people/mariam", Profile("mariam", "m-mariam", "Mariam Gharbi", null, "meriem", "sofiene", "salah"));
        factory.Gateway.Answer("/api/corehr/employees/people/meriem", Profile("meriem", "e-meriem", "Meriem Haddad", "mariam"));
        factory.Gateway.Answer("/api/corehr/employees/people/sofiene", Profile("sofiene", "e-sofiene", "Sofiene Jaziri", "mariam"));
        factory.Gateway.Answer("/api/corehr/changes/people/meriem/check", """{"change":{},"approval":[],"canUndo":true}""");
        factory.Gateway.Refuse("/api/corehr/changes/people/sofiene/check", HttpStatusCode.Forbidden, "You can propose changes for your team. Sofiene Jaziri isn't on it.");
        // Someone of another company: Core HR's tenant filter answers 404, so they are never named back or checked.
        factory.Model.Calls(("draft_manager_change", new { employee_keys = new[] { "meriem", "sofiene", "other-company-person" }, manager_key = "tarek", date = "2026-12-01" }));
        factory.Model.Calls(("reply", new { text = "Ready to confirm.", show = Array.Empty<object>() }));

        var events = await AskAsync(token, "Move Meriem and Sofiene to Tarek's team from 1 December");

        // The draft is shown even though the model named no lookup.
        var draft = Assert.Single(events.Last()["blocks"]!.AsArray())!;
        Assert.Equal(("change", "2026-12-01"), (draft["kind"]!.GetValue<string>(), draft["date"]!.GetValue<string>()));
        var items = draft["items"]!.AsArray();
        Assert.Equal(["meriem", "sofiene"], items.Select(item => item!["person"]!["employeeKey"]!.GetValue<string>()));
        Assert.Equal(("ready", true), (items[0]!["state"]!.GetValue<string>(), items[0]!["canUndo"]!.GetValue<bool>()));
        Assert.Equal("m-tarek", items[0]!["request"]!["job"]!["managerEmployeeId"]!.GetValue<string>());
        Assert.True(items[0]!["request"]!["throughAssistant"]!.GetValue<bool>());
        Assert.Equal(("refused", "You can propose changes for your team. Sofiene Jaziri isn't on it."),
            (items[1]!["state"]!.GetValue<string>(), items[1]!["message"]!.GetValue<string>()));
        Assert.Null(items[1]!["request"]);
        // Only the person who can move counts: Tarek's team 1 → 2, Mariam's 3 → 2.
        Assert.Equal([(1, 2), (3, 2)], draft["reach"]!.AsArray().Select(team => (team!["before"]!.GetValue<int>(), team["after"]!.GetValue<int>())));

        // Checked through Core HR's own rules, as the asker; nothing proposed, nothing for the other company.
        Assert.Equal(["/api/corehr/changes/people/meriem/check", "/api/corehr/changes/people/sofiene/check"], factory.Gateway.Posts.Select(post => post.PathAndQuery));
        Assert.Contains("\"managerEmployeeId\":\"m-tarek\"", factory.Gateway.Posts.First().Body);
        Assert.DoesNotContain(factory.Gateway.Calls, call => call.PathAndQuery.Contains("propose", StringComparison.Ordinal)
            || call.PathAndQuery.Contains("other-company-person/check", StringComparison.Ordinal));
        Assert.All(factory.Gateway.Calls, call => Assert.Equal($"Bearer {token}", call.Authorization));
    }

    [Fact]
    public async Task Praise_is_drafted_for_the_asker_to_post_and_someone_outside_Performance_gets_no_draft()
    {
        factory.Gateway.Answer("/api/performance/values", """[{"id":"v-care","name":"Care"},{"id":"v-bold","name":"Be bold"}]""");
        factory.Gateway.Answer("/api/corehr/employees/people/aicha", Profile("aicha", "e-aicha", "Aicha Bouazizi"));
        factory.Model.Calls(("draft_praise", new { employee_keys = new[] { "aicha" }, value = "be bold", message = "Thank you for leading the launch." }));
        factory.Model.Calls(("reply", new { text = "Here's your praise for Aicha, ready to post." }));

        var praise = Assert.Single((await AskAsync(AssistantApiFactory.Token(Company), "Praise Aicha for the launch")).Last()["blocks"]!.AsArray())!;
        Assert.Equal(("praise", "v-bold", "Thank you for leading the launch."),
            (praise["kind"]!.GetValue<string>(), praise["valueId"]!.GetValue<string>(), praise["message"]!.GetValue<string>()));
        Assert.Empty(factory.Gateway.Posts);

        // Performance refuses anyone who may not give praise; then there is no draft at all.
        factory.Gateway.Answer("/api/performance/values", "{}", HttpStatusCode.Forbidden);
        factory.Model.Calls(("draft_praise", new { employee_keys = new[] { "aicha" }, message = "Thanks!" }));
        factory.Model.Calls(("reply", new { text = "You can't give praise." }));
        var events = await AskAsync(AssistantApiFactory.Token(Company), "Praise Aicha");
        Assert.Equal("refused", events.Single(item => item["type"]!.GetValue<string>() == "lookup" && item["state"]!.GetValue<string>() != "running")["state"]!.GetValue<string>());
        Assert.Empty(events.Last()["blocks"]!.AsArray());
    }
}
