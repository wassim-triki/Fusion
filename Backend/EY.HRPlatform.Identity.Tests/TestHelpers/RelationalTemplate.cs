using EY.HRPlatform.Identity.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace EY.HRPlatform.Identity.Tests.TestHelpers;

/// <summary>
/// Relational tests copy one database migrated once per run (CREATE DATABASE … TEMPLATE) instead of
/// migrating their own: a copy takes well under a second, a full migration several. Migration tests
/// that start from an older schema still create an empty database themselves.
/// </summary>
internal static class RelationalTemplate
{
    private const string Prefix = "fusion_identity_template_";
    private static readonly SemaphoreSlim Gate = new(1, 1);
    private static string? _template;

    /// <summary>Creates <paramref name="databaseName"/> with every migration applied.</summary>
    public static async Task CreateDatabaseAsync(string baseConnection, string databaseName)
    {
        var admin = new NpgsqlConnectionStringBuilder(baseConnection) { Database = "postgres", Pooling = false }.ConnectionString;
        await Gate.WaitAsync();
        try
        {
            _template ??= await CreateTemplateAsync(baseConnection, admin);
            await ExecuteAsync(admin, $"CREATE DATABASE \"{databaseName}\" TEMPLATE \"{_template}\"");
        }
        finally
        {
            Gate.Release();
        }
    }

    private static async Task<string> CreateTemplateAsync(string baseConnection, string admin)
    {
        await using (var connection = new NpgsqlConnection(admin))
        {
            await connection.OpenAsync();
            var stale = new List<string>();
            await using (var find = new NpgsqlCommand("SELECT datname FROM pg_database WHERE datname LIKE @prefix", connection))
            {
                find.Parameters.AddWithValue("prefix", Prefix + "%");
                await using var reader = await find.ExecuteReaderAsync();
                while (await reader.ReadAsync()) stale.Add(reader.GetString(0));
            }
            foreach (var name in stale)
            {
                await using var drop = new NpgsqlCommand($"DROP DATABASE IF EXISTS \"{name}\" WITH (FORCE)", connection);
                await drop.ExecuteNonQueryAsync();
            }
        }

        var template = $"{Prefix}{Guid.NewGuid():N}";
        await ExecuteAsync(admin, $"CREATE DATABASE \"{template}\"");
        var connectionString = new NpgsqlConnectionStringBuilder(baseConnection) { Database = template, Pooling = false }.ConnectionString;
        // The history table where the service keeps it, so a host that migrates at startup finds it up to date.
        var options = new DbContextOptionsBuilder<AppIdentityDbContext>()
            .UseNpgsql(connectionString, npgsql => npgsql.MigrationsHistoryTable("__EFMigrationsHistory", "identity"))
            .Options;
        await using (var db = new AppIdentityDbContext(options))
        {
            await db.Database.MigrateAsync();
        }
        return template;
    }

    private static async Task ExecuteAsync(string connectionString, string sql)
    {
        await using var connection = new NpgsqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }
}
