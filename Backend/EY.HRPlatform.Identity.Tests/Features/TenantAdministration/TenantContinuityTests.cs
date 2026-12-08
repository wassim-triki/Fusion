using EY.HRPlatform.Identity.Features.Notifications;
using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Features.AccessProfiles;
using EY.HRPlatform.Identity.Features.TenantAdministration;
using EY.HRPlatform.Identity.Features.TenantProvisioning;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using EY.HRPlatform.Identity.Tests.TestHelpers;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Tests.Features.TenantAdministration;

/// <summary>
/// The final-usable-administrator invariant and the administrator lifecycle,
/// against real PostgreSQL.
/// <para>
/// The rule this protects is a write-skew problem: two commands can each read two
/// usable administrators, each remove a different one, and both commit correctly
/// on their own rows — leaving zero. No in-memory test can observe that, because
/// the failure only exists when two transactions genuinely overlap.
/// </para>
/// </summary>
public sealed class TenantContinuityTests : IAsyncLifetime
{
    private readonly RelationalTestDatabase _databases = new();
    private bool Available => _databases.Available;

    public Task InitializeAsync() => Task.CompletedTask;

    public Task DisposeAsync() => _databases.DisposeAsync().AsTask();

    // ── The invariant ────────────────────────────────────

    [SkippableFact]
    public async Task Removing_the_only_usable_administrators_authority_is_refused()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var world = await ArrangeAsync();

        var result = await Lifecycle(world.Db).RevokeAuthorityAsync(
            new AdministratorCommand(world.TenantId, world.FirstMembershipId, world.FirstAccountId));

        Assert.Equal(ContinuityFailure.TooFewAdministrators, result.Failure);

        world.Db.ChangeTracker.Clear();
        Assert.Equal(1, await UsableTenantAdministrator.CountAsync(world.Db, world.TenantId));
    }

    [SkippableFact]
    public async Task Self_removal_by_the_only_administrator_is_refused()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var world = await ArrangeAsync();

        // Self-removal is the same command path with the actor as target, so it
        // cannot be a way around the rule.
        var result = await Lifecycle(world.Db).RevokeAuthorityAsync(
            new AdministratorCommand(world.TenantId, world.FirstMembershipId, world.FirstAccountId));

        Assert.Equal(ContinuityFailure.TooFewAdministrators, result.Failure);
    }

    [SkippableFact]
    public async Task Two_concurrent_removals_cannot_both_commit()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var world = await ArrangeAsync(administrators: 2);

        var second = _databases.Connect(world.Db);

        // Each command reads two usable administrators and removes a different
        // one. Their rows are disjoint, so row versioning cannot see the conflict;
        // only the per-tenant serialization can keep the company at one.
        var outcomes = await Task.WhenAll(
            ObserveAsync(() => Lifecycle(world.Db).RevokeAuthorityAsync(
                new AdministratorCommand(world.TenantId, world.FirstMembershipId, world.FirstAccountId))),
            ObserveAsync(() => Lifecycle(second).RevokeAuthorityAsync(
                new AdministratorCommand(world.TenantId, world.SecondMembershipId!.Value, world.FirstAccountId))));

        Assert.Single(outcomes, outcome => outcome.Succeeded);

        // The loser must be refused with the typed reason, not by throwing. An
        // implementation that surfaced a database conflict here would leave the
        // API returning 500 where the experience needs a specific, recoverable
        // message — so accepting an exception would let this test pass against
        // exactly the behaviour it exists to prevent.
        var loser = outcomes.Single(outcome => !outcome.Succeeded);
        Assert.Null(loser.Exception);
        Assert.Equal(ContinuityFailure.TooFewAdministrators, loser.Failure);

        world.Db.ChangeTracker.Clear();
        Assert.Equal(1, await UsableTenantAdministrator.CountAsync(world.Db, world.TenantId));
    }

    // ── Lifecycle ────────────────────────────────────────

    [SkippableFact]
    public async Task Grant_revoke_and_re_grant_read_back_as_a_sequence()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var world = await ArrangeAsync(administrators: 3);
        var membershipId = world.SecondMembershipId!.Value;
        var lifecycle = Lifecycle(world.Db);

        await lifecycle.RevokeAuthorityAsync(
            new AdministratorCommand(world.TenantId, membershipId, world.FirstAccountId));
        await lifecycle.GrantAuthorityAsync(
            new AdministratorCommand(world.TenantId, membershipId, world.FirstAccountId));

        world.Db.ChangeTracker.Clear();
        var history = await world.Db.TenantAdministratorAssignments.IgnoreQueryFilters()
            .Where(item => item.TenantMembershipId == membershipId)
            .OrderBy(item => item.GrantedAt)
            .ToListAsync();

        // Revocation preserves the row, so the full sequence is queryable rather
        // than something a reader has to reconstruct from an audit log.
        Assert.Equal(2, history.Count);
        Assert.NotNull(history[0].RevokedAt);
        Assert.Null(history[1].RevokedAt);
    }

    // ── Account mail (B-155) ─────────────────────────────

    private sealed class CapturingRoleMail : IAdministratorRoleMail
    {
        public List<AdministratorRoleChange> Changes { get; } = [];
        public Task SendAsync(AdministratorRoleChange change, CancellationToken cancellationToken = default)
        {
            Changes.Add(change);
            return Task.CompletedTask;
        }
        public Task SendProfileChangesAsync(Guid tenantId, Guid actorUserId,
            IReadOnlyList<(Guid UserId, IReadOnlyCollection<Guid> Before, IReadOnlyCollection<Guid> After)> people,
            CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    private sealed class CapturingAccountSender : IAccountMailSender
    {
        public List<EY.HRPlatform.SharedKernel.Notifications.FusionOutgoingEmail> Sent { get; } = [];
        public Task SendAsync(EY.HRPlatform.SharedKernel.Notifications.FusionOutgoingEmail email, CancellationToken cancellationToken)
        {
            Sent.Add(email);
            return Task.CompletedTask;
        }
    }

    // ── Immediate enforcement ────────────────────────────

    [SkippableFact]
    public async Task Losing_administration_invalidates_the_current_access_token_and_refresh_grants()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var world = await ArrangeAsync(administrators: 3);
        var membershipId = world.SecondMembershipId!.Value;

        var before = await world.Db.TenantMemberships.IgnoreQueryFilters()
            .Where(item => item.Id == membershipId)
            .Select(item => item.AccessRevision)
            .SingleAsync();

        var userId = await world.Db.TenantMemberships.IgnoreQueryFilters()
            .Where(item => item.Id == membershipId).Select(item => item.UserId).SingleAsync();

        world.Db.RefreshTokens.Add(new RefreshToken
        {
            UserId = userId,
            TokenHash = RefreshToken.HashOf(Guid.NewGuid().ToString("N")),
            ExpiresAt = DateTime.UtcNow.AddDays(7),
        });
        await world.Db.SaveChangesAsync();
        world.Db.ChangeTracker.Clear();

        await Lifecycle(world.Db).RevokeAuthorityAsync(
            new AdministratorCommand(world.TenantId, membershipId, world.FirstAccountId));

        world.Db.ChangeTracker.Clear();
        var after = await world.Db.TenantMemberships.IgnoreQueryFilters()
            .Where(item => item.Id == membershipId).Select(item => item.AccessRevision).SingleAsync();

        // The revision moved, so a token minted before this commit no longer
        // matches and the next request carrying it fails closed.
        Assert.True(after > before);

        // And the refresh token cannot be traded for a fresh one, which is what
        // would otherwise make "immediate" mean "within an hour".
        Assert.Empty(await world.Db.RefreshTokens
            .Where(token => token.UserId == userId && token.RevokedAt == null).ToListAsync());
    }

    // ── Stale state ──────────────────────────────────────

    [SkippableFact]
    public async Task Acting_on_a_stale_view_of_an_administrator_is_refused()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var world = await ArrangeAsync(administrators: 3);
        var membershipId = world.SecondMembershipId!.Value;

        // What the drawer was rendered from.
        var staleVersion = await VersionAsync(world.Db, membershipId);

        // Someone else acts in between.
        await Lifecycle(world.Db).RevokeAuthorityAsync(
            new AdministratorCommand(world.TenantId, membershipId, world.FirstAccountId));

        var result = await Lifecycle(world.Db).GrantAuthorityAsync(new AdministratorCommand(
            world.TenantId, membershipId, world.FirstAccountId, ExpectedVersion: staleVersion));

        Assert.Equal(ContinuityFailure.StaleState, result.Failure);
    }

    // ── Tenant isolation ─────────────────────────────────

    [SkippableFact]
    public async Task A_membership_in_another_tenant_cannot_be_acted_on()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var world = await ArrangeAsync(administrators: 2);

        // Naming a real membership under the wrong tenant finds nothing rather
        // than acting on it, so a forged tenant identifier is not a way in.
        var result = await Lifecycle(world.Db).RevokeAuthorityAsync(new AdministratorCommand(
            Guid.NewGuid(), world.SecondMembershipId!.Value, world.FirstAccountId));

        Assert.Equal(ContinuityFailure.NotFound, result.Failure);
    }

    // ── Projection ───────────────────────────────────────

    // ── plumbing ─────────────────────────────────────────

    /// <summary>
    /// Records exactly what a concurrent command did, including whether it threw.
    /// Deliberately not collapsing a throw into "did not commit": a refusal and a
    /// crash look the same to the database and completely different to the person
    /// who pressed the button.
    /// </summary>
    private sealed record Observed(bool Succeeded, ContinuityFailure Failure, Exception? Exception);

    private static async Task<Observed> ObserveAsync(Func<Task<ContinuityResult<Guid>>> command)
    {
        try
        {
            var result = await command();
            return new Observed(result.Succeeded, result.Failure, null);
        }
        catch (Exception exception)
        {
            return new Observed(false, ContinuityFailure.None, exception);
        }
    }

    private static Task<int> RevisionAsync(AppIdentityDbContext db, Guid membershipId)
    {
        db.ChangeTracker.Clear();
        return db.TenantMemberships.IgnoreQueryFilters()
            .Where(item => item.Id == membershipId).Select(item => item.AccessRevision).SingleAsync();
    }

    private static async Task<uint> VersionAsync(AppIdentityDbContext db, Guid membershipId)
    {
        db.ChangeTracker.Clear();
        var membership = await db.TenantMemberships.IgnoreQueryFilters()
            .SingleAsync(item => item.Id == membershipId);
        return membership.Version;
    }

    private static ITenantAdministratorLifecycleService Lifecycle(AppIdentityDbContext db)
        => new TenantAdministratorLifecycleService(db, new TenantContinuityCommandExecutor(db));

    private sealed record World(
        AppIdentityDbContext Db,
        Guid TenantId,
        Guid FirstAccountId,
        Guid FirstMembershipId,
        Guid? SecondMembershipId,
        Guid? ThirdMembershipId = null);

    /// <summary>
    /// A real provisioned and activated tenant, with further administrators
    /// established through the real invitation flow — so the arrangement
    /// exercises the same paths the product does.
    /// </summary>
    private async Task<World> ArrangeAsync(int administrators = 1)
    {
        var db = await _databases.CreateAsync("fusion_continuity");
        var bootstrap = new CapturingBootstrapDelivery();

        var provisioned = await new TenantProvisioningService(db, bootstrap).ProvisionAsync(
            new ProvisionTenantRequest
            {
                Name = "Atlas Group",
                TimeZone = "Europe/Paris",
                AdministratorEmail = "first.admin@atlas.example",
                IdempotencyKey = $"continuity-{Guid.NewGuid():N}",
            },
            Guid.NewGuid());

        Assert.True(provisioned.IsSuccess);
        db.ChangeTracker.Clear();

        var users = RelationalTestDatabase.CreateUserManager(db);
        var activation = await new BootstrapActivationService(db, users, new AccessProfileService(db, users))
            .ActivateAsync(new BootstrapActivationRequest
            {
                Credential = bootstrap.Credential!.RawValue,
                Email = "first.admin@atlas.example",
                Password = "Bootstrap@123456",
                FirstName = "Ada",
                LastName = "Admin",
            });

        Assert.Equal(BootstrapActivationOutcome.Activated, activation.Outcome);
        db.ChangeTracker.Clear();

        var tenantId = provisioned.Value.TenantId;
        var firstAccountId = activation.AccountId!.Value;
        var firstMembershipId = await db.TenantMemberships.IgnoreQueryFilters()
            .Where(item => item.UserId == firstAccountId).Select(item => item.Id).SingleAsync();

        var more = new List<Guid>();
        foreach (var (email, first) in new[] { ("second.admin@atlas.example", "Bea"), ("third.admin@atlas.example", "Cleo") }.Take(administrators - 1))
        {
            var (_, credential) = await AdministrativeInvitations.IssueAsync(db, tenantId, email, firstAccountId);

            var accepted = await new AdministrativeInvitationAcceptanceService(
                    db, users, new AccessProfileService(db, users))
                .AcceptAsync(new AdministrativeAcceptanceRequest
                {
                    Credential = credential.RawValue,
                    Email = email,
                    Password = "Administrator@123456",
                    FirstName = first,
                    LastName = "Admin",
                });

            Assert.Equal(AdministrativeAcceptanceOutcome.Accepted, accepted.Outcome);
            db.ChangeTracker.Clear();

            more.Add(await db.TenantMemberships.IgnoreQueryFilters()
                .Where(item => item.UserId == accepted.AccountId).Select(item => item.Id).SingleAsync());
        }

        return new World(db, tenantId, firstAccountId, firstMembershipId,
            more.Count > 0 ? more[0] : null, more.Count > 1 ? more[1] : null);
    }

    private sealed class CapturingBootstrapDelivery : IBootstrapInvitationDelivery
    {
        public BootstrapCredential? Credential { get; private set; }

        public Task DeliverAsync(Guid invitationId, string email, BootstrapCredential credential,
            Guid initiatedByAccountId, CancellationToken cancellationToken = default)
        {
            Credential = credential;
            return Task.CompletedTask;
        }
    }
}
