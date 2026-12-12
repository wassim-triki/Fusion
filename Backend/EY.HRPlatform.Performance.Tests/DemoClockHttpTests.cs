using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>
/// The Development-only demo clock through the real HTTP pipeline (performance-demo-clock): refused
/// elsewhere, only past instants, boundaries unchanged, and a whole past year built through the API.
/// </summary>
public sealed class DemoClockHttpTests
{
    private const string Header = "X-Demo-Clock";
    private static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow);
    private static string At(DateOnly day) => day.ToDateTime(new TimeOnly(9, 0), DateTimeKind.Utc).ToString("O");
    private static DateTime Instant(DateOnly day) => day.ToDateTime(new TimeOnly(9, 0), DateTimeKind.Utc);

    [Fact]
    public async Task Outside_Development_the_header_is_refused_and_nothing_is_written()
    {
        await using var world = await Cast.CreateAsync("Testing");
        var cycleCount = await world.CountCyclesAsync();

        using var refused = await world.Send(world.Amira, HttpMethod.Post, "/api/performance/cycles",
            new { name = "Past", startDate = Today.AddDays(-400), endDate = Today.AddDays(-36), planningDeadline = Today.AddDays(-370) },
            At(Today.AddDays(-400)));

        Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);
        Assert.Equal("demo_clock_unavailable", await CodeOf(refused));
        Assert.Equal(cycleCount, await world.CountCyclesAsync());
    }

    [Fact]
    public async Task Under_the_clock_authorization_and_tenant_isolation_are_unchanged()
    {
        await using var world = await Cast.CreateAsync("Development");
        var start = Today.AddDays(-400);
        var (cycleId, planId) = await world.PlanSubmittedAsync(start, Instant(start.AddDays(5)));
        var past = At(start.AddDays(6));

        // Aicha doesn't review her own plan, with or without the clock.
        using var withClock = await world.Send(world.Aicha, HttpMethod.Post, $"/api/performance/cycles/{cycleId}/plans/{planId}/approve",
            new { expectedVersion = await world.PlanVersionAsync(planId) }, past);
        using var withoutClock = await world.Send(world.Aicha, HttpMethod.Post, $"/api/performance/cycles/{cycleId}/plans/{planId}/approve",
            new { expectedVersion = await world.PlanVersionAsync(planId) });
        Assert.Equal(withoutClock.StatusCode, withClock.StatusCode);
        Assert.False(withClock.IsSuccessStatusCode);

        // Another tenant's administrator doesn't find the cycle.
        using var other = world.Factory.CreateAuthenticatedClient(tenantId: Guid.NewGuid(), employeeId: Guid.NewGuid(), permissions: Cast.AdminGrants);
        using var request = new HttpRequestMessage(HttpMethod.Get, $"/api/performance/cycles/{cycleId}");
        request.Headers.Add(Header, past);
        using var crossTenant = await other.SendAsync(request);
        Assert.Equal(HttpStatusCode.NotFound, crossTenant.StatusCode);
    }

    private static async Task<string?> CodeOf(HttpResponseMessage response)
    {
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        return body.TryGetProperty("details", out var details) && details.ValueKind == JsonValueKind.Object
            ? details.GetProperty("code").GetString()
            : null;
    }

    private static async Task<JsonElement> Data(HttpResponseMessage response)
    {
        using (response)
        {
            var body = await response.Content.ReadAsStringAsync();
            Assert.True(response.IsSuccessStatusCode, $"{(int)response.StatusCode} {response.RequestMessage?.Method} {response.RequestMessage?.RequestUri}: {body}");
            return JsonDocument.Parse(body).RootElement.GetProperty("data").Clone();
        }
    }

    [Fact]
    public async Task Outside_Development_the_demo_completion_is_not_there()
    {
        await using var world = await Cast.CreateAsync("Testing");
        var started = await Data(await world.Send(world.Mariam, HttpMethod.Post, "/api/performance/one-on-ones",
            new { withEmployeeId = world.Aicha.EmployeeId, cadence = "EveryTwoWeeks", firstMeetingAt = DateTime.UtcNow.AddHours(3) }));
        using var refused = await world.Send(world.Mariam, HttpMethod.Post, $"/api/performance/one-on-ones/{started.GetProperty("id").GetGuid()}/demo/complete-over");
        Assert.Equal(HttpStatusCode.NotFound, refused.StatusCode);
    }

    /// <summary>Amira (administrator, Mariam's manager), Mariam (Aicha's manager) and Aicha, on one tenant.</summary>
    private sealed class Cast : IAsyncDisposable
    {
        public static readonly EffectivePermissionGrant[] AdminGrants =
        [
            new(PerformancePermissions.CycleView, PermissionScopes.Self),
            new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self),
            new(PerformancePermissions.CycleView, PermissionScopes.DirectReports),
            new(PerformancePermissions.CycleManage, PermissionScopes.Tenant),
            new(PerformancePermissions.CycleView, PermissionScopes.Tenant),
            new(PerformancePermissions.StrategyPublish, PermissionScopes.Tenant),
        ];

        private static readonly EffectivePermissionGrant[] PersonGrants =
        [
            new(PerformancePermissions.CycleView, PermissionScopes.Self),
            new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self),
            new(PerformancePermissions.CycleView, PermissionScopes.DirectReports),
        ];

        private readonly Dictionary<Guid, HttpClient> _clients = [];

        private Cast(string environment) => Factory = new PerformanceApiFactory(environment);

        public PerformanceApiFactory Factory { get; }
        public WorkforceSnapshot Amira { get; private set; } = null!;
        public WorkforceSnapshot Mariam { get; private set; } = null!;
        public WorkforceSnapshot Aicha { get; private set; } = null!;

        public static async Task<Cast> CreateAsync(string environment)
        {
            var cast = new Cast(environment);
            var people = Guid.NewGuid();
            var product = Guid.NewGuid();
            cast.Amira = cast.Factory.Core.Add("Amira Khelifi", orgUnitId: people, orgUnitName: "People");
            cast.Mariam = cast.Factory.Core.Add("Mariam Gharbi", orgUnitId: product, orgUnitName: "Product A", managerId: cast.Amira.EmployeeId);
            cast.Aicha = cast.Factory.Core.Add("Aicha Bouazizi", orgUnitId: product, orgUnitName: "Product A", managerId: cast.Mariam.EmployeeId);
            await using var db = cast.Factory.Store.NewContext();
            var settings = CycleSettings.CreateDefault(cast.Factory.Store.TenantId);
            settings.Update(settings.DefaultMeasurementMethod, 1, 6, 30, settings.PlanAlignmentPolicy);
            db.CycleSettings.Add(settings);
            await db.SaveChangesAsync();
            return cast;
        }

        public async Task<HttpResponseMessage> Send(WorkforceSnapshot person, HttpMethod method, string url, object? body = null, string? clock = null)
        {
            if (!_clients.TryGetValue(person.EmployeeId, out var client))
                _clients[person.EmployeeId] = client = Factory.CreateAuthenticatedClient(employeeId: person.EmployeeId,
                    permissions: person == Amira ? AdminGrants : PersonGrants);
            using var request = new HttpRequestMessage(method, url);
            if (body is not null) request.Content = JsonContent.Create(body);
            if (clock is not null) request.Headers.Add(Header, clock);
            return await client.SendAsync(request);
        }

        /// <summary>
        /// Through the API, five days before <paramref name="start"/>: the cycle, a published company objective and the
        /// the year's steps; on <paramref name="start"/> its launch (Amira left out, no reviewer); then Aicha's plan, submitted at
        /// <paramref name="submittedAt"/>.
        /// </summary>
        public async Task<(Guid CycleId, Guid PlanId)> PlanSubmittedAsync(DateOnly start, DateTime submittedAt)
        {
            var setup = At(start.AddDays(-5));
            var cycle = await Data(await Send(Amira, HttpMethod.Post, "/api/performance/cycles",
                new
                {
                    name = "Last year", startDate = start, endDate = start.AddDays(364), planningDeadline = start.AddDays(30),
                    plan = new { reviewOpensOn = start.AddDays(320), resultsOutOn = start.AddDays(350), joinersJoin = true },
                }, setup));
            var cycleId = cycle.GetProperty("id").GetGuid();
            var direction = await Data(await Send(Amira, HttpMethod.Post, $"/api/performance/cycles/{cycleId}/strategy", new
            {
                title = "Grow the platform", description = (string?)null, accountablePersonId = Amira.EmployeeId,
                startDate = start, endDate = start.AddDays(364), publish = true, expectedVersion = await CycleVersionAsync(cycleId),
                measurement = new { method = "NumericTarget", baseline = 0, target = 100, unit = "%", direction = "Increase", milestones = Array.Empty<object>() },
            }, setup));
            // Amira has no manager in Core HR, so she isn't in the year.
            await Data(await Send(Amira, HttpMethod.Post, $"/api/performance/cycles/{cycleId}/launch",
                new { expectedVersion = await CycleVersionAsync(cycleId) }, At(start)));

            var planning = submittedAt.ToString("O");
            var plan = await Data(await Send(Aicha, HttpMethod.Post, $"/api/performance/cycles/{cycleId}/plan",
                new { expectedVersion = await CycleVersionAsync(cycleId) }, planning));
            plan = await Data(await Send(Aicha, HttpMethod.Post, $"/api/performance/cycles/{cycleId}/plan/objectives", new
            {
                title = "Ship the platform release", description = (string?)null, parentObjectiveId = direction.GetProperty("id").GetGuid(),
                startDate = start, endDate = start.AddDays(364), planWeight = 100, expectedVersion = plan.GetProperty("version").GetUInt32(),
                measurement = new { method = "NumericTarget", baseline = 0, target = 100, unit = "%", direction = "Increase", milestones = Array.Empty<object>() },
            }, planning));
            plan = await Data(await Send(Aicha, HttpMethod.Post, $"/api/performance/cycles/{cycleId}/plan/submit",
                new { expectedVersion = plan.GetProperty("version").GetUInt32() }, planning));
            return (cycleId, plan.GetProperty("id").GetGuid());
        }

        public async Task<uint> CycleVersionAsync(Guid cycleId)
        {
            await using var db = Factory.Store.NewContext();
            return (await db.Cycles.SingleAsync(c => c.Id == cycleId)).Version;
        }

        public async Task<uint> PlanVersionAsync(Guid planId)
        {
            await using var db = Factory.Store.NewContext();
            return (await db.EmployeePlans.SingleAsync(p => p.Id == planId)).Version;
        }

        public async Task<Guid> FirstObjectiveAsync(Guid planId)
        {
            await using var db = Factory.Store.NewContext();
            return (await db.Objectives.FirstAsync(o => o.EmployeePlanId == planId)).Id;
        }

        public async Task<uint> ObjectiveVersionAsync(Guid objectiveId)
        {
            await using var db = Factory.Store.NewContext();
            return (await db.Objectives.SingleAsync(o => o.Id == objectiveId)).Version;
        }

        public async Task<uint> ReviewVersionAsync(Guid reviewId)
        {
            await using var db = Factory.Store.NewContext();
            return (await db.PerformanceReviews.SingleAsync(r => r.Id == reviewId)).Version;
        }

        public async Task<uint> RoundVersionAsync(Guid roundId)
        {
            await using var db = Factory.Store.NewContext();
            return (await db.ReviewRounds.SingleAsync(r => r.Id == roundId)).Version;
        }

        public async Task<Guid> ReviewOfAsync(Guid roundId, WorkforceSnapshot subject)
        {
            await using var db = Factory.Store.NewContext();
            return (await db.PerformanceReviews.SingleAsync(r => r.ReviewRoundId == roundId && r.SubjectEmployeeId == subject.EmployeeId)).Id;
        }

        public async Task<int> CountCyclesAsync()
        {
            await using var db = Factory.Store.NewContext();
            return await db.Cycles.CountAsync();
        }

        public async ValueTask DisposeAsync()
        {
            foreach (var client in _clients.Values) client.Dispose();
            await Factory.DisposeAsync();
        }
    }
}
