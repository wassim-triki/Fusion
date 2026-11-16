using System.Globalization;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Infrastructure.Search;

/// <summary>One indexed text: what it is, which record it came from, and the hash of the words it was made from.</summary>
public sealed record TextVectorRow(string Kind, Guid SourceId, string Hash);

public sealed record TextVectorHit(Guid SourceId, double Similarity);

/// <summary>Per-tenant vectors of Performance's free text. Every call names its tenant; nothing reads across tenants.</summary>
public interface ITextVectorStore
{
    Task<IReadOnlyList<TextVectorRow>> RowsAsync(Guid tenantId, CancellationToken cancellationToken);
    Task UpsertAsync(Guid tenantId, TextVectorRow row, float[] vector, CancellationToken cancellationToken);
    Task DeleteAsync(Guid tenantId, IReadOnlyCollection<Guid> sourceIds, CancellationToken cancellationToken);

    /// <summary>The closest of <paramref name="allowed"/> only: the caller passes what the asker may read, so nothing else is ranked.</summary>
    Task<IReadOnlyList<TextVectorHit>> NearestAsync(Guid tenantId, float[] query, IReadOnlyCollection<Guid> allowed, double minimum, int take,
        CancellationToken cancellationToken);
}

/// <summary>
/// pgvector in <c>performance."TextEmbeddings"</c> (migration <c>AddTextEmbeddings</c>). The vector column isn't an EF
/// property, so it's written and read here; vectors travel as pgvector's text form. An exact scan: the allowed set is
/// already narrowed by the asker's reach, and an approximate index would drop hits under that filter.
/// </summary>
public sealed class PgTextVectorStore(PerformanceDbContext db) : ITextVectorStore
{
    public async Task<IReadOnlyList<TextVectorRow>> RowsAsync(Guid tenantId, CancellationToken cancellationToken)
        => await db.Database.SqlQuery<TextVectorRow>($"""
            SELECT "Kind", "SourceId", "Hash" FROM performance."TextEmbeddings" WHERE "TenantId" = {tenantId}
            """).ToListAsync(cancellationToken);

    public async Task UpsertAsync(Guid tenantId, TextVectorRow row, float[] vector, CancellationToken cancellationToken)
    {
        var literal = Literal(vector);
        var now = DateTime.UtcNow;
        await db.Database.ExecuteSqlAsync($"""
            INSERT INTO performance."TextEmbeddings" ("TenantId", "SourceId", "Kind", "Hash", "Embedding", "IndexedAt")
            VALUES ({tenantId}, {row.SourceId}, {row.Kind}, {row.Hash}, {literal}::vector, {now})
            ON CONFLICT ("TenantId", "SourceId") DO UPDATE
            SET "Kind" = EXCLUDED."Kind", "Hash" = EXCLUDED."Hash", "Embedding" = EXCLUDED."Embedding", "IndexedAt" = EXCLUDED."IndexedAt"
            """, cancellationToken);
    }

    public async Task DeleteAsync(Guid tenantId, IReadOnlyCollection<Guid> sourceIds, CancellationToken cancellationToken)
    {
        if (sourceIds.Count == 0) return;
        var ids = sourceIds.ToArray();
        await db.Database.ExecuteSqlAsync($"""
            DELETE FROM performance."TextEmbeddings" WHERE "TenantId" = {tenantId} AND "SourceId" = ANY({ids})
            """, cancellationToken);
    }

    public async Task<IReadOnlyList<TextVectorHit>> NearestAsync(Guid tenantId, float[] query, IReadOnlyCollection<Guid> allowed, double minimum,
        int take, CancellationToken cancellationToken)
    {
        if (allowed.Count == 0) return [];
        var literal = Literal(query);
        var ids = allowed.ToArray();
        return await db.Database.SqlQuery<TextVectorHit>($"""
            SELECT hit."SourceId", hit."Similarity" FROM (
                SELECT "SourceId", 1 - ("Embedding" <=> {literal}::vector) AS "Similarity"
                FROM performance."TextEmbeddings"
                WHERE "TenantId" = {tenantId} AND "SourceId" = ANY({ids})) hit
            WHERE hit."Similarity" >= {minimum}
            ORDER BY hit."Similarity" DESC LIMIT {take}
            """).ToListAsync(cancellationToken);
    }

    private static string Literal(float[] vector)
        => "[" + string.Join(",", vector.Select(value => value.ToString("R", CultureInfo.InvariantCulture))) + "]";
}
