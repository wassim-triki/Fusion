using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EY.HRPlatform.Identity.Tests.Features.SingleSignOn;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Tests.Features.Accounts;

/// <summary>
/// B-690: a company archived while its people are signed in ends their sessions at the next renewal, and its people
/// can't sign in again, so no page is left with a session every request is refused with.
/// </summary>
[Collection(SsoCollection.Name)]
public sealed class ClosedCompanySessionTests(SsoFixture fixture)
{
    private readonly Sso _sso = new(fixture);

    [SkippableFact]
    public async Task An_archived_company_ends_its_peoples_sessions_and_refuses_their_sign_in()
    {
        Skip.IfNot(fixture.Available, "No PostgreSQL connection configured.");
        var tenantId = await _sso.AddTenantAsync();
        var email = $"nadia.{Guid.NewGuid():N}@atlas.example";
        await _sso.AddMemberAsync(tenantId, email);
        var session = await _sso.LoginAsync(email);

        await _sso.WithDbAsync(db => db.Tenants.IgnoreQueryFilters().Where(tenant => tenant.Id == tenantId)
            .ExecuteUpdateAsync(set => set.SetProperty(tenant => tenant.IsArchived, true).SetProperty(tenant => tenant.IsActive, false)));

        var refresh = await _sso.Factory.CreateClient().PostAsJsonAsync("/api/identity/auth/refresh",
            new { refreshToken = session.GetProperty("refreshToken").GetString() });
        Assert.Equal(HttpStatusCode.Forbidden, refresh.StatusCode);
        Assert.Equal("company_closed", await CodeAsync(refresh));

        var signIn = await _sso.Factory.CreateClient().PostAsJsonAsync("/api/identity/auth/login",
            new { email, password = SsoFixture.Password });
        Assert.Equal(HttpStatusCode.Forbidden, signIn.StatusCode);
        Assert.Equal("company_closed", await CodeAsync(signIn));

        // A wrong password learns nothing about the company.
        await _sso.LoginAsync(email, "Wrong-42-password", HttpStatusCode.Unauthorized);
    }

    private static async Task<string?> CodeAsync(HttpResponseMessage response)
    {
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return body.RootElement.GetProperty("details").GetProperty("code").GetString();
    }
}
