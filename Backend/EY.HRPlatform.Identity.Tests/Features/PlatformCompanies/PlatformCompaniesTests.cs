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
using Microsoft.IdentityModel.Tokens;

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

    private const string TestSecret = "integration-test-secret-please-change";

    private static string Token(params string[] roles)
    {
        var claims = new List<Claim> { new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()) };
        claims.AddRange(roles.Select(role => new Claim(ClaimTypes.Role, role)));
        var token = new JwtSecurityToken("EY.HRPlatform.Identity", "EY.HRPlatform", claims,
            expires: DateTime.UtcNow.AddMinutes(5),
            signingCredentials: new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(TestSecret)), SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    [Theory]
    [InlineData("/api/identity/platform-admin/companies")]
    [InlineData("/api/identity/platform-admin/activity")]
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

    private sealed class FakeCoreFacts : ICoreCompanyFacts
    {
        public Dictionary<Guid, CoreCompanyFact?> Facts { get; } = [];

        public Task<CoreCompanyFact?> GetAsync(Guid tenantId, CancellationToken cancellationToken)
            => Task.FromResult(Facts.GetValueOrDefault(tenantId));
    }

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

    [SkippableFact]
    public async Task Each_company_reads_its_stage_marks_weeks_and_Core_HR_facts()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var db = await _databases.CreateAsync("fusion_companies");
        db.Users.Add(new ApplicationUser
        {
            Id = Actor, UserName = "platform@fusion.example", Email = "platform@fusion.example",
            FirstName = "Platform", LastName = "Admin", IsActive = true,
        });
        await db.SaveChangesAsync();

        var waiting = await ProvisionAsync(db, "Sfax");
        var running = await ProvisionAsync(db, "Medina");
        var paused = await ProvisionAsync(db, "Kairouan");

        // Medina and Kairouan were activated; nobody administers them any more, and Kairouan is paused.
        foreach (var id in new[] { running, paused })
        {
            var tenant = await db.Tenants.IgnoreQueryFilters().SingleAsync(item => item.Id == id);
            tenant.CompleteAdministratorActivation();
            db.TenantBootstrapAuditEvents.Add(TenantBootstrapAuditEvent.Create(
                TenantBootstrapAuditEventType.BootstrapCompleted, id, Guid.NewGuid(), "Succeeded",
                occurredAt: DateTime.UtcNow.AddDays(-30)));
        }
        await db.SaveChangesAsync();
        Assert.True((await new TenantLifecycleService(db).DeactivateAsync(paused, Actor)).IsSuccess);

        // Two people signed in to Medina this week, one twice; one last week. Sfax's and Kairouan's weeks stay empty.
        var now = DateTime.UtcNow;
        var amira = Guid.NewGuid();
        await WeeklySignIns.RecordAsync(db, running, amira, now, default);
        await WeeklySignIns.RecordAsync(db, running, amira, now, default);
        await WeeklySignIns.RecordAsync(db, running, Guid.NewGuid(), now, default);
        await WeeklySignIns.RecordAsync(db, running, amira, now.AddDays(-7), default);

        // Amira opened Performance twice this week and once last week; Sfax hasn't Learning, so nothing counts there.
        await ModuleVisits.RecordAsync(db, running, amira, TenantModule.Performance, now, default);
        await ModuleVisits.RecordAsync(db, running, amira, TenantModule.Performance, now, default);
        await ModuleVisits.RecordAsync(db, running, amira, TenantModule.Performance, now.AddDays(-7), default);
        Assert.Equal(ModuleVisitOutcome.NotEntitled, await ModuleVisits.RecordAsync(db, waiting, amira, TenantModule.Learning, now, default));

        var core = new FakeCoreFacts();
        core.Facts[running] = new CoreCompanyFact(240, [
            new CoreImportFact(now.AddDays(-2), "Sami Gharbi", 12, 0),
            new CoreImportFact(now.AddDays(-20), "Sami Gharbi", 228, 31),
        ]);
        core.Facts[paused] = null; // Core HR couldn't answer for this one.

        db.ChangeTracker.Clear();
        var companies = await new PlatformCompaniesReader(db, core).GetCompaniesAsync(default);

        var sfax = companies.Single(item => item.TenantId == waiting);
        Assert.Equal(nameof(CompanyStage.WaitingOnAdministrator), sfax.Stage);
        Assert.Contains(sfax.Marks, mark => mark.Kind == nameof(CompanyMarkKind.WaitingOnAdministrator));
        Assert.Equal("Yasmine Sfax", sfax.Invitation!.Name);
        Assert.Contains("resend", sfax.Invitation.AllowedActions);
        Assert.Null(sfax.People);
        Assert.Equal(["CoreHR", "Performance"], sfax.Modules);
        Assert.Equal("Platform Admin opened Sfax with Core HR and Performance, and invited Yasmine Sfax", sfax.Latest!.Text);
        Assert.All(sfax.Weeks, week => Assert.Equal(0, week.SignedIn));

        var medina = companies.Single(item => item.TenantId == running);
        Assert.Equal(nameof(CompanyStage.Running), medina.Stage);
        Assert.Equal(nameof(CompanyStanding.Active), medina.Standing);
        Assert.Equal(240, medina.People);
        Assert.Equal(12, medina.LastImport!.People);
        Assert.Equal(PlatformCompaniesReader.Weeks, medina.Weeks.Count);
        Assert.Equal(2, medina.Weeks[^1].SignedIn);
        Assert.Equal(1, medina.Weeks[^2].SignedIn);
        Assert.Equal(TenantWeeklySignIn.WeekOf(now), medina.Weeks[^1].WeekStart);
        Assert.Contains(medina.Marks, mark => mark.Kind == nameof(CompanyMarkKind.NoAdministrator));
        Assert.Null(medina.Invitation);
        var performance = medina.ModuleUse.Single(use => use.Module == "Performance");
        Assert.Equal(PlatformCompaniesReader.Weeks, performance.Weeks.Count);
        Assert.Equal(1, performance.Weeks[^1].SignedIn);
        Assert.Equal(1, performance.Weeks[^2].SignedIn);
        Assert.All(medina.ModuleUse.Single(use => use.Module == "CoreHR").Weeks, week => Assert.Equal(0, week.SignedIn));
        Assert.Equal(["CoreHR", "Performance"], sfax.ModuleUse.Select(use => use.Module));
        Assert.Equal("Platform Admin opened Medina with Core HR and Performance, and invited Yasmine Medina", medina.Latest!.Text);

        var kairouan = companies.Single(item => item.TenantId == paused);
        Assert.Equal(nameof(CompanyStanding.Paused), kairouan.Standing);
        Assert.NotNull(kairouan.PausedAt);
        Assert.Null(kairouan.People);
        Assert.Equal(nameof(CompanyStage.Activated), kairouan.Stage);
        // A paused company can't be rescued; it isn't marked as having nobody to sign in.
        Assert.DoesNotContain(kairouan.Marks, mark => mark.Kind == nameof(CompanyMarkKind.NoAdministrator));
        Assert.Equal("Platform Admin paused Kairouan", kairouan.Latest!.Text);
        Assert.Contains(kairouan.ComingUp, item => item.Kind == "PausedTwoWeeks");
    }

    [SkippableFact]
    public async Task Activity_narrows_to_one_company_and_one_kind()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var db = await _databases.CreateAsync("fusion_companies_activity");
        var atlas = await ProvisionAsync(db, "Atlas");
        var borealis = await ProvisionAsync(db, "Borealis");
        Assert.True((await new TenantProductService(db, new EY.HRPlatform.Identity.Features.AccessProfiles.AccessProfileService(db, RelationalTestDatabase.CreateUserManager(db)))
            .SetEnabledAsync(atlas, "assistant", true, Actor)).IsSuccess);

        var core = new FakeCoreFacts();
        core.Facts[atlas] = new CoreCompanyFact(58, [new CoreImportFact(DateTime.UtcNow, "Leila Ben Salem", 58, 1)]);
        var reader = new PlatformCompaniesReader(db, core);

        var all = await reader.GetActivityAsync(new CompanyActivityQuery(null, null, null, 0), default);
        Assert.Contains(all, entry => entry.TenantId == borealis);
        Assert.Equal(all.OrderByDescending(entry => entry.OccurredAt).Select(entry => entry.OccurredAt), all.Select(entry => entry.OccurredAt));

        var atlasOnly = await reader.GetActivityAsync(new CompanyActivityQuery(atlas, null, null, 0), default);
        Assert.All(atlasOnly, entry => Assert.Equal(atlas, entry.TenantId));
        Assert.Contains(atlasOnly, entry => entry.Text == "Atlas brought in 58 people and 1 unit");
        Assert.Contains(atlasOnly, entry => entry.Text == "Fusion turned on Ask Fusion for Atlas");

        var modules = await reader.GetActivityAsync(new CompanyActivityQuery(null, CompanyActivityKind.Modules, null, 0), default);
        Assert.Single(modules);
    }

    [SkippableFact]
    public async Task Events_read_in_the_names_of_the_moment()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var db = await _databases.CreateAsync("fusion_companies_stories");
        db.Users.Add(new ApplicationUser
        {
            Id = Actor, UserName = "platform@fusion.example", Email = "platform@fusion.example",
            FirstName = "Platform", LastName = "Admin", IsActive = true,
        });
        await db.SaveChangesAsync();
        var tenant = await ProvisionAsync(db, "Gabes");
        Assert.True((await new TenantProfileService(db).RenameAsync(tenant, "Gabes Ceramics", Actor)).IsSuccess);
        Assert.True((await new TenantLifecycleService(db).DeactivateAsync(tenant, Actor)).IsSuccess);

        // The operator is renamed afterwards; what they did keeps the name they had.
        var actor = await db.Users.SingleAsync(user => user.Id == Actor);
        actor.FirstName = "Someone";
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();

        var activity = await new PlatformCompaniesReader(db, new FakeCoreFacts())
            .GetActivityAsync(new CompanyActivityQuery(tenant, null, null, 0), default);
        Assert.Equal([
            "Platform Admin paused Gabes Ceramics",
            "Platform Admin renamed Gabes to Gabes Ceramics",
            "Platform Admin opened Gabes Ceramics with Core HR and Performance, and invited Yasmine Gabes",
        ], activity.Select(entry => entry.Text));

        var provisioned = await db.TenantBootstrapAuditEvents.SingleAsync(item => item.TenantId == tenant
            && item.EventType == TenantBootstrapAuditEventType.TenantProvisioned);
        Assert.Equal(["CoreHR", "Performance"], CompanyEventStory.Read(provisioned.Metadata)!.Modules);
    }

    [SkippableFact]
    public async Task A_company_opens_in_its_colour_with_its_logo()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var db = await _databases.CreateAsync("fusion_companies_brand");
        var service = new TenantProvisioningService(db, new SilentBootstrapDelivery());
        var png = Convert.ToBase64String(EY.HRPlatform.Identity.Tests.Controllers.BrandControllerTests.Png());
        ProvisionTenantRequest Request(string key, string? colour, string? logo) => new()
        {
            Name = "Monastir Textiles", TimeZone = "Africa/Tunis", AdministratorEmail = "hela@monastir.example",
            IdempotencyKey = key, BrandColor = colour, LogoPng = logo,
        };

        var badColour = await service.ProvisionAsync(Request("brand-1", "blue", null), Actor);
        Assert.Equal("provisioning.color_invalid", badColour.Error.Code);
        var badLogo = await service.ProvisionAsync(Request("brand-2", null, Convert.ToBase64String("<svg/>"u8.ToArray())), Actor);
        Assert.Equal("provisioning.logo_invalid", badLogo.Error.Code);
        Assert.False(await db.Tenants.IgnoreQueryFilters().AnyAsync());

        var opened = await service.ProvisionAsync(Request("brand-3", "#1F4E8C", $"data:image/png;base64,{png}"), Actor);
        Assert.True(opened.IsSuccess);
        var tenant = await db.Tenants.IgnoreQueryFilters().SingleAsync(item => item.Id == opened.Value.TenantId);
        Assert.Equal("#1f4e8c", tenant.BrandColor);
        var logo = await db.TenantLogos.SingleAsync(item => item.TenantId == tenant.Id);
        Assert.Equal(tenant.LogoVersion, logo.Version);

        // The same key with another colour is a different request.
        var other = await service.ProvisionAsync(Request("brand-3", "#000000", $"data:image/png;base64,{png}"), Actor);
        Assert.Equal("provisioning.idempotency_conflict", other.Error.Code);
    }

    [SkippableFact]
    public async Task A_person_counts_once_a_week_from_Monday_to_Sunday()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var db = await _databases.CreateAsync("fusion_weekly_signins");
        var tenant = await ProvisionAsync(db, "Nabeul");
        var person = Guid.NewGuid();
        var monday = new DateTime(2026, 11, 23, 8, 0, 0, DateTimeKind.Utc);

        await WeeklySignIns.RecordAsync(db, tenant, person, monday, default);
        await WeeklySignIns.RecordAsync(db, tenant, person, monday.AddHours(1), default);
        await WeeklySignIns.RecordAsync(db, tenant, person, monday.AddDays(6), default);
        await WeeklySignIns.RecordAsync(db, tenant, person, monday.AddDays(7), default);

        var rows = await db.TenantWeeklySignIns.Where(row => row.TenantId == tenant).OrderBy(row => row.WeekStart).ToListAsync();
        Assert.Equal([new DateOnly(2026, 11, 23), new DateOnly(2026, 11, 30)], rows.Select(row => row.WeekStart));
    }

    [SkippableFact]
    public async Task A_sandbox_stays_out_of_the_feed_and_old_failures_stop_alarming()
    {
        Skip.IfNot(Available, "No PostgreSQL connection configured.");
        var db = await _databases.CreateAsync("fusion_companies_sandbox");
        var customer = await ProvisionAsync(db, "Sousse");
        var practice = await ProvisionAsync(db, "Practice");
        Assert.True((await new TenantProfileService(db).SetSandboxAsync(practice, true)).IsSuccess);
        Assert.Equal("tenant.not_found", (await new TenantProfileService(db).SetSandboxAsync(Guid.NewGuid(), true)).Error.Code);

        // Sousse's first invitation bounced; a later one got through and the administrator took over.
        var tenant = await db.Tenants.IgnoreQueryFilters().SingleAsync(item => item.Id == customer);
        tenant.CompleteAdministratorActivation();
        db.TenantBootstrapAuditEvents.Add(TenantBootstrapAuditEvent.Create(
            TenantBootstrapAuditEventType.InvitationDeliveryAttempted, customer, Guid.NewGuid(), "Failed",
            occurredAt: DateTime.UtcNow.AddDays(-3)));
        db.TenantBootstrapAuditEvents.Add(TenantBootstrapAuditEvent.Create(
            TenantBootstrapAuditEventType.BootstrapCompleted, customer, Guid.NewGuid(), "Succeeded",
            occurredAt: DateTime.UtcNow.AddDays(-2)));
        db.AccessAuditEvents.Add(AccessAuditEvent.Create(
            tenantId: customer, actorUserId: null, actorName: string.Empty, actorRole: "Administrator",
            action: EY.HRPlatform.Identity.Features.TenantAdministration.AccessAuditActions.AuthorityRecognized,
            resourceType: EY.HRPlatform.Identity.Features.TenantAdministration.AccessAuditActions.ResourceTypeAdministrator,
            resourceId: Guid.NewGuid().ToString(), summary: "Became the first administrator.",
            beforeJson: null, afterJson: null, correlationId: Guid.NewGuid().ToString()));
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();

        var reader = new PlatformCompaniesReader(db, new FakeCoreFacts());
        var companies = await reader.GetCompaniesAsync(default);
        Assert.True(companies.Single(item => item.TenantId == practice).Sandbox);
        Assert.False(companies.Single(item => item.TenantId == customer).Sandbox);

        var feed = await reader.GetActivityAsync(new CompanyActivityQuery(null, null, null, 0), default);
        Assert.DoesNotContain(feed, entry => entry.TenantId == practice);
        Assert.DoesNotContain(feed, entry => entry.Text == "Became the first administrator.");
        var bounced = feed.Single(entry => entry.Text.EndsWith("couldn't be delivered"));
        Assert.False(bounced.Warn);

        // On its own page a sandbox still tells its story.
        var own = await reader.GetActivityAsync(new CompanyActivityQuery(practice, null, null, 0), default);
        Assert.NotEmpty(own);
    }
}
