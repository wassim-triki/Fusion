using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Conversations;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>
/// Conversations in the Fusion frame: the colleague directory, work items, navigation destinations, the person summary
/// and the default 1:1 cadence. Karim manages Nour; Amira administers HR and manages Karim; Leila is elsewhere.
/// </summary>
public sealed class ConversationsFrameHttpTests
{
    private static readonly EffectivePermissionGrant[] Employee = [new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self)];
    private static readonly EffectivePermissionGrant[] Manager =
        [new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self), new(PerformancePermissions.CycleView, PermissionScopes.DirectReports)];
    private static readonly EffectivePermissionGrant[] Admin =
        [new(PerformancePermissions.CycleView, PermissionScopes.Tenant), new(PerformancePermissions.CycleManage, PermissionScopes.Tenant),
         new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self), new(PerformancePermissions.SettingsManage, PermissionScopes.Tenant)];

    private sealed record World(PerformanceApiFactory Factory, Guid Amira, Guid Karim, Guid Nour, Guid Leila, Guid Loner, Guid Ownership)
    {
        public HttpClient As(Guid employee, EffectivePermissionGrant[]? grants = null)
            => Factory.CreateAuthenticatedClient(employeeId: employee, permissions: grants ?? Employee);
    }

    private static async Task<World> ArrangeAsync()
    {
        var factory = new PerformanceApiFactory();
        var amira = factory.Core.Add("Amira Khelifi").EmployeeId;
        var karim = factory.Core.Add("Karim Haddad", managerId: amira).EmployeeId;
        var nour = factory.Core.Add("Nour Trabelsi", managerId: karim).EmployeeId;
        var leila = factory.Core.Add("Leila Baccouche", managerId: amira).EmployeeId;
        var loner = factory.Core.Add("Sami Ben Youssef").EmployeeId;
        factory.Core.Add("Rima Gone", isActive: false);
        var ownership = CompanyValue.Create(factory.Store.TenantId, "Ownership", 0);
        await using var db = factory.Store.NewContext();
        db.CompanyValues.Add(ownership);
        await db.SaveChangesAsync();
        return new World(factory, amira, karim, nour, leila, loner, ownership.Id);
    }

    private static async Task<JsonElement> DataAsync(HttpResponseMessage response)
    {
        var body = await response.Content.ReadAsStringAsync();
        Assert.True(response.IsSuccessStatusCode, $"{(int)response.StatusCode}: {body}");
        return JsonDocument.Parse(body).RootElement.GetProperty("data");
    }

    [Fact]
    public async Task The_directory_finds_active_colleagues_with_names_titles_and_teams_only()
    {
        var w = await ArrangeAsync();
        await using var _ = w.Factory;
        var found = (await DataAsync(await w.As(w.Nour).GetAsync("/api/performance/people/directory?search=rim"))).EnumerateArray().ToList();
        var karim = Assert.Single(found);
        Assert.Equal(w.Karim, karim.GetProperty("employeeId").GetGuid());
        Assert.Equal(["displayName", "employeeId", "jobTitle", "orgUnitName"], karim.EnumerateObject().Select(p => p.Name).Order().ToArray());

        var before = w.Factory.Core.SearchCalls;
        Assert.Empty((await DataAsync(await w.As(w.Nour).GetAsync("/api/performance/people/directory?search=r"))).EnumerateArray());
        Assert.Equal(before, w.Factory.Core.SearchCalls);

        var outsider = w.Factory.CreateAuthenticatedClient(employeeId: w.Nour, permissions: []);
        Assert.Equal(HttpStatusCode.Forbidden, (await outsider.GetAsync("/api/performance/people/directory?search=karim")).StatusCode);

        w.Factory.Core.Unavailable = true;
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await w.As(w.Nour).GetAsync("/api/performance/people/directory?search=karim")).StatusCode);
    }

    private static async Task<JsonElement> SummaryAsync(World w, Guid viewer, Guid person, EffectivePermissionGrant[]? grants = null)
        => await DataAsync(await w.As(viewer, grants).GetAsync($"/api/performance/people/{person}/summary"));

    [Fact]
    public async Task The_summary_shows_praise_to_everyone_feedback_by_visibility_and_the_1on1_to_the_two_people()
    {
        var w = await ArrangeAsync();
        await using var _ = w.Factory;
        await DataAsync(await w.As(w.Leila).PostAsJsonAsync("/api/performance/praise",
            new { id = Guid.NewGuid(), recipientEmployeeIds = new[] { w.Nour }, valueId = w.Ownership, message = "Great cut-over" }));
        await DataAsync(await w.As(w.Leila).PostAsJsonAsync("/api/performance/feedback",
            new { id = Guid.NewGuid(), receiverEmployeeId = w.Nour, visibility = "Shared", message = "SHARED" }));
        await DataAsync(await w.As(w.Leila).PostAsJsonAsync("/api/performance/feedback",
            new { id = Guid.NewGuid(), receiverEmployeeId = w.Nour, visibility = "ManagerOnly", message = "MANAGER-ONLY" }));
        await DataAsync(await w.As(w.Karim, Manager).PostAsJsonAsync("/api/performance/one-on-ones",
            new { withEmployeeId = w.Nour, firstMeetingAt = DateTime.UtcNow.AddHours(2) }));

        var colleague = await SummaryAsync(w, w.Loner, w.Nour);
        Assert.Equal(1, colleague.GetProperty("praise").GetProperty("total").GetInt32());
        Assert.Equal(JsonValueKind.Null, colleague.GetProperty("feedback").ValueKind);
        Assert.Equal(JsonValueKind.Null, colleague.GetProperty("oneOnOne").ValueKind);
        Assert.Equal(JsonValueKind.Null, colleague.GetProperty("currentCycle").ValueKind);

        var self = await SummaryAsync(w, w.Nour, w.Nour);
        Assert.Equal(1, self.GetProperty("feedback").GetProperty("total").GetInt32());
        Assert.DoesNotContain("MANAGER-ONLY", self.GetRawText());

        var manager = await SummaryAsync(w, w.Karim, w.Nour, Manager);
        Assert.Equal(2, manager.GetProperty("feedback").GetProperty("total").GetInt32());
        Assert.NotEqual(JsonValueKind.Null, manager.GetProperty("oneOnOne").ValueKind);

        var hr = await SummaryAsync(w, w.Amira, w.Nour, Admin);
        Assert.Equal(1, hr.GetProperty("feedback").GetProperty("total").GetInt32());
        Assert.DoesNotContain("MANAGER-ONLY", hr.GetRawText());
        Assert.Equal(JsonValueKind.Null, hr.GetProperty("oneOnOne").ValueKind);
    }

    [Fact]
    public async Task The_default_cadence_is_an_audited_admin_setting_new_series_start_with()
    {
        var w = await ArrangeAsync();
        await using var _ = w.Factory;
        var admin = w.As(w.Amira, Admin);
        var settings = await DataAsync(await admin.GetAsync("/api/performance/settings"));
        Assert.Equal("EveryTwoWeeks", settings.GetProperty("defaultOneOnOneCadence").GetString());

        var body = new
        {
            defaultMeasurementMethod = settings.GetProperty("defaultMeasurementMethod").GetString(),
            suggestedObjectiveCountMin = settings.GetProperty("suggestedObjectiveCountMin").GetInt32(),
            suggestedObjectiveCountMax = settings.GetProperty("suggestedObjectiveCountMax").GetInt32(),
            planningDeadlineOffsetDays = settings.GetProperty("planningDeadlineOffsetDays").GetInt32(),
            planAlignmentPolicy = settings.GetProperty("planAlignmentPolicy").GetString(),
            evidenceRetentionMonths = settings.GetProperty("evidenceRetentionMonths").GetInt32(),
            defaultOneOnOneCadence = "Weekly",
            expectedVersion = settings.GetProperty("version").GetUInt32(),
        };
        Assert.Equal(HttpStatusCode.Forbidden, (await w.As(w.Karim, Manager).PutAsJsonAsync("/api/performance/settings", body)).StatusCode);
        Assert.Equal("Weekly", (await DataAsync(await admin.PutAsJsonAsync("/api/performance/settings", body)))
            .GetProperty("defaultOneOnOneCadence").GetString());

        var series = await DataAsync(await w.As(w.Nour).PostAsJsonAsync("/api/performance/one-on-ones",
            new { withEmployeeId = w.Karim, firstMeetingAt = DateTime.UtcNow.AddHours(2) }));
        Assert.Equal("Weekly", series.GetProperty("cadence").GetString());
        await using var db = w.Factory.Store.NewContext();
        Assert.Contains(await db.AuditEntries.Where(e => e.Action == "Settings.Changed").ToListAsync(), e => e.Summary.Contains("DefaultOneOnOneCadence"));
    }
}
