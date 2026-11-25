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
/// B-560: the shell says which module a person opened; Identity counts them once per module and week, for the company
/// in their token only.
/// </summary>
public sealed class ModuleVisitsTests
{
    private const string Path = "/api/identity/module-visits";
    private const string TestSecret = "integration-test-secret-please-change";

    private sealed record Member(Guid TenantId, Guid UserId, Guid MembershipId);

    private static async Task<Member> AddCompanyAsync(IdentityApiFactory factory, string name, params TenantModule[] modules)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppIdentityDbContext>();
        var tenant = Tenant.Create(Guid.NewGuid(), name);
        db.Tenants.Add(tenant);
        foreach (var module in modules) db.TenantModuleEntitlements.Add(TenantModuleEntitlement.Create(tenant.Id, module));
        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(), UserName = $"amira@{name}.example", Email = $"amira@{name}.example",
            FirstName = "Amira", LastName = name, IsActive = true,
        };
        db.Users.Add(user);
        var membership = TenantMembership.Create(user.Id, tenant.Id);
        db.TenantMemberships.Add(membership);
        await db.SaveChangesAsync();
        return new Member(tenant.Id, user.Id, membership.Id);
    }

    private static string Token(IEnumerable<Claim> claims)
    {
        var token = new JwtSecurityToken("EY.HRPlatform.Identity", "EY.HRPlatform", claims,
            expires: DateTime.UtcNow.AddMinutes(5),
            signingCredentials: new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(TestSecret)), SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    private static HttpClient ClientFor(IdentityApiFactory factory, Member member, params Claim[] extra)
    {
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Token([
            new(ClaimTypes.NameIdentifier, member.UserId.ToString()),
            new(CustomClaimTypes.TenantId, member.TenantId.ToString()),
            new(CustomClaimTypes.TenantMembershipId, member.MembershipId.ToString()),
            new(CustomClaimTypes.MembershipAccessRevision, "1"),
            .. extra,
        ]));
        return client;
    }

    private static async Task<List<TenantWeeklyModuleUse>> UsesAsync(IdentityApiFactory factory)
    {
        using var scope = factory.Services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<AppIdentityDbContext>()
            .TenantWeeklyModuleUses.AsNoTracking().ToListAsync();
    }

    [Fact]
    public async Task A_person_counts_once_a_week_for_their_own_company_and_its_modules_only()
    {
        await using var factory = new IdentityApiFactory();
        var carthage = await AddCompanyAsync(factory, "carthage", TenantModule.CoreHR, TenantModule.Performance);
        var sfax = await AddCompanyAsync(factory, "sfax", TenantModule.CoreHR);
        var amira = ClientFor(factory, carthage);

        Assert.Equal(HttpStatusCode.NoContent, (await amira.PostAsJsonAsync(Path, new { module = "Performance" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await amira.PostAsJsonAsync(Path, new { module = "performance" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await amira.PostAsJsonAsync(Path, new { module = "CoreHR" })).StatusCode);

        // Carthage hasn't got Recruitment, and Payroll isn't a module.
        Assert.Equal(HttpStatusCode.Forbidden, (await amira.PostAsJsonAsync(Path, new { module = "Recruitment" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await amira.PostAsJsonAsync(Path, new { module = "Payroll" })).StatusCode);

        var uses = await UsesAsync(factory);
        Assert.Equal(2, uses.Count);
        Assert.All(uses, use => Assert.Equal(carthage.TenantId, use.TenantId));
        Assert.Equal([TenantModule.CoreHR, TenantModule.Performance], uses.Select(use => use.Module).Order());
        Assert.All(uses, use => Assert.Equal(TenantWeeklySignIn.WeekOf(DateTime.UtcNow), use.WeekStart));

        // Sfax's person counts for Sfax, and can't put use on a module only Carthage has.
        var sfaxPerson = ClientFor(factory, sfax);
        Assert.Equal(HttpStatusCode.Forbidden, (await sfaxPerson.PostAsJsonAsync(Path, new { module = "Performance" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await sfaxPerson.PostAsJsonAsync(Path, new { module = "CoreHR" })).StatusCode);
        Assert.Single(await UsesAsync(factory), use => use.TenantId == sfax.TenantId);
        Assert.Equal(2, (await UsesAsync(factory)).Count(use => use.TenantId == carthage.TenantId));
    }

    [Fact]
    public async Task Nobody_outside_a_company_and_no_view_as_session_counts()
    {
        await using var factory = new IdentityApiFactory();
        var carthage = await AddCompanyAsync(factory, "carthage", TenantModule.CoreHR);

        Assert.Equal(HttpStatusCode.Unauthorized,
            (await factory.CreateClient().PostAsJsonAsync(Path, new { module = "CoreHR" })).StatusCode);

        var platform = factory.CreateClient();
        platform.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Token([
            new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()), new(ClaimTypes.Role, PlatformRole.PlatformAdmin),
        ]));
        // Identity's tenant gate refuses a caller without a company before the endpoint runs.
        Assert.Equal(HttpStatusCode.BadRequest, (await platform.PostAsJsonAsync(Path, new { module = "CoreHR" })).StatusCode);

        var viewing = ClientFor(factory, carthage,
            new Claim(CustomClaimTypes.ViewSession, Guid.NewGuid().ToString()),
            new Claim(CustomClaimTypes.ViewerId, Guid.NewGuid().ToString()));
        Assert.NotEqual(HttpStatusCode.NoContent, (await viewing.PostAsJsonAsync(Path, new { module = "CoreHR" })).StatusCode);

        Assert.Empty(await UsesAsync(factory));
    }
}
