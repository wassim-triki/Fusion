using System.Collections.Concurrent;
using DnsClient;

namespace EY.HRPlatform.Identity.Features.SingleSignOn;

/// <summary>Reads a name's TXT records, for proving a sign-on domain (B-296).</summary>
public interface ISsoDomainDns
{
    /// <summary>Each TXT record's text, its strings joined; empty when there are none; null when DNS couldn't be read.</summary>
    Task<IReadOnlyList<string>?> TxtAsync(string name, CancellationToken cancellationToken = default);
}

/// <summary>
/// Asks the machine's resolvers, with no cache of Fusion's own, so a record added a minute ago counts as soon as the
/// resolver sees it.
/// </summary>
public sealed class PublicSsoDomainDns : ISsoDomainDns
{
    private readonly LookupClient _client = new(new LookupClientOptions
    {
        UseCache = false,
        Timeout = TimeSpan.FromSeconds(5),
        Retries = 1,
        ThrowDnsErrors = false,
        ContinueOnDnsError = true,
    });

    public async Task<IReadOnlyList<string>?> TxtAsync(string name, CancellationToken cancellationToken = default)
    {
        try
        {
            var response = await _client.QueryAsync(name, QueryType.TXT, QueryClass.IN, cancellationToken);
            if (response.HasError && response.Header.ResponseCode is not (DnsHeaderResponseCode.NotExistentDomain or DnsHeaderResponseCode.NoError))
                return null;
            return response.Answers.TxtRecords().Select(record => string.Concat(record.Text)).ToList();
        }
        catch (DnsResponseException)
        {
            return null;
        }
    }
}

/// <summary>
/// Records published by hand in Development and Testing (the <c>dev-dns</c> endpoint, the tests), so a domain can be
/// proved without owning one. Mapped nowhere else.
/// </summary>
public sealed class DevSsoDnsRecords
{
    private readonly ConcurrentDictionary<string, string[]> _records = new(StringComparer.OrdinalIgnoreCase);

    public void Publish(string name, IEnumerable<string> values) => _records[name.TrimEnd('.')] = values.ToArray();

    public bool TryGet(string name, out string[] values) => _records.TryGetValue(name.TrimEnd('.'), out values!);
}

/// <summary>Local: published records first; reserved test names never reach real DNS; everything else does.</summary>
public sealed class LocalSsoDomainDns(DevSsoDnsRecords records, PublicSsoDomainDns real) : ISsoDomainDns
{
    private static readonly string[] Reserved = [".example", ".test", ".invalid", ".localhost"];

    public Task<IReadOnlyList<string>?> TxtAsync(string name, CancellationToken cancellationToken = default)
    {
        if (records.TryGet(name, out var values)) return Task.FromResult<IReadOnlyList<string>?>(values);
        if (Reserved.Any(suffix => name.TrimEnd('.').EndsWith(suffix, StringComparison.OrdinalIgnoreCase)))
            return Task.FromResult<IReadOnlyList<string>?>([]);
        return real.TxtAsync(name, cancellationToken);
    }
}

/// <summary>Publishes a TXT record in Development and Testing: <c>PUT /api/identity/dev-dns/{name}</c> with <c>{ "values": [...] }</c>.</summary>
public static class DevDnsEndpoint
{
    public sealed record Body(string[] Values);

    public static void Map(WebApplication app)
        => app.MapPut("/api/identity/dev-dns/{name}", (string name, Body body, DevSsoDnsRecords records) =>
        {
            records.Publish(name, body.Values ?? []);
            return Results.NoContent();
        }).AllowAnonymous();
}
