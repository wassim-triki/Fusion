using System.Globalization;
using EY.HRPlatform.Performance.Domain.Audit;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Features.Population;
using EY.HRPlatform.Performance.Domain.Common;
using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Infrastructure.Audit;
using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.SharedKernel.Multitenancy;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Features.Cycles;

/// <summary>
/// The running year follows Core HR (D-91). Joiners join from their first day (B-443): when the year was set up with
/// "Who joins during the year", anyone Core HR has today who passes the year's who's-in rules (D-104: a Leave out rule
/// HR set still holds) and isn't in the year yet becomes a participant and is told, as everyone was at launch. Leavers
/// leave from the day Core HR no longer has them employed (D-125, B-478), in every running year: out of every count,
/// their review still being written closed with the reason, their plan, goals and released reviews kept as history.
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
                WHERE c."State" = 'Active' AND c."StartDate" <= {today} AND c."EndDate" >= {today}
                """).ToListAsync(cancellationToken);
        }
        var added = 0;
        foreach (var tenantId in tenants)
        {
            await using var scope = scopes.CreateAsyncScope();
            scope.ServiceProvider.GetRequiredService<TenantContext>().SetTenant(tenantId);
            try
            {
                var db = scope.ServiceProvider.GetRequiredService<PerformanceDbContext>();
                var audit = scope.ServiceProvider.GetRequiredService<IPerformanceAudit>();
                await RemoveLeaversAsync(db, scope.ServiceProvider.GetRequiredService<ICoreWorkforceClient>(), audit, today, cancellationToken);
                added += await AddJoinersAsync(db, scope.ServiceProvider.GetRequiredService<PopulationResolutionService>(), audit,
                    scope.ServiceProvider.GetRequiredService<IPerformanceNotifications>(), today, cancellationToken);
            }
            catch (HttpRequestException)
            {
                logger.LogInformation("Joiners and leavers for tenant {TenantId} wait for Core HR to answer.", tenantId);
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

        // Someone who left and is back before the year ends is in it again, with their plan as they left it.
        var joinerIds = joiners.Select(c => c.EmployeeId).ToList();
        var returning = await Left(db, cycle).Where(p => joinerIds.Contains(p.EmployeeId)).ToListAsync(cancellationToken);
        foreach (var participant in returning)
        {
            participant.Return();
            audit.Record(cycle.TenantId, "Participant", participant.Id, cycle.Id, PerformanceAuditActions.ParticipantReturned,
                new { participant.EmployeeId, returnedOn = today });
        }
        var back = returning.Select(p => p.EmployeeId).ToHashSet();
        joiners = joiners.Where(c => !back.Contains(c.EmployeeId)).ToList();
        if (joiners.Count == 0)
        {
            await db.SaveChangesAsync(cancellationToken);
            return returning.Count;
        }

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
        return participants.Count + returning.Count;
    }

    /// <summary>
    /// One tenant's running year: everyone Core HR says is no longer employed today leaves it (D-125). Returns how many
    /// left. Only an explicit "not active" from Core HR counts; someone Core HR doesn't answer for stays.
    /// </summary>
    public static async Task<int> RemoveLeaversAsync(PerformanceDbContext db, ICoreWorkforceClient workforce, IPerformanceAudit audit,
        DateOnly today, CancellationToken cancellationToken)
    {
        var cycle = await db.Cycles.AsNoTracking().FirstOrDefaultAsync(c => c.State == CycleLifecycleState.Active, cancellationToken);
        if (cycle is null || today < cycle.StartDate || today > cycle.EndDate) return 0;
        var participants = await db.Participants.Where(p => p.CycleId == cycle.Id).ToListAsync(cancellationToken);
        if (participants.Count == 0) return 0;

        var snapshots = await workforce.ResolveAsync(today.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc),
            participants.Select(p => p.EmployeeId).ToList(), cancellationToken);
        var gone = snapshots.Where(s => !s.IsActive).Select(s => s.EmployeeId).ToHashSet();
        var leavers = participants.Where(p => gone.Contains(p.EmployeeId)).ToList();
        if (leavers.Count == 0) return 0;

        var leaverIds = leavers.Select(p => p.EmployeeId).ToList();
        // A review still being written can't be finished by someone who's gone: it closes with the reason, as HR would.
        var open = await db.PerformanceReviews
            .Where(r => r.CycleId == cycle.Id && leaverIds.Contains(r.SubjectEmployeeId)
                && r.State != PerformanceReviewState.Finalized && r.State != PerformanceReviewState.Closed)
            .ToListAsync(cancellationToken);
        var now = PerformanceClock.UtcNow;
        foreach (var review in open) review.CloseAdministratively($"Left the company on {today.ToString("d MMM yyyy", CultureInfo.InvariantCulture)}", now);

        foreach (var participant in leavers)
        {
            participant.Leave(today);
            audit.Record(cycle.TenantId, "Participant", participant.Id, cycle.Id, PerformanceAuditActions.ParticipantLeft,
                new { participant.EmployeeId, leftOn = today, reviewsClosed = open.Count(r => r.SubjectEmployeeId == participant.EmployeeId) });
        }
        await db.SaveChangesAsync(cancellationToken);
        return leavers.Count;
    }

    /// <summary>The year's participants who left: the tenant filter kept, the "in the year" one set aside.</summary>
    private static IQueryable<Participant> Left(PerformanceDbContext db, PerformanceCycle cycle)
        => db.Participants.IgnoreQueryFilters().Where(p => p.TenantId == cycle.TenantId && p.CycleId == cycle.Id && p.LeftOn != null);
}
