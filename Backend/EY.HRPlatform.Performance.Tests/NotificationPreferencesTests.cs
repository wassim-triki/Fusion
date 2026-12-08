using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Notifications;
using EY.HRPlatform.Performance.Features.Notifications;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using EY.HRPlatform.SharedKernel.Notifications;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Npgsql;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>Email choices per notification group (B-071 D8): the map, the caller-only endpoints, and dispatch.</summary>
public sealed class NotificationPreferencesTests
{
    private static readonly EffectivePermissionGrant[] Employee =
        [new(PerformancePermissions.CycleView, PermissionScopes.Self), new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self)];

    private const string Path = "/api/performance/notification-preferences";

    [Fact]
    public async Task Every_group_is_emailed_until_the_person_turns_it_off()
    {
        await using var factory = new PerformanceApiFactory();
        var aicha = factory.Core.Add("Aicha Bouazizi");
        factory.Core.ById[aicha.EmployeeId] = aicha with { WorkEmail = "aicha.bouazizi@carthage.test" };
        using var client = factory.CreateAuthenticatedClient(employeeId: aicha.EmployeeId, permissions: Employee);

        var initial = await DataAsync(await client.GetAsync(Path));
        Assert.Equal("aicha.bouazizi@carthage.test", initial.GetProperty("emailAddress").GetString());
        Assert.Equal(0u, initial.GetProperty("version").GetUInt32());
        var groups = initial.GetProperty("groups").EnumerateArray().ToList();
        Assert.Equal(["plans-and-goals", "reviews-and-calibration", "one-on-ones", "feedback-and-praise", "deadline-reminders"],
            groups.Select(group => group.GetProperty("key").GetString()));
        Assert.All(groups, group => Assert.True(group.GetProperty("email").GetBoolean()));
        Assert.True(groups[4].GetProperty("locked").GetBoolean());
        Assert.All(groups.SelectMany(group => group.GetProperty("items").EnumerateArray()), item => Assert.False(item.GetProperty("team").GetBoolean()));

        var saved = await DataAsync(await client.PutAsJsonAsync(Path, new { expectedVersion = 0, emailOff = new[] { "one-on-ones" } }));
        var oneOnOnes = saved.GetProperty("groups").EnumerateArray().Single(group => group.GetProperty("key").GetString() == "one-on-ones");
        Assert.False(oneOnOnes.GetProperty("email").GetBoolean());

        var reread = await DataAsync(await client.GetAsync(Path));
        Assert.False(reread.GetProperty("groups")[2].GetProperty("email").GetBoolean());
        Assert.True(reread.GetProperty("groups")[0].GetProperty("email").GetBoolean());
    }

    [Fact]
    public async Task Choices_belong_to_the_caller_in_their_tenant_only()
    {
        await using var factory = new PerformanceApiFactory();
        var aicha = Guid.NewGuid();
        using var own = factory.CreateAuthenticatedClient(employeeId: aicha, permissions: Employee);
        using var colleague = factory.CreateAuthenticatedClient(employeeId: Guid.NewGuid(), permissions: Employee);
        using var otherTenant = factory.CreateAuthenticatedClient(tenantId: Guid.NewGuid(), employeeId: aicha, permissions: Employee);
        using (var saved = await own.PutAsJsonAsync(Path, new { expectedVersion = 0, emailOff = new[] { "feedback-and-praise" } }))
            Assert.Equal(HttpStatusCode.OK, saved.StatusCode);

        Assert.True((await DataAsync(await colleague.GetAsync(Path))).GetProperty("groups")[3].GetProperty("email").GetBoolean());
        Assert.True((await DataAsync(await otherTenant.GetAsync(Path))).GetProperty("groups")[3].GetProperty("email").GetBoolean());
        await using var db = factory.Store.NewContext();
        var row = Assert.Single(await db.NotificationPreferences.ToListAsync());
        Assert.Equal(aicha, row.RecipientEmployeeId);
        Assert.Null(row.RecipientUserId);
    }

    [Fact]
    public async Task An_opted_out_group_is_skipped_by_email_and_kept_in_the_app()
    {
        var store = TestStore.ForNewTenant();
        var core = new FakeCoreWorkforceClient();
        var mariam = core.Add("Mariam Gharbi");
        core.ById[mariam.EmployeeId] = mariam with { WorkEmail = "mariam@carthage.test" };
        var sender = new CapturingNotificationSender();
        await using (var db = store.NewContext())
        {
            var preference = NotificationPreference.For(store.TenantId, mariam.EmployeeId, null);
            preference.SetEmailOff(NotificationGroups.All.Where(group => group != NotificationGroups.DeadlineReminders).ToArray(), null);
            db.NotificationPreferences.Add(preference);
            new PerformanceNotifications(db).EnqueueConversation(store.TenantId, PerformanceNotificationKind.PraiseReceived,
                mariam.EmployeeId, Guid.NewGuid(), "Praise", Guid.NewGuid(), Guid.NewGuid(),
                PerformanceNotificationTemplates.ForPraiseReceived("Karim", "Ownership", Guid.NewGuid()));
            var reminder = ReminderFor(store.TenantId, mariam.EmployeeId);
            db.OutboxMessages.Add(reminder);
            db.Notifications.Add(PerformanceNotification.For(reminder, null, PerformanceNotificationTemplates.ForReminder("selfAssessment", null,
                new DateOnly(2026, 11, 2), 0, "Year-end", "/performance/reviews"), DateTime.UtcNow));
            await db.SaveChangesAsync();
        }

        await using (var db = store.NewContext())
        {
            var dispatcher = new PerformanceNotificationDispatcher(db, store.Tenant, core, new FakeNotificationAudienceClient(), sender,
                Options.Create(new PerformanceNotificationOptions { Enabled = true }));
            foreach (var message in await db.OutboxMessages.ToListAsync())
                await dispatcher.DispatchAsync(message, DateTime.UtcNow, default);
        }

        await using var verify = store.NewContext();
        var praise = await verify.OutboxMessages.SingleAsync(message => message.Kind == PerformanceNotificationKind.PraiseReceived);
        Assert.Equal("RecipientOptedOut", praise.SkippedReason);
        Assert.Null(praise.DispatchedAt);
        Assert.NotNull((await verify.OutboxMessages.SingleAsync(message => message.Kind == PerformanceNotificationKind.ReviewReminder)).DispatchedAt);
        Assert.Equal("mariam@carthage.test", Assert.Single(sender.Delivered).Email);
        Assert.Single(await verify.Notifications.Where(n => n.Kind == PerformanceNotificationKind.PraiseReceived
            && n.RecipientEmployeeId == mariam.EmployeeId).ToListAsync());
    }

    private static readonly EffectivePermissionGrant[] SettingsAdmin =
        [new(PerformancePermissions.SettingsView, PermissionScopes.Tenant), new(PerformancePermissions.SettingsManage, PermissionScopes.Tenant)];

    private const string DefaultsPath = "/api/performance/settings/notifications";

    [Fact]
    public async Task Company_modes_refuse_unknown_groups_and_modes_stale_saves_and_other_tenants()
    {
        await using var factory = new PerformanceApiFactory();
        using var admin = factory.CreateAuthenticatedClient(permissions: SettingsAdmin);
        using var otherTenant = factory.CreateAuthenticatedClient(tenantId: Guid.NewGuid(), permissions: SettingsAdmin);
        using var person = factory.CreateAuthenticatedClient(employeeId: Guid.NewGuid(), permissions: Employee);

        using (var unknownGroup = await admin.PutAsJsonAsync(DefaultsPath, new { expectedVersion = 0, modes = new Dictionary<string, string> { ["everything"] = "off" } }))
            Assert.Equal(HttpStatusCode.BadRequest, unknownGroup.StatusCode);
        using (var unknownMode = await admin.PutAsJsonAsync(DefaultsPath, new { expectedVersion = 0, modes = new Dictionary<string, string> { ["one-on-ones"] = "sometimes" } }))
            Assert.Equal(HttpStatusCode.BadRequest, unknownMode.StatusCode);
        using (var stale = await admin.PutAsJsonAsync(DefaultsPath, new { expectedVersion = 5, modes = new Dictionary<string, string>() }))
            Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
        using (var forbiddenRead = await person.GetAsync(DefaultsPath))
            Assert.Equal(HttpStatusCode.Forbidden, forbiddenRead.StatusCode);
        using (var forbiddenWrite = await person.PutAsJsonAsync(DefaultsPath, new { expectedVersion = 0, modes = new Dictionary<string, string> { ["one-on-ones"] = "off" } }))
            Assert.Equal(HttpStatusCode.Forbidden, forbiddenWrite.StatusCode);

        var saved = await DataAsync(await admin.PutAsJsonAsync(DefaultsPath, new { expectedVersion = 0, modes = new Dictionary<string, string> { ["one-on-ones"] = "off" } }));
        Assert.Equal("off", saved.GetProperty("groups")[2].GetProperty("mode").GetString());
        Assert.Equal("on", (await DataAsync(await otherTenant.GetAsync(DefaultsPath))).GetProperty("groups")[2].GetProperty("mode").GetString());
    }

    [Fact]
    public async Task Dispatch_follows_the_company_mode_and_the_persons_choice_against_it()
    {
        var store = TestStore.ForNewTenant();
        var core = new FakeCoreWorkforceClient();
        var mariam = core.Add("Mariam Gharbi");
        var karim = core.Add("Karim Ben Ali");
        core.ById[mariam.EmployeeId] = mariam with { WorkEmail = "mariam@carthage.test" };
        core.ById[karim.EmployeeId] = karim with { WorkEmail = "karim@carthage.test" };
        var sender = new CapturingNotificationSender();
        await using (var db = store.NewContext())
        {
            var company = NotificationDefaults.For(store.TenantId);
            company.Set(new Dictionary<string, NotificationEmailMode>
            {
                [NotificationGroups.FeedbackAndPraise] = NotificationEmailMode.Off,
                [NotificationGroups.DeadlineReminders] = NotificationEmailMode.On,
            });
            db.NotificationDefaults.Add(company);
            // Mariam turned praise back on and deadline reminders off; Karim follows the company.
            var preference = NotificationPreference.For(store.TenantId, mariam.EmployeeId, null);
            preference.SetEmailOff([NotificationGroups.DeadlineReminders], company);
            db.NotificationPreferences.Add(preference);
            foreach (var recipient in new[] { mariam.EmployeeId, karim.EmployeeId })
            {
                new PerformanceNotifications(db).EnqueueConversation(store.TenantId, PerformanceNotificationKind.PraiseReceived,
                    recipient, Guid.NewGuid(), "Praise", Guid.NewGuid(), Guid.NewGuid(),
                    PerformanceNotificationTemplates.ForPraiseReceived("Hana", "Ownership", Guid.NewGuid()));
                var reminder = ReminderFor(store.TenantId, recipient);
                db.OutboxMessages.Add(reminder);
                db.Notifications.Add(PerformanceNotification.For(reminder, null, PerformanceNotificationTemplates.ForReminder("selfAssessment", null,
                    new DateOnly(2026, 11, 2), 0, "Year-end", "/performance/reviews"), DateTime.UtcNow));
            }
            await db.SaveChangesAsync();
        }

        await using (var db = store.NewContext())
        {
            var dispatcher = new PerformanceNotificationDispatcher(db, store.Tenant, core, new FakeNotificationAudienceClient(), sender,
                Options.Create(new PerformanceNotificationOptions
                    { Enabled = true, UnsubscribeKey = PerformanceApiFactory.UnsubscribeKey }));
            foreach (var message in await db.OutboxMessages.ToListAsync())
                await dispatcher.DispatchAsync(message, DateTime.UtcNow, default);
        }

        Assert.Equal(["karim@carthage.test", "mariam@carthage.test"], sender.Delivered.Select(email => email.Email).Order());
        Assert.Contains(sender.Delivered, email => email.Email == "mariam@carthage.test" && email.Mail.Content.Subject.Length > 0);
        // A deadline reminder the company relaxed to On now carries the one-click unsubscribe too.
        Assert.All(sender.Delivered, email => Assert.NotNull(email.Mail.UnsubscribeUrl));
    }

    private static PerformanceOutboxMessage ReminderFor(Guid tenant, Guid recipient)
    {
        var review = Guid.NewGuid();
        return PerformanceOutboxMessage.ForReviewWork(tenant, PerformanceNotificationKind.ReviewReminder, recipient, "PerformanceReview", review,
            $"Reminder:self:{review:N}:2026-10-24",
            new ReviewWorkNotificationPayload(Guid.NewGuid(), Guid.NewGuid(), review, "FY2027 reviews", $"/performance/reviews/{review}"));
    }

    private static async Task<JsonElement> DataAsync(HttpResponseMessage response)
    {
        using (response)
        {
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            return json.RootElement.GetProperty("data").Clone();
        }
    }
}
