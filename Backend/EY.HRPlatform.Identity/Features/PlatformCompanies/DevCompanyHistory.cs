using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Features.PlatformCompanies;

/// <summary>
/// Gives a local company a past (B-557), so Platform's timeline has weeks behind it: Development and Testing only,
/// Fusion's operators only. Sign-ins and module use are recorded from now on, so the counts are written as numbers
/// (each a stand-in person, nobody's account); the company's own dates move back together; an administrator can be
/// marked as gone, which the product never allows.
/// <c>PUT /api/identity/platform-admin/dev-history/companies/{tenantId}</c>
/// </summary>
public static class DevCompanyHistory
{
    public sealed record Week(DateOnly WeekStart, int SignedIn, Dictionary<string, int>? Modules);

    /// <param name="OpenedDaysAgo">Moves every date of the company so it was opened this many days ago.</param>
    /// <param name="Weeks">Replaces those weeks' counts.</param>
    /// <param name="AdministratorsGone">Turns off the accounts of the company's administrators.</param>
    public sealed record Body(int? OpenedDaysAgo, IReadOnlyList<Week>? Weeks, bool AdministratorsGone = false);

    public static void Map(WebApplication app)
        => app.MapPut("/api/identity/platform-admin/dev-history/companies/{tenantId:guid}",
                async (Guid tenantId, Body body, AppIdentityDbContext db, CancellationToken cancellationToken) =>
                {
                    var result = await ApplyAsync(db, tenantId, body, DateTime.UtcNow, cancellationToken);
                    return result ? Results.NoContent() : Results.NotFound();
                })
            .RequireAuthorization(policy => policy.RequireRole(PlatformRole.PlatformAdmin));

    public static async Task<bool> ApplyAsync(
        AppIdentityDbContext db, Guid tenantId, Body body, DateTime now, CancellationToken cancellationToken)
    {
        var tenant = await db.Tenants.IgnoreQueryFilters().FirstOrDefaultAsync(item => item.Id == tenantId, cancellationToken);
        if (tenant is null) return false;

        if (body.OpenedDaysAgo is { } daysAgo)
            await MoveBackAsync(db, tenant, now.AddDays(-daysAgo) - tenant.CreatedAt, cancellationToken);

        if (body.AdministratorsGone)
        {
            var adminIds = await db.TenantAdministratorAssignments.IgnoreQueryFilters()
                .Where(item => item.TenantId == tenantId && item.RevokedAt == null)
                .Select(item => item.UserId).ToListAsync(cancellationToken);
            foreach (var user in await db.Users.IgnoreQueryFilters().Where(item => adminIds.Contains(item.Id)).ToListAsync(cancellationToken))
                user.IsActive = false;
        }

        foreach (var week in body.Weeks ?? [])
        {
            var weekStart = TenantWeeklySignIn.WeekOf(week.WeekStart.ToDateTime(TimeOnly.MinValue));
            db.TenantWeeklySignIns.RemoveRange(await db.TenantWeeklySignIns
                .Where(row => row.TenantId == tenantId && row.WeekStart == weekStart).ToListAsync(cancellationToken));
            db.TenantWeeklyModuleUses.RemoveRange(await db.TenantWeeklyModuleUses
                .Where(row => row.TenantId == tenantId && row.WeekStart == weekStart).ToListAsync(cancellationToken));

            for (var index = 0; index < Math.Max(0, week.SignedIn); index++)
                db.TenantWeeklySignIns.Add(TenantWeeklySignIn.Create(tenantId, Guid.NewGuid(), weekStart));
            foreach (var (name, count) in week.Modules ?? [])
            {
                if (!Enum.TryParse<TenantModule>(name, ignoreCase: true, out var module)) continue;
                for (var index = 0; index < Math.Max(0, count); index++)
                    db.TenantWeeklyModuleUses.Add(TenantWeeklyModuleUse.Create(tenantId, module, Guid.NewGuid(), weekStart));
            }
        }

        await db.SaveChangesAsync(cancellationToken);
        return true;
    }

    /// <summary>Every date Platform reads of this company, moved by the same amount, so its story keeps its order.</summary>
    private static async Task MoveBackAsync(AppIdentityDbContext db, Tenant tenant, TimeSpan by, CancellationToken cancellationToken)
    {
        var id = tenant.Id;
        var invitationIds = await db.InviteTokens.IgnoreQueryFilters().Where(item => item.TenantId == id)
            .Select(item => item.Id).ToListAsync(cancellationToken);
        var rows = new List<object> { tenant };
        rows.AddRange(await db.TenantBootstrapAuditEvents.IgnoreQueryFilters().Where(item => item.TenantId == id).ToListAsync(cancellationToken));
        rows.AddRange(await db.AccessAuditEvents.IgnoreQueryFilters().Where(item => item.TenantId == id).ToListAsync(cancellationToken));
        rows.AddRange(await db.InviteTokens.IgnoreQueryFilters().Where(item => item.TenantId == id).ToListAsync(cancellationToken));
        rows.AddRange(await db.InvitationDeliveryAttempts.IgnoreQueryFilters().Where(item => invitationIds.Contains(item.InvitationId)).ToListAsync(cancellationToken));
        rows.AddRange(await db.TenantAdministratorAssignments.IgnoreQueryFilters().Where(item => item.TenantId == id).ToListAsync(cancellationToken));
        rows.AddRange(await db.TenantModuleEntitlements.IgnoreQueryFilters().Where(item => item.TenantId == id).ToListAsync(cancellationToken));

        foreach (var row in rows)
        foreach (var property in db.Entry(row).Properties)
        {
            if (property.CurrentValue is DateTime at)
                property.CurrentValue = DateTime.SpecifyKind(at + by, DateTimeKind.Utc);
        }
    }
}
