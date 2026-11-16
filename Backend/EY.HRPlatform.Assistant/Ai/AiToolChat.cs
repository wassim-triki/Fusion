using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using EY.HRPlatform.SharedKernel.Ai;

namespace EY.HRPlatform.Assistant.Ai;

/// <param name="Extra">What the provider attached to the call and wants back with it on the next turn (Gemini 3's
/// thought signature, in <c>extra_content</c>); sent back as it came.</param>
public sealed record ToolCall(string Id, string Name, string Arguments, JsonObject? Extra = null);

/// <summary>One model turn: the lookups it asked for, if any, or the words it wrote instead.</summary>
public sealed record ChatTurn(IReadOnlyList<ToolCall> ToolCalls, string? Content = null);

/// <summary>
/// Chat completions with tool calls (B-147, C4) on the providers set in <c>Assistant:Ai:Providers</c>, in order; each
/// speaks the same OpenAI-style API (Gemini's compatible endpoint, Groq). One call per turn, status mapped to
/// <see cref="AiFailureCategory"/>; never logs or returns prompt or answer text.
/// </summary>
public sealed class AiToolChat(HttpClient http, AssistantAiOptions options, ILogger<AiToolChat> logger)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static readonly AiSafeMessages Messages = AiSafeMessages.Default;

    /// <summary>The longest wait worth sitting out: a free tier's per-minute allowance frees up within seconds.</summary>
    private static readonly TimeSpan ShortWait = TimeSpan.FromSeconds(10);

    /// <summary>
    /// One turn on the first provider that can take it. One whose allowance is used up (a free tier's daily or per-minute
    /// tokens), that is down or overloaded, or that refuses its key hands the turn to the next. A turn the model got
    /// wrong stays where it is: retrying it is the asking code's call.
    /// </summary>
    public async Task<ChatTurn> CompleteAsync(JsonArray messages, JsonArray tools, JsonNode toolChoice, CancellationToken cancellationToken)
    {
        AiProviderException? last = null;
        foreach (var provider in options.Usable)
        {
            try
            {
                return await WaitingBrieflyAsync(provider, messages, tools, toolChoice, cancellationToken);
            }
            catch (AiProviderException failure) when (failure.Category is AiFailureCategory.RateLimited or AiFailureCategory.ProviderUnavailable
                or AiFailureCategory.Unauthorized or AiFailureCategory.Timeout)
            {
                logger.LogWarning("Ask Fusion's {Provider} ({Model}) can't take this turn: {Category}", provider.Name, provider.Model, failure.Category);
                last = failure;
            }
        }
        throw last ?? new AiProviderException(AiFailureCategory.ProviderUnavailable, Messages.Unavailable);
    }

    /// <summary>
    /// A turn on one provider, asked once more when it says it frees up within seconds (after that wait) or that it is
    /// overloaded for the moment.
    /// </summary>
    private async Task<ChatTurn> WaitingBrieflyAsync(AiProviderOptions provider, JsonArray messages, JsonArray tools, JsonNode toolChoice, CancellationToken cancellationToken)
    {
        try
        {
            return await CompleteOnAsync(provider, messages, tools, toolChoice, cancellationToken);
        }
        catch (AiProviderException brief) when (Pause(brief) is { } wait)
        {
            await Task.Delay(wait, cancellationToken);
            return await CompleteOnAsync(provider, messages, tools, toolChoice, cancellationToken);
        }
    }

    private static TimeSpan? Pause(AiProviderException failure)
    {
        if (failure.Category == AiFailureCategory.ProviderUnavailable) return TimeSpan.FromSeconds(1);
        if (failure.Category != AiFailureCategory.RateLimited || failure.RetryAfter is not { } at) return null;
        var wait = at - DateTime.UtcNow;
        return wait > ShortWait ? null : wait > TimeSpan.Zero ? wait : TimeSpan.FromMilliseconds(500);
    }

    private async Task<ChatTurn> CompleteOnAsync(AiProviderOptions provider, JsonArray messages, JsonArray tools, JsonNode toolChoice, CancellationToken cancellationToken)
    {
        var body = new JsonObject
        {
            ["model"] = provider.Model,
            ["messages"] = messages.DeepClone(),
            ["tools"] = tools.DeepClone(),
            ["tool_choice"] = toolChoice.DeepClone(),
            ["temperature"] = 0.1,
            // What a free tier holds back per turn: the reply is a sentence or two after a short, low-effort reasoning.
            ["max_completion_tokens"] = 900,
            ["stream"] = false,
        };
        if (!string.IsNullOrWhiteSpace(options.ReasoningEffort)) body["reasoning_effort"] = options.ReasoningEffort;

        using var request = new HttpRequestMessage(HttpMethod.Post, new Uri(AssistantAiEndpoints.BaseAddress(provider.Endpoint), "chat/completions"))
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", provider.ApiKey!.Trim());
        HttpResponseMessage sent;
        try
        {
            sent = await http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
        }
        catch (Exception exception) when (exception is HttpRequestException or TaskCanceledException && !cancellationToken.IsCancellationRequested)
        {
            throw new AiProviderException(AiFailureCategory.Timeout, Messages.Unavailable, innerException: exception);
        }

        using var response = sent;
        if (!response.IsSuccessStatusCode)
        {
            // The provider's own error code ("tool_use_failed", "rate_limit_exceeded"), never its message, which can echo the prompt.
            string? code = null;
            string? generation = null;
            try
            {
                // Groq sends {"error": …}; Gemini's compatible endpoint wraps it in a list, [{"error": …}].
                var refusal = await response.Content.ReadFromJsonAsync<JsonNode>(cancellationToken);
                var error = (refusal is JsonArray list ? list.FirstOrDefault() : refusal) is JsonObject wrapper ? wrapper["error"] as JsonObject : null;
                code = error?["code"]?.ToString();
                generation = error?["failed_generation"]?.ToString();
            }
            catch (JsonException) { }
            logger.LogWarning("{Provider} refused a turn: {Status} {Code}", provider.Name, (int)response.StatusCode, code);
            if (code == "tool_use_failed" && Recovered(generation) is { } recovered) return recovered;
            throw FailureFor(response);
        }

        ChatResponse? envelope;
        try { envelope = await response.Content.ReadFromJsonAsync<ChatResponse>(Json, cancellationToken); }
        catch (JsonException exception) { throw new AiProviderException(AiFailureCategory.InvalidOutput, Messages.InvalidOutput, innerException: exception); }

        var message = envelope?.Choices?.FirstOrDefault()?.Message;
        var calls = message?.ToolCalls ?? [];
        // Seen live (B-503): the reply's arguments written as the message itself, with no call; read like a refused turn.
        if (calls.Count == 0 && Recovered(message?.Content) is { } written) return written;
        return new ChatTurn(calls
            .Where(call => call.Function?.Name is { Length: > 0 })
            .Select(call => new ToolCall(call.Id ?? Guid.NewGuid().ToString("N"), call.Function!.Name!, call.Function.Arguments ?? "{}", call.ExtraContent))
            .ToList(), message?.Content);
    }

    /// <summary>
    /// A turn the provider refused because the model wrote out the reply's arguments as text, or as a call to a tool that
    /// doesn't exist, instead of calling reply: read
    /// as that reply (checked like any other), or as plain words; anything else stays a failure.
    /// </summary>
    internal static ChatTurn? Recovered(string? generation)
    {
        if (string.IsNullOrWhiteSpace(generation)) return null;
        var text = generation.Trim();
        if (text.StartsWith('{'))
        {
            try
            {
                var reply = JsonNode.Parse(text) as JsonObject;
                // Also written as a call to a tool of its own naming: {"name": "response", "arguments": {...}}.
                if (reply?["arguments"] is JsonObject arguments) reply = arguments;
                if (reply?["text"] is JsonValue words && words.TryGetValue<string>(out var said) && said.Trim().Length > 0)
                    return new ChatTurn([new ToolCall("recovered-reply", "reply", reply.ToJsonString())]);
            }
            catch (JsonException) { }
            // Or as that made-up call with bare words for arguments: {"name": "response", "arguments": Your reports are …
            var bare = System.Text.RegularExpressions.Regex.Match(text, "^\\{\\s*\"name\"\\s*:\\s*\"[^\"]*\"\\s*,\\s*\"arguments\"\\s*:\\s*(?<words>[^{\\[\"].*)$",
                System.Text.RegularExpressions.RegexOptions.Singleline);
            // Only its first paragraph: what follows is the rest of the reply written out ("L1", "Refinements: …"), never words.
            var bareWords = bare.Success ? bare.Groups["words"].Value.Trim().TrimEnd('}').Trim() : "";
            var firstParagraph = System.Text.RegularExpressions.Regex.Split(bareWords, @"\r?\n\s*\r?\n")[0];
            bareWords = System.Text.RegularExpressions.Regex.Replace(firstParagraph, @"(\s+L\d+)+\s*$", "").Trim();
            return bareWords.Length > 0 ? new ChatTurn([], bareWords) : null;
        }
        return new ChatTurn([], text);
    }

    private static AiProviderException FailureFor(HttpResponseMessage response)
        => (int)response.StatusCode switch
        {
            429 => new(AiFailureCategory.RateLimited, Messages.RateLimited, RetryAfter(response)),
            401 or 403 => new(AiFailureCategory.Unauthorized, Messages.Unauthorized),
            498 or >= 500 => new(AiFailureCategory.ProviderUnavailable, Messages.Unavailable),
            // A tool call the provider could not parse comes back as 400: the model's turn was unusable, not the setup.
            400 => new(AiFailureCategory.InvalidOutput, Messages.InvalidOutput),
            _ => new(AiFailureCategory.ProviderRejected, Messages.Rejected),
        };

    private static DateTime? RetryAfter(HttpResponseMessage response)
        => response.Headers.RetryAfter?.Delta is { } delta ? DateTime.UtcNow.Add(delta) : response.Headers.RetryAfter?.Date?.UtcDateTime;

    private sealed class ChatResponse
    {
        public List<Choice>? Choices { get; init; }
    }

    private sealed class Choice
    {
        public ChoiceMessage? Message { get; init; }
    }

    private sealed class ChoiceMessage
    {
        public string? Content { get; init; }

        [JsonPropertyName("tool_calls")]
        public List<ToolCallDto>? ToolCalls { get; init; }
    }

    private sealed class ToolCallDto
    {
        public string? Id { get; init; }
        public FunctionDto? Function { get; init; }

        [JsonPropertyName("extra_content")]
        public JsonObject? ExtraContent { get; init; }
    }

    private sealed class FunctionDto
    {
        public string? Name { get; init; }
        public string? Arguments { get; init; }
    }
}

/// <summary>
/// Ask Fusion's AI configuration (<c>Assistant:Ai</c>): the providers to ask, in order. Each key comes from its
/// <c>ApiKey</c> or, when that is empty, from the variable <c>KeyVariable</c> names; a provider without one is skipped.
/// </summary>
public sealed class AssistantAiOptions
{
    public bool Enabled { get; set; } = true;
    public int TimeoutSeconds { get; set; } = 20;
    public string? ReasoningEffort { get; set; } = "low";
    public List<AiProviderOptions> Providers { get; set; } = [];

    public IReadOnlyList<AiProviderOptions> Usable => Providers.Where(provider => provider.Usable).ToList();

    public bool Configured => Enabled && Usable.Count > 0;

    public static AssistantAiOptions From(IConfiguration configuration)
    {
        var options = configuration.GetSection("Assistant:Ai").Get<AssistantAiOptions>() ?? new AssistantAiOptions();
        foreach (var provider in options.Providers.Where(item => string.IsNullOrWhiteSpace(item.ApiKey) && !string.IsNullOrWhiteSpace(item.KeyVariable)))
            provider.ApiKey = configuration[provider.KeyVariable!];
        return options;
    }
}

/// <summary>One provider of an OpenAI-style chat completions API.</summary>
public sealed class AiProviderOptions
{
    public string Name { get; set; } = "";
    public string Endpoint { get; set; } = "";
    public string Model { get; set; } = "";
    public string? ApiKey { get; set; }
    public string? KeyVariable { get; set; }

    public bool Usable => !string.IsNullOrWhiteSpace(ApiKey) && !string.IsNullOrWhiteSpace(Model) && AssistantAiEndpoints.IsAllowed(Endpoint);
}

/// <summary>Where Ask Fusion may send a question: the providers it knows, over HTTPS, or this machine in tests.</summary>
public static class AssistantAiEndpoints
{
    private static readonly string[] Hosts = ["api.groq.com", "generativelanguage.googleapis.com"];

    public static bool IsAllowed(string? endpoint)
        => Uri.TryCreate(endpoint, UriKind.Absolute, out var uri)
            && (uri.IsLoopback || (uri.Scheme == Uri.UriSchemeHttps && Hosts.Contains(uri.Host, StringComparer.OrdinalIgnoreCase)))
            && string.IsNullOrEmpty(uri.UserInfo) && string.IsNullOrEmpty(uri.Query) && string.IsNullOrEmpty(uri.Fragment);

    /// <summary>The base address with a trailing slash, so "chat/completions" resolves under it.</summary>
    public static Uri BaseAddress(string endpoint) => new(endpoint.EndsWith('/') ? endpoint : endpoint + "/");
}
