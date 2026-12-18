using EY.HRPlatform.Performance.Domain.Audit;
using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Features.Failures;
using EY.HRPlatform.Performance.Infrastructure.Audit;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.SharedKernel.CQRS;
using EY.HRPlatform.SharedKernel.Results;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Features.Goals;

/// <summary>Reminds a unit's head that the unit has no goal yet (D-98). For people who set the company's direction.</summary>
public sealed record NudgeUnitGoalCommand(Guid CycleId, Guid OrgUnitId, GoalActorContext Actor) : ICommand<Result<NudgeResultDto>>;

/// <summary>
/// The units of a year with people in it and no published goal of their own (D-98, B-406). A unit's head is read from
/// the year's people: whoever most of the unit reports to. Performance keeps no head of its own, and Core HR's unit
/// context carries none.
/// </summary>
public static class UnitsWithoutGoal
{
    public static async Task<IReadOnlyList<UnitWithoutGoalDto>> ListAsync(PerformanceDbContext db, Guid cycleId, CancellationToken token)
    {
        var people = await db.Participants.AsNoTracking().Where(p => p.CycleId == cycleId && p.OrgUnitId != null)
            .Select(p => new { OrgUnitId = p.OrgUnitId!.Value, p.OrgUnitName, p.EmployeeId, p.ManagerEmployeeId, p.ManagerDisplayName })
            .ToListAsync(token);
        var withGoal = await db.Objectives.AsNoTracking()
            .Where(o => o.CycleId == cycleId && o.OwnershipScope == ObjectiveOwnershipScope.OrgUnit
                && o.State == ObjectiveLifecycleState.Published && o.OrgUnitId != null)
            .Select(o => o.OrgUnitId!.Value).Distinct().ToListAsync(token);
        var covered = withGoal.ToHashSet();
        return people.Where(p => !covered.Contains(p.OrgUnitId)).GroupBy(p => p.OrgUnitId)
            .Select(unit =>
            {
                var head = unit.Where(p => p.ManagerEmployeeId is Guid m && m != p.EmployeeId)
                    .GroupBy(p => p.ManagerEmployeeId!.Value)
                    .OrderByDescending(g => g.Count()).ThenBy(g => g.First().ManagerDisplayName, StringComparer.OrdinalIgnoreCase)
                    .FirstOrDefault();
                return new UnitWithoutGoalDto(unit.Key, unit.First().OrgUnitName ?? string.Empty, head?.Key, head?.First().ManagerDisplayName, unit.Count());
            })
            .OrderByDescending(u => u.People).ThenBy(u => u.Name, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    /// <summary>Who may see the units without a goal and nudge their heads: whoever sets the company's direction.</summary>
    public static bool CanSee(GoalActorContext actor) => actor.IsAdmin || actor.CanPublishStrategy;
}

public sealed class NudgeUnitGoalHandler(PerformanceDbContext db, IPerformanceAudit audit, IPerformanceNotifications notifications)
    : ICommandHandler<NudgeUnitGoalCommand, Result<NudgeResultDto>>
{
    public async Task<Result<NudgeResultDto>> Handle(NudgeUnitGoalCommand command, CancellationToken token)
    {
        if (!UnitsWithoutGoal.CanSee(command.Actor))
            return Result.Failure<NudgeResultDto>(PerformanceErrors.Forbidden(PerformanceErrors.Codes.CycleInvalid, "Only the people who set the company's goals nudge a unit."));
        var cycle = await db.Cycles.AsNoTracking().FirstOrDefaultAsync(c => c.Id == command.CycleId, token);
        if (cycle is null) return Result.Failure<NudgeResultDto>(PerformanceErrors.NotFound("Cycle", command.CycleId));
        if (!cycle.IsActive)
            return Result.Failure<NudgeResultDto>(PerformanceErrors.InvalidState(PerformanceErrors.Codes.CycleNotActive, "Only a running year takes a nudge."));
        var unit = (await UnitsWithoutGoal.ListAsync(db, cycle.Id, token)).FirstOrDefault(u => u.OrgUnitId == command.OrgUnitId);
        if (unit?.HeadEmployeeId is not Guid head)
            return Result.Failure<NudgeResultDto>(PerformanceErrors.NotFound("Unit", command.OrgUnitId));

        var actorName = await db.Participants.AsNoTracking().Where(p => p.CycleId == cycle.Id && p.EmployeeId == command.Actor.CallerEmployeeId)
            .Select(p => p.DisplayName).FirstOrDefaultAsync(token) ?? "HR";
        notifications.EnqueueYearNudge(cycle.TenantId, cycle.Id, head, command.Actor.CallerEmployeeId, actorName, "unitGoal",
            $"/performance/goals?tab=unit&cycle={cycle.Id}&write=1", Guid.NewGuid());
        audit.Record(cycle.TenantId, "Cycle", cycle.Id, cycle.Id, PerformanceAuditActions.YearNudged,
            new { unit = unit.OrgUnitId, to = head, step = "unitGoal" });
        await db.SaveChangesAsync(token);
        return Result.Success(new NudgeResultDto(head == command.Actor.CallerEmployeeId ? 0 : 1, []));
    }
}
