using System.Globalization;
using Microsoft.Extensions.Logging;

namespace EY.HRPlatform.SharedKernel.Ai;

/// <summary>
/// One line per request sent to an AI provider: when, which service and feature, which provider, how it ended; never who
/// asked or what. Written to the service's log and, where <c>FUSION_AI_REQUEST_LOG</c> names a file, to that file, which
/// all services share and restarts keep: free tiers count requests per day (B-824).
/// </summary>
public static class AiRequestLog
{
    private static readonly string? Path = Environment.GetEnvironmentVariable("FUSION_AI_REQUEST_LOG");
    private static readonly object Gate = new();

    public static void Record(ILogger logger, string feature, AiProviderOptions provider, string outcome)
    {
        logger.LogInformation("AI request from {Feature} to {Provider} ({Model}): {Outcome}", feature, provider.Name, provider.Model, outcome);
        if (string.IsNullOrWhiteSpace(Path)) return;
        var line = string.Join('\t', DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
            AppDomain.CurrentDomain.FriendlyName, feature, provider.Name, outcome) + Environment.NewLine;
        try
        {
            lock (Gate)
            {
                using var file = new FileStream(Path, FileMode.Append, FileAccess.Write, FileShare.ReadWrite);
                file.Write(System.Text.Encoding.UTF8.GetBytes(line));
            }
        }
        catch (Exception exception) when (exception is IOException or UnauthorizedAccessException)
        {
            logger.LogDebug(exception, "The AI request count could not be written");
        }
    }
}
