using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Infrastructure.Persistence.Interceptors;
using EY.HRPlatform.Identity.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using EY.HRPlatform.SharedKernel.Multitenancy;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Tests.Infrastructure;

/// <summary>
/// The interceptor guards records that own a tenant. Since customer tenancy moved
/// off the account and onto <see cref="TenantMembership"/>, these tests exercise
/// the guard through genuinely tenant-owned records — membership, entitlement and
/// invitation — rather than through the now-global account.
/// </summary>
public class TenantSaveChangesInterceptorTests
{
    private static readonly Guid TenantA = Guid.NewGuid();
    private static readonly Guid TenantB = Guid.NewGuid();

    private static ApplicationUser CreateAccount(string email) => new()
    {
        Id = Guid.NewGuid(),
        UserName = email,
        Email = email,
        NormalizedEmail = email.ToUpperInvariant(),
        NormalizedUserName = email.ToUpperInvariant(),
        FirstName = "Test",
        LastName = "User",
        SecurityStamp = Guid.NewGuid().ToString()
    };

    private static TenantMembership CreateMembership(Guid tenantId) =>
        TenantMembership.Create(Guid.NewGuid(), tenantId);

    private static InviteToken CreateInvite(Guid tenantId, string email) =>
        InviteToken.Create(email, tenantId, PlatformRole.Employee, Guid.NewGuid());

    // ── Add ──────────────────────────────────────────────

    [Fact]
    public async Task Add_WithMismatchedTenant_Throws()
    {
        var dbName = Guid.NewGuid().ToString();
        var tenantCtx = TestTenantContext.WithTenant(TenantA);
        await using var ctx = TestDbContextFactory.CreateWithInterceptor(tenantCtx, dbName);

        ctx.TenantMemberships.Add(CreateMembership(TenantB));

        await Assert.ThrowsAsync<TenantAccessDeniedException>(() => ctx.SaveChangesAsync());
    }

    [Fact]
    public async Task Add_WithUnresolvedTenant_Throws()
    {
        var dbName = Guid.NewGuid().ToString();
        var tenantCtx = TestTenantContext.Unresolved();
        await using var ctx = TestDbContextFactory.CreateWithInterceptor(tenantCtx, dbName);

        ctx.TenantMemberships.Add(CreateMembership(TenantA));

        await Assert.ThrowsAsync<TenantAccessDeniedException>(() => ctx.SaveChangesAsync());
    }

    // ── Modify ───────────────────────────────────────────

    [Fact]
    public async Task Modify_ChangeTenantId_Throws()
    {
        var dbName = Guid.NewGuid().ToString();
        Guid entitlementId;

        // Entitlement tenancy is an ordinary column, so it can be reassigned in
        // memory and must be stopped by the interceptor. Membership and invitation
        // tenancy additionally sit inside alternate keys, which makes the same
        // move impossible at the model level.
        await using (var seedCtx = TestDbContextFactory.CreateWithoutTenant(dbName))
        {
            var entitlement = TenantModuleEntitlement.Create(TenantA, TenantModule.Performance);
            seedCtx.TenantModuleEntitlements.Add(entitlement);
            await seedCtx.SaveChangesAsync();
            entitlementId = entitlement.Id;
        }

        // Moving a record to another tenant is the escalation this guard exists for.
        var tenantCtx = TestTenantContext.WithTenant(TenantA);
        await using var ctx = TestDbContextFactory.CreateWithInterceptor(tenantCtx, dbName);
        var stored = await ctx.TenantModuleEntitlements.FirstAsync(item => item.Id == entitlementId);
        ctx.Entry(stored).Property(nameof(TenantModuleEntitlement.TenantId)).CurrentValue = TenantB;

        await Assert.ThrowsAsync<TenantAccessDeniedException>(() => ctx.SaveChangesAsync());
    }

    // ── Delete ───────────────────────────────────────────

    [Fact]
    public async Task Delete_WithMismatchedTenant_Throws()
    {
        var dbName = Guid.NewGuid().ToString();

        await using (var seedCtx = TestDbContextFactory.CreateWithoutTenant(dbName))
        {
            seedCtx.TenantMemberships.Add(CreateMembership(TenantA));
            await seedCtx.SaveChangesAsync();
        }

        // Load the other tenant's record deliberately, then attempt to delete it.
        var tenantCtx = TestTenantContext.WithTenant(TenantB);
        await using var ctx = TestDbContextFactory.CreateWithInterceptor(tenantCtx, dbName);
        var stored = await ctx.TenantMemberships.IgnoreQueryFilters().FirstAsync();
        ctx.TenantMemberships.Remove(stored);

        await Assert.ThrowsAsync<TenantAccessDeniedException>(() => ctx.SaveChangesAsync());
    }

    // ── InviteToken ──────────────────────────────────────

    [Fact]
    public async Task AddInviteToken_WithMismatchedTenant_Throws()
    {
        var dbName = Guid.NewGuid().ToString();
        var tenantCtx = TestTenantContext.WithTenant(TenantA);
        await using var ctx = TestDbContextFactory.CreateWithInterceptor(tenantCtx, dbName);

        ctx.Tenants.Add(Tenant.Create(TenantB, "Tenant B"));
        await ctx.SaveChangesAsync();

        ctx.ChangeTracker.Clear();

        ctx.InviteTokens.Add(CreateInvite(TenantB, "invite@test.com"));

        await Assert.ThrowsAsync<TenantAccessDeniedException>(() => ctx.SaveChangesAsync());
    }

    // ── Non-tenant entities pass through ─────────────────

    // ── Accounts are global ──────────────────────────────
}
