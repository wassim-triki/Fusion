using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Notifications;
using EY.HRPlatform.Performance.Domain.Plans;
using EY.HRPlatform.Performance.Features.Notifications;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using EY.HRPlatform.SharedKernel.Localization;
using EY.HRPlatform.SharedKernel.Notifications;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Npgsql;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>
/// B-153: notifications stored as keys and values and worded per reader (EN/FR/AR), emails in the recipient's language on
/// the shared layout with one-click unsubscribe, reminders on company working days, and the content-free live nudge.
/// </summary>
public sealed class NotificationKitTests
{
    private static readonly EffectivePermissionGrant[] SelfGrant = [new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self)];
    private static NotificationCatalog Catalog => PerformanceNotificationRenderer.Catalog;

    // ── Catalogue ────────────────────────────────────────────────────────────

    // ── Request language ─────────────────────────────────────────────────────

    // ── Email ────────────────────────────────────────────────────────────────

    [Fact]
    public void An_unsubscribe_token_only_reads_back_with_its_own_key_and_unchanged()
    {
        var claim = new UnsubscribeClaim(Guid.NewGuid(), Guid.NewGuid(), NotificationGroups.OneOnOnes);
        var token = UnsubscribeToken.Issue(claim, PerformanceApiFactory.UnsubscribeKey);
        Assert.Equal(claim, UnsubscribeToken.Read(token, PerformanceApiFactory.UnsubscribeKey));
        Assert.Null(UnsubscribeToken.Read(token, "another-key-another-key-another-key-0"));
        var forged = UnsubscribeToken.Issue(claim with { Group = NotificationGroups.FeedbackAndPraise }, PerformanceApiFactory.UnsubscribeKey);
        Assert.Null(UnsubscribeToken.Read($"{forged.Split('.')[0]}.{token.Split('.')[1]}", PerformanceApiFactory.UnsubscribeKey));
        Assert.Null(UnsubscribeToken.Read("not-a-token", PerformanceApiFactory.UnsubscribeKey));
        Assert.Null(UnsubscribeToken.Read(null, PerformanceApiFactory.UnsubscribeKey));
    }

    // ── Feed language and unsubscribe over HTTP ───────────────────────────────

    [Fact]
    public async Task One_click_unsubscribe_turns_off_only_its_group_for_its_person_without_signing_in()
    {
        await using var factory = new PerformanceApiFactory();
        var nour = Guid.NewGuid();
        var token = UnsubscribeToken.Issue(new UnsubscribeClaim(factory.Store.TenantId, nour, NotificationGroups.FeedbackAndPraise),
            PerformanceApiFactory.UnsubscribeKey);
        using var anonymous = factory.CreateClient();
        var url = $"/api/performance/notifications/unsubscribe?token={Uri.EscapeDataString(token)}";

        Assert.False((await anonymous.GetAsync(url)).IsSuccessStatusCode);
        await using (var db = factory.Store.NewContext()) Assert.Empty(await db.NotificationPreferences.ToListAsync());
        Assert.Equal(HttpStatusCode.OK, (await anonymous.PostAsync(url,
            new FormUrlEncodedContent([new("List-Unsubscribe", "One-Click")]))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await anonymous.PostAsync(url, null)).StatusCode);

        await using (var db = factory.Store.NewContext())
        {
            var preference = await db.NotificationPreferences.SingleAsync();
            Assert.Equal(nour, preference.RecipientEmployeeId);
            Assert.Equal([NotificationGroups.FeedbackAndPraise], preference.EmailOff);
        }
    }

    [Fact]
    public async Task An_unsubscribe_link_that_is_forged_locked_or_for_another_tenant_changes_nothing()
    {
        await using var factory = new PerformanceApiFactory();
        var nour = Guid.NewGuid();
        using var anonymous = factory.CreateClient();
        async Task<HttpStatusCode> Post(string token, Guid? tenantHeader = null)
        {
            using var request = new HttpRequestMessage(HttpMethod.Post,
                $"/api/performance/notifications/unsubscribe?token={Uri.EscapeDataString(token)}");
            if (tenantHeader is Guid header) request.Headers.Add("X-Tenant-Id", header.ToString());
            return (await anonymous.SendAsync(request)).StatusCode;
        }

        var locked = UnsubscribeToken.Issue(new UnsubscribeClaim(factory.Store.TenantId, nour, NotificationGroups.DeadlineReminders),
            PerformanceApiFactory.UnsubscribeKey);
        var wrongKey = UnsubscribeToken.Issue(new UnsubscribeClaim(factory.Store.TenantId, nour, NotificationGroups.OneOnOnes),
            "someone-elses-key-someone-elses-key-00");
        var otherTenant = UnsubscribeToken.Issue(new UnsubscribeClaim(Guid.NewGuid(), nour, NotificationGroups.OneOnOnes),
            PerformanceApiFactory.UnsubscribeKey);
        Assert.Equal(HttpStatusCode.BadRequest, await Post(locked));
        Assert.Equal(HttpStatusCode.BadRequest, await Post(wrongKey));
        Assert.Equal(HttpStatusCode.BadRequest, await Post("garbage"));
        Assert.Equal(HttpStatusCode.BadRequest, await Post(otherTenant, tenantHeader: factory.Store.TenantId));

        await using var db = factory.Store.NewContext();
        Assert.Empty(await db.NotificationPreferences.ToListAsync());
    }

    // ── Reminders ────────────────────────────────────────────────────────────

    // ── Live nudge ───────────────────────────────────────────────────────────

    [Fact]
    public void A_nudge_reaches_only_the_same_person_in_the_same_tenant()
    {
        var hub = new FeedNudgeHub();
        var tenant = Guid.NewGuid(); var nour = Guid.NewGuid();
        using var mine = hub.Subscribe(new FeedRecipient(tenant, nour, Guid.NewGuid()))!;
        hub.Publish(new FeedRecipient(Guid.NewGuid(), nour, null));
        hub.Publish(new FeedRecipient(tenant, Guid.NewGuid(), null));
        Assert.False(mine.Changes.TryRead(out _));
        hub.Publish(new FeedRecipient(tenant, nour, null));
        Assert.True(mine.Changes.TryRead(out _));
        Assert.Equal(new FeedRecipient(tenant, nour, null), FeedRecipient.FromPayload(new FeedRecipient(tenant, nour, null).ToPayload()));
        Assert.Null(FeedRecipient.FromPayload("junk"));
    }

    [Fact]
    public async Task The_stream_says_ready_then_changed_for_the_caller_only()
    {
        await using var factory = new PerformanceApiFactory();
        var lina = Guid.NewGuid();
        var client = factory.CreateAuthenticatedClient(employeeId: lina, permissions: SelfGrant);
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        using var response = await client.GetAsync("/api/performance/notifications/stream", HttpCompletionOption.ResponseHeadersRead, timeout.Token);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("text/event-stream", response.Content.Headers.ContentType?.MediaType);
        using var reader = new StreamReader(await response.Content.ReadAsStreamAsync(timeout.Token));
        async Task<string> NextEvent()
        {
            while (await reader.ReadLineAsync(timeout.Token) is { } line)
                if (line.StartsWith("event: ", StringComparison.Ordinal)) return line["event: ".Length..];
            return "";
        }

        Assert.Equal("ready", await NextEvent());
        var hub = factory.Services.GetRequiredService<FeedNudgeHub>();
        hub.Publish(new FeedRecipient(factory.Store.TenantId, Guid.NewGuid(), null));
        hub.Publish(new FeedRecipient(factory.Store.TenantId, lina, null));
        Assert.Equal("changed", await NextEvent());
    }

    [Fact]
    public async Task The_stream_needs_a_signed_in_caller()
    {
        await using var factory = new PerformanceApiFactory();
        Assert.Equal(HttpStatusCode.Unauthorized, (await factory.CreateClient().GetAsync("/api/performance/notifications/stream")).StatusCode);
    }

    // ── Helpers ──────────────────────────────────────────────────────────────

    private sealed record Staged(PerformanceOutboxMessage Message, PerformanceNotificationMessage Text);

    private static Staged PlanSubmitted(string actor = "Nour Trabelsi", Guid? recipient = null, Guid? tenant = null)
    {
        var tenantId = tenant ?? Guid.NewGuid();
        var manager = recipient ?? Guid.NewGuid();
        var plan = EmployeePlan.Create(tenantId, Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), actor, null, manager, "Lina Haddad");
        var message = PerformanceOutboxMessage.ForPlan(tenantId, PerformanceNotificationKind.PlanSubmitted, manager, plan.Id, Guid.NewGuid(),
            new PlanNotificationPayload(plan.CycleId, plan.Id, actor));
        return new Staged(message, PerformanceNotificationTemplates.ForPlan(plan, PerformanceNotificationKind.PlanSubmitted, actor));
    }

}
