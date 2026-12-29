using System.Net.Http.Json;
using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Features.Settings;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>Workspace destinations come from capabilities plus recorded responsibility, never persona.</summary>
public sealed class WorkspaceContextHttpTests
{
    private static readonly DateOnly Start = new(2026, 9, 1);

    private sealed record Arranged(PerformanceApiFactory Factory, Guid Active, Guid ClosedWithNour, Guid ClosedOther, Guid Draft, Guid Nour, Guid Lina, Guid Stranger);

    private static async Task<Arranged> ArrangeAsync()
    {
        var factory = new PerformanceApiFactory();
        var tenant = factory.Store.TenantId;
        var nour = Guid.NewGuid();
        var lina = Guid.NewGuid();
        var stranger = Guid.NewGuid();

        var active = PerformanceCycle.CreateDraft(tenant, "FY2027", Start, Start.AddYears(1), Start.AddDays(30)).Activated();
        var closedWithNour = PerformanceCycle.CreateDraft(tenant, "FY2026", Start.AddYears(-1), Start.AddDays(-1), Start.AddYears(-1).AddDays(30)).Activated();
        closedWithNour.Close();
        var closedOther = PerformanceCycle.CreateDraft(tenant, "FY2025", Start.AddYears(-2), Start.AddYears(-1).AddDays(-1), Start.AddYears(-2).AddDays(30)).Activated();
        closedOther.Close();
        var draft = PerformanceCycle.CreateDraft(tenant, "FY2028", Start.AddYears(1), Start.AddYears(2), Start.AddYears(1).AddDays(30));

        await using var db = factory.Store.NewContext();
        db.Cycles.AddRange(active, closedWithNour, closedOther, draft);
        db.Participants.AddRange(
            Participant.Create(tenant, active.Id, nour, "Nour", null, null, null, lina, "Lina", false, Start),
            Participant.Create(tenant, closedWithNour.Id, nour, "Nour", null, null, null, lina, "Lina", false, Start.AddYears(-1)));
        await db.SaveChangesAsync();
        return new Arranged(factory, active.Id, closedWithNour.Id, closedOther.Id, draft.Id, nour, lina, stranger);
    }

    private static readonly EffectivePermissionGrant[] Employee =
    [
        new(PerformancePermissions.CycleView, PermissionScopes.Self),
        new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self),
    ];
    private static readonly EffectivePermissionGrant[] Manager =
    [
        new(PerformancePermissions.CycleView, PermissionScopes.DirectReports),
        new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self),
    ];
    private static async Task<JsonElement> ContextAsync(Arranged f, Guid? employee, IEnumerable<EffectivePermissionGrant> grants, Guid? cycleId = null)
    {
        using var client = f.Factory.CreateAuthenticatedClient(employeeId: employee, permissions: grants);
        using var response = await client.GetAsync("/api/performance/context" + (cycleId is null ? "" : $"?cycleId={cycleId}"));
        Assert.Equal(200, (int)response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("data");
    }

    private static bool Dest(JsonElement context, string name) => context.GetProperty("destinations").GetProperty(name).GetBoolean();
    private static IEnumerable<string> CycleNames(JsonElement context)
        => context.GetProperty("cycles").EnumerateArray().Select(c => c.GetProperty("name").GetString()!);

    [Fact]
    public async Task A_direct_reports_grant_without_recorded_responsibility_gets_no_team()
    {
        var f = await ArrangeAsync();
        await using var _ = f.Factory;
        var context = await ContextAsync(f, f.Stranger, Manager);

        Assert.False(Dest(context, "team"));
        Assert.False(Dest(context, "myPlan"));
        Assert.Equal(["FY2027"], CycleNames(context));
    }

    [Fact]
    public async Task A_cycle_the_caller_may_not_see_is_not_found()
    {
        var f = await ArrangeAsync();
        await using var _ = f.Factory;
        using var client = f.Factory.CreateAuthenticatedClient(employeeId: f.Nour, permissions: Employee);

        using var unrelated = await client.GetAsync($"/api/performance/context?cycleId={f.ClosedOther}");
        using var draft = await client.GetAsync($"/api/performance/context?cycleId={f.Draft}");
        using var foreign = await client.GetAsync($"/api/performance/context?cycleId={Guid.NewGuid()}");

        Assert.Equal(404, (int)unrelated.StatusCode);
        Assert.Equal(404, (int)draft.StatusCode);
        Assert.Equal(404, (int)foreign.StatusCode);
    }
}
