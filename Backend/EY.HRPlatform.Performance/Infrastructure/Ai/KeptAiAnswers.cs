using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;

namespace EY.HRPlatform.Performance.Infrastructure.Ai;

/// <summary>
/// AI answers kept on the server by who they are for and what they were drawn from (B-824), so a reload, another tab or a
/// second visit costs no request. Two pages asking for the same answer at once share one, and a request already sent is
/// seen through and kept when the page that asked is left. Per process: a restart asks again.
/// </summary>
public sealed class KeptAiAnswers(IMemoryCache cache)
{
    private readonly ConcurrentDictionary<object, object> asking = new();

    /// <summary>What an answer was drawn from, short enough to be part of its key.</summary>
    public static string BasedOn(object input) => Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(input)));

    public T? Find<T>(object key) where T : class => cache.Get<T>(key);

    public void Keep<T>(object key, T answer, TimeSpan keptFor) where T : class => cache.Set(key, answer, keptFor);

    /// <summary>
    /// The kept answer, or a new one from <paramref name="ask"/>, which outlives the caller: it must use nothing of the
    /// caller's request, such as its database context. A failure is thrown to everyone waiting and never kept.
    /// </summary>
    /// <returns>The answer, and whether this call is the one that asked for it.</returns>
    public async Task<(T Answer, bool Asked)> GetOrAskAsync<T>(object key, Func<Task<T>> ask, Func<T, TimeSpan> keptFor, CancellationToken cancellationToken) where T : class
    {
        if (Find<T>(key) is { } kept) return (kept, false);
        var mine = new Lazy<Task<T>>(async () =>
        {
            try
            {
                var answer = Find<T>(key) ?? await ask();
                Keep(key, answer, keptFor(answer));
                return answer;
            }
            finally
            {
                asking.TryRemove(key, out _);
            }
        });
        var running = (Lazy<Task<T>>)asking.GetOrAdd(key, mine);
        return (await running.Value.WaitAsync(cancellationToken), ReferenceEquals(running, mine));
    }
}
