using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using EY.HRPlatform.Performance.Domain.Conversations;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.Performance.Infrastructure.Search;
using EY.HRPlatform.SharedKernel.Multitenancy;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Features.Search;

/// <summary>The kinds of free text Ask Fusion reads (B-147 build 2b).</summary>
public static class TextKinds
{
    public const string Goal = "goal";
    public const string Update = "update";
    public const string Feedback = "feedback";
    public const string Praise = "praise";
    public const string Agenda = "agenda";
    public const string PrivateNote = "note";
}

/// <summary>
/// Keeps one tenant's vectors in step with its text: what's new or changed is embedded, what's gone is dropped. The
/// hash of the words decides, so an unchanged text is never embedded twice. Runs on the tenant-filtered context.
/// </summary>
public sealed class TextIndex(PerformanceDbContext db, ITextVectorStore store, ITextEmbedder embedder, ITenantContext tenant)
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
            var sources = await SourcesAsync(cancellationToken);
            var indexed = (await store.RowsAsync(tenantId, cancellationToken)).ToDictionary(row => row.SourceId);
            var embedded = 0;
            foreach (var (kind, id, text) in sources)
            {
                var hash = Hash(kind, text);
                if (indexed.Remove(id, out var row) && row.Hash == hash && row.Kind == kind) continue;
                await store.UpsertAsync(tenantId, new TextVectorRow(kind, id, hash), embedder.Embed(text, query: false), cancellationToken);
                embedded++;
            }
            await store.DeleteAsync(tenantId, indexed.Keys.ToList(), cancellationToken);
            return embedded;
        }
        finally { gate.Release(); }
    }

    /// <summary>Every text worth finding, trimmed; empty ones are left out (and dropped from the index).</summary>
    private async Task<List<(string Kind, Guid Id, string Text)>> SourcesAsync(CancellationToken ct)
    {
        var all = new List<(string, Guid, string?)>();
        all.AddRange((await db.Objectives.AsNoTracking().Select(o => new { o.Id, o.Title, o.Description }).ToListAsync(ct))
            .Select(o => (TextKinds.Goal, o.Id, (string?)(string.IsNullOrWhiteSpace(o.Description) ? o.Title : o.Title + "\n" + o.Description))));
        all.AddRange((await db.ProgressUpdates.AsNoTracking().Where(u => u.ContextNote != null).Select(u => new { u.Id, u.ContextNote }).ToListAsync(ct))
            .Select(u => (TextKinds.Update, u.Id, u.ContextNote)));
        all.AddRange((await db.Feedback.AsNoTracking().Select(f => new { f.Id, f.Message }).ToListAsync(ct))
            .Select(f => (TextKinds.Feedback, f.Id, (string?)f.Message)));
        all.AddRange((await db.Praise.AsNoTracking().Where(p => p.DeletedAt == null).Select(p => new { p.Id, p.Message }).ToListAsync(ct))
            .Select(p => (TextKinds.Praise, p.Id, (string?)p.Message)));
        all.AddRange((await db.OneOnOneAgendaItems.AsNoTracking().Select(a => new { a.Id, a.Text, a.Note, a.SourceKind }).ToListAsync(ct))
            .Select(a => (TextKinds.Agenda, a.Id, AgendaText(a.Text, a.Note, a.SourceKind))));
        all.AddRange((await db.OneOnOnePrivateNotes.AsNoTracking().Select(n => new { n.Id, n.Text }).ToListAsync(ct))
            .Select(n => (TextKinds.PrivateNote, n.Id, (string?)n.Text)));
        return all.Where(source => !string.IsNullOrWhiteSpace(source.Item3))
            .Select(source => (source.Item1, source.Item2, Clip(source.Item3!.Trim())))
            .ToList();
    }

    /// <summary>A 1:1 topic's words: a starter topic's text is a key the client words, so only its note is the person's.</summary>
    public static string? AgendaText(string text, string? note, AgendaSourceKind? source)
    {
        var topic = source == AgendaSourceKind.Starter ? null : text;
        return string.IsNullOrWhiteSpace(note) ? topic : topic is null ? note : topic + "\n" + note;
    }

    private static string Clip(string text) => text.Length <= MaxChars ? text : text[..MaxChars];

    private static string Hash(string kind, string text)
        => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(kind + "\n" + text)))[..32];
}

/// <summary>
/// Indexes every tenant's text shortly after start and every few minutes after, so a question rarely waits on
/// embedding. A search also catches its own tenant up first, so what was just written is found.
/// </summary>
public sealed class TextIndexer(IServiceScopeFactory scopes, ITextEmbedder embedder, ILogger<TextIndexer> logger) : BackgroundService
{
    public static readonly TimeSpan Every = TimeSpan.FromMinutes(5);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Delay(TimeSpan.FromSeconds(20), stoppingToken);
        if (!embedder.IsAvailable) return;
        using var timer = new PeriodicTimer(Every);
        do
        {
            try { await IndexAllAsync(stoppingToken); }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                logger.LogWarning(exception, "Text indexing failed; it runs again in {Minutes} minutes", Every.TotalMinutes);
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    public async Task IndexAllAsync(CancellationToken cancellationToken)
    {
        List<Guid> tenants;
        await using (var discovery = scopes.CreateAsyncScope())
        {
            // Discovery reads tenant identifiers only; each tenant is then indexed through its own filtered context.
            tenants = await discovery.ServiceProvider.GetRequiredService<PerformanceDbContext>().Database.SqlQuery<Guid>($"""
                SELECT "TenantId" AS "Value" FROM performance."PerformanceCycles"
                UNION SELECT "TenantId" FROM performance."Praise"
                UNION SELECT "TenantId" FROM performance."Feedback"
                UNION SELECT "TenantId" FROM performance."OneOnOneSeries"
                """).ToListAsync(cancellationToken);
        }
        foreach (var tenantId in tenants)
        {
            await using var scope = scopes.CreateAsyncScope();
            scope.ServiceProvider.GetRequiredService<TenantContext>().SetTenant(tenantId);
            var embedded = await scope.ServiceProvider.GetRequiredService<TextIndex>().SyncAsync(cancellationToken);
            if (embedded > 0) logger.LogInformation("Indexed {Count} texts for tenant {TenantId}", embedded, tenantId);
        }
    }
}
