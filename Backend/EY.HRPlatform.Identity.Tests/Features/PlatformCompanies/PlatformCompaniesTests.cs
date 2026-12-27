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
    [InlineData("/api/identity/platform-admin/activity")]
    [InlineData("/api/identity/platform-admin/health")]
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

    /// <summary>Ask Fusion refusing an anonymous caller is running; a gateway answering for a dead service isn't.</summary>
    [Fact]
    public async Task Health_says_which_services_answer_and_asks_Learning_only_once_a_company_has_it()
    {
        await using var db = TestDbContextFactory.CreateWithoutTenant();
        using var gateway = new HttpClient(new Gateway()) { BaseAddress = new Uri("http://gateway.test/") };

        var health = await new PlatformHealthReader(gateway, db).GetAsync(default);

        Assert.Equal(["SignIn", "CoreHR", "Performance", "Assistant"], health.Services.Select(service => service.Name));
        Assert.Equal([true, true, false, true], health.Services.Select(service => service.Running));
        Assert.Null(health.LastEmail);
    }

    private sealed class Gateway : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            => Task.FromResult(new HttpResponseMessage(request.RequestUri!.AbsolutePath switch
            {
                "/api/corehr/health/ready" => HttpStatusCode.OK,
                "/api/assistant/health" => HttpStatusCode.Unauthorized,
                _ => HttpStatusCode.BadGateway,
            }));
    }

    /// <summary>The last number is this week, which isn't over and never counts.</summary>
    [Theory]
    [InlineData(new[] { 13, 26, 25, 21, 15, 15, 9 }, true)]
    [InlineData(new[] { 137, 136, 136, 121, 118, 40 }, false)]
    [InlineData(new[] { 20, 30, 10, 12, 2 }, false)]
    public void Sign_ins_fall_after_three_finished_weeks_that_lost_a_third(int[] signedIn, bool falling)
    {
        var monday = new DateOnly(2026, 10, 5);
        var weeks = signedIn.Select((count, index) => new CompanyWeekDto(monday.AddDays(7 * index), count)).ToList();

        Assert.Equal(falling ? monday.AddDays(14) : null, PlatformCompaniesReader.SignInsFallingSince(weeks));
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

        // Sfax's invitation went out: a sent delivery is no activity line, only a failed one is (it once read every
        // attempt that wasn't "Succeeded" as undelivered, and delivery writes Sent).
        db.TenantBootstrapAuditEvents.Add(TenantBootstrapAuditEvent.Create(
            TenantBootstrapAuditEventType.InvitationDeliveryAttempted, waiting, Guid.NewGuid(),
            nameof(InvitationDeliveryOutcome.Sent), occurredAt: DateTime.UtcNow));
        await db.SaveChangesAsync();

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
}
