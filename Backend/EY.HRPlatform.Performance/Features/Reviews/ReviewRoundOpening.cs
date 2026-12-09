using EY.HRPlatform.Performance.Domain.Common;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Infrastructure.Audit;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.SharedKernel.Multitenancy;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Features.Reviews;

/// <summary>
/// The year's review runs from its plan (B-678): two weeks before the day the year planned for it, a year with no round
/// gets its Draft, dated from the plan, so HR can look it over. A drafted round then opens by itself on its day (D-74):
/// the same launch as "Open it today", run for every Draft whose <see cref="ReviewRound.OpensOn"/> has come. A round that
/// can't launch yet (a reviewer missing) stays a Draft and is tried again on the next scan; the Year page keeps showing it
/// as coming up. A planned day already past is never drafted after the fact.
/// </summary>
public sealed class ReviewRoundOpeningScanner(IServiceScopeFactory scopes, ILogger<ReviewRoundOpeningScanner> logger)
{
    public const int DraftLeadDays = 14;

    public async Task<int> ScanAsync(DateOnly today, CancellationToken cancellationToken)
    {
        var lead = today.AddDays(DraftLeadDays);
        List<Guid> tenants;
        await using (var discovery = scopes.CreateAsyncScope())
        {
            var db = discovery.ServiceProvider.GetRequiredService<PerformanceDbContext>();
            // Discovery reads tenant identifiers only; every read and write after it is tenant-filtered.
            tenants = await db.Database.SqlQuery<Guid>($"""
                SELECT r."TenantId" AS "Value" FROM performance."ReviewRounds" r
                WHERE r."State" = 'Draft' AND r."OpensOn" IS NOT NULL AND r."OpensOn" <= {today}
                UNION
                SELECT c."TenantId" AS "Value" FROM performance."PerformanceCycles" c
                WHERE c."State" = 'Active' AND c."ReviewOpensOn" >= {today} AND c."ReviewOpensOn" <= {lead}
                  AND NOT EXISTS (SELECT 1 FROM performance."ReviewRounds" x WHERE x."CycleId" = c."Id")
                """).ToListAsync(cancellationToken);
        }
        var opened = 0;
        foreach (var tenantId in tenants)
        {
            await using var scope = scopes.CreateAsyncScope();
            scope.ServiceProvider.GetRequiredService<TenantContext>().SetTenant(tenantId);
            var db = scope.ServiceProvider.GetRequiredService<PerformanceDbContext>();
            await DraftTenantAsync(db, scope.ServiceProvider.GetRequiredService<IPerformanceAudit>(), tenantId, today, cancellationToken);
            opened += await ScanTenantAsync(db, scope.ServiceProvider.GetRequiredService<ISender>(), logger, today, cancellationToken);
        }
        return opened;
    }

    /// <summary>One tenant's running year whose review is two weeks off or less and has no round yet, drafted from its plan.</summary>
    public static async Task<ReviewRound?> DraftTenantAsync(PerformanceDbContext db, IPerformanceAudit audit, Guid tenantId, DateOnly today,
        CancellationToken cancellationToken)
    {
        var lead = today.AddDays(DraftLeadDays);
        var cycle = await db.Cycles.FirstOrDefaultAsync(c => c.State == CycleLifecycleState.Active && c.ReviewOpensOn != null
            && c.ReviewOpensOn >= today && c.ReviewOpensOn <= lead && !db.ReviewRounds.Any(r => r.CycleId == c.Id), cancellationToken);
        if (cycle is null) return null;
        var settings = await db.CycleSettings.AsNoTracking().FirstOrDefaultAsync(cancellationToken) ?? CycleSettings.CreateDefault(tenantId);
        var round = ReviewRound.CreateDraft(tenantId, cycle, $"{cycle.Name} review", cycle.StartDate, cycle.EndDate, settings);
        round.FollowPlan(cycle);
        await ReviewRoundDrafts.AddAsync(db, audit, tenantId, cycle, round, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        return round;
    }

    /// <summary>One tenant's Drafts whose day has come, launched; returns how many opened.</summary>
    public static async Task<int> ScanTenantAsync(PerformanceDbContext db, ISender sender, ILogger logger, DateOnly today,
        CancellationToken cancellationToken)
    {
        var due = await db.ReviewRounds.AsNoTracking()
            .Where(r => r.State == ReviewRoundState.Draft && r.OpensOn != null && r.OpensOn <= today)
            .Select(r => new { r.Id, r.Version }).ToListAsync(cancellationToken);
        var opened = 0;
        foreach (var round in due)
        {
            var launched = await sender.Send(new LaunchReviewRoundCommand(round.Id, round.Version), cancellationToken);
            if (launched.IsSuccess) opened++;
            else logger.LogInformation("Review round {RoundId} did not open on its day: {Code}", round.Id, launched.Error.Code);
        }
        return opened;
    }
}
