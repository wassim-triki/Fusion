using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Features.PlatformCompanies;

public enum ModuleVisitOutcome
{
    Counted = 0,
    NotEntitled = 1,
}

/// <summary>
/// Counts a person once per module per company per week (B-560): the shell reports each module it opens. Only a module
/// the company has today counts, so a stale page can't put use on a module that was turned off.
/// </summary>
public static class ModuleVisits
{
    public static async Task<ModuleVisitOutcome> RecordAsync(
        AppIdentityDbContext dbContext, Guid tenantId, Guid userId, TenantModule module, DateTime at, CancellationToken cancellationToken)
    {
        var entitled = await dbContext.TenantModuleEntitlements.AsNoTracking().IgnoreQueryFilters()
            .AnyAsync(entitlement => entitlement.TenantId == tenantId && entitlement.Module == module, cancellationToken);
        if (!entitled) return ModuleVisitOutcome.NotEntitled;

        var week = TenantWeeklySignIn.WeekOf(at);
        if (dbContext.Database.IsRelational())
        {
            var name = module.ToString();
            await dbContext.Database.ExecuteSqlInterpolatedAsync(
                $@"INSERT INTO identity.""TenantWeeklyModuleUses"" (""TenantId"", ""WeekStart"", ""Module"", ""UserId"") VALUES ({tenantId}, {week}, {name}, {userId}) ON CONFLICT DO NOTHING",
                cancellationToken);
            return ModuleVisitOutcome.Counted;
        }

        if (!await dbContext.TenantWeeklyModuleUses.AnyAsync(
                row => row.TenantId == tenantId && row.WeekStart == week && row.Module == module && row.UserId == userId, cancellationToken))
        {
            dbContext.TenantWeeklyModuleUses.Add(TenantWeeklyModuleUse.Create(tenantId, module, userId, week));
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        return ModuleVisitOutcome.Counted;
    }
}
