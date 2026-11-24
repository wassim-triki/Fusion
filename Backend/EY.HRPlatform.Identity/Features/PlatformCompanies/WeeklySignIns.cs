using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Features.PlatformCompanies;

/// <summary>Counts a person once per company per week (B-559); two sessions at once can't count them twice.</summary>
public static class WeeklySignIns
{
    public static async Task RecordAsync(
        AppIdentityDbContext dbContext, Guid tenantId, Guid userId, DateTime at, CancellationToken cancellationToken)
    {
        var week = TenantWeeklySignIn.WeekOf(at);
        if (dbContext.Database.IsRelational())
        {
            await dbContext.Database.ExecuteSqlInterpolatedAsync(
                $@"INSERT INTO identity.""TenantWeeklySignIns"" (""TenantId"", ""WeekStart"", ""UserId"") VALUES ({tenantId}, {week}, {userId}) ON CONFLICT DO NOTHING",
                cancellationToken);
            return;
        }

        if (!await dbContext.TenantWeeklySignIns.AnyAsync(
                row => row.TenantId == tenantId && row.WeekStart == week && row.UserId == userId, cancellationToken))
        {
            dbContext.TenantWeeklySignIns.Add(TenantWeeklySignIn.Create(tenantId, userId, week));
            await dbContext.SaveChangesAsync(cancellationToken);
        }
    }
}
