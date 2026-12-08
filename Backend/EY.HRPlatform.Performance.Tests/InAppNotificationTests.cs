using System.Net;
using System.Net.Http.Json;
using EY.HRPlatform.Performance.Infrastructure.Core;
using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Calibration;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Notifications;
using EY.HRPlatform.Performance.Domain.Plans;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Features.Notifications;
using EY.HRPlatform.Performance.Features.Settings;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>D-30: every emailed transition also notifies in the app, once, with its transition, and only its recipient sees it.</summary>
public sealed class InAppNotificationTests
{
    private static readonly PlanSubmissionFacts Ready = new(1, true, 100m, true, false, PlanAlignmentPolicy.Optional);

    private static EmployeePlan SubmittedPlan(Guid tenant, Guid employee, Guid manager)
    {
        var plan = EmployeePlan.Create(tenant, Guid.NewGuid(), Guid.NewGuid(), employee, "Nour", null, manager, "Lina");
        plan.Submit(employee, Ready);
        return plan;
    }

    [Theory]
    [InlineData(PerformanceNotificationKind.PlanSubmitted, "Nour submitted their plan", true)]
    [InlineData(PerformanceNotificationKind.PlanReturned, "Your plan was returned", false)]
    [InlineData(PerformanceNotificationKind.PlanApproved, "Your plan was approved", false)]
    public async Task A_plan_transition_creates_one_notification_for_the_email_recipient(
        PerformanceNotificationKind kind, string title, bool toManager)
    {
        var store = TestStore.ForNewTenant();
        var employee = Guid.NewGuid(); var manager = Guid.NewGuid();
        var plan = SubmittedPlan(store.TenantId, employee, manager);
        if (kind == PerformanceNotificationKind.PlanReturned) plan.Return(manager, "Add a measure");
        if (kind == PerformanceNotificationKind.PlanApproved) plan.Approve(manager);
        await using (var db = store.NewContext())
        {
            var notifications = new PerformanceNotifications(db);
            notifications.EnqueuePlan(plan, kind, kind == PerformanceNotificationKind.PlanSubmitted ? "Nour" : "Lina");
            notifications.EnqueuePlan(plan, kind, "Nour");
            await db.SaveChangesAsync();
        }
        await using var verify = store.NewContext();
        var outbox = Assert.Single(await verify.OutboxMessages.ToListAsync());
        var notification = Assert.Single(await verify.Notifications.ToListAsync());
        Assert.Equal(toManager ? manager : employee, notification.RecipientEmployeeId);
        Assert.Equal(outbox.RecipientEmployeeId, notification.RecipientEmployeeId);
        Assert.Equal(outbox.DedupeKey, notification.DedupeKey);
        Assert.Equal(title, notification.EnglishTitle());
        Assert.Equal($"/performance/cycles/{plan.CycleId}/plans/{plan.Id}", notification.Href);
        // The face in the bell is whoever acted: the employee who submitted, the manager who decided.
        Assert.Equal(toManager ? employee : manager, notification.ActorEmployeeId);
        Assert.Null(notification.ReadAt);
    }

    // ── HTTP: feed and read ──────────────────────────────────────────────────

    private static readonly EffectivePermissionGrant[] SelfGrant = [new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self)];

    private static async Task<PerformanceNotification> SeedAsync(PerformanceApiFactory factory, Guid recipient, DateTime occurredAt,
        Guid? tenant = null, Guid? userId = null, Guid? actor = null)
    {
        var tenantId = tenant ?? factory.Store.TenantId;
        var plan = SubmittedPlan(tenantId, Guid.NewGuid(), recipient);
        var message = PerformanceOutboxMessage.ForPlan(tenantId, PerformanceNotificationKind.PlanSubmitted, recipient, plan.Id,
            plan.Decisions.Last().Id, new PlanNotificationPayload(plan.CycleId, plan.Id, "Nour"));
        var notification = PerformanceNotification.For(message, userId,
            PerformanceNotificationTemplates.ForPlan(plan, PerformanceNotificationKind.PlanSubmitted, "Nour") with { ActorEmployeeId = actor },
            occurredAt);
        await using var db = factory.Store.NewContext(TestTenantContext.WithTenant(tenantId));
        db.Notifications.Add(notification);
        await db.SaveChangesAsync();
        return notification;
    }

    private static async Task<JsonElement> Data(HttpResponseMessage response)
    {
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("data");
    }

    [Fact]
    public async Task The_feed_lists_only_the_callers_own_newest_first_with_the_unread_count()
    {
        await using var factory = new PerformanceApiFactory();
        var lina = Guid.NewGuid(); var other = Guid.NewGuid();
        var nour = Guid.NewGuid(); var karim = Guid.NewGuid();
        var older = await SeedAsync(factory, lina, DateTime.UtcNow.AddHours(-2), actor: karim);
        var newer = await SeedAsync(factory, lina, DateTime.UtcNow.AddMinutes(-5), actor: nour);
        await SeedAsync(factory, other, DateTime.UtcNow);
        await SeedAsync(factory, lina, DateTime.UtcNow, tenant: Guid.NewGuid());
        // Nour has a photo in Core, Karim doesn't.
        const string photoUrl = "/corehr/employees/people/E-NOUR/photo?v=abc";
        factory.Core.ById[nour] = new WorkforceSnapshot(nour, "E-NOUR", "Nour", "Nour", null, null, true, null, null, PhotoUrl: photoUrl);
        factory.Core.ById[karim] = new WorkforceSnapshot(karim, "E-KARIM", "Karim", "Karim", null, null, true, null, null);

        var page = await Data(await factory.CreateAuthenticatedClient(employeeId: lina, permissions: SelfGrant)
            .GetAsync("/api/performance/notifications"));
        var ids = page.GetProperty("items").EnumerateArray().Select(i => i.GetProperty("id").GetString()!).ToArray();
        Assert.Equal(new[] { newer.Id.ToString(), older.Id.ToString() }, ids);
        Assert.Equal(2, page.GetProperty("unreadCount").GetInt32());
        var first = page.GetProperty("items")[0];
        Assert.Equal("performance", first.GetProperty("module").GetString());
        Assert.Equal("PlanSubmitted", first.GetProperty("kind").GetString());
        Assert.Equal("Nour submitted their plan", first.GetProperty("title").GetString());
        Assert.Equal("plan", first.GetProperty("badge").GetString());
        Assert.Equal(photoUrl, first.GetProperty("actorPhotoUrl").GetString());
        Assert.Equal(JsonValueKind.Null, page.GetProperty("items")[1].GetProperty("actorPhotoUrl").ValueKind);
    }

    [Fact]
    public async Task Marking_read_changes_only_the_callers_own_and_is_idempotent()
    {
        await using var factory = new PerformanceApiFactory();
        var lina = Guid.NewGuid(); var other = Guid.NewGuid();
        var mine = await SeedAsync(factory, lina, DateTime.UtcNow.AddMinutes(-1));
        await SeedAsync(factory, lina, DateTime.UtcNow);
        var theirs = await SeedAsync(factory, other, DateTime.UtcNow);
        var client = factory.CreateAuthenticatedClient(employeeId: lina, permissions: SelfGrant);

        var one = await Data(await client.PostAsJsonAsync("/api/performance/notifications/read", new { ids = new[] { mine.Id } }));
        Assert.Equal(1, one.GetProperty("unreadCount").GetInt32());

        // Someone else's id answers exactly like an unknown one and stays unread.
        var foreign = await Data(await client.PostAsJsonAsync("/api/performance/notifications/read", new { ids = new[] { theirs.Id } }));
        var unknown = await Data(await client.PostAsJsonAsync("/api/performance/notifications/read", new { ids = new[] { Guid.NewGuid() } }));
        Assert.Equal(unknown.GetRawText(), foreign.GetRawText());
        await using (var db = factory.Store.NewContext())
            Assert.Null((await db.Notifications.SingleAsync(n => n.Id == theirs.Id)).ReadAt);

        var all = await Data(await client.PostAsJsonAsync("/api/performance/notifications/read", new { all = true }));
        Assert.Equal(0, all.GetProperty("unreadCount").GetInt32());
        var again = await Data(await client.PostAsJsonAsync("/api/performance/notifications/read", new { all = true }));
        Assert.Equal(0, again.GetProperty("unreadCount").GetInt32());
        await using (var db = factory.Store.NewContext())
            Assert.Null((await db.Notifications.SingleAsync(n => n.Id == theirs.Id)).ReadAt);

        Assert.Equal(HttpStatusCode.BadRequest,
            (await client.PostAsJsonAsync("/api/performance/notifications/read", new { })).StatusCode);
    }

    [Fact]
    public async Task A_tenant_without_Performance_is_refused()
    {
        await using var factory = new PerformanceApiFactory();
        var client = factory.CreateAuthenticatedClient(employeeId: Guid.NewGuid(), permissions: SelfGrant,
            modules: [ModuleEntitlements.CoreHR]);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/performance/notifications")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden,
            (await client.PostAsJsonAsync("/api/performance/notifications/read", new { all = true })).StatusCode);
    }

    // ── Relational: same transaction, retention purge, migration ──────────────

    [RelationalDatabaseFact]
    public async Task Notifications_commit_and_roll_back_with_their_transition_and_retention_purges_old_rows()
    {
        var baseConnection = Environment.GetEnvironmentVariable("FUSION_PERFORMANCE_RELATIONAL_TEST_CONNECTION")!;
        var name = $"fusion_perf_{Guid.NewGuid():N}";
        var connection = new NpgsqlConnectionStringBuilder(baseConnection) { Database = name, Pooling = false }.ConnectionString;
        var tenant = Guid.NewGuid();
        try
        {
            await RelationalTemplate.CreateDatabaseAsync(baseConnection, name);
            await using (var db = RelationalTests.CreateDb(connection, tenant))
            {
                await using var transaction = await db.Database.BeginTransactionAsync();
                new PerformanceNotifications(db).EnqueuePlan(SubmittedPlan(tenant, Guid.NewGuid(), Guid.NewGuid()),
                    PerformanceNotificationKind.PlanSubmitted, "Nour");
                await db.SaveChangesAsync();
                await transaction.RollbackAsync();
            }
            await using (var db = RelationalTests.CreateDb(connection, tenant))
            {
                Assert.Empty(await db.Notifications.ToListAsync());
                Assert.Empty(await db.OutboxMessages.ToListAsync());

                var plan = SubmittedPlan(tenant, Guid.NewGuid(), Guid.NewGuid());
                new PerformanceNotifications(db).EnqueuePlan(plan, PerformanceNotificationKind.PlanSubmitted, "Nour");
                await db.SaveChangesAsync();
                var duplicate = PerformanceNotification.For(await db.OutboxMessages.SingleAsync(), null,
                    PerformanceNotificationTemplates.ForPlan(plan, PerformanceNotificationKind.PlanSubmitted, "Nour"), DateTime.UtcNow);
                db.Notifications.Add(duplicate);
                await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
            }

            await using (var db = RelationalTests.CreateDb(connection, tenant))
            {
                var oldPlan = SubmittedPlan(tenant, Guid.NewGuid(), Guid.NewGuid());
                var oldMessage = PerformanceOutboxMessage.ForPlan(tenant, PerformanceNotificationKind.PlanSubmitted,
                    oldPlan.ResponsibleManagerId!.Value, oldPlan.Id, oldPlan.Decisions.Last().Id,
                    new PlanNotificationPayload(oldPlan.CycleId, oldPlan.Id, "Nour"));
                db.Notifications.Add(PerformanceNotification.For(oldMessage, null,
                    PerformanceNotificationTemplates.ForPlan(oldPlan, PerformanceNotificationKind.PlanSubmitted, "Nour"),
                    DateTime.UtcNow.AddDays(-181)));
                await db.SaveChangesAsync();
            }

            var services = new ServiceCollection();
            services.AddScoped<EY.HRPlatform.SharedKernel.Multitenancy.TenantContext>();
            services.AddScoped<EY.HRPlatform.SharedKernel.Multitenancy.ITenantContext>(sp =>
                sp.GetRequiredService<EY.HRPlatform.SharedKernel.Multitenancy.TenantContext>());
            services.AddDbContext<EY.HRPlatform.Performance.Infrastructure.Persistence.PerformanceDbContext>(options => options.UseNpgsql(connection));
            await using var provider = services.BuildServiceProvider();
            var removed = await new PerformanceNotificationRetention(provider.GetRequiredService<IServiceScopeFactory>())
                .PurgeAsync(DateTime.UtcNow, default);
            Assert.Equal(1, removed);
            await using (var db = RelationalTests.CreateDb(connection, tenant))
                Assert.Single(await db.Notifications.ToListAsync());
        }
        finally { await RelationalTests.DropDatabaseAsync(baseConnection, name); }
    }

}
