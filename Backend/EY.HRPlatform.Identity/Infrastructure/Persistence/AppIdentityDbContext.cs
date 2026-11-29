using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Infrastructure.Persistence.Configurations;
using EY.HRPlatform.SharedKernel.Localization;
using EY.HRPlatform.SharedKernel.Multitenancy;
using EY.HRPlatform.SharedKernel.Persistence;
using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;


namespace EY.HRPlatform.Identity.Infrastructure.Persistence;

public class AppIdentityDbContext : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>, IDataProtectionKeyContext
{
    private readonly ITenantContext? _tenantContext;

    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();
    public DbSet<Tenant> Tenants => Set<Tenant>();
    public DbSet<TenantLogo> TenantLogos => Set<TenantLogo>();
    public DbSet<TenantCoverPhoto> TenantCoverPhotos => Set<TenantCoverPhoto>();
    public DbSet<InviteToken> InviteTokens => Set<InviteToken>();
    public DbSet<AccessProfile> AccessProfiles => Set<AccessProfile>();
    public DbSet<AccessProfileGrant> AccessProfileGrants => Set<AccessProfileGrant>();
    public DbSet<AccessProfileRuleCondition> AccessProfileRuleConditions => Set<AccessProfileRuleCondition>();
    public DbSet<UserAccessProfile> UserAccessProfiles => Set<UserAccessProfile>();
    public DbSet<UserAccessProfileOrgUnitScope> UserAccessProfileOrgUnitScopes => Set<UserAccessProfileOrgUnitScope>();
    public DbSet<InviteAccessProfile> InviteAccessProfiles => Set<InviteAccessProfile>();
    public DbSet<AccessAuditEvent> AccessAuditEvents => Set<AccessAuditEvent>();
    public DbSet<TenantMembership> TenantMemberships => Set<TenantMembership>();
    public DbSet<MembershipGuidance> MembershipGuidance => Set<MembershipGuidance>();
    public DbSet<TenantAdministratorAssignment> TenantAdministratorAssignments => Set<TenantAdministratorAssignment>();
    public DbSet<TenantModuleEntitlement> TenantModuleEntitlements => Set<TenantModuleEntitlement>();
    public DbSet<TenantProvisioningReceipt> TenantProvisioningReceipts => Set<TenantProvisioningReceipt>();
    public DbSet<TenantWeeklySignIn> TenantWeeklySignIns => Set<TenantWeeklySignIn>();
    public DbSet<TenantWeeklyModuleUse> TenantWeeklyModuleUses => Set<TenantWeeklyModuleUse>();
    public DbSet<InvitationDeliveryAttempt> InvitationDeliveryAttempts => Set<InvitationDeliveryAttempt>();
    public DbSet<TenantBootstrapAuditEvent> TenantBootstrapAuditEvents => Set<TenantBootstrapAuditEvent>();
    public DbSet<ViewAsSession> ViewAsSessions => Set<ViewAsSession>();
    public DbSet<SsoConnection> SsoConnections => Set<SsoConnection>();
    public DbSet<SsoDomain> SsoDomains => Set<SsoDomain>();
    public DbSet<ExternalLogin> ExternalLogins => Set<ExternalLogin>();
    public DbSet<SsoFlow> SsoFlows => Set<SsoFlow>();

    /// <summary>The Data Protection key ring (company client secrets, flow verifiers); see B-191.</summary>
    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();

    /// <summary>
    /// Runtime constructor with tenant context for production use.
    /// </summary>
    public AppIdentityDbContext(DbContextOptions<AppIdentityDbContext> options, ITenantContext tenantContext)
        : base(options)
    {
        _tenantContext = tenantContext;
    }

    /// <summary>
    /// Design-time constructor for EF migrations tooling and test seeding.
    /// </summary>
    public AppIdentityDbContext(DbContextOptions<AppIdentityDbContext> options)
        : base(options)
    {
        _tenantContext = null;
    }

    /// <summary>
    /// Current tenant ID used for query filters. Returns Empty when no tenant resolved
    /// (design-time, startup seeding, or unauthenticated), which disables filtering (fail-open).
    /// </summary>
    private Guid CurrentTenantId => _tenantContext?.TenantIdOrDefault ?? Guid.Empty;

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        // Ensure all DateTime properties are normalized to UTC before being sent to PostgreSQL
        configurationBuilder.Properties<DateTime>()
            .HaveConversion<UtcDateTimeConverter>();

        configurationBuilder.Properties<DateTime?>()
            .HaveConversion<UtcNullableDateTimeConverter>();
    }

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        // All identity tables go into the "identity" schema
        builder.HasDefaultSchema("identity");

        // ApplicationUser table configuration
        builder.Entity<ApplicationUser>(entity =>
        {
            entity.Property(u => u.FirstName)
                .HasMaxLength(100)
                .IsRequired();

            entity.Property(u => u.LastName)
                .HasMaxLength(100)
                .IsRequired();

            entity.Property(u => u.Department)
                .HasMaxLength(100);

            entity.Property(u => u.JobTitle)
                .HasMaxLength(100);

            entity.Property(u => u.PreferredLanguage)
                .HasMaxLength(FusionLanguages.MaxLength);

            // The account carries no tenant. Participation is expressed only by
            // TenantMembership, so there is no account-owned tenancy left to
            // index, constrain, or accidentally read as authority. The membership
            // relationship itself is configured once, in TenantMembershipConfiguration.

            // An account links to at most one workforce employee. This used to be
            // scoped by the account's tenant column; the employee reference is
            // already tenant-unique, so the constraint stands on its own.
            entity.HasIndex(u => u.EmployeeId)
                .IsUnique()
                .HasFilter("\"EmployeeId\" IS NOT NULL");
        });

        // RefreshToken table configuration
        builder.Entity<RefreshToken>(entity =>
        {
            entity.HasKey(rt => rt.Id);

            entity.Property(rt => rt.TokenHash)
                .HasMaxLength(64)
                .IsRequired();

            entity.HasIndex(rt => rt.TokenHash)
                .IsUnique();

            entity.HasIndex(rt => rt.UserId);

            entity.Property(rt => rt.Method)
                .HasMaxLength(64)
                .IsRequired()
                .HasDefaultValue(SessionMethods.Password);
        });

        // One-time password reset links (B-295): only the token's hash is stored
        builder.Entity<PasswordResetToken>(entity =>
        {
            entity.HasKey(item => item.Id);
            entity.Property(item => item.TokenHash).HasMaxLength(64).IsRequired();
            entity.HasIndex(item => item.TokenHash).IsUnique();
            entity.HasIndex(item => item.UserId);
            entity.HasOne<ApplicationUser>().WithMany().HasForeignKey(item => item.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        // Tenant table configuration
        builder.ApplyConfiguration(new TenantConfiguration());
        builder.ApplyConfiguration(new TenantLogoConfiguration());
        builder.ApplyConfiguration(new TenantCoverPhotoConfiguration());

        // InviteToken table configuration
        builder.ApplyConfiguration(new InviteTokenConfiguration());
        builder.ApplyConfiguration(new AccessProfileConfiguration());
        builder.ApplyConfiguration(new AccessProfileGrantConfiguration());
        builder.ApplyConfiguration(new AccessProfileRuleConditionConfiguration());
        builder.ApplyConfiguration(new UserAccessProfileConfiguration());
        builder.ApplyConfiguration(new UserAccessProfileOrgUnitScopeConfiguration());
        builder.ApplyConfiguration(new InviteAccessProfileConfiguration());
        builder.ApplyConfiguration(new TenantMembershipConfiguration());
        builder.ApplyConfiguration(new MembershipGuidanceConfiguration());
        builder.ApplyConfiguration(new TenantAdministratorAssignmentConfiguration());
        builder.ApplyConfiguration(new TenantModuleEntitlementConfiguration());
        builder.ApplyConfiguration(new TenantProvisioningReceiptConfiguration());
        builder.ApplyConfiguration(new TenantWeeklySignInConfiguration());
        builder.ApplyConfiguration(new TenantWeeklyModuleUseConfiguration());
        builder.ApplyConfiguration(new InvitationDeliveryAttemptConfiguration());
        builder.ApplyConfiguration(new TenantBootstrapAuditEventConfiguration());
        builder.ApplyConfiguration(new ViewAsSessionConfiguration());
        builder.ApplyConfiguration(new SsoConnectionConfiguration());
        builder.ApplyConfiguration(new SsoDomainConfiguration());
        builder.ApplyConfiguration(new ExternalLoginConfiguration());
        builder.ApplyConfiguration(new SsoFlowConfiguration());

        // Global tenant query filters: automatically scope queries to the current tenant.
        // When CurrentTenantId is Empty (design-time/startup/no context), filters are disabled (fail-open).
        // Use IgnoreQueryFilters() for cross-tenant operations (auth, platform admin, anonymous invites).
        // An account is visible in a tenant only through an Active membership.
        // Deactivating a membership therefore removes the account from that
        // tenant's queries without deleting anything.
        builder.Entity<ApplicationUser>()
            .HasQueryFilter(u => CurrentTenantId == Guid.Empty
                || u.TenantMemberships.Any(membership =>
                    membership.TenantId == CurrentTenantId
                    && membership.Status == TenantMembershipStatus.Active));

        builder.Entity<InviteToken>()
            .HasQueryFilter(i => CurrentTenantId == Guid.Empty || i.TenantId == CurrentTenantId);

        builder.Entity<AccessProfile>()
            .HasQueryFilter(profile => CurrentTenantId == Guid.Empty || profile.TenantId == CurrentTenantId);

        builder.Entity<AccessProfileGrant>()
            .HasQueryFilter(grant => CurrentTenantId == Guid.Empty || grant.TenantId == CurrentTenantId);

        builder.Entity<AccessProfileRuleCondition>()
            .HasQueryFilter(condition => CurrentTenantId == Guid.Empty || condition.TenantId == CurrentTenantId);

        builder.Entity<UserAccessProfile>()
            .HasQueryFilter(assignment => CurrentTenantId == Guid.Empty || assignment.TenantId == CurrentTenantId);

        builder.Entity<UserAccessProfileOrgUnitScope>()
            .HasQueryFilter(scope => CurrentTenantId == Guid.Empty || scope.TenantId == CurrentTenantId);

        builder.Entity<InviteAccessProfile>()
            .HasQueryFilter(assignment => CurrentTenantId == Guid.Empty || assignment.TenantId == CurrentTenantId);

        builder.Entity<AccessAuditEvent>()
            .HasQueryFilter(auditEvent => CurrentTenantId == Guid.Empty || auditEvent.TenantId == CurrentTenantId);

        builder.Entity<TenantMembership>()
            .HasQueryFilter(membership => CurrentTenantId == Guid.Empty || membership.TenantId == CurrentTenantId);

        builder.Entity<MembershipGuidance>()
            .HasQueryFilter(guidance => CurrentTenantId == Guid.Empty || guidance.TenantId == CurrentTenantId);

        builder.Entity<TenantAdministratorAssignment>()
            .HasQueryFilter(assignment => CurrentTenantId == Guid.Empty || assignment.TenantId == CurrentTenantId);

        builder.Entity<TenantModuleEntitlement>()
            .HasQueryFilter(entitlement => CurrentTenantId == Guid.Empty || entitlement.TenantId == CurrentTenantId);

        builder.Entity<TenantBootstrapAuditEvent>()
            .HasQueryFilter(auditEvent => CurrentTenantId == Guid.Empty || auditEvent.TenantId == CurrentTenantId);

        builder.Entity<ViewAsSession>()
            .HasQueryFilter(session => CurrentTenantId == Guid.Empty || session.TenantId == CurrentTenantId);

        builder.Entity<SsoConnection>()
            .HasQueryFilter(connection => CurrentTenantId == Guid.Empty || connection.TenantId == CurrentTenantId);

        builder.Entity<SsoDomain>()
            .HasQueryFilter(domain => CurrentTenantId == Guid.Empty || domain.TenantId == CurrentTenantId);
    }
}
