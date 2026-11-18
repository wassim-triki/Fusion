using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using EY.HRPlatform.SharedKernel.Assistant;
using EY.HRPlatform.SharedKernel.Auth;

namespace EY.HRPlatform.Assistant.Tests;

/// <summary>
/// Who may ask, that every call runs as the asker, that skills come only from the modules the company has and that
/// offer them (B-502), and that answers show only what those skills returned.
/// </summary>
public sealed class AskFusionTests : IDisposable
{
    private readonly AssistantApiFactory factory = new();
    private static readonly Guid Company = Guid.NewGuid();
    private static readonly string[] Both = [ModuleEntitlements.CoreHR, ModuleEntitlements.Performance, ModuleEntitlements.Assistant];

    public void Dispose() => factory.Dispose();

    private static object Question(string text = "Whose work anniversaries are coming up?", string? page = null) => new { question = text, page, history = Array.Empty<object>() };

    private async Task<List<JsonObject>> AskAsync(string token, object? body = null)
    {
        var response = await factory.Client(token).PostAsJsonAsync("/api/assistant/ask", body ?? Question());
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var raw = await response.Content.ReadAsStringAsync();
        var lines = raw.Split('\n', StringSplitOptions.RemoveEmptyEntries);
        return lines.Select(line => JsonNode.Parse(line)!.AsObject()).ToList();
    }

    private static PersonRow Person(string key, string name) => new(key, "id-" + key, name, null, "Engineer", "Platform");

    private IEnumerable<string> ToolNames() => factory.Model.Requests.First()["tools"]!.AsArray().Select(tool => tool!["function"]!["name"]!.GetValue<string>());

    [Fact]
    public async Task Only_a_signed_in_person_of_a_company_that_has_Ask_Fusion_may_ask()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await factory.Client(null).PostAsJsonAsync("/api/assistant/ask", Question())).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await factory.Client(null).GetAsync("/api/assistant/start")).StatusCode);
        // A Platform session has no company; a company without Ask Fusion doesn't have it, whatever else it has.
        Assert.Equal(HttpStatusCode.Forbidden, (await factory.Client(AssistantApiFactory.Token(null)).PostAsJsonAsync("/api/assistant/ask", Question())).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await factory.Client(AssistantApiFactory.Token(Company, [ModuleEntitlements.CoreHR, ModuleEntitlements.Performance])).GetAsync("/api/assistant/start")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await factory.Client(AssistantApiFactory.Token(Company, [ModuleEntitlements.CoreHR, ModuleEntitlements.Performance])).PostAsJsonAsync("/api/assistant/ask", Question())).StatusCode);
        // Seeing Fusion as someone stays read-only, here too.
        Assert.Equal(HttpStatusCode.Forbidden, (await factory.Client(AssistantApiFactory.Token(Company, viewing: true)).PostAsJsonAsync("/api/assistant/ask", Question())).StatusCode);
        Assert.Empty(factory.Model.Requests);
    }

    [Fact]
    public async Task Skills_come_from_the_companys_modules_and_run_in_the_module_as_the_asker()
    {
        var token = AssistantApiFactory.Token(Company);
        factory.Gateway.Plug("api/corehr", ["company_moments"], ["people"], guidance: "Core HR's own guidance.");
        factory.Gateway.Plug("api/performance", ["goals"]);
        factory.Gateway.Result("api/corehr", "company_moments", new SkillResultDto
        {
            State = SkillStates.Done, Subject = "30", Count = 1, People = [Person("aymen", "Aymen Ben Salem") with { Moment = "anniversary", Years = 3 }],
            Model = new JsonObject { ["moments"] = "Aymen, 3 years" },
        });
        factory.Model.Calls(("company_moments", new { query = "anniversaries" }));
        factory.Model.Calls(("reply", new { text = "Aymen has 3 years today.", show = new[] { new { lookup = "L1" } }, pages = new[] { "people" }, followups = new[] { "Only my team" } }));

        var events = await AskAsync(token);

        // A company without Performance isn't asked for Performance's skills.
        Assert.Equal(["company_moments", "reply"], ToolNames());
        Assert.DoesNotContain(factory.Gateway.Calls, call => call.PathAndQuery.StartsWith("/api/performance", StringComparison.Ordinal));
        Assert.Contains("Core HR's own guidance.", factory.Model.Requests.First()["messages"]![0]!["content"]!.GetValue<string>());
        // The window names the lookup by the module's own kind, with the argument the skill named as its subject.
        Assert.Equal(["lookup", "lookup", "answer"], events.Select(item => item["type"]!.GetValue<string>()));
        Assert.Equal(("company_momentsKind", "running", "anniversaries"), (events[0]["kind"]!.GetValue<string>(), events[0]["state"]!.GetValue<string>(), events[0]["subject"]!.GetValue<string>()));
        Assert.Equal("done", events[1]["state"]!.GetValue<string>());
        var answer = events[2];
        Assert.Equal("Aymen has 3 years today.", answer["text"]!.GetValue<string>());
        var row = answer["blocks"]![0]!["people"]![0]!;
        Assert.Equal(("aymen", 3, "anniversary"), (row["employeeKey"]!.GetValue<string>(), row["years"]!.GetValue<int>(), row["moment"]!.GetValue<string>()));
        Assert.Equal(["people"], answer["pages"]!.AsArray().Select(page => page!.GetValue<string>()));
        // The skill ran in its own module with the model's arguments; the model read only what it returned.
        var post = Assert.Single(factory.Gateway.Posts);
        Assert.Equal("/api/corehr/assistant/skills/company_moments", post.PathAndQuery);
        Assert.Equal("anniversaries", JsonNode.Parse(post.Body)!["arguments"]!["query"]!.GetValue<string>());
        Assert.Contains("Aymen, 3 years", factory.Model.Requests.Last().ToJsonString(), StringComparison.Ordinal);
        Assert.All(factory.Gateway.Calls, call =>
        {
            Assert.Equal($"Bearer {token}", call.Authorization);
            // The company and the person come only from the token: nothing the assistant could set on its own.
            Assert.DoesNotContain(call.Headers, header => header.Equals("X-Tenant-Id", StringComparison.OrdinalIgnoreCase));
        });
        // The answer is written in the asker's language. Who asks, when and in which language go with the question, so
        // the instructions before it stay the same for everyone and the provider can cache them.
        var messages = factory.Model.Requests.First()["messages"]!.AsArray();
        Assert.Contains("Write in French", messages.Last()!["content"]!.GetValue<string>());
        Assert.DoesNotContain("Amira", messages[0]!["content"]!.GetValue<string>());
        Assert.DoesNotContain(DateTime.UtcNow.ToString("yyyy-MM-dd"), messages[0]!["content"]!.GetValue<string>());
    }

    [Fact]
    public async Task What_the_provider_attached_to_a_call_goes_back_with_it_on_the_next_turn()
    {
        factory.Gateway.Plug("api/corehr", ["my_team"]);
        factory.Gateway.Result("api/corehr", "my_team", new SkillResultDto { State = SkillStates.Done, Count = 1, People = [Person("aicha", "Aicha Bouazizi")] });
        factory.Model.SignedCall("my_team", "sig-1");
        factory.Model.Calls(("reply", new { text = "Your direct report is Aicha Bouazizi.", show = new[] { new { lookup = "L1" } }, followups = Array.Empty<string>() }));

        Assert.Equal("answer", (await AskAsync(AssistantApiFactory.Token(Company), Question("Who reports to me?"))).Last()["type"]!.GetValue<string>());
        var echoed = factory.Model.Requests.ElementAt(1)["messages"]!.AsArray().Single(message => message!["role"]!.GetValue<string>() == "assistant");
        Assert.Equal("sig-1", echoed!["tool_calls"]![0]!["extra_content"]!["google"]!["thought_signature"]!.GetValue<string>());
    }

    [Fact]
    public async Task A_provider_out_of_allowance_hands_the_turn_to_the_next_and_says_when_all_are_out()
    {
        factory.Gateway.Plug("api/corehr", ["my_team"]);
        factory.Gateway.Result("api/corehr", "my_team", new SkillResultDto { State = SkillStates.Done, Count = 1, People = [Person("aicha", "Aicha Bouazizi")] });
        factory.Model.OutOfAllowance(60);
        // The fallback's per-minute allowance frees up within a second: sat out, then asked again.
        factory.Model.OutOfAllowance(1);
        factory.Model.Calls(("my_team", new { query = "" }));
        factory.Model.Calls(("reply", new { text = "Your direct report is Aicha Bouazizi.", show = new[] { new { lookup = "L1" } }, followups = Array.Empty<string>() }));

        var answer = (await AskAsync(AssistantApiFactory.Token(Company), Question("Who reports to me?"))).Last();

        Assert.Equal("answer", answer["type"]!.GetValue<string>());
        Assert.Equal(["gemini-3.5-flash-lite", "openai/gpt-oss-120b", "openai/gpt-oss-120b"], factory.Model.Requests.Take(3).Select(request => request!["model"]!.GetValue<string>()));

        factory.Model.OutOfAllowance(1200);
        factory.Model.OutOfAllowance(1200);
        var busy = (await AskAsync(AssistantApiFactory.Token(Company), Question("Who reports to me?"))).Last();
        Assert.Equal(("error", "aiBusy", 20), (busy["type"]!.GetValue<string>(), busy["code"]!.GetValue<string>(), busy["retryInMinutes"]!.GetValue<int>()));
    }

    [Fact]
    public async Task A_module_that_refuses_the_asker_offers_nothing_and_a_skill_it_did_not_offer_never_runs()
    {
        factory.Gateway.Plug("api/corehr", ["find_people", "Bad/Name"]);
        // Performance refuses someone who may not enter it: none of its skills reach the model.
        factory.Gateway.Answer("/api/performance/assistant/skills", "{}", HttpStatusCode.Forbidden);
        factory.Model.Calls(("goals", new { query = "mine" }));
        factory.Model.Calls(("reply", new { text = "You can't see goals." }));

        var events = await AskAsync(AssistantApiFactory.Token(Company, Both), Question("How are my goals?"));

        Assert.Equal(["find_people", "reply"], ToolNames());
        Assert.Equal("answer", Assert.Single(events)["type"]!.GetValue<string>());
        Assert.Empty(factory.Gateway.Posts);
        var toolMessage = factory.Model.Requests.Last()["messages"]!.AsArray().Last(message => message!["role"]!.GetValue<string>() == "tool")!;
        Assert.Contains("no such lookup", toolMessage["content"]!.GetValue<string>(), StringComparison.Ordinal);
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
        factory.Gateway.Plug("api/corehr", ["job_history"]);
        factory.Gateway.Result("api/corehr", "job_history", SkillResultDto.Ended(SkillStates.Refused) with { People = [Person("x", "Someone Else")], Model = new JsonObject { ["secret"] = "x" } });
        factory.Model.Calls(("job_history", new { query = "someone-else" }));
        factory.Model.Calls(("reply", new { text = "You can't see that.", show = new[] { new { lookup = "L1" } } }));

        var events = await AskAsync(AssistantApiFactory.Token(Company));

        Assert.Equal("refused", events[1]["state"]!.GetValue<string>());
        Assert.Null(events[1]["faces"]);
        Assert.Empty(events[2]["blocks"]!.AsArray());
        var toolMessage = factory.Model.Requests.Last()["messages"]!.AsArray().Last(message => message!["role"]!.GetValue<string>() == "tool")!;
        var content = JsonNode.Parse(toolMessage["content"]!.GetValue<string>())!;
        Assert.Null(content["data"]);
        Assert.StartsWith("not allowed", content["result"]!.GetValue<string>());
    }

    [Fact]
    public async Task The_page_is_named_by_its_module_and_the_model_cannot_add_rows_or_pages_of_its_own()
    {
        const string page = "/core/people/omar";
        var context = new PageContextDto("person", "omar", "Omar Mansour", null, null, "2020-01-01", true);
        factory.Gateway.Plug("api/corehr", ["find_people"], ["people"], context, page: page);
        var start = await factory.Client(AssistantApiFactory.Token(Company)).GetFromJsonAsync<JsonObject>($"/api/assistant/start?page={Uri.EscapeDataString(page)}");
        Assert.Equal("Omar Mansour", start!["data"]!["context"]!["name"]!.GetValue<string>());

        factory.Gateway.Result("api/corehr", "find_people", new SkillResultDto { State = SkillStates.Done, Count = 1, People = [Person("omar", "Omar Mansour")], Total = 1 });
        factory.Model.Calls(("find_people", new { query = "omar" }));
        factory.Model.Calls(("reply", new
        {
            text = "Here they are.",
            show = new object[] { new { lookup = "L1", people = new[] { "omar", "other-company-person" } }, new { lookup = "L9" } },
            pages = new[] { "people", "not-a-page" },
        }));

        var answer = (await AskAsync(AssistantApiFactory.Token(Company), Question("Who is Omar?", page))).Last();

        var block = Assert.Single(answer["blocks"]!.AsArray())!;
        Assert.Equal("omar", Assert.Single(block["people"]!.AsArray())!["employeeKey"]!.GetValue<string>());
        Assert.Equal(["people"], answer["pages"]!.AsArray().Select(item => item!.GetValue<string>()));
        Assert.Contains("on Omar Mansour's page (employee_key omar)", factory.Model.Requests.First()["messages"]!.AsArray().Last()!["content"]!.GetValue<string>());
    }

    [Fact]
    public async Task A_how_to_answer_names_one_of_the_askers_own_tours_and_nothing_else()
    {
        factory.Gateway.Plug("api/corehr", ["find_people"], ["people"]);
        var body = new
        {
            question = "How do I change someone's manager?",
            page = "/core/people",
            tours = new[] { new { id = "core.change-manager", about = "Changing someone's manager." }, new { id = "core.people", about = "The People page." } },
        };

        factory.Model.Calls(("reply", new { text = "Open their page and use Make a change.", pages = new[] { "people" }, tour = "core.change-manager" }));
        var answer = (await AskAsync(AssistantApiFactory.Token(Company), body)).Last();
        Assert.Equal("core.change-manager", answer["tour"]!.GetValue<string>());
        Assert.Contains("- core.change-manager: Changing someone's manager.", factory.Model.Requests.Last()["messages"]!.AsArray().Last()!["content"]!.GetValue<string>());

        factory.Model.Calls(("reply", new { text = "Here is how.", tour = "performance.goals" }));
        var unlisted = (await AskAsync(AssistantApiFactory.Token(Company), body)).Last();
        Assert.Null(unlisted["tour"]);
    }

    [Fact]
    public async Task A_tour_that_is_not_an_id_is_refused()
    {
        var body = new { question = "How?", tours = new[] { new { id = "Not an id!", about = "x" } } };
        var response = await factory.Client(AssistantApiFactory.Token(Company)).PostAsJsonAsync("/api/assistant/ask", body);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task A_draft_is_always_shown_and_a_reply_written_out_as_text_still_shows_only_skill_rows()
    {
        factory.Gateway.Plug("api/corehr", ["find_people"]);
        factory.Gateway.Plug("api/performance", ["draft_praise"]);
        factory.Gateway.Result("api/corehr", "find_people", new SkillResultDto { State = SkillStates.Done, Count = 1, People = [Person("omar", "Omar Mansour")] });
        factory.Gateway.Result("api/performance", "draft_praise", new SkillResultDto
        {
            State = SkillStates.Done, Count = 1, People = [Person("omar", "Omar Mansour")],
            Draft = new PraiseDraftBlock([Person("omar", "Omar Mansour")], [new PraiseValue("v-care", "Care")], "v-care", "Thank you."),
        });
        factory.Model.Calls(("find_people", new { query = "omar" }), ("draft_praise", new { query = "omar" }));
        factory.Model.WroteOut("""{"name": "response", "arguments": {"text":"Omar Mansour leads Engineering.","show":[{"lookup":"L1","people":["omar","made-up"]}]}}""");

        var events = await AskAsync(AssistantApiFactory.Token(Company, Both), Question("Praise Omar"));

        var answer = events.Last();
        Assert.Equal(("answer", "Omar Mansour leads Engineering."), (answer["type"]!.GetValue<string>(), answer["text"]!.GetValue<string>()));
        var blocks = answer["blocks"]!.AsArray();
        Assert.Equal(["praise", "people"], blocks.Select(item => item!["kind"]!.GetValue<string>()));
        Assert.Equal("omar", Assert.Single(blocks[1]!["people"]!.AsArray())!["employeeKey"]!.GetValue<string>());
        Assert.Equal(["/api/corehr/assistant/skills/find_people", "/api/performance/assistant/skills/draft_praise"], factory.Gateway.Posts.Select(post => post.PathAndQuery).Order());
        // Read straight away: no second call to the provider.
        Assert.Equal(2, factory.Model.Requests.Count);
    }

    [Fact]
    public async Task A_reply_written_as_a_made_up_call_with_bare_words_is_read_as_those_words()
    {
        factory.Gateway.Plug("api/corehr", ["my_team"]);
        factory.Gateway.Result("api/corehr", "my_team", new SkillResultDto { State = SkillStates.Done, Count = 1, People = [Person("aicha", "Aicha Bouazizi")] });
        factory.Model.Calls(("my_team", new { query = "" }));
        // Seen live (B-502): gpt-oss wrote its words where the arguments belong, which isn't JSON at all.
        // What followed its words was the rest of the reply written out, never shown.
        factory.Model.WroteOut("{\"name\": \"response\", \"arguments\": Your direct report is Aicha Bouazizi. L1\n\nRefinements: Show details");

        var answer = (await AskAsync(AssistantApiFactory.Token(Company), Question("Who reports to me?"))).Last();

        Assert.Equal(("answer", "Your direct report is Aicha Bouazizi."), (answer["type"]!.GetValue<string>(), answer["text"]!.GetValue<string>()));
        Assert.Equal("aicha", Assert.Single(answer["blocks"]![0]!["people"]!.AsArray())!["employeeKey"]!.GetValue<string>());
        Assert.Equal(2, factory.Model.Requests.Count);
    }

    [Fact]
    public async Task A_reply_written_as_the_message_itself_is_read_as_the_reply()
    {
        factory.Gateway.Plug("api/corehr", ["my_team"]);
        factory.Gateway.Result("api/corehr", "my_team", new SkillResultDto { State = SkillStates.Done, Count = 1, People = [Person("aicha", "Aicha Bouazizi")] });
        factory.Model.Calls(("my_team", new { query = "" }));
        // Seen live (B-503): no call at all, the reply's arguments as the message.
        factory.Model.Says("""
            {
              "text": "Your direct report is Aicha Bouazizi.",
              "show": [{ "lookup": "L1" }],
              "followups": []
            }
            """);

        var answer = (await AskAsync(AssistantApiFactory.Token(Company), Question("Who reports to me?"))).Last();

        Assert.Equal(("answer", "Your direct report is Aicha Bouazizi."), (answer["type"]!.GetValue<string>(), answer["text"]!.GetValue<string>()));
        Assert.Equal("aicha", Assert.Single(answer["blocks"]![0]!["people"]!.AsArray())!["employeeKey"]!.GetValue<string>());
    }

    [Fact]
    public async Task Text_search_asks_every_module_that_offers_it_and_keeps_the_closest_quotes()
    {
        factory.Gateway.Plug("api/corehr", [SearchTextSkill.SkillName]);
        factory.Gateway.Plug("api/performance", [SearchTextSkill.SkillName]);
        static SkillResultDto Found(params (string Text, double Similarity)[] quotes) => new()
        {
            State = SkillStates.Done, Count = quotes.Length,
            Block = new QuotesBlock(quotes.Select(quote => new QuoteRow("note", quote.Text, null, null, null, "/x", quote.Similarity)).ToList()),
        };
        factory.Gateway.Result("api/corehr", SearchTextSkill.SkillName, Found(("Relocating to Sfax.", 0.85)));
        factory.Gateway.Result("api/performance", SearchTextSkill.SkillName, Found(("Asked about relocation.", 0.9), ("Moving teams.", 0.8)));
        factory.Model.Calls((SearchTextSkill.SkillName, new { query = "relocation" }));
        factory.Model.Calls(("reply", new { text = "Two people mentioned it.", show = new[] { new { lookup = "L1" } } }));

        var answer = (await AskAsync(AssistantApiFactory.Token(Company, Both), Question("Who mentioned relocation?"))).Last();

        Assert.Single(factory.Model.Requests.First()["tools"]!.AsArray(), tool => tool!["function"]!["name"]!.GetValue<string>() == SearchTextSkill.SkillName);
        Assert.Equal(["Asked about relocation.", "Relocating to Sfax.", "Moving teams."],
            answer["blocks"]![0]!["quotes"]!.AsArray().Select(quote => quote!["text"]!.GetValue<string>()));
        Assert.Equal(2, factory.Gateway.Calls.Count(call => call.PathAndQuery.EndsWith("/assistant/skills/" + SearchTextSkill.SkillName)));
    }
}
