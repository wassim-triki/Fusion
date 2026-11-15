using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using EY.HRPlatform.SharedKernel.Ai;

namespace EY.HRPlatform.Assistant.Ai;

public sealed record ToolCall(string Id, string Name, string Arguments);

/// <summary>One model turn: the lookups it asked for, if any, or the words it wrote instead.</summary>
public sealed record ChatTurn(IReadOnlyList<ToolCall> ToolCalls, string? Content = null);

/// <summary>
/// Groq chat completions with tool calls (B-147, C4): the shared transport only does structured output. One call per
/// turn, status mapped to <see cref="AiFailureCategory"/>; never logs or returns prompt or answer text.
/// </summary>
public sealed class GroqToolChat(HttpClient http, AssistantAiOptions options, ILogger<GroqToolChat> logger)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static readonly AiSafeMessages Messages = AiSafeMessages.Default;

    public async Task<ChatTurn> CompleteAsync(JsonArray messages, JsonArray tools, JsonNode toolChoice, CancellationToken cancellationToken)
    {
        var body = new JsonObject
        {
            ["model"] = options.Model,
            ["messages"] = messages.DeepClone(),
            ["tools"] = tools.DeepClone(),
            ["tool_choice"] = toolChoice.DeepClone(),
            ["temperature"] = 0.1,
            ["max_completion_tokens"] = 1600,
            ["stream"] = false,
        };
        if (!string.IsNullOrWhiteSpace(options.ReasoningEffort)) body["reasoning_effort"] = options.ReasoningEffort;

        using var request = new HttpRequestMessage(HttpMethod.Post, "chat/completions") { Content = JsonContent.Create(body) };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", options.ApiKey!.Trim());
        using var response = await http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            // The provider's own error code ("tool_use_failed", "rate_limit_exceeded"), never its message, which can echo the prompt.
            string? code = null;
            try { code = (await response.Content.ReadFromJsonAsync<JsonNode>(cancellationToken))?["error"]?["code"]?.ToString(); }
            catch (JsonException) { }
            logger.LogWarning("Groq refused a turn: {Status} {Code}", (int)response.StatusCode, code);
            throw FailureFor(response);
        }

        ChatResponse? envelope;
        try { envelope = await response.Content.ReadFromJsonAsync<ChatResponse>(Json, cancellationToken); }
        catch (JsonException exception) { throw new AiProviderException(AiFailureCategory.InvalidOutput, Messages.InvalidOutput, innerException: exception); }

        var message = envelope?.Choices?.FirstOrDefault()?.Message;
        var calls = message?.ToolCalls ?? [];
        return new ChatTurn(calls
            .Where(call => call.Function?.Name is { Length: > 0 })
            .Select(call => new ToolCall(call.Id ?? Guid.NewGuid().ToString("N"), call.Function!.Name!, call.Function.Arguments ?? "{}"))
            .ToList(), message?.Content);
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
    }

    private sealed class FunctionDto
    {
        public string? Name { get; init; }
        public string? Arguments { get; init; }
    }
}

/// <summary>Ask Fusion's AI configuration (<c>Assistant:Ai</c>); the key falls back to <c>GROQ_API_KEY</c>.</summary>
public sealed class AssistantAiOptions
{
    public bool Enabled { get; set; } = true;
    public string Model { get; set; } = GroqEndpoint.DefaultModel;
    public string Endpoint { get; set; } = GroqEndpoint.DefaultUrl;
    public int TimeoutSeconds { get; set; } = 20;
    public string? ReasoningEffort { get; set; } = "low";
    public string? ApiKey { get; set; }

    public bool Configured => Enabled && !string.IsNullOrWhiteSpace(ApiKey) && GroqEndpoint.IsAllowed(Endpoint);

    public static AssistantAiOptions From(IConfiguration configuration)
    {
        var options = configuration.GetSection("Assistant:Ai").Get<AssistantAiOptions>() ?? new AssistantAiOptions();
        if (string.IsNullOrWhiteSpace(options.ApiKey)) options.ApiKey = configuration["GROQ_API_KEY"];
        return options;
    }
}
