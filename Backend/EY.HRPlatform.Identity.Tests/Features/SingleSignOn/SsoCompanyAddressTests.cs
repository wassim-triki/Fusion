using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EY.HRPlatform.Identity.Features.SingleSignOn;
using EY.HRPlatform.Identity.Infrastructure.Services;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Tests.Features.SingleSignOn;

/// <summary>
/// B-542: every company signs in at its own address. The shell names the address's company in a header; discovery
/// offers that company's ways at once, sends a domain another company proved to that company's address, and a flow
/// started on a company's address is carried back there from Fusion's one callback, where only its own browser can
/// collect it.
/// </summary>
[Collection(SsoCollection.Name)]
public sealed class SsoCompanyAddressTests(SsoFixture fixture)
{
    private readonly Sso _sso = new(fixture);
    private bool Available => fixture.Available;

    [SkippableFact]
    public async Task A_company_address_offers_its_ways_at_once_and_Fusions_own_offers_Microsoft_and_Google()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var (_, slug, domain) = await CompanyAsync();

        var own = await DiscoverAsync(null, null);
        Assert.True(own.GetProperty("password").GetBoolean());
        Assert.Equal(["microsoft", "google"], Keys(own));

        var company = await DiscoverAsync(null, slug);
        Assert.True(company.GetProperty("password").GetBoolean());
        Assert.Equal(["company", "microsoft", "google"], Keys(company));

        // An address the shell doesn't recognise, or one that isn't a host label, is Fusion's own.
        Assert.Equal(["microsoft", "google"], Keys(await DiscoverAsync(null, "no-such-company")));
        Assert.Equal(["microsoft", "google"], Keys(await DiscoverAsync(null, $"{slug}.evil.example")));

        // An unproved address on the company's own sign-in: no company way, its switches still apply.
        Assert.Equal(["microsoft", "google"], Keys(await DiscoverAsync($"someone@{Sso.UniqueDomain()}", slug)));
        Assert.Equal(["company", "microsoft", "google"], Keys(await DiscoverAsync($"aicha@{domain}", slug)));
        Assert.Equal(JsonValueKind.Null, (await DiscoverAsync($"aicha@{domain}", slug)).GetProperty("address").ValueKind);
    }

    [SkippableFact]
    public async Task A_company_that_requires_its_provider_offers_only_it_with_the_password_for_administrators()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var (_, slug, _) = await CompanyAsync(required: true);

        var ways = await DiscoverAsync(null, slug);

        Assert.False(ways.GetProperty("password").GetBoolean());
        Assert.True(ways.GetProperty("passwordForAdministratorsOnly").GetBoolean());
        Assert.Equal(["company"], Keys(ways));
    }

    [SkippableFact]
    public async Task A_domain_a_company_proved_continues_at_that_companys_address()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var (_, slug, domain) = await CompanyAsync();
        var (_, otherSlug, _) = await CompanyAsync();
        var email = $"aicha@{domain}";

        var own = await DiscoverAsync(email, null);
        var elsewhere = await DiscoverAsync(email, otherSlug);

        var expected = $"http://{slug}.localhost:3000/auth/signin?email={Uri.EscapeDataString(email)}";
        Assert.Equal(expected, own.GetProperty("address").GetString());
        Assert.Empty(Keys(own));
        Assert.False(own.GetProperty("password").GetBoolean());
        Assert.Equal(expected, elsewhere.GetProperty("address").GetString());
    }

    [SkippableFact]
    public async Task A_flow_started_on_a_company_address_is_carried_back_there_and_collected_by_its_browser()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var (acme, slug, domain) = await CompanyAsync();
        var person = await _sso.AddMemberAsync(acme, $"nour@{domain}");
        var browser = At(slug);

        var (authorize, _) = await _sso.StartAsync(browser, new { purpose = "signIn", provider = "google", email = person.Email });
        var callback = await _sso.AtProviderAsync(browser, authorize!, Sso.Person(person.Email!));
        Assert.StartsWith($"{SsoFixture.Origin}/api/identity/sso/callback/google?", callback.ToString());

        // Fusion's callback does nothing with the answer: it carries it to the company's address.
        var forwarded = await _sso.CallbackAsync(browser, callback);
        Assert.Equal($"http://{slug}.localhost:3000{callback.PathAndQuery}&hop=1", forwarded.ToString());
        Assert.Equal(0, await _sso.CountAsync(db => db.SsoFlows.Where(item => item.Company == slug && item.CompletedAt != null)));

        // A browser without the flow's cookie gets nothing there, and the flow stays its own browser's.
        var stranger = _sso.Browser();
        var strangerLanding = await _sso.CallbackAsync(stranger, forwarded);
        Assert.Equal(HttpStatusCode.NotFound, (await _sso.ResultAsync(stranger)).Status);
        Assert.DoesNotContain("hop", strangerLanding.ToString());

        var landing = await _sso.CallbackAsync(browser, forwarded);
        Assert.Equal($"http://{slug}.localhost:3000/auth/sso/complete", landing.ToString());
        var (status, data) = await _sso.ResultAsync(browser);
        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(person.Id.ToString(), Sso.Session(data, "userId"));

        // The answer is never carried twice: a replay at Fusion's address isn't forwarded.
        Assert.DoesNotContain("hop=", (await _sso.CallbackAsync(browser, callback)).ToString());
    }

    [SkippableFact]
    public async Task A_flow_that_ran_late_is_still_carried_back_to_its_company_address_and_refused_there_as_expired()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var (acme, slug, domain) = await CompanyAsync();
        var person = await _sso.AddMemberAsync(acme, $"late@{domain}");
        var browser = At(slug);
        var (authorize, _) = await _sso.StartAsync(browser, new { purpose = "signIn", provider = "google", email = person.Email });
        var callback = await _sso.AtProviderAsync(browser, authorize!, Sso.Person(person.Email!));
        var state = Microsoft.AspNetCore.WebUtilities.QueryHelpers.ParseQuery(callback.Query)["state"].ToString();
        await _sso.WithDbAsync(db => db.Database.ExecuteSqlRawAsync(
            "UPDATE identity.\"SsoFlows\" SET \"ExpiresAt\" = now() - interval '1 minute' WHERE \"State\" = {0}", state));

        // Only the company's address holds the browser's flow: the late answer goes there, not to a bare sign-in.
        var forwarded = await _sso.CallbackAsync(browser, callback);
        Assert.Equal($"http://{slug}.localhost:3000{callback.PathAndQuery}&hop=1", forwarded.ToString());

        var landing = await _sso.CallbackAsync(browser, forwarded);
        Assert.Equal($"http://{slug}.localhost:3000/auth/sso/complete", landing.ToString());
        Assert.Equal(SsoRefusals.Expired, Sso.RefusalCode((await _sso.ResultAsync(browser)).Data));
    }

    [SkippableFact]
    public async Task A_company_address_starts_its_own_provider_without_an_address_and_Fusions_own_cannot()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var (acme, slug, domain) = await CompanyAsync();
        var person = await _sso.AddMemberAsync(acme, $"rim@{domain}");

        var (refused, response) = await _sso.StartAsync(_sso.Browser(), new { purpose = "signIn", provider = "company" });
        Assert.Null(refused);
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);

        var browser = At(slug);
        var (authorize, _) = await _sso.StartAsync(browser, new { purpose = "signIn", provider = "company" });
        var callback = await _sso.AtProviderAsync(browser, authorize!, Sso.Person(person.Email!));
        await _sso.CallbackAsync(browser, await _sso.CallbackAsync(browser, callback));
        Assert.Equal(person.Id.ToString(), Sso.Session((await _sso.ResultAsync(browser)).Data, "userId"));
    }

    [SkippableFact]
    public async Task A_company_provider_reached_from_a_company_address_still_vouches_only_for_its_proved_domains()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var (_, slug, _) = await CompanyAsync();
        var outsider = await _sso.AddMemberAsync(await _sso.AddTenantAsync(), $"sami@{Sso.UniqueDomain()}");
        var browser = At(slug);

        var (authorize, _) = await _sso.StartAsync(browser, new { purpose = "signIn", provider = "company" });
        var callback = await _sso.AtProviderAsync(browser, authorize!, Sso.Person(outsider.Email!));
        await _sso.CallbackAsync(browser, await _sso.CallbackAsync(browser, callback));

        Assert.Equal(SsoRefusals.NoAccount, Sso.RefusalCode((await _sso.ResultAsync(browser)).Data));
    }

    [SkippableFact]
    public async Task A_password_on_another_companys_address_issues_nothing_and_names_the_accounts_own_address()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var (acme, slug, domain) = await CompanyAsync();
        var (_, otherSlug, _) = await CompanyAsync();
        var person = await _sso.AddMemberAsync(acme, $"lina@{domain}");

        var elsewhere = await LoginAtAsync(otherSlug, person.Email!);
        Assert.Equal(HttpStatusCode.Conflict, elsewhere.StatusCode);
        var body = await elsewhere.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(!body.TryGetProperty("data", out var issued) || issued.ValueKind == JsonValueKind.Null);
        var details = body.GetProperty("details");
        Assert.Equal(SsoRefusals.OtherCompany, details.GetProperty("code").GetString());
        Assert.Equal($"http://{slug}.localhost:3000/auth/signin?email={Uri.EscapeDataString(person.Email!)}",
            details.GetProperty("address").GetString());
        Assert.Equal(0, await _sso.CountAsync(db => db.RefreshTokens.IgnoreQueryFilters().Where(item => item.UserId == person.Id)));

        // A wrong password learns nothing about where the account belongs.
        var wrong = await LoginAtAsync(otherSlug, person.Email!, "Wrong@123456");
        Assert.Equal(HttpStatusCode.Unauthorized, wrong.StatusCode);

        // Its own company's address and Fusion's own sign it in.
        Assert.Equal(HttpStatusCode.OK, (await LoginAtAsync(slug, person.Email!)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await LoginAtAsync(null, person.Email!)).StatusCode);
    }

    [SkippableFact]
    public async Task An_operator_on_a_company_address_is_sent_to_Fusions_own()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var (_, slug, _) = await CompanyAsync();
        var operatorAccount = await _sso.AddMemberAsync(await _sso.AddTenantAsync(), $"ops@{Sso.UniqueDomain()}");
        await _sso.WithDbAsync(async db =>
        {
            db.TenantMemberships.RemoveRange(db.TenantMemberships.IgnoreQueryFilters().Where(item => item.UserId == operatorAccount.Id));
            if (!await db.Roles.AnyAsync(role => role.Name == PlatformRole.PlatformAdmin))
                db.Roles.Add(new IdentityRole<Guid> { Id = Guid.NewGuid(), Name = PlatformRole.PlatformAdmin, NormalizedName = PlatformRole.PlatformAdmin.ToUpperInvariant() });
            await db.SaveChangesAsync();
            var role = await db.Roles.SingleAsync(item => item.Name == PlatformRole.PlatformAdmin);
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = operatorAccount.Id, RoleId = role.Id });
            await db.SaveChangesAsync();
        });

        var refused = await LoginAtAsync(slug, operatorAccount.Email!);
        Assert.Equal(HttpStatusCode.Conflict, refused.StatusCode);
        Assert.Equal(SsoRefusals.OtherCompany, await Sso.ProblemCode(refused));
        Assert.Equal(HttpStatusCode.OK, (await LoginAtAsync(null, operatorAccount.Email!)).StatusCode);
    }

    [SkippableFact]
    public async Task A_provider_sign_in_started_on_another_companys_address_is_refused_with_the_accounts_own_address()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var (acme, slug, domain) = await CompanyAsync();
        var (_, otherSlug, _) = await CompanyAsync();
        var person = await _sso.AddMemberAsync(acme, $"omar@{domain}");
        var browser = At(otherSlug);

        var (authorize, _) = await _sso.StartAsync(browser, new { purpose = "signIn", provider = "google" });
        var callback = await _sso.AtProviderAsync(browser, authorize!, Sso.Person(person.Email!));
        await _sso.CallbackAsync(browser, await _sso.CallbackAsync(browser, callback));
        var (_, data) = await _sso.ResultAsync(browser);

        Assert.Equal(SsoRefusals.OtherCompany, Sso.RefusalCode(data));
        Assert.Equal(JsonValueKind.Null, data.GetProperty("session").ValueKind);
        Assert.Equal($"http://{slug}.localhost:3000/auth/signin?email={Uri.EscapeDataString(person.Email!)}",
            data.GetProperty("refusal").GetProperty("address").GetString());
    }

    private async Task<HttpResponseMessage> LoginAtAsync(string? slug, string email, string password = SsoFixture.Password)
        => await (slug is null ? _sso.Browser() : At(slug)).PostAsJsonAsync("/api/identity/auth/login", new { email, password });

    private HttpClient At(string slug)
    {
        var browser = _sso.Browser();
        browser.DefaultRequestHeaders.Add(CompanyAddress.Header, slug);
        return browser;
    }

    private async Task<JsonElement> DiscoverAsync(string? email, string? slug)
    {
        var browser = slug is null ? _sso.Browser() : At(slug);
        var query = email is null ? "" : $"?email={Uri.EscapeDataString(email)}";
        return (await browser.GetFromJsonAsync<JsonElement>($"/api/identity/sso/discover{query}")).GetProperty("data");
    }

    private static string[] Keys(JsonElement ways)
        => ways.GetProperty("providers").EnumerateArray().Select(way => way.GetProperty("key").GetString()!).ToArray();

    /// <summary>A company with a tested connection of its own and one proved domain.</summary>
    private async Task<(Guid Tenant, string Slug, string Domain)> CompanyAsync(bool required = false)
    {
        var tenant = await _sso.AddTenantAsync();
        var domain = Sso.UniqueDomain();
        var admin = await _sso.AddMemberAsync(tenant, $"admin@{domain}", administrator: true);
        await _sso.ConnectAsync(tenant, admin.Id, [domain], required: required);
        var slug = await _sso.WithDbAsync(db => db.Tenants.Where(item => item.Id == tenant).Select(item => item.Slug).SingleAsync());
        return (tenant, slug, domain);
    }
}
