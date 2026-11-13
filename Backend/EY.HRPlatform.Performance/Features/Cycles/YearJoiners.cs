using EY.HRPlatform.Performance.Domain.Audit;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Features.Population;
using EY.HRPlatform.Performance.Infrastructure.Audit;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.SharedKernel.Multitenancy;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Features.Cycles;

/// <summary>
/// Joiners join the running year from their first day (D-91, B-443): when the year was set up with "Who joins during
/// the year", anyone Core HR has today who passes the year's who's-in rules (D-104: a Leave out rule HR set still holds)
/// and isn't in the year yet becomes a participant and is told, as everyone was at launch. Leavers aren't handled here.
/// </summary>
public sealed class YearJoinersScanner(IServiceScopeFactory scopes, ILogger<YearJoinersScanner> logger)
{
    public async Task<int> ScanAsync(DateOnly today, CancellationToken cancellationToken)
    {
        List<Guid> tenants;
        await using (var discovery = scopes.CreateAsyncScope())
        {
            var db = discovery.ServiceProvider.GetRequiredService<PerformanceDbContext>();
            // Discovery reads tenant identifiers only; every read and write after it is tenant-filtered.
            tenants = await db.Database.SqlQuery<Guid>($"""
                SELECT DISTINCT c."TenantId" AS "Value" FROM performance."PerformanceCycles" c
                WHERE c."State" = 'Active' AND c."JoinersJoin" AND c."StartDate" <= {today} AND c."EndDate" >= {today}
                """).ToListAsync(cancellationToken);
        }
        var added = 0;
        foreach (var tenantId in tenants)
        {
            await using var scope = scopes.CreateAsyncScope();
            scope.ServiceProvider.GetRequiredService<TenantContext>().SetTenant(tenantId);
            try
            {
                added += await AddJoinersAsync(scope.ServiceProvider.GetRequiredService<PerformanceDbContext>(),
                    scope.ServiceProvider.GetRequiredService<PopulationResolutionService>(),
                    scope.ServiceProvider.GetRequiredService<IPerformanceAudit>(),
                    scope.ServiceProvider.GetRequiredService<IPerformanceNotifications>(), today, cancellationToken);
            }
            catch (HttpRequestException)
            {
                logger.LogInformation("Joiners for tenant {TenantId} wait for Core HR to answer.", tenantId);
            }
        }
        return added;
    }

    /// <summary>One tenant's running year: its joiners added and told; returns how many joined.</summary>
    public static async Task<int> AddJoinersAsync(PerformanceDbContext db, PopulationResolutionService resolver, IPerformanceAudit audit,
        IPerformanceNotifications notifications, DateOnly today, CancellationToken cancellationToken)
    {
        var cycle = await db.Cycles.AsNoTracking().FirstOrDefaultAsync(c => c.State == CycleLifecycleState.Active, cancellationToken);
        if (cycle is null || !cycle.JoinersJoin || today < cycle.StartDate || today > cycle.EndDate) return 0;
        var definition = await db.PopulationDefinitions.AsNoTracking()
            .Include(d => d.OrgUnitSelections).Include(d => d.Inclusions).Include(d => d.Exclusions)
            .FirstOrDefaultAsync(d => d.CycleId == cycle.Id, cancellationToken);
        if (definition is null) return 0;

        var inYear = (await db.Participants.AsNoTracking().Where(p => p.CycleId == cycle.Id).Select(p => p.EmployeeId).ToListAsync(cancellationToken))
            .ToHashSet();
        var joiners = (await resolver.ResolveAsync(cycle, definition, cancellationToken, today)).Candidates
            .Where(c => c.CountsToRoster && !inYear.Contains(c.EmployeeId)).ToList();
        if (joiners.Count == 0) return 0;

        var participants = joiners.Select(c => Participant.Create(cycle.TenantId, cycle.Id, c.EmployeeId, c.DisplayName, c.JobTitle, c.OrgUnitId,
            c.OrgUnitName, c.ManagerEmployeeId, c.ManagerDisplayName, c.ByExplicitInclusion, today)).ToList();
        db.Participants.AddRange(participants);
        foreach (var participant in participants)
        {
            audit.Record(cycle.TenantId, "Participant", participant.Id, cycle.Id, PerformanceAuditActions.ParticipantJoined,
                new { participant.EmployeeId, joinedOn = today });
            notifications.EnqueueYearLaunched(cycle.TenantId, cycle.Id, participant.EmployeeId, Guid.Empty, "Fusion", cycle.Name,
                cycle.PlanningDeadline, 0);
        }
        await db.SaveChangesAsync(cancellationToken);
        return participants.Count;
    }
}
