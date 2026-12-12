using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Infrastructure.Ai;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Features.Ai;

/// <summary>
/// Whether Performance AI may run for the current tenant right now: the feature's switch is on (a tenant
/// whose settings were never saved is on by default) and the provider is configured and not resting.
/// The workspace context reports it; every AI endpoint checks it again before calling out.
/// </summary>
public static class PerformanceAiAccess
{
    public static async Task<bool> IsAvailableAsync(PerformanceDbContext db, IPerformanceAiProvider ai, PerformanceAiFeature feature, CancellationToken cancellationToken)
    {
        if (!ai.IsAvailable) return false;
        var settings = await db.CycleSettings.AsNoTracking().FirstOrDefaultAsync(cancellationToken);
        return settings?.AiOn(feature) ?? true;
    }
}
