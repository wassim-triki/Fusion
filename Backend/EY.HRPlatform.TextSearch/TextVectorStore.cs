using System.Globalization;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.TextSearch;

/// <summary>One indexed text: what it is, which record it came from, and the hash of the words it was made from.</summary>
public sealed record TextVectorRow(string Kind, Guid SourceId, string Hash);

public sealed record TextVectorHit(Guid SourceId, double Similarity);

/// <summary>One module's vectors of its own free text, per tenant. Every call names its tenant; nothing reads across tenants.</summary>
public interface ITextVectorStore
{
    Task<IReadOnlyList<TextVectorRow>> RowsAsync(Guid tenantId, CancellationToken cancellationToken);
    Task UpsertAsync(Guid tenantId, TextVectorRow row, float[] vector, CancellationToken cancellationToken);
    Task DeleteAsync(Guid tenantId, IReadOnlyCollection<Guid> sourceIds, CancellationToken cancellationToken);

    /// <summary>The closest of <paramref name="allowed"/> only: the caller passes what the asker may read, so nothing else is ranked.</summary>
    Task<IReadOnlyList<TextVectorHit>> NearestAsync(Guid tenantId, float[] query, IReadOnlyCollection<Guid> allowed, double minimum, int take,
        CancellationToken cancellationToken);

    /// <summary>The companies that have an index here: the ones whose first search started one.</summary>
    Task<IReadOnlyList<Guid>> TenantsAsync(CancellationToken cancellationToken);
}

/// <summary>Where a module keeps its vectors: <c>{schema}."TextEmbeddings"</c> in its own database (<see cref="TextEmbeddingsTable"/>).</summary>
public sealed partial class TextEmbeddingsTable
{
    public TextEmbeddingsTable(string schema)
    {
        if (!Identifier().IsMatch(schema)) throw new ArgumentException("A schema is a lowercase identifier.", nameof(schema));
        Schema = schema;
    }

    public string Schema { get; }
    public string Name => $"{Schema}.\"TextEmbeddings\"";

    [GeneratedRegex("^[a-z][a-z0-9_]{0,62}$")]
    private static partial Regex Identifier();

    /// <summary>The table, and pgvector when the database doesn't have it yet; the model has 384 dimensions.</summary>
    public string CreateSql() => $"""
        CREATE EXTENSION IF NOT EXISTS vector;
        CREATE TABLE {Name} (
            "TenantId" uuid NOT NULL,
            "SourceId" uuid NOT NULL,
            "Kind" character varying(16) NOT NULL,
            "Hash" character varying(32) NOT NULL,
            "Embedding" vector({E5TextEmbedder.Dimensions}) NOT NULL,
            "IndexedAt" timestamp with time zone NOT NULL,
            CONSTRAINT "PK_TextEmbeddings" PRIMARY KEY ("TenantId", "SourceId"));
        """;

    public string DropSql() => $"DROP TABLE {Name};";
}

/// <summary>
/// pgvector in the module's own schema. The vector column isn't an EF property, so it's written and read here; vectors
/// travel as pgvector's text form, every value as a parameter, the table name from the module's own constant. An exact
/// scan: the allowed set is already narrowed by the asker's reach, and an approximate index would drop hits under that
/// filter (B-501).
/// </summary>
public sealed class PgTextVectorStore(DbContext db, TextEmbeddingsTable table) : ITextVectorStore
{
    public async Task<IReadOnlyList<TextVectorRow>> RowsAsync(Guid tenantId, CancellationToken cancellationToken)
        => await db.Database.SqlQueryRaw<TextVectorRow>(
            $$"""SELECT "Kind", "SourceId", "Hash" FROM {{table.Name}} WHERE "TenantId" = {0}""", tenantId).ToListAsync(cancellationToken);

    public async Task UpsertAsync(Guid tenantId, TextVectorRow row, float[] vector, CancellationToken cancellationToken)
        => await db.Database.ExecuteSqlRawAsync($$"""
            INSERT INTO {{table.Name}} ("TenantId", "SourceId", "Kind", "Hash", "Embedding", "IndexedAt")
            VALUES ({0}, {1}, {2}, {3}, {4}::vector, {5})
            ON CONFLICT ("TenantId", "SourceId") DO UPDATE
            SET "Kind" = EXCLUDED."Kind", "Hash" = EXCLUDED."Hash", "Embedding" = EXCLUDED."Embedding", "IndexedAt" = EXCLUDED."IndexedAt"
            """, [tenantId, row.SourceId, row.Kind, row.Hash, Literal(vector), DateTime.UtcNow], cancellationToken);

    public async Task DeleteAsync(Guid tenantId, IReadOnlyCollection<Guid> sourceIds, CancellationToken cancellationToken)
    {
        if (sourceIds.Count == 0) return;
        await db.Database.ExecuteSqlRawAsync($$"""DELETE FROM {{table.Name}} WHERE "TenantId" = {0} AND "SourceId" = ANY({1})""",
            [tenantId, sourceIds.ToArray()], cancellationToken);
    }

    public async Task<IReadOnlyList<TextVectorHit>> NearestAsync(Guid tenantId, float[] query, IReadOnlyCollection<Guid> allowed, double minimum,
        int take, CancellationToken cancellationToken)
    {
        if (allowed.Count == 0) return [];
        return await db.Database.SqlQueryRaw<TextVectorHit>($$"""
            SELECT hit."SourceId", hit."Similarity" FROM (
                SELECT "SourceId", 1 - ("Embedding" <=> {1}::vector) AS "Similarity"
                FROM {{table.Name}}
                WHERE "TenantId" = {0} AND "SourceId" = ANY({2})) hit
            WHERE hit."Similarity" >= {3}
            ORDER BY hit."Similarity" DESC LIMIT {4}
            """, tenantId, Literal(query), allowed.ToArray(), minimum, take).ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Guid>> TenantsAsync(CancellationToken cancellationToken)
        => await db.Database.SqlQueryRaw<Guid>($$"""SELECT DISTINCT "TenantId" AS "Value" FROM {{table.Name}}""").ToListAsync(cancellationToken);

    private static string Literal(float[] vector)
        => "[" + string.Join(",", vector.Select(value => value.ToString("R", CultureInfo.InvariantCulture))) + "]";
}
