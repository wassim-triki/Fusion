using Microsoft.Extensions.Logging;

namespace EY.HRPlatform.SharedKernel.Ai;

/// <summary>
/// The one way our services reach AI (B-824): the configured providers in order, the next one taking over when the one
/// before can't answer (free tiers run out). Every request sent is counted by <see cref="AiRequestLog"/>.
/// </summary>
public static class AiProviders
{
    /// <summary>The longest wait worth sitting out: a free tier's per-minute allowance frees up within seconds.</summary>
    private static readonly TimeSpan ShortWait = TimeSpan.FromSeconds(10);

    /// <param name="feature">What is asking, for the request log: a fixed name, never anything a person wrote.</param>
    /// <param name="ask">Exactly one request to the provider it is given.</param>
    /// <param name="perRequest">How long one request may take before the next provider is asked.</param>
    /// <param name="keepUnusable">Leaves an answer the model got wrong to the caller, who asks again its own way.</param>
    public static async Task<T> AskAsync<T>(IReadOnlyList<AiProviderOptions> providers, string feature,
        Func<AiProviderOptions, CancellationToken, Task<T>> ask, ILogger logger, CancellationToken cancellationToken,
        TimeSpan? perRequest = null, bool keepUnusable = false)
    {
        AiProviderException? last = null;
        foreach (var provider in providers)
        {
            try
            {
                try
                {
                    return await OnceAsync(provider);
                }
                catch (AiProviderException brief) when (Pause(brief) is { } wait)
                {
                    await Task.Delay(wait, cancellationToken);
                    return await OnceAsync(provider);
                }
            }
            catch (AiProviderException failure) when (!(keepUnusable && failure.Category == AiFailureCategory.InvalidOutput))
            {
                // One provider's refused key must not turn AI off while another is only busy: passing trouble is what is reported.
                if (last is null || failure.Retryable) last = failure;
            }
        }
        throw last ?? new AiProviderException(AiFailureCategory.NotConfigured, AiSafeMessages.Default.Rejected);

        async Task<T> OnceAsync(AiProviderOptions provider)
        {
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            if (perRequest is { } limit) timeout.CancelAfter(limit);
            var outcome = "Answered";
            try
            {
                return await ask(provider, timeout.Token);
            }
            catch (AiProviderException failure)
            {
                outcome = failure.Category.ToString();
                throw;
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                outcome = nameof(AiFailureCategory.Interrupted);
                throw;
            }
            catch (OperationCanceledException exception)
            {
                outcome = nameof(AiFailureCategory.Timeout);
                throw new AiProviderException(AiFailureCategory.Timeout, AiSafeMessages.Default.Unavailable, innerException: exception);
            }
            catch (HttpRequestException exception)
            {
                outcome = nameof(AiFailureCategory.ProviderUnavailable);
                throw new AiProviderException(AiFailureCategory.ProviderUnavailable, AiSafeMessages.Default.Unavailable, innerException: exception);
            }
            finally
            {
                AiRequestLog.Record(logger, feature, provider, outcome);
            }
        }
    }

    /// <summary>A provider that is overloaded for the moment, or says it frees up within seconds, is asked once more.</summary>
    private static TimeSpan? Pause(AiProviderException failure)
    {
        if (failure.Category == AiFailureCategory.ProviderUnavailable) return TimeSpan.FromSeconds(1);
        if (failure.Category != AiFailureCategory.RateLimited || failure.RetryAfter is not { } at) return null;
        var wait = at - DateTime.UtcNow;
        return wait > ShortWait ? null : wait > TimeSpan.Zero ? wait : TimeSpan.FromMilliseconds(500);
    }
}
