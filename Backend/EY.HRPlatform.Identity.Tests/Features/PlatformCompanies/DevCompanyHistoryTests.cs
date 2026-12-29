using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using EY.HRPlatform.Identity.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace EY.HRPlatform.Identity.Tests.Features.PlatformCompanies;

/// <summary>
/// B-557: a local company's past for Platform's timeline. Operators only; it moves only that company's dates, writes
/// its weekly counts and can mark its administrator as gone.
/// </summary>
public sealed class DevCompanyHistoryTests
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

    private static async Task<(Guid Tenant, Guid Admin)> AddCompanyAsync(IdentityApiFactory factory, string name)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppIdentityDbContext>();
        var tenant = Tenant.Create(Guid.NewGuid(), name);
        db.Tenants.Add(tenant);
        db.TenantModuleEntitlements.Add(TenantModuleEntitlement.Create(tenant.Id, TenantModule.Performance));
        var admin = new ApplicationUser
        {
            Id = Guid.NewGuid(), UserName = $"amira@{name}.example", Email = $"amira@{name}.example",
            FirstName = "Amira", LastName = name, IsActive = true,
        };
        db.Users.Add(admin);
        var membership = TenantMembership.Create(admin.Id, tenant.Id);
        db.TenantMemberships.Add(membership);
        db.TenantAdministratorAssignments.Add(TenantAdministratorAssignment.Grant(membership, TenantAdministratorGrantActor.BootstrapActivation));
        db.TenantBootstrapAuditEvents.Add(TenantBootstrapAuditEvent.Create(
            TenantBootstrapAuditEventType.BootstrapCompleted, tenant.Id, Guid.NewGuid(), "Succeeded", occurredAt: DateTime.UtcNow));
        await db.SaveChangesAsync();
        return (tenant.Id, admin.Id);
    }

    private static string PathFor(Guid tenantId) => $"/api/identity/platform-admin/dev-history/companies/{tenantId}";

    [Fact]
    public async Task Only_an_operator_may_write_a_companys_past()
    {
        await using var factory = new IdentityApiFactory();
        var (tenant, _) = await AddCompanyAsync(factory, "sousse");
        var body = new { openedDaysAgo = 30 };

        Assert.Equal(HttpStatusCode.Unauthorized, (await factory.CreateClient().PutAsJsonAsync(PathFor(tenant), body)).StatusCode);
        foreach (var roles in new[] { new[] { PlatformRole.OrgAdmin, PlatformRole.HRAdmin }, new[] { PlatformRole.Employee } })
            Assert.Equal(HttpStatusCode.Forbidden, (await ClientAs(factory, roles).PutAsJsonAsync(PathFor(tenant), body)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound,
            (await ClientAs(factory, PlatformRole.PlatformAdmin).PutAsJsonAsync(PathFor(Guid.NewGuid()), body)).StatusCode);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppIdentityDbContext>();
        var created = (await db.Tenants.IgnoreQueryFilters().SingleAsync(item => item.Id == tenant)).CreatedAt;
        Assert.True(DateTime.UtcNow - created < TimeSpan.FromDays(1));
    }
}
