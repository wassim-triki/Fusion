using EY.HRPlatform.SharedKernel.Ai;

namespace EY.HRPlatform.Performance.Infrastructure.Ai;

/// <summary>
/// Performance's AI configuration (<c>Performance:Ai</c>): the providers to ask, in order, as Ask Fusion has them (B-824).
/// A provider without a key is skipped; with none left, AI is hidden.
/// </summary>
public sealed class PerformanceAiOptions
{
    public const string SectionName = "Performance:Ai";

    public bool Enabled { get; set; } = true;
    /// <summary>Hard limit for one provider's answer; the author is waiting. Clamped to 3–10 seconds.</summary>
    public int TimeoutSeconds { get; set; } = 10;
    public List<AiProviderOptions> Providers { get; set; } = [];

    public IReadOnlyList<AiProviderOptions> Usable => Providers.Where(provider => provider.Usable).ToList();
    public bool IsConfigured => Enabled && Usable.Count > 0;
    public TimeSpan Timeout => TimeSpan.FromSeconds(Math.Clamp(TimeoutSeconds, 3, 10));

    public static PerformanceAiOptions From(IConfiguration configuration)
    {
        var options = configuration.GetSection(SectionName).Get<PerformanceAiOptions>() ?? new PerformanceAiOptions();
        AiProviderOptions.ReadKeys(options.Providers, configuration);
        return options;
    }
}

/// <summary>One Performance feature's structured request; the provider adds credentials, model and limits.</summary>
/// <param name="Feature">The feature's fixed name, for the request log.</param>
public sealed record PerformanceAiRequest(string Feature, string Instructions, object Input, string SchemaName, object Schema, int? MaxCompletionTokens = null);

/// <summary>
/// The only way Performance reaches an AI model. Callers ask <see cref="IsAvailable"/> before offering
/// AI, and treat any <see cref="AiProviderException"/> as "AI is not here right now".
/// </summary>
public interface IPerformanceAiProvider
{
    /// <summary>Who answered last, or who is asked first when nobody has yet.</summary>
    string ProviderName { get; }
    string Model { get; }
    bool IsAvailable { get; }
    Task<AiStructuredResult> CompleteAsync(PerformanceAiRequest request, CancellationToken cancellationToken);

    /// <summary>The answer arrived but the feature could not read it: counts toward resting AI like any invalid output.</summary>
    void ReportUnusableAnswer();
}

/// <summary>
/// The configured providers through <see cref="AiProviders"/>, each with a hard timeout, low reasoning effort and a small
/// token budget. <see cref="AiAvailability"/> rests AI only when none of them could answer.
/// </summary>
public sealed class PerformanceAiProvider(HttpClient httpClient, PerformanceAiOptions options, AiAvailability availability, ILogger<PerformanceAiProvider> logger)
    : IPerformanceAiProvider
{
    /// <summary>Room for the answer and its short reasoning: one cut off at the limit is refused whole (B-824).</summary>
    private const int MaxCompletionTokens = 1500;
    private const double Temperature = 0.2;

    private static readonly AiSafeMessages Messages = new(
        "Suggestions are busy right now.",
        "Suggestions are not available.",
        "Suggestions are unavailable right now.",
        "Suggestions are not available with the current configuration.",
        "Suggestions could not be read.");

    private readonly IReadOnlyList<AiProviderOptions> providers = options.IsConfigured ? options.Usable : [];
    private AiProviderOptions? answered;

    public string ProviderName => (answered ?? providers.FirstOrDefault())?.Name ?? "None";
    public string Model => (answered ?? providers.FirstOrDefault())?.Model ?? "None";
    public bool IsAvailable => availability.IsAvailable;

    public void ReportUnusableAnswer() => availability.RecordFailure(AiFailureCategory.InvalidOutput);

    public async Task<AiStructuredResult> CompleteAsync(PerformanceAiRequest request, CancellationToken cancellationToken)
    {
        try
        {
            var result = await AiProviders.AskAsync(providers, request.Feature, async (provider, token) =>
            {
                var answer = await GroqStructuredTransport.CompleteAsync(httpClient, new GroqStructuredRequest(provider, request.Instructions,
                    request.Input, request.SchemaName, request.Schema, request.MaxCompletionTokens ?? MaxCompletionTokens, "low", Temperature), token, Messages);
                answered = provider;
                return answer;
            }, logger, cancellationToken, options.Timeout);
            availability.RecordSuccess();
            return result;
        }
        catch (AiProviderException failure)
        {
            availability.RecordFailure(failure.Category, failure.RetryAfter);
            throw;
        }
    }
}
