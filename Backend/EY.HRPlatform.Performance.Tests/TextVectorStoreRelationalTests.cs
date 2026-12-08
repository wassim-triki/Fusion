using EY.HRPlatform.TextSearch;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using Npgsql;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>B-147 build 2b: the pgvector store ranks within one tenant and the allowed ids only, and its migration rolls back.</summary>
public sealed class TextVectorStoreRelationalTests
{
    private static float[] Unit(params (int Index, float Value)[] parts)
    {
        var vector = new float[E5TextEmbedder.Dimensions];
        foreach (var (index, value) in parts) vector[index] = value;
        var norm = MathF.Sqrt(vector.Sum(x => x * x));
        return vector.Select(x => x / norm).ToArray();
    }

    [RelationalDatabaseFact]
    public async Task Vectors_rank_inside_the_tenant_and_the_allowed_ids_and_the_migration_rolls_back()
    {
        var baseConnection = Environment.GetEnvironmentVariable("FUSION_PERFORMANCE_RELATIONAL_TEST_CONNECTION")!;
        var databaseName = $"fusion_perf_{Guid.NewGuid():N}";
        var connection = new NpgsqlConnectionStringBuilder(baseConnection) { Database = databaseName, Pooling = false }.ConnectionString;
        var tenant = Guid.NewGuid();
        var other = Guid.NewGuid();
        try
        {
            await RelationalTemplate.CreateDatabaseAsync(baseConnection, databaseName);
            await using var db = RelationalTests.CreateDb(connection, tenant);
            var store = new PgTextVectorStore(db, new TextEmbeddingsTable("performance"));
            var (close, near, far, hidden, elsewhere) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
            await store.UpsertAsync(tenant, new("praise", close, "a"), Unit((0, 1)), default);
            await store.UpsertAsync(tenant, new("feedback", near, "b"), Unit((0, 1), (1, 0.5f)), default);
            await store.UpsertAsync(tenant, new("goal", far, "c"), Unit((2, 1)), default);
            await store.UpsertAsync(tenant, new("note", hidden, "d"), Unit((0, 1)), default);
            await store.UpsertAsync(other, new("praise", elsewhere, "e"), Unit((0, 1)), default);

            // Only allowed ids of this tenant are ranked, closest first; a far one falls under the minimum.
            var hits = await store.NearestAsync(tenant, Unit((0, 1)), [close, near, far, elsewhere], 0.5, 10, default);
            Assert.Equal([close, near], hits.Select(hit => hit.SourceId));
            Assert.Equal(1.0, hits[0].Similarity, 3);

            // A changed text replaces its row; deleting drops it; the other tenant's row is untouched by either.
            await store.UpsertAsync(tenant, new("praise", close, "a2"), Unit((2, 1)), default);
            await store.DeleteAsync(tenant, [near, elsewhere], default);
            Assert.Equal(["a2", "c", "d"], (await store.RowsAsync(tenant, default)).Select(row => row.Hash).Order());
            Assert.Equal(["e"], (await store.RowsAsync(other, default)).Select(row => row.Hash));

            var migrations = db.Database.GetMigrations().ToArray();
            var index = Array.FindIndex(migrations, m => m.EndsWith("_AddTextEmbeddings", StringComparison.Ordinal));
            await db.GetService<Microsoft.EntityFrameworkCore.Migrations.IMigrator>().MigrateAsync(migrations[index - 1]);
            Assert.Equal(0, await db.Database.SqlQueryRaw<int>("""
                SELECT count(*)::int AS "Value" FROM information_schema.tables WHERE table_schema='performance' AND table_name='TextEmbeddings'
                """).SingleAsync());
        }
        finally { await RelationalTests.DropDatabaseAsync(baseConnection, databaseName); }
    }
}
