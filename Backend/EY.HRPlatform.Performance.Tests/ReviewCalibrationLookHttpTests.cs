using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using static EY.HRPlatform.Performance.Tests.TestHelpers.CalibrationWorld;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>Before sending, the reviewer of record learns whether calibration would look at the review at this rating (D-185); nobody else does.</summary>
public sealed class ReviewCalibrationLookHttpTests
{
    private static EffectivePermissionGrant[] Reviewer =>
        [new(PerformancePermissions.CycleView, PermissionScopes.Self), new(PerformancePermissions.CycleView, PermissionScopes.DirectReports)];

    [Fact]
    public async Task The_reviewer_sees_why_calibration_would_look_at_a_rating_and_nobody_else_reads_it()
    {
        using var factory = new PerformanceApiFactory();
        await using var db = factory.Store.NewContext();
        var world = await SeedAsync(db, factory.Store, [new("Rim", "Omar"), new("Elyes", "Mariam")], potential: false);
        var rim = world.Of("Rim");
        await PlanAsync(db, world, rim, ("Data platform move", 100m, 46m));
        var path = $"/api/performance/reviews/{rim.Id}/calibration-look";
        var omar = factory.CreateAuthenticatedClient(employeeId: rim.ReviewerEmployeeId, permissions: Reviewer);

        var high = await Data(await omar.GetAsync($"{path}?rating=5"));
        Assert.Equal("goals", high.GetProperty("flag").GetProperty("kind").GetString());
        Assert.Equal(0.46m, high.GetProperty("flag").GetProperty("grade").GetDecimal());
        Assert.Equal(JsonValueKind.Null, (await Data(await omar.GetAsync($"{path}?rating=3"))).GetProperty("flag").ValueKind);

        foreach (var outsider in new[]
        {
            factory.CreateAuthenticatedClient(employeeId: world.Of("Elyes").ReviewerEmployeeId, permissions: Reviewer),
            factory.CreateAuthenticatedClient(employeeId: rim.SubjectEmployeeId, permissions: Reviewer),
            factory.CreateAuthenticatedClient(tenantId: Guid.NewGuid(), employeeId: rim.ReviewerEmployeeId, permissions: Reviewer),
        })
            Assert.Equal(HttpStatusCode.NotFound, (await outsider.GetAsync($"{path}?rating=5")).StatusCode);
    }

    [Fact]
    public async Task A_reviewers_home_lists_each_review_to_write_with_what_it_waits_on_and_nobody_else_sees_it()
    {
        using var factory = new PerformanceApiFactory();
        await using var db = factory.Store.NewContext();
        var world = await SeedAsync(db, factory.Store, [new("Rim", "Omar"), new("Elyes", "Mariam")], potential: false);
        var rim = world.Of("Rim");
        var omar = factory.CreateAuthenticatedClient(employeeId: rim.ReviewerEmployeeId, permissions: Reviewer);

        var line = Assert.Single((await Work(omar)).EnumerateArray(), i => i.GetProperty("kind").GetString() == "manager-assessment");
        Assert.Equal(("manager-assessment", "Rim", "Write review"),
            (line.GetProperty("kind").GetString(), line.GetProperty("title").GetString(), line.GetProperty("actionLabel").GetString()));
        Assert.Equal(rim.SubjectEmployeeId, line.GetProperty("subject").GetProperty("employeeId").GetGuid());
        Assert.Empty((await Work(factory.CreateAuthenticatedClient(employeeId: rim.SubjectEmployeeId, permissions: Reviewer))).EnumerateArray()
            .Where(i => i.GetProperty("kind").GetString() == "manager-assessment"));
    }

    private static async Task<JsonElement> Work(HttpClient client) => await Data(await client.GetAsync("/api/performance/work"));

    private static async Task<JsonElement> Data(HttpResponseMessage response)
    {
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("data");
    }
}
