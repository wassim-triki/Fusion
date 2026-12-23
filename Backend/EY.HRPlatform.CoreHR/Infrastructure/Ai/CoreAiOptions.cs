using EY.HRPlatform.SharedKernel.Ai;

namespace EY.HRPlatform.CoreHR.Infrastructure.Ai;

/// <summary>
/// Core HR's AI (<c>Ai</c>): the import's column reading and the change drafter, on the providers to ask, in order, as Ask
/// Fusion has them (B-824). Without a key or when disabled, both work on their rules alone.
/// </summary>
public sealed class CoreAiOptions
{
    public const string SectionName = "Ai";

    public bool Enabled { get; set; } = true;
    /// <summary>How long the import waits for the AI while a file is read, retries included.</summary>
    public int ImportBudgetSeconds { get; set; } = 15;
    public List<AiProviderOptions> Providers { get; set; } = [];

    public IReadOnlyList<AiProviderOptions> Usable => Providers.Where(provider => provider.Usable).ToList();
    public bool IsConfigured => Enabled && Usable.Count > 0;

    public static CoreAiOptions From(IConfiguration configuration)
    {
        var options = configuration.GetSection(SectionName).Get<CoreAiOptions>() ?? new CoreAiOptions();
        AiProviderOptions.ReadKeys(options.Providers, configuration);
        if (options.ImportBudgetSeconds is < 1 or > 60) throw new InvalidOperationException("Ai:ImportBudgetSeconds must be 1 to 60.");
        return options;
    }
}
