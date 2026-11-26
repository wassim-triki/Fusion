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
using Microsoft.IdentityModel.Tokens;

namespace EY.HRPlatform.Identity.Tests.Features.PlatformCompanies;

/// <summary>
/// B-557: a local company's past for Platform's timeline. Operators only; it moves only that company's dates, writes
/// its weekly counts and can mark its administrator as gone.
/// </summary>
public sealed class DevCompanyHistoryTests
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

    [Fact]
    public async Task A_company_gets_its_past_and_no_other_company_changes()
    {
        await using var factory = new IdentityApiFactory();
        var (sousse, admin) = await AddCompanyAsync(factory, "sousse");
        var (bizerte, otherAdmin) = await AddCompanyAsync(factory, "bizerte");
        var thisWeek = TenantWeeklySignIn.WeekOf(DateTime.UtcNow);

        var response = await ClientAs(factory, PlatformRole.PlatformAdmin).PutAsJsonAsync(PathFor(sousse), new
        {
            openedDaysAgo = 60,
            administratorsGone = true,
            weeks = new[]
            {
                new { weekStart = thisWeek.AddDays(-7), signedIn = 14, modules = new Dictionary<string, int> { ["Performance"] = 9, ["Nope"] = 3 } },
                new { weekStart = thisWeek, signedIn = 5, modules = new Dictionary<string, int> { ["CoreHR"] = 2 } },
            },
        });
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);

        // Run again: the weeks are replaced, not added to, and the dates don't move twice.
        Assert.Equal(HttpStatusCode.NoContent, (await ClientAs(factory, PlatformRole.PlatformAdmin).PutAsJsonAsync(PathFor(sousse), new
        {
            openedDaysAgo = 60,
            weeks = new[] { new { weekStart = thisWeek, signedIn = 6, modules = new Dictionary<string, int>() } },
        })).StatusCode);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppIdentityDbContext>();
        var tenants = await db.Tenants.IgnoreQueryFilters().ToDictionaryAsync(item => item.Id);
        Assert.InRange((DateTime.UtcNow - tenants[sousse].CreatedAt).TotalDays, 59.9, 60.1);
        Assert.True(DateTime.UtcNow - tenants[bizerte].CreatedAt < TimeSpan.FromDays(1));

        var activated = await db.TenantBootstrapAuditEvents.IgnoreQueryFilters().ToDictionaryAsync(item => item.TenantId, item => item.OccurredAt);
        Assert.InRange((DateTime.UtcNow - activated[sousse]).TotalDays, 59.9, 60.1);
        Assert.True(DateTime.UtcNow - activated[bizerte] < TimeSpan.FromDays(1));
        var granted = await db.TenantAdministratorAssignments.IgnoreQueryFilters().SingleAsync(item => item.TenantId == sousse);
        Assert.InRange((DateTime.UtcNow - granted.GrantedAt).TotalDays, 59.9, 60.1);

        var signIns = (await db.TenantWeeklySignIns.Where(row => row.TenantId == sousse).ToListAsync())
            .GroupBy(row => row.WeekStart).ToDictionary(group => group.Key, group => group.Count());
        Assert.Equal(14, signIns[thisWeek.AddDays(-7)]);
        Assert.Equal(6, signIns[thisWeek]);
        var uses = await db.TenantWeeklyModuleUses.Where(row => row.TenantId == sousse).ToListAsync();
        Assert.Equal(9, uses.Count(row => row.Module == TenantModule.Performance && row.WeekStart == thisWeek.AddDays(-7)));
        Assert.DoesNotContain(uses, row => row.WeekStart == thisWeek);
        Assert.False(await db.TenantWeeklySignIns.AnyAsync(row => row.TenantId == bizerte));

        var users = await db.Users.IgnoreQueryFilters().ToDictionaryAsync(item => item.Id, item => item.IsActive);
        Assert.False(users[admin]);
        Assert.True(users[otherAdmin]);
    }
}
