using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Features.StrategicDirection;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.Performance.Tests.TestHelpers;

namespace EY.HRPlatform.Performance.Tests;

public sealed class StrategyGuardTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);
    private static readonly MeasurementInput Measurement = new(MeasurementMethod.ManualPercentage, null, null, null, null);

    [Theory]
    [InlineData("update")]
    [InlineData("publish")]
    [InlineData("delete")]
    public async Task Strategy_routes_cannot_mutate_a_team_objective(string operation)
    {
        var store = TestStore.ForNewTenant();
        await using var db = store.NewContext();
        var cycle = PerformanceCycle.CreateDraft(store.TenantId, "FY2026", Start, End, Start.AddDays(30));
        var objective = Objective.CreateOrganizational(store.TenantId, cycle.Id, Guid.NewGuid(), "Team", "Private draft", null, Guid.NewGuid(), null, Start, End, ObjectiveProgressSource.Direct, ObjectiveMeasurement.ManualPercentage(), null, null, Start, End);
        db.Cycles.Add(cycle);
        db.Objectives.Add(objective);
        await db.SaveChangesAsync();
        var error = operation switch
        {
            "update" => (await new UpdateStrategicObjectiveHandler(db, store.Tenant, new TestPerformanceAudit(db)).Handle(new(cycle.Id, objective.Id, new("Changed", null, objective.AccountablePersonId, Start, End, Measurement)), default)).Error,
            "publish" => (await new PublishStrategicObjectiveHandler(db, new TestPerformanceAudit(db)).Handle(new(cycle.Id, objective.Id), default)).Error,
            _ => (await new DeleteStrategicObjectiveHandler(db).Handle(new(cycle.Id, objective.Id), default)).Error,
        };
        Assert.Equal("StrategicObjective.NotFound", error.Code);
        Assert.Equal(ObjectiveLifecycleState.Draft, objective.State);
        Assert.Equal("Private draft", objective.Title);
    }
}
