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

namespace EY.HRPlatform.Identity.Tests.Features.PlatformCompanies;

/// <summary>
/// B-576: a local company deleted so a rehearsal can open it again. Operators only; only that company's rows and the
/// accounts that belong to it alone go.
/// </summary>
public sealed class DevCompanyDeletionTests
{
    private static HttpClient ClientAs(IdentityApiFactory factory, params string[] roles)
    {
        var claims = new List<Claim> { new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()) };
        claims.AddRange(roles.Select(role => new Claim(ClaimTypes.Role, role)));
        var token = new JwtSecurityToken("EY.HRPlatform.Identity", "EY.HRPlatform", claims,
            expires: DateTime.UtcNow.AddMinutes(5),
            signingCredentials: TestAccessTokens.SigningKey.Credentials);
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
}
