using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Conversations;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Features.Settings;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>performance-work-items (upcoming moments) and fusion-attention (steps): the caller's own dated moments.</summary>
public sealed class UpcomingHttpTests
{
    private static readonly DateOnly Today = DateOnly.FromDateTime(DateTime.UtcNow);

    private static readonly EffectivePermissionGrant[] Employee = [new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self)];
    private static readonly EffectivePermissionGrant[] Admin =
        [new(PerformancePermissions.CycleView, PermissionScopes.Tenant), new(PerformancePermissions.CycleManage, PermissionScopes.Tenant)];

    private sealed record World(PerformanceApiFactory Factory, PerformanceCycle Cycle, Guid Nour, Guid Sami, Guid Lina, Guid Outsider);

    /// <summary>
    /// FY2027 runs in planning, plans due in 10 days. Lina reviews Nour and Sami; Lina and Nour meet in two days, and Lina
    /// meets the Outsider (not in the population) tomorrow.
    /// </summary>
    private static async Task<World> ArrangeAsync()
    {
        var factory = new PerformanceApiFactory();
        var tenant = factory.Store.TenantId;
        var nour = Guid.NewGuid(); var sami = Guid.NewGuid(); var lina = Guid.NewGuid(); var outsider = Guid.NewGuid();
        var start = Today.AddMonths(-1);
        var cycle = PerformanceCycle.CreateDraft(tenant, "FY2027", start, Today.AddMonths(11), Today.AddDays(10)).Activated();
        var now = DateTime.UtcNow;
        var (nourSeries, nourMeeting) = OneOnOneSeries.Start(tenant, lina, nour, OneOnOneCadence.EveryTwoWeeks, lina,
            now.AddDays(2), now, "Lina", "Nour");
        var (outsiderSeries, outsiderMeeting) = OneOnOneSeries.Start(tenant, lina, outsider, OneOnOneCadence.Weekly, lina,
            now.AddDays(1), now, "Lina", "Omar");
        await using var db = factory.Store.NewContext();
        db.Cycles.Add(cycle);
        db.Participants.AddRange(
            Participant.Create(tenant, cycle.Id, nour, "Nour", null, null, "Learning", lina, "Lina", false, start),
            Participant.Create(tenant, cycle.Id, sami, "Sami", null, null, "Learning", lina, "Lina", false, start));
        db.OneOnOneSeries.AddRange(nourSeries, outsiderSeries);
        db.OneOnOneMeetings.AddRange(nourMeeting, outsiderMeeting);
        await db.SaveChangesAsync();
        return new(factory, cycle, nour, sami, lina, outsider);
    }

    private static async Task<JsonElement[]> UpcomingAsync(HttpClient client, int days = 14)
    {
        var response = await client.GetAsync($"/api/performance/upcoming?days={days}");
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("data").EnumerateArray().ToArray();
    }

    private static string Kind(JsonElement item) => item.GetProperty("kind").GetString()!;

    [Fact]
    public async Task A_participant_in_planning_has_their_1on1_and_the_planning_deadline()
    {
        var world = await ArrangeAsync();
        await using var _ = world.Factory;
        var moments = await UpcomingAsync(world.Factory.CreateAuthenticatedClient(employeeId: world.Nour, permissions: Employee));

        Assert.Equal(["one-on-one", "plans-due"], moments.Select(Kind));
        var meeting = moments[0];
        Assert.Equal("1:1 with Lina", meeting.GetProperty("title").GetString());
        Assert.NotEqual(JsonValueKind.Null, meeting.GetProperty("at").ValueKind);
        Assert.StartsWith("/performance/one-on-ones/", meeting.GetProperty("href").GetString());
        var deadline = moments[1];
        Assert.Equal("Plans due", deadline.GetProperty("title").GetString());
        Assert.Equal(Today.AddDays(10).ToString("yyyy-MM-dd"), deadline.GetProperty("date").GetString());
        Assert.Equal(["plan-write", "plan-revise"], deadline.GetProperty("covers").EnumerateArray().Select(c => c.GetString()));
    }

    [Fact]
    public async Task Nobody_sees_a_1on1_between_two_other_people()
    {
        var world = await ArrangeAsync();
        await using var _ = world.Factory;
        var moments = await UpcomingAsync(world.Factory.CreateAuthenticatedClient(employeeId: world.Sami, permissions: Employee));
        Assert.DoesNotContain(moments, m => Kind(m) == "one-on-one");
    }

    [Fact]
    public async Task A_draft_cycle_start_reaches_administrators_only()
    {
        var world = await ArrangeAsync();
        await using var _ = world.Factory;
        await using (var db = world.Factory.Store.NewContext())
        {
            db.Cycles.Add(PerformanceCycle.CreateDraft(world.Factory.Store.TenantId, "FY2028", Today.AddDays(7), Today.AddYears(1), Today.AddDays(30)));
            await db.SaveChangesAsync();
        }
        var employee = await UpcomingAsync(world.Factory.CreateAuthenticatedClient(employeeId: world.Nour, permissions: Employee));
        Assert.DoesNotContain(employee, m => m.GetProperty("title").GetString()!.Contains("FY2028"));

        var admin = await UpcomingAsync(world.Factory.CreateAuthenticatedClient(employeeId: Guid.NewGuid(), permissions: Admin));
        var start = Assert.Single(admin, m => Kind(m) == "cycle-start");
        Assert.Equal("FY2028 planned start", start.GetProperty("title").GetString());
    }

    [Fact]
    public async Task Another_tenant_sees_nothing_and_the_range_is_capped()
    {
        var world = await ArrangeAsync();
        await using var _ = world.Factory;
        Assert.Empty(await UpcomingAsync(world.Factory.CreateAuthenticatedClient(tenantId: Guid.NewGuid(), employeeId: world.Nour, permissions: Employee)));
        var tooFar = await world.Factory.CreateAuthenticatedClient(employeeId: world.Nour, permissions: Employee)
            .GetAsync("/api/performance/upcoming?days=60");
        Assert.Equal(HttpStatusCode.BadRequest, tooFar.StatusCode);
    }
}
