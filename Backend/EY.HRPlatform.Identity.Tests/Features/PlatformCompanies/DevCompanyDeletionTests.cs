using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text;
using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Features.PlatformCompanies;
using EY.HRPlatform.Identity.Features.TenantProvisioning;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using EY.HRPlatform.Identity.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;

namespace EY.HRPlatform.Identity.Tests.Features.PlatformCompanies;

/// <summary>
/// B-576: a local company deleted so a rehearsal can open it again. Operators only; only that company's rows and the
/// accounts that belong to it alone go.
/// </summary>
public sealed class DevCompanyDeletionTests
{
    private const string TestSecret = "integration-test-secret-please-change";

    private static HttpClient ClientAs(IdentityApiFactory factory, params string[] roles)
    {
        var claims = new List<Claim> { new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()) };
        claims.AddRange(roles.Select(role => new Claim(ClaimTypes.Role, role)));
        var token = new JwtSecurityToken("EY.HRPlatform.Identity", "EY.HRPlatform", claims,
            expires: DateTime.UtcNow.AddMinutes(5),
            signingCredentials: new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(TestSecret)), SecurityAlgorithms.HmacSha256));
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", new JwtSecurityTokenHandler().WriteToken(token));
        return client;
    }

    private static ApplicationUser Person(string email) => new()
    {
        Id = Guid.NewGuid(), UserName = email, Email = email, FirstName = "Test", LastName = "Person", IsActive = true,
    };

    private static async Task<(Guid Gone, Guid Kept, Guid Own, Guid Shared)> SeedAsync(IdentityApiFactory factory)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppIdentityDbContext>();
        var gone = Tenant.Create(Guid.NewGuid(), "Gone Co");
        var kept = Tenant.Create(Guid.NewGuid(), "Kept Co");
        db.Tenants.AddRange(gone, kept);
        db.TenantModuleEntitlements.Add(TenantModuleEntitlement.Create(gone.Id, TenantModule.Performance));
        db.TenantModuleEntitlements.Add(TenantModuleEntitlement.Create(kept.Id, TenantModule.Performance));
        var own = Person("own@gone.example");
        var shared = Person("shared@both.example");
        db.Users.AddRange(own, shared);
        var membership = TenantMembership.Create(own.Id, gone.Id);
        db.TenantMemberships.AddRange(membership, TenantMembership.Create(shared.Id, gone.Id), TenantMembership.Create(shared.Id, kept.Id));
        db.TenantAdministratorAssignments.Add(TenantAdministratorAssignment.Grant(membership, TenantAdministratorGrantActor.BootstrapActivation));
        db.TenantBootstrapAuditEvents.Add(TenantBootstrapAuditEvent.Create(
            TenantBootstrapAuditEventType.BootstrapCompleted, gone.Id, Guid.NewGuid(), "Succeeded", occurredAt: DateTime.UtcNow));
        await db.SaveChangesAsync();
        return (gone.Id, kept.Id, own.Id, shared.Id);
    }

    [Fact]
    public async Task Removes_the_company_and_its_own_accounts_and_leaves_everything_else()
    {
        using var factory = new IdentityApiFactory();
        var (gone, kept, own, shared) = await SeedAsync(factory);

        var response = await ClientAs(factory, PlatformRole.PlatformAdmin)
            .DeleteAsync($"/api/identity/platform-admin/dev-history/companies/{gone}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppIdentityDbContext>();
        Assert.False(await db.Tenants.IgnoreQueryFilters().AnyAsync(item => item.Id == gone));
        Assert.False(await db.TenantMemberships.IgnoreQueryFilters().AnyAsync(item => item.TenantId == gone));
        Assert.False(await db.TenantModuleEntitlements.IgnoreQueryFilters().AnyAsync(item => item.TenantId == gone));
        Assert.False(await db.TenantBootstrapAuditEvents.IgnoreQueryFilters().AnyAsync(item => item.TenantId == gone));
        Assert.False(await db.Users.AnyAsync(item => item.Id == own));
        Assert.True(await db.Users.AnyAsync(item => item.Id == shared));
        Assert.True(await db.Tenants.IgnoreQueryFilters().AnyAsync(item => item.Id == kept));
        Assert.True(await db.TenantMemberships.IgnoreQueryFilters().AnyAsync(item => item.TenantId == kept && item.UserId == shared));
        Assert.True(await db.TenantModuleEntitlements.IgnoreQueryFilters().AnyAsync(item => item.TenantId == kept));
    }

    [Fact]
    public async Task Refuses_anyone_but_an_operator()
    {
        using var factory = new IdentityApiFactory();
        var (gone, _, _, _) = await SeedAsync(factory);

        var response = await ClientAs(factory, "TenantAdmin")
            .DeleteAsync($"/api/identity/platform-admin/dev-history/companies/{gone}");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppIdentityDbContext>();
        Assert.True(await db.Tenants.IgnoreQueryFilters().AnyAsync(item => item.Id == gone));
    }

    [SkippableFact]
    public async Task Deletes_on_PostgreSQL_with_its_foreign_keys()
    {
        await using var databases = new RelationalTestDatabase();
        Skip.IfNot(databases.Available, "No PostgreSQL connection configured.");
        await using var db = await databases.CreateAsync("fusion_dev_delete");
        var gone = Tenant.Create(Guid.NewGuid(), "Gone Co");
        db.Tenants.Add(gone);
        db.TenantModuleEntitlements.Add(TenantModuleEntitlement.Create(gone.Id, TenantModule.Performance));
        var own = Person("own@gone.example");
        db.Users.Add(own);
        var membership = TenantMembership.Create(own.Id, gone.Id);
        db.TenantMemberships.Add(membership);
        db.TenantAdministratorAssignments.Add(TenantAdministratorAssignment.Grant(membership, TenantAdministratorGrantActor.BootstrapActivation));
        db.TenantBootstrapAuditEvents.Add(TenantBootstrapAuditEvent.Create(
            TenantBootstrapAuditEventType.BootstrapCompleted, gone.Id, Guid.NewGuid(), "Succeeded", occurredAt: DateTime.UtcNow));
        await db.SaveChangesAsync();
        await new EY.HRPlatform.Identity.Features.AccessProfiles.AccessProfileService(db, RelationalTestDatabase.CreateUserManager(db))
            .EnsureSeedDataAsync();
        db.ChangeTracker.Clear();

        // A company opened the way Platform opens one: its invitation, receipt, entitlements and audit trail.
        var provisioned = await new TenantProvisioningService(db, new SilentBootstrapDelivery()).ProvisionAsync(new ProvisionTenantRequest
        {
            Name = "Opened Co",
            TimeZone = "Africa/Tunis",
            AdministratorEmail = "nadia@opened.example",
            AdministratorFirstName = "Nadia",
            IdempotencyKey = $"delete-{Guid.NewGuid():N}",
            Modules = [TenantModule.Performance],
            BrandColor = "#1D4ED8",
        }, Guid.NewGuid());
        Assert.True(provisioned.IsSuccess);
        db.ChangeTracker.Clear();

        Assert.True(await DevCompanyDeletion.DeleteAsync(db, gone.Id, CancellationToken.None));
        db.ChangeTracker.Clear();
        Assert.True(await DevCompanyDeletion.DeleteAsync(db, provisioned.Value.TenantId, CancellationToken.None));

        db.ChangeTracker.Clear();
        Assert.False(await db.Tenants.IgnoreQueryFilters().AnyAsync(item => item.Id == gone.Id || item.Id == provisioned.Value.TenantId));
        Assert.False(await db.InviteTokens.IgnoreQueryFilters().AnyAsync(item => item.TenantId == provisioned.Value.TenantId));
        Assert.False(await db.Users.AnyAsync(item => item.Id == own.Id));
    }

    private sealed class SilentBootstrapDelivery : IBootstrapInvitationDelivery
    {
        public Task DeliverAsync(Guid invitationId, string email, BootstrapCredential credential,
            Guid initiatedByAccountId, CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    [Fact]
    public async Task Says_not_found_for_an_unknown_company()
    {
        using var factory = new IdentityApiFactory();

        var response = await ClientAs(factory, PlatformRole.PlatformAdmin)
            .DeleteAsync($"/api/identity/platform-admin/dev-history/companies/{Guid.NewGuid()}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
