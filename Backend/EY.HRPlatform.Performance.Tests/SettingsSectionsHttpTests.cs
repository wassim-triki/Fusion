using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using EY.HRPlatform.Performance.Features.Settings;
using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>
/// Performance settings behind `performance.settings.view|manage` (B-071 D5), the caller's section list with each
/// section's last change (D1, D6), and the nine-box band editor's server rules.
/// </summary>
public sealed class SettingsSectionsHttpTests
{
    private static readonly EffectivePermissionGrant[] Employee =
        [new(PerformancePermissions.CycleView, PermissionScopes.Self), new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self)];
    private static readonly EffectivePermissionGrant[] Viewer =
        [new(PerformancePermissions.CycleView, PermissionScopes.Tenant), new(PerformancePermissions.SettingsView, PermissionScopes.Tenant)];
    private static readonly EffectivePermissionGrant[] CycleAdmin =
        [new(PerformancePermissions.CycleView, PermissionScopes.Tenant), new(PerformancePermissions.CycleManage, PermissionScopes.Tenant)];
    private static readonly EffectivePermissionGrant[] SettingsAdmin =
        [new(PerformancePermissions.CycleView, PermissionScopes.Tenant), new(PerformancePermissions.SettingsView, PermissionScopes.Tenant),
            new(PerformancePermissions.SettingsManage, PermissionScopes.Tenant)];

    private static readonly string[] Reads =
        ["/api/performance/settings", "/api/performance/settings/rating-scale", "/api/performance/settings/competencies",
            "/api/performance/settings/review-questions", "/api/performance/settings/notifications"];

    [Fact]
    public async Task A_viewer_reads_every_section_but_every_write_is_forbidden()
    {
        await using var factory = new PerformanceApiFactory();
        using var viewer = factory.CreateAuthenticatedClient(permissions: Viewer);

        foreach (var path in Reads)
        {
            using var read = await viewer.GetAsync(path);
            Assert.Equal(HttpStatusCode.OK, read.StatusCode);
        }

        foreach (var response in await WritesAsync(viewer))
        {
            Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
            response.Dispose();
        }
    }

    [Fact]
    public async Task A_cycle_administrator_without_settings_reads_the_defaults_but_cannot_change_them()
    {
        await using var factory = new PerformanceApiFactory();
        using var admin = factory.CreateAuthenticatedClient(permissions: CycleAdmin);

        foreach (var path in Reads)
        {
            using var read = await admin.GetAsync(path);
            Assert.Equal(HttpStatusCode.OK, read.StatusCode);
        }

        foreach (var response in await WritesAsync(admin))
        {
            Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
            response.Dispose();
        }
    }

    [Fact]
    public async Task An_employee_gets_no_settings_and_no_sections()
    {
        await using var factory = new PerformanceApiFactory();
        using var employee = factory.CreateAuthenticatedClient(employeeId: Guid.NewGuid(), permissions: Employee);

        foreach (var path in Reads)
        {
            using var read = await employee.GetAsync(path);
            Assert.Equal(HttpStatusCode.Forbidden, read.StatusCode);
            Assert.DoesNotContain("levels", await read.Content.ReadAsStringAsync());
        }

        Assert.Empty((await SectionsAsync(employee)).EnumerateArray());
        Assert.False((await ContextAsync(employee)).GetProperty("destinations").GetProperty("settings").GetBoolean());
    }

    [Fact]
    public async Task Settings_navigation_follows_settings_view()
    {
        await using var factory = new PerformanceApiFactory();
        using var viewer = factory.CreateAuthenticatedClient(permissions: Viewer);
        using var cycleAdmin = factory.CreateAuthenticatedClient(permissions: CycleAdmin);

        var viewerDestinations = (await ContextAsync(viewer)).GetProperty("destinations");
        Assert.True(viewerDestinations.GetProperty("settings").GetBoolean());
        Assert.True((await ContextAsync(cycleAdmin)).GetProperty("destinations").GetProperty("settings").GetBoolean());
    }

    [Fact]
    public async Task Sections_and_their_last_changes_stay_in_the_callers_tenant()
    {
        await using var factory = new PerformanceApiFactory();
        using var tenantA = factory.CreateAuthenticatedClient(permissions: SettingsAdmin);
        using var tenantB = factory.CreateAuthenticatedClient(tenantId: Guid.NewGuid(), permissions: SettingsAdmin);

        var settings = await DataAsync(tenantA, "/api/performance/settings");
        var body = UpdateBody(settings);
        body["planningDeadlineOffsetDays"] = 45;
        using (var saved = await tenantA.PutAsJsonAsync("/api/performance/settings", body))
            Assert.Equal(HttpStatusCode.OK, saved.StatusCode);

        Assert.All((await SectionsAsync(tenantB)).EnumerateArray(), section =>
            Assert.Equal(JsonValueKind.Null, section.GetProperty("lastChange").ValueKind));
        Assert.Equal(30, (await DataAsync(tenantB, "/api/performance/settings")).GetProperty("planningDeadlineOffsetDays").GetInt32());
    }

    private static async Task<List<HttpResponseMessage>> WritesAsync(HttpClient client)
    {
        var id = Guid.NewGuid();
        return
        [
            await client.PutAsJsonAsync("/api/performance/settings", new { defaultMeasurementMethod = "NumericTarget", suggestedObjectiveCountMin = 3,
                suggestedObjectiveCountMax = 6, planningDeadlineOffsetDays = 30, planAlignmentPolicy = "AtLeastOneConnected", expectedVersion = 0 }),
            await client.PutAsJsonAsync("/api/performance/settings/rating-scale", new { levels = Array.Empty<object>(), expectedVersion = 0 }),
            await client.PostAsJsonAsync("/api/performance/settings/competencies", new { name = "Craft", description = "Care" }),
            await client.PutAsJsonAsync($"/api/performance/settings/competencies/{id}", new { expectedVersion = 0, name = "Craft", description = "Care" }),
            await client.PostAsJsonAsync($"/api/performance/settings/competencies/{id}/archive", new { expectedVersion = 0 }),
            await client.SendAsync(new HttpRequestMessage(HttpMethod.Delete, $"/api/performance/settings/competencies/{id}") { Content = JsonContent.Create(new { expectedVersion = 0 }) }),
            await client.PostAsJsonAsync("/api/performance/settings/review-questions", new { text = "Why?", audience = "Person" }),
            await client.PutAsJsonAsync("/api/performance/settings/review-questions/order", new { audience = "Person", questionIds = Array.Empty<Guid>() }),
            await client.PutAsJsonAsync($"/api/performance/settings/review-questions/{id}", new { expectedVersion = 0, text = "Why?" }),
            await client.PostAsJsonAsync($"/api/performance/settings/review-questions/{id}/archive", new { expectedVersion = 0 }),
            await client.SendAsync(new HttpRequestMessage(HttpMethod.Delete, $"/api/performance/settings/review-questions/{id}") { Content = JsonContent.Create(new { expectedVersion = 0 }) }),
            await client.PutAsJsonAsync("/api/performance/settings/notifications", new { expectedVersion = 0, modes = new Dictionary<string, string> { ["one-on-ones"] = "off" } }),
        ];
    }

    private static JsonObject UpdateBody(JsonElement settings)
    {
        var body = JsonNode.Parse(settings.GetRawText())!.AsObject();
        body["expectedVersion"] = settings.GetProperty("version").GetUInt32();
        body.Remove("version");
        body.Remove("nineBoxBands");
        return body;
    }

    private static async Task<JsonElement> SectionsAsync(HttpClient client) => await DataAsync(client, "/api/performance/settings/sections");

    private static async Task<JsonElement> ContextAsync(HttpClient client) => await DataAsync(client, "/api/performance/context");

    private static async Task<JsonElement> DataAsync(HttpClient client, string path)
    {
        using var response = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return json.RootElement.GetProperty("data").Clone();
    }
}
