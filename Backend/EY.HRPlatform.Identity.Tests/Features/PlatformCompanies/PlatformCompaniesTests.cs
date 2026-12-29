using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text;
using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Features.PlatformCompanies;
using EY.HRPlatform.Identity.Features.TenantProvisioning;
using EY.HRPlatform.Identity.Infrastructure.Core;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using EY.HRPlatform.Identity.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Tests.Features.PlatformCompanies;

/// <summary>
/// B-559: Platform's picture of every company (stage, marks, weekly sign-ins, Core HR's headcount and imports) and the
/// activity across companies. Only Fusion's operators read it.
/// </summary>
public sealed class PlatformCompaniesTests : IAsyncLifetime
{
    private readonly RelationalTestDatabase _databases = new();
    private bool Available => _databases.Available;

    public Task InitializeAsync() => Task.CompletedTask;

    public Task DisposeAsync() => _databases.DisposeAsync().AsTask();

    private static string Token(params string[] roles)
    {
        var claims = new List<Claim> { new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()) };
        claims.AddRange(roles.Select(role => new Claim(ClaimTypes.Role, role)));
        var token = new JwtSecurityToken("EY.HRPlatform.Identity", "EY.HRPlatform", claims,
            expires: DateTime.UtcNow.AddMinutes(5),
            signingCredentials: TestAccessTokens.SigningKey.Credentials);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    [Theory]
    [InlineData("/api/identity/platform-admin/companies")]
    public async Task Only_a_platform_administrator_may_read_the_companies(string path)
    {
        await using var factory = new IdentityApiFactory();

        Assert.Equal(HttpStatusCode.Unauthorized, (await factory.CreateClient().GetAsync(path)).StatusCode);

        foreach (var roles in new[] { new[] { PlatformRole.OrgAdmin, PlatformRole.HRAdmin }, new[] { PlatformRole.Employee }, Array.Empty<string>() })
        {
            var client = factory.CreateClient();
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Token(roles));
            Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync(path)).StatusCode);
        }

        var platform = factory.CreateClient();
        platform.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Token(PlatformRole.PlatformAdmin));
        Assert.Equal(HttpStatusCode.OK, (await platform.GetAsync(path)).StatusCode);
    }

    [Fact]
    public async Task Only_a_platform_administrator_may_mark_a_sandbox()
    {
        await using var factory = new IdentityApiFactory();
        var path = $"/api/identity/platform-admin/tenants/{Guid.NewGuid()}/sandbox";
        HttpContent Body() => new StringContent("{\"sandbox\":true}", Encoding.UTF8, "application/json");

        Assert.Equal(HttpStatusCode.Unauthorized, (await factory.CreateClient().PutAsync(path, Body())).StatusCode);
        foreach (var roles in new[] { new[] { PlatformRole.OrgAdmin, PlatformRole.HRAdmin }, new[] { PlatformRole.Employee } })
        {
            var client = factory.CreateClient();
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Token(roles));
            Assert.Equal(HttpStatusCode.Forbidden, (await client.PutAsync(path, Body())).StatusCode);
        }

        // Allowed through; the company doesn't exist.
        var platform = factory.CreateClient();
        platform.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Token(PlatformRole.PlatformAdmin));
        Assert.Equal(HttpStatusCode.NotFound, (await platform.PutAsync(path, Body())).StatusCode);
    }

    private static readonly Guid Actor = Guid.NewGuid();

    private sealed class SilentBootstrapDelivery : IBootstrapInvitationDelivery
    {
        public Task DeliverAsync(Guid invitationId, string email, BootstrapCredential credential,
            Guid initiatedByAccountId, CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    private static async Task<Guid> ProvisionAsync(AppIdentityDbContext db, string name)
    {
        var provisioned = await new TenantProvisioningService(db, new SilentBootstrapDelivery()).ProvisionAsync(new ProvisionTenantRequest
        {
            Name = name,
            TimeZone = "Africa/Tunis",
            AdministratorEmail = $"admin@{name.ToLowerInvariant()}.example",
            AdministratorFirstName = "Yasmine",
            AdministratorLastName = name,
            IdempotencyKey = $"companies-{Guid.NewGuid():N}",
            Modules = [TenantModule.Performance],
        }, Actor);
        Assert.True(provisioned.IsSuccess);
        return provisioned.Value.TenantId;
    }
}
