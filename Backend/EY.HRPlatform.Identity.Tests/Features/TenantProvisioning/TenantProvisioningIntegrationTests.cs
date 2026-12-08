using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Features.Eligibility;
using EY.HRPlatform.Identity.Features.TenantProvisioning;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using EY.HRPlatform.Identity.Tests.TestHelpers;

namespace EY.HRPlatform.Identity.Tests.Features.TenantProvisioning;

/// <summary>
/// Provisioning and recovery against real PostgreSQL. These need a real database
/// because the guarantees under test are transactional atomicity, unique-key
/// convergence, and filtered partial indexes — none of which the in-memory
/// provider models.
///
/// Point <c>ConnectionStrings__IdentityDb</c> (or <c>FUSION_TEST_PG</c>) at a
/// server the suite may create scratch databases on; without one these skip
/// rather than pass vacuously.
/// </summary>
public sealed class TenantProvisioningIntegrationTests : IAsyncLifetime
{
    private static readonly Guid Actor = new("cccccccc-0000-0000-0000-00000000000c");

    private string? _adminConnectionString;
    private readonly List<string> _scratchDatabases = [];

    private bool Available => _adminConnectionString is not null;

    public Task InitializeAsync()
    {
        var configured = Environment.GetEnvironmentVariable("FUSION_TEST_PG")
            ?? Environment.GetEnvironmentVariable("ConnectionStrings__IdentityDb");

        if (!string.IsNullOrWhiteSpace(configured))
        {
            _adminConnectionString = configured;
        }

        return Task.CompletedTask;
    }

    public async Task DisposeAsync()
    {
        if (!Available) return;
        foreach (var database in _scratchDatabases)
        {
            await DropDatabaseAsync(database);
        }
    }

    private static ProvisionTenantRequest Request(string key = "key-1", string name = "Atlas Group") => new()
    {
        Name = name,
        Locale = "en-US",
        TimeZone = "Europe/Paris",
        Industry = "Technology & Software",
        Modules = [TenantModule.Performance],
        AdministratorEmail = "admin@atlas.example",
        IdempotencyKey = key,
    };

    // ── Provisioning transaction ─────────────────────────

    [SkippableFact]
    public async Task Successful_provisioning_creates_every_record_in_one_transaction()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        await using var db = await CreateAsync();
        var service = CreateService(db, out var delivery);

        var result = await service.ProvisionAsync(Request(), Actor);

        Assert.True(result.IsSuccess);
        var tenantId = result.Value.TenantId;

        var tenant = await db.Tenants.IgnoreQueryFilters().SingleAsync(t => t.Id == tenantId);
        Assert.Equal("Atlas Group", tenant.Name);
        Assert.Equal("Europe/Paris", tenant.TimeZone);
        Assert.Equal("Technology & Software", tenant.Industry);
        // The tenant is not Active until its administrator activates it.
        Assert.Equal(TenantAdministratorActivationStatus.AwaitingAdministratorActivation,
            tenant.AdministratorActivationStatus);

        var modules = await db.TenantModuleEntitlements.IgnoreQueryFilters()
            .Where(e => e.TenantId == tenantId).Select(e => e.Module).ToListAsync();
        Assert.Contains(TenantModule.CoreHR, modules);
        Assert.Contains(TenantModule.Performance, modules);

        var invitation = await db.InviteTokens.IgnoreQueryFilters()
            .SingleAsync(i => i.TenantId == tenantId);
        Assert.Equal(InvitationPurpose.OrganizationBootstrap, invitation.Purpose);
        Assert.Equal(InvitationState.Pending, invitation.State);
        // Hash-only: no reusable secret is stored anywhere on the row.
        Assert.Null(invitation.Token);
        Assert.NotNull(invitation.CredentialDigest);
        Assert.NotNull(invitation.CredentialSelector);

        Assert.Single(await db.TenantProvisioningReceipts
            .Where(r => r.TenantId == tenantId).ToListAsync());
        Assert.Contains(await db.TenantBootstrapAuditEvents.IgnoreQueryFilters()
            .Where(a => a.TenantId == tenantId).ToListAsync(),
            a => a.EventType == TenantBootstrapAuditEventType.TenantProvisioned);

        // Delivery is post-commit, so exactly one attempt was requested.
        Assert.Equal(1, delivery.Calls);
    }

    [SkippableFact]
    public async Task Validation_failure_creates_nothing()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        await using var db = await CreateAsync();
        var service = CreateService(db, out var delivery);

        var result = await service.ProvisionAsync(
            Request() with { AdministratorEmail = "not-an-email" }, Actor);

        Assert.True(result.IsFailure);
        Assert.Empty(await db.Tenants.IgnoreQueryFilters().ToListAsync());
        Assert.Empty(await db.InviteTokens.IgnoreQueryFilters().ToListAsync());
        Assert.Empty(await db.TenantProvisioningReceipts.ToListAsync());
        Assert.Equal(0, delivery.Calls);
    }

    // ── Idempotency ──────────────────────────────────────

    [SkippableFact]
    public async Task Identical_retry_returns_the_stored_result_without_redelivering()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        await using var db = await CreateAsync();
        var service = CreateService(db, out var delivery);

        var first = await service.ProvisionAsync(Request(), Actor);
        var second = await service.ProvisionAsync(Request(), Actor);

        Assert.True(second.IsSuccess);
        Assert.Equal(first.Value.TenantId, second.Value.TenantId);
        Assert.Equal(first.Value.BootstrapInvitationId, second.Value.BootstrapInvitationId);

        Assert.Single(await db.Tenants.IgnoreQueryFilters().ToListAsync());
        // The retry must not send a second email.
        Assert.Equal(1, delivery.Calls);
    }

    [SkippableFact]
    public async Task Key_reuse_with_different_input_conflicts_and_preserves_the_original()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        await using var db = await CreateAsync();
        var service = CreateService(db, out _);

        var first = await service.ProvisionAsync(Request(), Actor);
        var conflicting = await service.ProvisionAsync(
            Request() with { Name = "Different Group" }, Actor);

        Assert.True(conflicting.IsFailure);
        Assert.Equal("provisioning.idempotency_conflict", conflicting.Error.Code);

        var tenant = Assert.Single(await db.Tenants.IgnoreQueryFilters().ToListAsync());
        Assert.Equal(first.Value.TenantId, tenant.Id);
        Assert.Equal("Atlas Group", tenant.Name);
    }

    [SkippableFact]
    public async Task Concurrent_identical_requests_converge_on_one_tenant()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var database = await NewDatabaseAsync();

        // Separate contexts model genuinely concurrent callers.
        await using var dbA = await OpenAsync(database);
        await using var dbB = await OpenAsync(database);
        var serviceA = CreateService(dbA, out _);
        var serviceB = CreateService(dbB, out _);

        var results = await Task.WhenAll(
            serviceA.ProvisionAsync(Request(), Actor),
            serviceB.ProvisionAsync(Request(), Actor));

        Assert.All(results, r => Assert.True(r.IsSuccess));
        Assert.Equal(results[0].Value.TenantId, results[1].Value.TenantId);

        await using var verify = await OpenAsync(database);
        Assert.Single(await verify.TenantProvisioningReceipts.ToListAsync());
        Assert.Single(await verify.InviteTokens.IgnoreQueryFilters().ToListAsync());
    }

    // ── Delivery ─────────────────────────────────────────

    // ── Recovery ─────────────────────────────────────────

    [SkippableFact]
    public async Task Resend_rotates_the_credential_and_keeps_email_and_expiry()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        await using var db = await CreateAsync();
        var (tenantId, invitationId) = await ProvisionAsync(db);

        var before = await db.InviteTokens.IgnoreQueryFilters().AsNoTracking()
            .SingleAsync(i => i.Id == invitationId);

        var recovery = CreateRecovery(db, out _);
        var result = await recovery.ResendAsync(tenantId, invitationId, Actor);
        Assert.True(result.IsSuccess);

        var after = await db.InviteTokens.IgnoreQueryFilters().AsNoTracking()
            .SingleAsync(i => i.Id == invitationId);

        Assert.Equal(before.Email, after.Email);
        Assert.Equal(before.ExpiresAt, after.ExpiresAt);
        // The old link must stop working, which requires a new digest.
        Assert.NotEqual(before.CredentialDigest, after.CredentialDigest);
        Assert.NotEqual(before.CredentialSelector, after.CredentialSelector);
        Assert.Equal(InvitationState.Pending, after.State);
    }

    [SkippableFact]
    public async Task Revoke_makes_the_invitation_unusable()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        await using var db = await CreateAsync();
        var (tenantId, invitationId) = await ProvisionAsync(db);
        var recovery = CreateRecovery(db, out _);

        Assert.True((await recovery.RevokeAsync(tenantId, invitationId, Actor)).IsSuccess);

        var invitation = await db.InviteTokens.IgnoreQueryFilters().AsNoTracking()
            .SingleAsync(i => i.Id == invitationId);
        Assert.Equal(InvitationState.Revoked, invitation.State);
        Assert.False(invitation.IsValid);
    }

    [SkippableFact]
    public async Task Replace_supersedes_the_original_and_creates_one_new_pending_invitation()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        await using var db = await CreateAsync();
        var (tenantId, invitationId) = await ProvisionAsync(db);
        var recovery = CreateRecovery(db, out _);

        var result = await recovery.ReplaceAsync(tenantId, invitationId, "replacement@atlas.example", Actor);
        Assert.True(result.IsSuccess);

        var original = await db.InviteTokens.IgnoreQueryFilters().AsNoTracking()
            .SingleAsync(i => i.Id == invitationId);
        var replacement = await db.InviteTokens.IgnoreQueryFilters().AsNoTracking()
            .SingleAsync(i => i.Id == result.Value);

        Assert.Equal(InvitationState.Superseded, original.State);
        Assert.Equal(replacement.Id, original.ReplacedByInvitationId);
        Assert.Equal(invitationId, replacement.PredecessorInvitationId);
        Assert.Equal("replacement@atlas.example", replacement.Email);
        Assert.Equal(InvitationState.Pending, replacement.State);
    }

    // ── Tenants overview ─────────────────────────────────

    [SkippableFact]
    public async Task Overview_lists_tenants_with_the_facts_needed_to_decide()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        await using var db = await CreateAsync();
        var provisioned = await CreateService(db, out _).ProvisionAsync(Request(), Actor);

        var result = await new TenantOverviewProjection(db).GetAsync(new TenantOverviewQuery());

        var row = Assert.Single(result.Rows);
        Assert.Equal(provisioned.Value.TenantId, row.TenantId);
        Assert.Equal("Atlas Group", row.Name);
        Assert.Equal("AwaitingAdministratorActivation", row.AdministratorActivationStatus);
        Assert.Equal("admin@atlas.example", row.InitialAdministratorEmail);
        Assert.Equal("Pending", row.InvitationState);
        Assert.Contains("CoreHR", row.Modules);
        Assert.Contains("Performance", row.Modules);

        // Invitation validity and delivery outcome are reported as two separate
        // facts, because a valid invitation whose message bounced is a real and
        // distinct condition.
        Assert.Equal("Sent", row.LastDeliveryOutcome);

        // Delivery succeeded, so this tenant is awaiting its recipient.
        Assert.False(row.NeedsAttention);
        Assert.Equal(1, result.TotalCount);
    }

    private static TenantOverviewQuery Query(TenantOverviewFilter filter) =>
        new() { Filter = filter, PageSize = 0 };

    // ── Recent tenant activity ───────────────────────────

    private static TenantOverviewQuery Search(string term) =>
        new() { Search = term, PageSize = 0 };

    // ── Tenant isolation ─────────────────────────────────

    [SkippableFact]
    public async Task Recovery_denies_an_invitation_belonging_to_another_tenant()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        await using var db = await CreateAsync();
        var service = CreateService(db, out _);

        var first = await service.ProvisionAsync(Request("key-a", "Tenant A"), Actor);
        var second = await service.ProvisionAsync(
            Request("key-b", "Tenant B") with { AdministratorEmail = "b@atlas.example" }, Actor);

        // Substituting another tenant's identifier must not act on the invitation.
        var crossTenant = await CreateRecovery(db, out _)
            .RevokeAsync(first.Value.TenantId, second.Value.BootstrapInvitationId, Actor);

        Assert.True(crossTenant.IsFailure);
        Assert.Equal("bootstrap.invitation_not_found", crossTenant.Error.Code);

        var untouched = await db.InviteTokens.IgnoreQueryFilters().AsNoTracking()
            .SingleAsync(i => i.Id == second.Value.BootstrapInvitationId);
        Assert.Equal(InvitationState.Pending, untouched.State);
    }

    // ── Tenant detail projection ─────────────────────────

    [SkippableFact]
    public async Task Tenant_detail_reports_state_actions_and_no_credential_material()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        await using var db = await CreateAsync();
        var (tenantId, invitationId) = await ProvisionAsync(db);

        var detail = await new TenantDetailProjection(db).GetAsync(tenantId);

        Assert.NotNull(detail);
        Assert.Equal("AwaitingAdministratorActivation", detail!.AdministratorActivationStatus);
        Assert.Contains("CoreHR", detail.Modules);
        Assert.Equal(invitationId, detail.BootstrapInvitation!.InvitationId);
        Assert.Equal("Pending", detail.BootstrapInvitation.State);
        Assert.Equal(["resend", "revoke", "replace"], detail.BootstrapInvitation.AllowedActions);
        Assert.NotNull(detail.BootstrapInvitation.LastDelivery);
        Assert.Contains(detail.History, entry => entry.EventType == "TenantProvisioned");

        // The projection must never carry anything that could activate a tenant.
        var serialized = System.Text.Json.JsonSerializer.Serialize(detail);
        Assert.DoesNotContain("credential", serialized, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("digest", serialized, StringComparison.OrdinalIgnoreCase);
    }

    // ── Archival ─────────────────────────────────────────

    [SkippableFact]
    public async Task Archiving_ends_access_and_takes_the_tenant_out_of_the_list()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        await using var db = await CreateAsync();
        var (tenantId, _) = await ProvisionAsync(db);

        var result = await new TenantLifecycleService(db).ArchiveAsync(tenantId, Actor);

        Assert.True(result.IsSuccess);
        db.ChangeTracker.Clear();
        var tenant = await db.Tenants.IgnoreQueryFilters().AsNoTracking().SingleAsync(t => t.Id == tenantId);
        Assert.True(tenant.IsArchived);
        Assert.False(tenant.IsActive);

        var overview = await new TenantOverviewProjection(db).GetAsync(new TenantOverviewQuery());
        Assert.Empty(overview.Rows);
        Assert.Equal(0, overview.Counts.All);

        // The record stays reachable, says what happened, and offers nothing.
        var detail = await new TenantDetailProjection(db).GetAsync(tenantId);
        Assert.True(detail!.IsArchived);
        Assert.False(detail.IsActive);
        Assert.Empty(detail.BootstrapInvitation!.AllowedActions);
        Assert.Equal("TenantArchived", detail.History[0].EventType);
    }

    [SkippableFact]
    public async Task An_archived_tenant_refuses_every_access_decision()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        await using var db = await CreateAsync();
        var (tenantId, _) = await ProvisionAsync(db);
        var eligibility = new EligibilityDecisionService(db);
        var request = new EligibilityEvaluationRequest(
            tenantId, Guid.NewGuid(), "core.employee.read", "read", null, null, null, false);

        // Live tenant: the decision gets past the tenant to the (unknown) account.
        Assert.Equal(EligibilityDenialReason.AccountInactive, (await eligibility.EvaluateAsync(request)).DenialReason);

        Assert.True((await new TenantLifecycleService(db).ArchiveAsync(tenantId, Actor)).IsSuccess);
        db.ChangeTracker.Clear();

        Assert.Equal(EligibilityDenialReason.TenantInactive, (await eligibility.EvaluateAsync(request)).DenialReason);
    }

    // ── plumbing ─────────────────────────────────────────

    private async Task<(Guid TenantId, Guid InvitationId)> ProvisionAsync(AppIdentityDbContext db)
    {
        var result = await CreateService(db, out _).ProvisionAsync(Request(), Actor);
        Assert.True(result.IsSuccess);
        db.ChangeTracker.Clear();
        return (result.Value.TenantId, result.Value.BootstrapInvitationId);
    }

    private static ITenantProvisioningService CreateService(
        AppIdentityDbContext db, out RecordingDelivery delivery)
    {
        delivery = new RecordingDelivery(db);
        return new TenantProvisioningService(db, delivery);
    }

    private static IBootstrapInvitationRecoveryService CreateRecovery(
        AppIdentityDbContext db, out RecordingDelivery delivery)
    {
        delivery = new RecordingDelivery(db);
        return new BootstrapInvitationRecoveryService(db, delivery);
    }

    /// <summary>Records a Sent attempt, standing in for a working sender.</summary>
    private sealed class RecordingDelivery(AppIdentityDbContext db) : IBootstrapInvitationDelivery
    {
        public int Calls { get; private set; }

        public async Task DeliverAsync(
            Guid invitationId, string email, BootstrapCredential credential,
            Guid initiatedByAccountId, CancellationToken cancellationToken = default)
        {
            Calls++;
            db.InvitationDeliveryAttempts.Add(
                Identity.Domain.Entities.InvitationDeliveryAttempt.Sent(invitationId, initiatedByAccountId));
            await db.SaveChangesAsync(cancellationToken);
        }
    }

    /// <summary>Records a Failed attempt with a bounded, sanitized code.</summary>
    private sealed class FailingDelivery(AppIdentityDbContext db) : IBootstrapInvitationDelivery
    {
        public async Task DeliverAsync(
            Guid invitationId, string email, BootstrapCredential credential,
            Guid initiatedByAccountId, CancellationToken cancellationToken = default)
        {
            db.InvitationDeliveryAttempts.Add(
                Identity.Domain.Entities.InvitationDeliveryAttempt.Failed(
                    invitationId, "delivery_error", initiatedByAccountId));
            await db.SaveChangesAsync(cancellationToken);
        }
    }

    private async Task<AppIdentityDbContext> CreateAsync()
        => await OpenAsync(await NewDatabaseAsync());

    private async Task<string> NewDatabaseAsync()
    {
        var name = $"fusion_provisioning_test_{Guid.NewGuid():N}";
        await RelationalTemplate.CreateDatabaseAsync(AdminConnectionString(), name);
        _scratchDatabases.Add(name);
        return name;
    }

    private async Task<AppIdentityDbContext> OpenAsync(string database, bool migrated = true)
    {
        var builder = new NpgsqlConnectionStringBuilder(_adminConnectionString) { Database = database };
        var options = new DbContextOptionsBuilder<AppIdentityDbContext>()
            .UseNpgsql(builder.ConnectionString)
            .Options;
        var context = new AppIdentityDbContext(options);
        await Task.CompletedTask;
        return context;
    }

    private async Task DropDatabaseAsync(string database)
    {
        NpgsqlConnection.ClearAllPools();
        await using var connection = new NpgsqlConnection(AdminConnectionString());
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = $"DROP DATABASE IF EXISTS \"{database}\" WITH (FORCE);";
        await command.ExecuteNonQueryAsync();
    }

    private string AdminConnectionString()
        => new NpgsqlConnectionStringBuilder(_adminConnectionString) { Database = "postgres" }.ConnectionString;
}
