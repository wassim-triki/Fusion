using System.Net;
using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Conversations;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using static EY.HRPlatform.Performance.Tests.TestHelpers.CalibrationWorld;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>Core HR's change panel asks what a new reporting line does here: the cycle's reviewer stays, 1:1s end.</summary>
public sealed class LineEffectsHttpTests
{
    [Fact]
    public async Task Only_people_who_change_reporting_lines_may_ask()
    {
        await using var factory = new PerformanceApiFactory();
        using var reviewer = factory.CreateAuthenticatedClient(employeeId: Guid.NewGuid(),
            permissions: [new(PerformancePermissions.CycleView, PermissionScopes.Tenant), new(PerformancePermissions.CycleManage, PermissionScopes.Tenant)]);
        Assert.Equal(HttpStatusCode.Forbidden, (await reviewer.GetAsync($"/api/performance/people/{Guid.NewGuid()}/line-effects")).StatusCode);
    }
}
