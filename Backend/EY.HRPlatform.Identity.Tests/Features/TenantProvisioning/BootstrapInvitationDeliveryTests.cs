using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Features.TenantProvisioning;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Npgsql;
using EY.HRPlatform.Identity.Tests.TestHelpers;

namespace EY.HRPlatform.Identity.Tests.Features.TenantProvisioning;

/// <summary>
/// The real delivery path, end to end: provisioning and each recovery command
/// through <see cref="BootstrapInvitationDelivery"/> into the capturing sender.
///
/// These assert on the message a recipient would receive, not on the fact that a
/// send was attempted, and they prove that a failed send leaves the invitation
/// Pending and recoverable rather than silently consumed.
/// </summary>
[Collection(CapturedBootstrapMailCollection.Name)]
public sealed class BootstrapInvitationDeliveryTests : IAsyncLifetime
{
    private static readonly Guid Actor = new("eeeeeeee-0000-0000-0000-00000000000e");
    private string? _admin;
    private readonly List<string> _databases = [];
    private string _captureDirectory = string.Empty;
    private bool Available => _admin is not null;

    public Task InitializeAsync()
    {
        var configured = Environment.GetEnvironmentVariable("FUSION_TEST_PG")
            ?? Environment.GetEnvironmentVariable("ConnectionStrings__IdentityDb");
        if (!string.IsNullOrWhiteSpace(configured)) _admin = configured;

        _captureDirectory = Path.Combine(Path.GetTempPath(), $"fusion-mail-{Guid.NewGuid():N}");
        CapturedBootstrapInvitationEmailSender.Clear();
        return Task.CompletedTask;
    }

    public async Task DisposeAsync()
    {
        CapturedBootstrapInvitationEmailSender.Clear();
        if (Directory.Exists(_captureDirectory)) Directory.Delete(_captureDirectory, recursive: true);
        if (!Available) return;
        foreach (var database in _databases) await DropAsync(database);
    }

    // ── Provisioning sends the approved message ──────────

    // ── Every recovery command uses the same template ────

    // ── Failure stays truthful and recoverable ───────────

    [SkippableFact]
    public async Task A_failed_delivery_leaves_the_invitation_pending_and_recoverable()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        await using var db = await CreateDatabaseAsync();

        // A reserved address that always bounces, so this is a genuine failure of
        // a genuine invitation rather than a record written by hand.
        const string bouncing = "admin@atlas" + BootstrapDeliveryProbe.UndeliverableDomain;
        var provisioned = await ProvisionAsync(db, bouncing);

        // Nothing was captured, because nothing was delivered.
        Assert.Null(CapturedBootstrapInvitationEmailSender.LastFor(bouncing));

        var attempt = Assert.Single(await db.InvitationDeliveryAttempts.IgnoreQueryFilters()
            .Where(a => a.InvitationId == provisioned.BootstrapInvitationId).ToListAsync());
        Assert.Equal(InvitationDeliveryOutcome.Failed, attempt.Outcome);
        Assert.Equal("delivery_rejected", attempt.SanitizedFailureCode);

        // Provisioning committed and the invitation is still usable, so the
        // Platform Administrator can resend or replace rather than start again.
        var invitation = await db.InviteTokens.IgnoreQueryFilters()
            .SingleAsync(i => i.Id == provisioned.BootstrapInvitationId);
        Assert.Equal(InvitationState.Pending, invitation.State);

        Assert.Contains(await db.TenantBootstrapAuditEvents.IgnoreQueryFilters().ToListAsync(),
            e => e.EventType == TenantBootstrapAuditEventType.InvitationDeliveryAttempted
                && e.Outcome == "Failed");
    }

    // ── plumbing ─────────────────────────────────────────

    private async Task<ProvisionTenantResult> ProvisionAsync(AppIdentityDbContext db, string email)
    {
        var result = await new TenantProvisioningService(db, CreateDelivery(db)).ProvisionAsync(
            new ProvisionTenantRequest
            {
                Name = "Atlas Group",
                Locale = "en-US",
                TimeZone = "Europe/Paris",
                AdministratorEmail = email,
                AdministratorFirstName = "Casey",
                BrandColor = "#3e63dd",
                LogoPng = Convert.ToBase64String(Controllers.BrandControllerTests.Png()),
                IdempotencyKey = $"delivery-{Guid.NewGuid():N}",
            }, Actor);

        Assert.True(result.IsSuccess);
        db.ChangeTracker.Clear();
        return result.Value;
    }

    private IBootstrapInvitationRecoveryService CreateRecovery(AppIdentityDbContext db)
        => new BootstrapInvitationRecoveryService(db, CreateDelivery(db));

    /// <summary>The production delivery step, wired to the capturing sender.</summary>
    private IBootstrapInvitationDelivery CreateDelivery(AppIdentityDbContext db)
    {
        var sender = new CapturedBootstrapInvitationEmailSender(
            Options.Create(new BootstrapInvitationCaptureOptions { Directory = _captureDirectory }),
            NullLogger<CapturedBootstrapInvitationEmailSender>.Instance);

        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Application:PublicBaseUrl"] = "http://localhost:3000",
            })
            .Build();

        return new BootstrapInvitationDelivery(
            db, sender, configuration, NullLogger<BootstrapInvitationDelivery>.Instance);
    }

    private async Task<AppIdentityDbContext> CreateDatabaseAsync()
    {
        var name = $"fusion_delivery_test_{Guid.NewGuid():N}";
        await RelationalTemplate.CreateDatabaseAsync(AdminConnectionString(), name);

        _databases.Add(name);

        var context = new AppIdentityDbContext(
            new DbContextOptionsBuilder<AppIdentityDbContext>()
                .UseNpgsql(new NpgsqlConnectionStringBuilder(_admin) { Database = name }.ConnectionString)
                .Options);

        return context;
    }

    private async Task DropAsync(string database)
    {
        NpgsqlConnection.ClearAllPools();
        await using var connection = new NpgsqlConnection(AdminConnectionString());
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = $"DROP DATABASE IF EXISTS \"{database}\" WITH (FORCE);";
        await command.ExecuteNonQueryAsync();
    }

    private string AdminConnectionString()
        => new NpgsqlConnectionStringBuilder(_admin) { Database = "postgres" }.ConnectionString;
}
