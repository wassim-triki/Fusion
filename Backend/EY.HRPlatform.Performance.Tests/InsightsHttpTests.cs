using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Calibration;
using EY.HRPlatform.Performance.Domain.Common;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Domain.Plans;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Domain.Progress;
using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Features.Settings;
using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>
/// Insights › Performance (D-88–D-90): a year against the one before on the same days, replayed from check-ins; by
/// department and by manager; how the year ended once results are out; the people behind each figure. Year
/// administrators only; another tenant finds no year.
/// </summary>
public sealed class InsightsHttpTests
{
    private static readonly DateOnly Today = DateOnly.FromDateTime(DateTime.UtcNow);
    private static readonly PlanSubmissionFacts Ready = new(1, true, 100m, true, false, PlanAlignmentPolicy.Optional);
    private static readonly EffectivePermissionGrant[] Admin =
        [new(PerformancePermissions.CycleView, PermissionScopes.Tenant), new(PerformancePermissions.CycleManage, PermissionScopes.Tenant)];
    private static readonly EffectivePermissionGrant[] Manager =
        [new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self), new(PerformancePermissions.CycleView, PermissionScopes.DirectReports)];

    private sealed record World(PerformanceApiFactory Factory, PerformanceCycle Cycle, Guid Engineering, Guid EngineeringB,
        Guid Nour, Guid Sami, Guid Rim, Guid Lina, Objective NourObjective, Objective SamiObjective, EmployeePlan SamiPlan);

    /// <summary>
    /// Carthage holds Engineering (Engineering A with Nour, Engineering B with Sami) and Finance (Rim); Lina manages all
    /// three. This year (two months in): Nour's goal supports the company goal and was reported on track five days ago;
    /// Sami's has no update; Rim has no plan. Last year Nour's goal was at risk by the same day.
    /// </summary>
    private static async Task<World> ArrangeAsync()
    {
        var factory = new PerformanceApiFactory();
        var tenant = factory.Store.TenantId;
        var (root, eng, engA, engB, fin) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        factory.Core.OrgUnits[root] = new WorkforceOrgUnitContext(root, "Carthage", null, true, []);
        factory.Core.OrgUnits[eng] = new WorkforceOrgUnitContext(eng, "Engineering", root, true, [root]);
        factory.Core.OrgUnits[engA] = new WorkforceOrgUnitContext(engA, "Engineering A", eng, true, [root, eng]);
        factory.Core.OrgUnits[engB] = new WorkforceOrgUnitContext(engB, "Engineering B", eng, true, [root, eng]);
        factory.Core.OrgUnits[fin] = new WorkforceOrgUnitContext(fin, "Finance", root, true, [root]);

        var (nour, sami, rim, lina) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        var start = Today.AddMonths(-2);
        var cycle = PerformanceCycle.CreateDraft(tenant, "FY2027", start, Today.AddMonths(10), Today.AddDays(-10)).Activated();
        var lastStart = start.AddYears(-1);
        var lastCycle = PerformanceCycle.CreateDraft(tenant, "FY2026", lastStart, start.AddDays(-1), lastStart.AddDays(30)).Activated();

        await using var db = factory.Store.NewContext();
        Participant P(PerformanceCycle c, Guid id, string name, Guid unit, string unitName)
            => Participant.Create(tenant, c.Id, id, name, null, unit, unitName, lina, "Lina", false, c.StartDate);
        Objective Goal(PerformanceCycle c, EmployeePlan plan, Guid owner, string title, Guid? parent)
            => Objective.CreateEmployee(tenant, c.Id, plan.Id, owner, title, null, parent, c.StartDate, c.EndDate,
                ObjectiveMeasurement.ManualPercentage(), 100m, parent is null ? null : c.StartDate, parent is null ? null : c.EndDate, c.StartDate, c.EndDate);
        EmployeePlan Approved(PerformanceCycle c, Participant p, Guid owner, string name, string unitName, DateTime at)
        {
            using var _ = PerformanceClock.Travel(at);
            var plan = EmployeePlan.Create(tenant, c.Id, p.Id, owner, name, unitName, lina, "Lina");
            plan.Submit(owner, Ready);
            plan.Approve(lina);
            return plan;
        }
        var startAt = start.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var lastStartAt = lastStart.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);

        // This year.
        var nourP = P(cycle, nour, "Nour", engA, "Engineering A");
        var samiP = P(cycle, sami, "Sami", engB, "Engineering B");
        var rimP = P(cycle, rim, "Rim", fin, "Finance");
        var company = Objective.CreateStrategic(tenant, cycle.Id, "Grow retention", null, lina, start, cycle.EndDate,
            ObjectiveMeasurement.ManualPercentage(), start, cycle.EndDate);
        company.Publish();
        var nourPlan = Approved(cycle, nourP, nour, "Nour", "Engineering A", startAt.AddDays(1));
        var samiPlan = Approved(cycle, samiP, sami, "Sami", "Engineering B", startAt.AddDays(1));
        var nourObjective = Goal(cycle, nourPlan, nour, "Migrate billing", company.Id);
        var samiObjective = Goal(cycle, samiPlan, sami, "Coach the team", null);
        var reported = DateTime.UtcNow.AddDays(-5);
        nourObjective.ReportStatus(ObjectiveStatus.OnTrack, reported);
        ProgressUpdate nourCheckIn;
        using (PerformanceClock.Travel(reported))
            nourCheckIn = ProgressUpdate.RecordStatusOnly(tenant, cycle.Id, nourObjective.Id, nour, ObjectiveStatus.OnTrack, null);

        // Last year: Nour's goal at risk from its tenth day.
        var lastNourP = P(lastCycle, nour, "Nour", engA, "Engineering A");
        var lastNourPlan = Approved(lastCycle, lastNourP, nour, "Nour", "Engineering A", lastStartAt.AddDays(1));
        var lastNourObjective = Goal(lastCycle, lastNourPlan, nour, "Ship the portal", null);
        lastNourObjective.ReportStatus(ObjectiveStatus.AtRisk, lastStartAt.AddDays(10));
        ProgressUpdate lastCheckIn;
        using (PerformanceClock.Travel(lastStartAt.AddDays(10)))
            lastCheckIn = ProgressUpdate.RecordStatusOnly(tenant, lastCycle.Id, lastNourObjective.Id, nour, ObjectiveStatus.AtRisk, "Waiting on legal");

        db.Cycles.AddRange(cycle, lastCycle);
        db.Participants.AddRange(nourP, samiP, rimP, lastNourP);
        db.Objectives.AddRange(company, nourObjective, samiObjective, lastNourObjective);
        db.EmployeePlans.AddRange(nourPlan, samiPlan, lastNourPlan);
        db.ProgressUpdates.AddRange(nourCheckIn, lastCheckIn);
        await db.SaveChangesAsync();
        return new World(factory, cycle, eng, engB, nour, sami, rim, lina, nourObjective, samiObjective, samiPlan);
    }

    private static async Task<JsonElement> InsightsAsync(World w, string query = "")
    {
        using var client = w.Factory.CreateAuthenticatedClient(employeeId: Guid.NewGuid(), permissions: Admin);
        using var response = await client.GetAsync($"/api/performance/insights{query}");
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("data");
    }

    private static async Task<string[]> PeopleAsync(World w, string query)
    {
        using var client = w.Factory.CreateAuthenticatedClient(employeeId: Guid.NewGuid(), permissions: Admin);
        using var response = await client.GetAsync($"/api/performance/insights/people?cycleId={w.Cycle.Id}&{query}");
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("data").GetProperty("items").EnumerateArray()
            .Select(i => i.GetProperty("name").GetString()!).ToArray();
    }

    private static JsonElement Trend(JsonElement insights, string key)
        => insights.GetProperty("trends").EnumerateArray().Single(t => t.GetProperty("key").GetString() == key);

    [Fact]
    public async Task During_the_year_each_figure_reads_against_last_year_on_the_same_day()
    {
        var w = await ArrangeAsync();
        await using var _ = w.Factory;

        var insights = await InsightsAsync(w);
        Assert.Equal(w.Cycle.Id.ToString(), insights.GetProperty("cycleId").GetString());
        Assert.False(insights.GetProperty("ended").GetBoolean());
        Assert.Equal("FY2026", insights.GetProperty("lastYear").GetProperty("name").GetString());
        Assert.Equal(JsonValueKind.Null, insights.GetProperty("end").ValueKind);

        var onTrack = Trend(insights, "on-track");
        Assert.Equal(50m, onTrack.GetProperty("now").GetDecimal());
        Assert.Equal(2, onTrack.GetProperty("of").GetInt32());
        Assert.Equal(0m, onTrack.GetProperty("lastNow").GetDecimal());
        Assert.Equal(1m, Trend(insights, "not-updated").GetProperty("now").GetDecimal());
        Assert.Equal(50m, Trend(insights, "supporting").GetProperty("now").GetDecimal());
        // Last year, by this day, Nour's one goal was at risk.
        Assert.Equal(1m, Trend(insights, "at-risk").GetProperty("lastNow").GetDecimal());

        var department = Assert.Single(insights.GetProperty("onTrackByDepartment").EnumerateArray());
        Assert.Equal("Engineering", department.GetProperty("name").GetString());
        Assert.Equal(50m, department.GetProperty("share").GetDecimal());
        Assert.Equal(0m, department.GetProperty("lastShare").GetDecimal());
        Assert.Equal(1, department.GetProperty("reported").GetInt32());

        var companyGoal = Assert.Single(insights.GetProperty("companyGoals").EnumerateArray());
        Assert.Equal("Grow retention", companyGoal.GetProperty("title").GetString());
        Assert.Equal(JsonValueKind.Null, companyGoal.GetProperty("progress").ValueKind);
        Assert.InRange(companyGoal.GetProperty("pace").GetDecimal(), 10m, 25m);

        var manager = Assert.Single(insights.GetProperty("notUpdatedByManager").EnumerateArray());
        Assert.Equal("Lina", manager.GetProperty("name").GetString());
        Assert.Equal(["Sami"], manager.GetProperty("notUpdated").EnumerateArray().Select(p => p.GetProperty("name").GetString()));
        Assert.DoesNotContain("average", insights.GetRawText(), StringComparison.OrdinalIgnoreCase);

        Assert.Equal(["Sami"], await PeopleAsync(w, "metric=not-updated"));
        Assert.Equal(["Nour"], await PeopleAsync(w, $"metric=on-track&departmentId={w.Engineering}"));
        Assert.Equal(["Nour", "Rim", "Sami"], await PeopleAsync(w, "metric=people"));
    }

    [Fact]
    public async Task Only_year_administrators_read_insights_and_another_tenant_finds_no_year()
    {
        var w = await ArrangeAsync();
        await using var _ = w.Factory;

        using var manager = w.Factory.CreateAuthenticatedClient(employeeId: w.Lina, permissions: Manager);
        Assert.Equal(HttpStatusCode.Forbidden, (await manager.GetAsync("/api/performance/insights")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await manager.GetAsync("/api/performance/insights/people?metric=people")).StatusCode);

        using var other = w.Factory.CreateAuthenticatedClient(tenantId: Guid.NewGuid(), employeeId: Guid.NewGuid(), permissions: Admin);
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/api/performance/insights?cycleId={w.Cycle.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync("/api/performance/insights")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/api/performance/insights/people?cycleId={w.Cycle.Id}&metric=people")).StatusCode);

        using var admin = w.Factory.CreateAuthenticatedClient(employeeId: Guid.NewGuid(), permissions: Admin);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.GetAsync("/api/performance/insights/people?metric=salary")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.GetAsync("/api/performance/insights/people?metric=strong&bucket=forever")).StatusCode);
    }

    [Fact]
    public async Task At_the_year_end_calibration_changes_and_acknowledgements_are_counted_for_administrators_only()
    {
        await using var factory = new PerformanceApiFactory();
        CalibrationWorld.World world;
        await using (var db = factory.Store.NewContext())
        {
            world = await CalibrationWorld.SeedAsync(db, factory.Store, [new("Aya", "Lina"), new("Bilel", "Lina"), new("Cyrine", "Lina")],
                potential: false, start: Today.AddMonths(-10), cycleName: "FY2027");
            var released = DateTime.UtcNow.AddDays(-10);
            var session = CalibrationSession.Open(factory.Store.TenantId, world.Round, new NineBoxBands(2, 3), released);
            db.CalibrationSessions.Add(session);
            // Aya's rating went down in calibration, Bilel's up, Cyrine's was checked and kept; only Cyrine has acknowledged.
            foreach (var (name, final) in new[] { ("Aya", 2), ("Bilel", 4), ("Cyrine", 3) })
            {
                var review = await db.PerformanceReviews.SingleAsync(r => r.Id == world.Of(name).Id);
                review.SubmitManagerAssessment(review.ReviewerEmployeeId, "A year.", 3, released.AddDays(-1));
                var subject = session.AddSubject(review);
                subject.Decide(final, "Seen beside the others.", [1, 2, 3, 4, 5], CalibrationWorld.Hr, released);
                db.CalibrationSubjects.Add(subject);
                review.CompleteCalibration(final, true);
                review.Finalize("{}", final, FinalRatingSources.Calibration, released);
                if (name == "Cyrine") review.Acknowledge(review.SubjectEmployeeId, null, released.AddDays(1));
            }
            await db.SaveChangesAsync();
        }

        using var admin = factory.CreateAuthenticatedClient(employeeId: Guid.NewGuid(), permissions: Admin);
        using var response = await admin.GetAsync($"/api/performance/insights?cycleId={world.Cycle.Id}");
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        var data = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("data");
        var end = data.GetProperty("end");
        Assert.Equal(DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-10)).ToString("yyyy-MM-dd"), end.GetProperty("reviews").GetProperty("resultsOn").GetString());
        var calibration = end.GetProperty("calibration");
        Assert.Equal((2, 1, 1), (calibration.GetProperty("changed").GetInt32(), calibration.GetProperty("down").GetInt32(), calibration.GetProperty("up").GetInt32()));
        Assert.Equal(["Cyrine"], end.GetProperty("rated").EnumerateArray().Where(r => r.GetProperty("keptInCalibration").GetBoolean()).Select(r => r.GetProperty("name").GetString()));
        var acknowledgements = end.GetProperty("acknowledgements");
        Assert.Equal((3, 1), (acknowledgements.GetProperty("released").GetInt32(), acknowledgements.GetProperty("acknowledged").GetInt32()));
        Assert.True(acknowledgements.GetProperty("remindersStarted").GetBoolean());
        Assert.NotEqual(JsonValueKind.Null, acknowledgements.GetProperty("nextReminderOn").ValueKind);

        using var manager = factory.CreateAuthenticatedClient(employeeId: Guid.NewGuid(), permissions: Manager);
        Assert.Equal(HttpStatusCode.Forbidden, (await manager.GetAsync($"/api/performance/insights?cycleId={world.Cycle.Id}")).StatusCode);
    }
    [Fact]
    public async Task Report_fields_answer_admins_for_everyone_managers_for_their_people_and_nobody_across_tenants()
    {
        await using var factory = new PerformanceApiFactory();
        CalibrationWorld.World world;
        await using (var db = factory.Store.NewContext())
        {
            world = await CalibrationWorld.SeedAsync(db, factory.Store, [new("Aya", "Lina"), new("Bilel", "Lina"), new("Cyrine", "Omar")],
                potential: false, start: Today.AddMonths(-10), cycleName: "FY2027");
            foreach (var review in await db.PerformanceReviews.ToListAsync())
            {
                review.SubmitManagerAssessment(review.ReviewerEmployeeId, "A year.", 3, DateTime.UtcNow.AddDays(-2));
                review.CompleteCalibration(3, false);
                review.Finalize("{}", 3, FinalRatingSources.Calibration, DateTime.UtcNow.AddDays(-1));
            }
            await db.SaveChangesAsync();
        }
        var ids = world.Reviews.Select(r => r.SubjectEmployeeId).Append(Guid.NewGuid()).ToArray();
        async Task<JsonElement> AskAsync(HttpClient client)
        {
            using var response = await client.PostAsJsonAsync("/api/performance/insights/report-fields", new { employeeIds = ids });
            Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
            return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("data");
        }
        static string[] Names(JsonElement data, CalibrationWorld.World world) => data.GetProperty("people").EnumerateArray()
            .Select(p => world.Reviews.Single(r => r.SubjectEmployeeId == p.GetProperty("employeeId").GetGuid()).SubjectDisplayName).Order().ToArray();

        using var admin = factory.CreateAuthenticatedClient(employeeId: Guid.NewGuid(), permissions: Admin);
        var all = await AskAsync(admin);
        Assert.Equal("FY2027", all.GetProperty("ratingYear").GetString());
        Assert.Equal(["Aya", "Bilel", "Cyrine"], Names(all, world));
        Assert.All(all.GetProperty("people").EnumerateArray(), p => Assert.Equal("released", p.GetProperty("review").GetString()));
        Assert.All(all.GetProperty("people").EnumerateArray(), p => Assert.False(string.IsNullOrEmpty(p.GetProperty("rating").GetString())));

        var lina = world.Reviews.First(r => r.ReviewerDisplayName == "Lina").ReviewerEmployeeId;
        using var manager = factory.CreateAuthenticatedClient(employeeId: lina, permissions: Manager);
        Assert.Equal(["Aya", "Bilel"], Names(await AskAsync(manager), world));

        using var other = factory.CreateAuthenticatedClient(tenantId: Guid.NewGuid(), employeeId: Guid.NewGuid(), permissions: Admin);
        var none = await AskAsync(other);
        Assert.Empty(none.GetProperty("people").EnumerateArray());
        Assert.Equal(JsonValueKind.Null, none.GetProperty("ratingYear").ValueKind);
    }
}
