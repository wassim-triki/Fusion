using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Audit;
using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using static EY.HRPlatform.Performance.Tests.TestHelpers.ReviewWorld;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>B-760: someone whose manager changed since the start of the year waits for HR's answer, and everyone else starts.</summary>
public sealed class ReviewerCasesTests
{
    private static void ReportsTo(ReviewWorld world, WorkforceSnapshot person, WorkforceSnapshot manager)
        => world.Factory.Core.ById[person.EmployeeId] = person with { Manager = new(manager.EmployeeId, manager.DisplayName, true) };

    private static async Task<JsonElement> YearAsync(ReviewWorld world, HttpClient client)
        => await Data(await client.GetAsync($"/api/performance/cycles/{world.Cycle.Id}/year"));

    private static object Body(Guid reviewer, params JsonElement[] people)
        => new { participantIds = people.Select(p => p.GetProperty("participantId").GetGuid()).ToArray(), reviewerEmployeeId = reviewer };

    [Fact]
    public async Task Someone_who_changed_manager_waits_while_the_others_start_and_opens_once_hr_answers()
    {
        var world = await CreateAsync();
        await using var _ = world;
        ReportsTo(world, world.Aicha, world.Leila);
        ReportsTo(world, world.Fares, world.Leila);
        var round = await world.CreateRoundAsync(peers: true);
        var path = $"/api/performance/review-rounds/{round.GetProperty("id").GetGuid()}/reviewers";

        // One question for both: the same manager then, the same manager now.
        var settle = (await YearAsync(world, world.Admin)).GetProperty("reviewersToSettle");
        Assert.Equal(2, settle.GetProperty("people").GetInt32());
        var one = Assert.Single(settle.GetProperty("cases").EnumerateArray().ToList());
        Assert.Equal("changedManager", one.GetProperty("kind").GetString());
        Assert.Equal(world.Mariam.EmployeeId, one.GetProperty("recorded").GetProperty("employeeId").GetGuid());
        Assert.Equal(world.Leila.EmployeeId, one.GetProperty("suggested").GetProperty("employeeId").GetGuid());
        var people = one.GetProperty("people").EnumerateArray().ToArray();
        var (aicha, fares) = (people[0], people[1]);

        // Keeping the manager from the start of the year is an answer too.
        await Data(await world.Admin.PostAsJsonAsync(path, Body(world.Mariam.EmployeeId, fares)));
        Assert.Equal(1, (await YearAsync(world, world.Admin)).GetProperty("reviewersToSettle").GetProperty("people").GetInt32());

        var launched = await world.LaunchAsync(round);
        Assert.Equal(3, launched.GetProperty("reviewCount").GetInt32());
        await using (var db = world.Factory.Store.NewContext())
            Assert.DoesNotContain(db.PerformanceReviews.ToList(), r => r.SubjectEmployeeId == world.Aicha.EmployeeId);

        var settled = await Data(await world.Admin.PostAsJsonAsync(path, Body(world.Leila.EmployeeId, aicha)));
        Assert.Equal(1, settled.GetProperty("opened").GetInt32());
        Assert.Equal(JsonValueKind.Null, (await YearAsync(world, world.Admin)).GetProperty("reviewersToSettle").ValueKind);
        await using (var db = world.Factory.Store.NewContext())
        {
            var review = db.PerformanceReviews.Single(r => r.SubjectEmployeeId == world.Aicha.EmployeeId);
            Assert.Equal(world.Leila.EmployeeId, review.ReviewerEmployeeId);
            Assert.NotNull(review.SelfAssessmentDueDate);
            Assert.Contains(db.PeerRequests.Where(p => p.ReviewId == review.Id).ToList(), p => p.PeerEmployeeId == world.Mariam.EmployeeId);
            Assert.Equal(2, db.AuditEntries.Count(a => a.Action == PerformanceAuditActions.ReviewRoundReviewerAssigned));
        }
        // Their review is open now, so the answer stands.
        Assert.Equal(HttpStatusCode.BadRequest, (await Failure(await world.Admin.PostAsJsonAsync(path, Body(world.Mariam.EmployeeId, aicha)))).Status);
    }

    [Fact]
    public async Task Only_this_companys_administrators_see_and_settle_reviewers()
    {
        var world = await CreateAsync();
        await using var _ = world;
        ReportsTo(world, world.Aicha, world.Leila);
        var round = await world.CreateRoundAsync();
        var path = $"/api/performance/review-rounds/{round.GetProperty("id").GetGuid()}/reviewers";
        var aicha = (await YearAsync(world, world.Admin)).GetProperty("reviewersToSettle").GetProperty("cases")[0].GetProperty("people")[0];

        Assert.Equal(JsonValueKind.Null, (await YearAsync(world, world.As(world.Mariam))).GetProperty("reviewersToSettle").ValueKind);
        Assert.Equal(HttpStatusCode.Forbidden, (await Failure(await world.As(world.Mariam).PostAsJsonAsync(path, Body(world.Leila.EmployeeId, aicha)))).Status);
        var elsewhere = world.Factory.CreateAuthenticatedClient(tenantId: Guid.NewGuid(), employeeId: world.Amira.EmployeeId,
            permissions: [new(PerformancePermissions.CycleManage, PermissionScopes.Tenant), new(PerformancePermissions.CycleView, PermissionScopes.Tenant)]);
        Assert.Equal(HttpStatusCode.NotFound, (await Failure(await elsewhere.PostAsJsonAsync(path, Body(world.Leila.EmployeeId, aicha)))).Status);
    }
}
