using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Features.WorkforceAccess;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using EY.HRPlatform.Identity.Tests.TestHelpers;
using Xunit.Abstractions;

namespace EY.HRPlatform.Identity.Tests.Features.WorkforceAccess;

/// <summary>
/// The candidate read model decides account state from exact normalized work email
/// only, never mutates, and never discloses another tenant's identity. These tests
/// pin every bounded outcome from security §7.
/// </summary>
public sealed class WorkforceAccountCandidateResolverTests(ITestOutputHelper output)
{
    private static readonly Guid TenantA = new("aaaaaaaa-0000-0000-0000-00000000000a");
    private static readonly Guid TenantB = new("bbbbbbbb-0000-0000-0000-00000000000b");

    private static AppIdentityDbContext NewDb()
    {
        var db = TestDbContextFactory.CreateWithoutTenant(Guid.NewGuid().ToString());
        db.Tenants.Add(Tenant.Create(TenantA, "Tenant A"));
        db.Tenants.Add(Tenant.Create(TenantB, "Tenant B"));
        return db;
    }

    private static ApplicationUser AddAccount(AppIdentityDbContext db, string email)
    {
        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
            NormalizedUserName = email.ToUpperInvariant(),
            FirstName = "A",
            LastName = "B",
            SecurityStamp = Guid.NewGuid().ToString(),
        };
        db.Users.Add(user);
        return user;
    }

    private static async Task<WorkforceAccountCandidate> ResolveAsync(
        AppIdentityDbContext db, Guid employeeId, string email)
    {
        await db.SaveChangesAsync();
        return await new WorkforceAccountCandidateResolver(db)
            .ResolveAsync(TenantA, employeeId, email, CancellationToken.None);
    }

    [Fact]
    public async Task Active_unbound_membership_here_is_ready_to_link()
    {
        await using var db = NewDb();
        var user = AddAccount(db, "link@x.com");
        db.TenantMemberships.Add(TenantMembership.Create(user.Id, TenantA));

        var result = await ResolveAsync(db, Guid.NewGuid(), "link@x.com");

        Assert.Equal(WorkforceAccountCandidateOutcome.ExistingAccountReadyToLink, result.Outcome);
        Assert.Equal(user.Id, result.UserId);
    }

    [Fact]
    public async Task Active_in_another_tenant_is_unavailable_and_discloses_nothing()
    {
        await using var db = NewDb();
        var user = AddAccount(db, "elsewhere@x.com");
        db.TenantMemberships.Add(TenantMembership.Create(user.Id, TenantB));

        var result = await ResolveAsync(db, Guid.NewGuid(), "elsewhere@x.com");

        Assert.Equal(WorkforceAccountCandidateOutcome.AccountUnavailable, result.Outcome);
        Assert.Null(result.UserId);
        Assert.Null(result.MembershipId);
        Assert.Null(result.AccountEmail);
    }
}
