using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Audit;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests.Ai;

/// <summary>Each Performance AI feature's switch in Settings, and the capability each surface reads.</summary>
public sealed class AiAssistanceSwitchHttpTests
{
    [Fact]
    public async Task Non_administrator_cannot_change_the_switch()
    {
        await using var factory = new PerformanceApiFactory();
        using var viewer = factory.CreateAuthenticatedClient(permissions: [new(PerformancePermissions.CycleView, PermissionScopes.Tenant)]);

        using var response = await viewer.PutAsJsonAsync("/api/performance/settings", Body(0, aiGoalCoachEnabled: false));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    private static object Body(uint version, bool? aiGoalCoachEnabled, int retention = 36) => new
    {
        defaultMeasurementMethod = "NumericTarget",
        suggestedObjectiveCountMin = 3,
        suggestedObjectiveCountMax = 6,
        planningDeadlineOffsetDays = 30,
        planAlignmentPolicy = "AtLeastOneConnected",
        evidenceRetentionMonths = retention,
        aiGoalCoachEnabled,
        expectedVersion = version,
    };
}
