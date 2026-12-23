using System.Collections.Concurrent;
using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using EY.HRPlatform.Assistant.Ai;
using EY.HRPlatform.SharedKernel.Assistant;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;

namespace EY.HRPlatform.Assistant.Tests;

/// <summary>The real HTTP, JWT and policy pipeline, with the Gateway and the AI provider faked at the wire.</summary>
public sealed class AssistantApiFactory : WebApplicationFactory<Program>
{
    private static readonly RSA Rsa = RSA.Create(2048);
    private const string Issuer = "fusion-assistant-tests";
    private const string Audience = "fusion-assistant-api-tests";

    public FakeGateway Gateway { get; } = new();
    public FakeModel Model { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("Jwt:PublicKey", Convert.ToBase64String(Rsa.ExportSubjectPublicKeyInfo()));
        builder.UseSetting("Jwt:Issuer", Issuer);
        builder.UseSetting("Jwt:Audience", Audience);
        builder.UseSetting("Urls", "http://localhost");
        builder.UseSetting("ServiceUrls:GatewayBaseUrl", "http://gateway.test");
        // Never the real provider: a GROQ_API_KEY in the environment must not reach tests.
        foreach (var index in new[] { 0, 1 })
        {
            builder.UseSetting($"Assistant:Ai:Providers:{index}:ApiKey", "test-key");
            builder.UseSetting($"Assistant:Ai:Providers:{index}:Endpoint", "http://127.0.0.1:9/v1");
        }
        builder.ConfigureServices(services =>
        {
            services.AddHttpClient<FusionGateway>().ConfigurePrimaryHttpMessageHandler(() => Gateway);
            services.AddHttpClient<AiToolChat>().ConfigurePrimaryHttpMessageHandler(() => Model);
        });
    }

    public HttpClient Client(string? token)
    {
        var client = CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        if (token is not null) client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        client.DefaultRequestHeaders.AcceptLanguage.ParseAdd("fr");
        return client;
    }

    public static string Token(Guid? tenantId, IEnumerable<string>? modules = null, bool viewing = false)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new(CustomClaimTypes.FullName, "Amira Khelifi"),
        };
        if (tenantId is not null) claims.Add(new(CustomClaimTypes.TenantId, tenantId.Value.ToString()));
        claims.AddRange((modules ?? [ModuleEntitlements.CoreHR, ModuleEntitlements.Assistant]).Select(module => new Claim(CustomClaimTypes.ModuleEntitlement, module)));
        if (viewing) claims.Add(new(CustomClaimTypes.ViewSession, Guid.NewGuid().ToString()));
        var token = new JwtSecurityToken(Issuer, Audience, claims, expires: DateTime.UtcNow.AddMinutes(10),
            signingCredentials: new SigningCredentials(new RsaSecurityKey(Rsa.ExportParameters(true)), SecurityAlgorithms.RsaSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}

/// <summary>The Gateway: answers by path, and remembers who each call claimed to be.</summary>
public sealed class FakeGateway : HttpMessageHandler
{
    private readonly ConcurrentDictionary<string, (HttpStatusCode Status, string Body)> routes = new();
    public ConcurrentQueue<(string PathAndQuery, string? Authorization, string[] Headers)> Calls { get; } = new();

    public FakeGateway()
    {
        Answer("/api/corehr/settings/assistant", """{"answers":true}""");
    }

    public ConcurrentQueue<(string PathAndQuery, string Body)> Posts { get; } = new();

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    /// <summary>A module plugged in at <paramref name="prefix"/>, offering these skills (each takes a <c>query</c>), pages and page context.</summary>
    public void Plug(string prefix, string[] skills, string[]? pages = null, PageContextDto? context = null, string? guidance = null, string? page = null)
        => Answer($"/{prefix}/assistant/skills" + (page is null ? "" : $"?page={Uri.EscapeDataString(page)}"), JsonSerializer.Serialize(new AssistantManifestDto(
            skills.Select(name => new AssistantSkillDto(name, name + "Kind", $"The {name} skill.",
                SkillSchema.Object([("query", SkillSchema.Str("What to look for."))]), "query")).ToList(),
            (pages ?? []).Select(id => new AssistantPageDto(id, $"The {id} page.")).ToList(), guidance, context), Json));

    /// <summary>What a module's skill answers when the Assistant runs it.</summary>
    public void Result(string prefix, string skill, SkillResultDto result)
        => Answer($"/{prefix}/assistant/skills/{skill}", JsonSerializer.Serialize(result, Json));

    public void Answer(string pathAndQuery, string data, HttpStatusCode status = HttpStatusCode.OK)
        => routes[pathAndQuery] = (status, status == HttpStatusCode.OK ? $$"""{"data":{{data}},"errors":[]}""" : "{}");

    /// <summary>A module saying no in its own words.</summary>
    public void Refuse(string pathAndQuery, HttpStatusCode status, string message)
        => routes[pathAndQuery] = (status, new JsonObject { ["data"] = null, ["errors"] = new JsonArray(message) }.ToJsonString());

    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var path = request.RequestUri!.PathAndQuery;
        Calls.Enqueue((path, request.Headers.Authorization?.ToString(), request.Headers.Select(header => header.Key).ToArray()));
        if (request.Method == HttpMethod.Post) Posts.Enqueue((path, request.Content!.ReadAsStringAsync(cancellationToken).GetAwaiter().GetResult()));
        var (status, body) = routes.TryGetValue(path, out var route) ? route : (HttpStatusCode.NotFound, "{}");
        return Task.FromResult(new HttpResponseMessage(status) { Content = new StringContent(body, Encoding.UTF8, "application/json") });
    }
}

/// <summary>The AI provider: plays back tool calls turn by turn, and keeps what it was sent.</summary>
public sealed class FakeModel : HttpMessageHandler
{
    private readonly ConcurrentQueue<JsonNode> turns = new();
    public ConcurrentQueue<JsonNode> Requests { get; } = new();

    public void Calls(params (string Name, object Arguments)[] calls)
        => turns.Enqueue(new JsonArray(calls.Select((call, index) => (JsonNode)new JsonObject
        {
            ["id"] = $"call-{turns.Count}-{index}",
            ["type"] = "function",
            ["function"] = new JsonObject { ["name"] = call.Name, ["arguments"] = System.Text.Json.JsonSerializer.Serialize(call.Arguments) },
        }).ToArray()));

    /// <summary>The provider refusing a turn because the model wrote this out as text instead of calling a tool.</summary>
    public void WroteOut(string generation)
        => turns.Enqueue(new JsonObject { ["error"] = new JsonObject { ["code"] = "tool_use_failed", ["failed_generation"] = generation } });

    /// <summary>A call carrying what the provider wants back with it next turn (Gemini 3's thought signature).</summary>
    public void SignedCall(string name, string signature)
        => turns.Enqueue(new JsonArray(new JsonObject
        {
            ["id"] = $"call-{turns.Count}-0",
            ["type"] = "function",
            ["function"] = new JsonObject { ["name"] = name, ["arguments"] = "{}" },
            ["extra_content"] = new JsonObject { ["google"] = new JsonObject { ["thought_signature"] = signature } },
        }));

    /// <summary>The provider saying the model's allowance is used up, free again in <paramref name="seconds"/>.</summary>
    public void OutOfAllowance(int seconds)
        => turns.Enqueue(new JsonObject { ["error"] = new JsonObject { ["code"] = "rate_limit_exceeded" }, ["retryAfter"] = seconds });

    /// <summary>A turn with no call at all: the model's words as the message.</summary>
    public void Says(string content) => turns.Enqueue(JsonValue.Create(content));

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        Requests.Enqueue(JsonNode.Parse(await request.Content!.ReadAsStringAsync(cancellationToken))!);
        var next = turns.TryDequeue(out var turn) ? turn : new JsonArray();
        if (next is JsonObject { } limited && limited["retryAfter"] is JsonValue wait)
        {
            var response = new HttpResponseMessage(HttpStatusCode.TooManyRequests) { Content = new StringContent(limited.ToJsonString(), Encoding.UTF8, "application/json") };
            response.Headers.RetryAfter = new System.Net.Http.Headers.RetryConditionHeaderValue(TimeSpan.FromSeconds(wait.GetValue<int>()));
            return response;
        }
        if (next is JsonObject refused)
            return new HttpResponseMessage(HttpStatusCode.BadRequest) { Content = new StringContent(refused.ToJsonString(), Encoding.UTF8, "application/json") };
        var message = next is JsonValue said
            ? new JsonObject { ["role"] = "assistant", ["content"] = said.GetValue<string>() }
            : new JsonObject { ["role"] = "assistant", ["tool_calls"] = next };
        var body = new JsonObject { ["choices"] = new JsonArray(new JsonObject { ["message"] = message }) };
        return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(body.ToJsonString(), Encoding.UTF8, "application/json") };
    }
}
