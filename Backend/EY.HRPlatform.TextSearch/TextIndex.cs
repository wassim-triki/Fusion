using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using EY.HRPlatform.SharedKernel.Multitenancy;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace EY.HRPlatform.TextSearch;

/// <summary>One text worth finding: its kind (the module's own word, at most 16 characters), its record, its words.</summary>
public sealed record TextSource(string Kind, Guid Id, string? Text);

/// <summary>
/// What a module lets Ask Fusion find (B-504): every text of the current company, read through the module's
/// tenant-filtered context. Who may read which is the module's search's business, decided per question.
/// </summary>
public interface ITextSources
{
    Task<IReadOnlyList<TextSource>> AllAsync(CancellationToken cancellationToken);
}

/// <summary>
/// Keeps one company's vectors in step with its text: what's new or changed is embedded, what's gone is dropped. The
/// hash of the words decides, so an unchanged text is never embedded twice.
/// </summary>
public sealed class TextIndex(ITextSources sources, ITextVectorStore store, ITextEmbedder embedder, ITenantContext tenant)
{
    private const int MaxChars = 2000;
    private static readonly ConcurrentDictionary<Guid, SemaphoreSlim> Gates = new();

    public async Task<int> SyncAsync(CancellationToken cancellationToken)
    {
        if (!embedder.IsAvailable || !tenant.IsResolved) return 0;
        var tenantId = tenant.TenantId;
        var gate = Gates.GetOrAdd(tenantId, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(cancellationToken);
        try
        {
            var texts = (await sources.AllAsync(cancellationToken))
                .Where(source => !string.IsNullOrWhiteSpace(source.Text))
                .Select(source => source with { Text = Clip(source.Text!.Trim()) });
            var indexed = (await store.RowsAsync(tenantId, cancellationToken)).ToDictionary(row => row.SourceId);
            var embedded = 0;
            foreach (var (kind, id, text) in texts)
            {
                var hash = Hash(kind, text!);
                if (indexed.Remove(id, out var row) && row.Hash == hash && row.Kind == kind) continue;
                await store.UpsertAsync(tenantId, new TextVectorRow(kind, id, hash), embedder.Embed(text!, query: false), cancellationToken);
                embedded++;
            }
            await store.DeleteAsync(tenantId, indexed.Keys.ToList(), cancellationToken);
            return embedded;
        }
        finally { gate.Release(); }
    }

    private static string Clip(string text) => text.Length <= MaxChars ? text : text[..MaxChars];

    private static string Hash(string kind, string text)
        => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(kind + "\n" + text)))[..32];
}

/// <summary>
/// One question against the module's index: the company's index caught up first (so what was just written is found),
/// then only <c>allowed</c> ranked. The module decides <c>allowed</c> from the asker's reach; nothing else is compared.
/// </summary>
public sealed class TextSearcher(TextIndex index, ITextVectorStore store, ITextEmbedder embedder, ITenantContext tenant)
{
    public const int MaxQueryLength = 200;
    public const int Take = 6;
    public const int Candidates = 40;
    /// <summary>e5 scores sit high; below this a hit is about something else.</summary>
    public const double Minimum = 0.78;

    /// <summary>False when the embedding model isn't installed here: search is off, not empty.</summary>
    public bool IsAvailable => embedder.IsAvailable;

    /// <summary>The query as searched: trimmed and cut to <see cref="MaxQueryLength"/>; null when there is nothing to search.</summary>
    public static string? Clean(string? query)
    {
        var text = query?.Trim() ?? "";
        if (text.Length > MaxQueryLength) text = text[..MaxQueryLength];
        return text.Length == 0 ? null : text;
    }

    public async Task<IReadOnlyList<TextVectorHit>> RankAsync(string query, IReadOnlyCollection<Guid> allowed, CancellationToken cancellationToken)
    {
        if (!embedder.IsAvailable || !tenant.IsResolved || allowed.Count == 0) return [];
        await index.SyncAsync(cancellationToken);
        return await store.NearestAsync(tenant.TenantId, embedder.Embed(query, query: true), allowed, Minimum, Candidates, cancellationToken);
    }

    /// <summary>What a hit shows: trimmed, and cut at a length the window can quote.</summary>
    public static string Snippet(string text, int max = 600)
    {
        text = text.Trim();
        return text.Length <= max ? text : text[..max] + "…";
    }
}

/// <summary>
/// Keeps the indexes that exist fresh every few minutes, so a question rarely waits on embedding. Only companies whose
/// first search started an index are refreshed: a company that never asks costs nothing.
/// </summary>
public sealed class TextIndexer(IServiceScopeFactory scopes, ITextEmbedder embedder, ILogger<TextIndexer> logger) : BackgroundService
{
    public static readonly TimeSpan Every = TimeSpan.FromMinutes(5);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Every);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            if (!embedder.IsAvailable) return;
            try { await IndexAllAsync(stoppingToken); }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                logger.LogWarning(exception, "Text indexing failed; it runs again in {Minutes} minutes", Every.TotalMinutes);
            }
        }
    }

    public async Task IndexAllAsync(CancellationToken cancellationToken)
    {
        IReadOnlyList<Guid> tenants;
        // Discovery reads company ids only; each company is then indexed through its own filtered context.
        await using (var discovery = scopes.CreateAsyncScope())
            tenants = await discovery.ServiceProvider.GetRequiredService<ITextVectorStore>().TenantsAsync(cancellationToken);
        foreach (var tenantId in tenants)
        {
            await using var scope = scopes.CreateAsyncScope();
            scope.ServiceProvider.GetRequiredService<TenantContext>().SetTenant(tenantId);
            var embedded = await scope.ServiceProvider.GetRequiredService<TextIndex>().SyncAsync(cancellationToken);
            if (embedded > 0) logger.LogInformation("Indexed {Count} texts for tenant {TenantId}", embedded, tenantId);
        }
    }
}

public static class TextSearchRegistration
{
    /// <summary>
    /// A module's text search: the shared model (loaded on first use), its vectors in <paramref name="schema"/> of
    /// <typeparamref name="TContext"/>'s database, and <typeparamref name="TSources"/> as what it indexes.
    /// </summary>
    public static IServiceCollection AddTextSearch<TContext, TSources>(this IServiceCollection services, Microsoft.Extensions.Configuration.IConfiguration configuration,
        IHostEnvironment environment, string schema)
        where TContext : Microsoft.EntityFrameworkCore.DbContext
        where TSources : class, ITextSources
    {
        var table = new TextEmbeddingsTable(schema);
        services.Configure<TextEmbedderOptions>(configuration.GetSection("Embeddings"));
        services.AddSingleton<ITextEmbedder, E5TextEmbedder>();
        services.AddScoped<ITextVectorStore>(provider => new PgTextVectorStore(provider.GetRequiredService<TContext>(), table));
        services.AddScoped<ITextSources, TSources>();
        services.AddScoped<TextIndex>();
        services.AddScoped<TextSearcher>();
        if (!environment.IsEnvironment("Testing")) services.AddHostedService<TextIndexer>();
        return services;
    }
}
