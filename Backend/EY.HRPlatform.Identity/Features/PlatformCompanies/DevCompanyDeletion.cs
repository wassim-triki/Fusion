using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Features.PlatformCompanies;

/// <summary>
/// Deletes a local company from Identity so a rehearsal can open it again under the same name, address and
/// administrator email (B-576): Development and Testing only, Fusion's operators only. Archiving keeps all three for
/// good, which is right for real companies. Removes every row carrying the company's id, its invitations' delivery
/// attempts, and the accounts that belong to no other company (never a platform administrator). Core HR and
/// Performance keep their rows under the old id; a company opened again gets a new id, so nothing reads them.
/// <c>DELETE /api/identity/platform-admin/dev-history/companies/{tenantId}</c>
/// </summary>
public static class DevCompanyDeletion
{
    public static void Map(WebApplication app)
        => app.MapDelete("/api/identity/platform-admin/dev-history/companies/{tenantId:guid}",
                async (Guid tenantId, AppIdentityDbContext db, CancellationToken cancellationToken) =>
                    await DeleteAsync(db, tenantId, cancellationToken) ? Results.NoContent() : Results.NotFound())
            .RequireAuthorization(policy => policy.RequireRole(PlatformRole.PlatformAdmin));

    public static async Task<bool> DeleteAsync(AppIdentityDbContext db, Guid tenantId, CancellationToken cancellationToken)
    {
        var tenant = await db.Tenants.IgnoreQueryFilters().FirstOrDefaultAsync(item => item.Id == tenantId, cancellationToken);
        if (tenant is null) return false;

        var memberIds = await db.TenantMemberships.IgnoreQueryFilters()
            .Where(item => item.TenantId == tenantId).Select(item => item.UserId).Distinct().ToListAsync(cancellationToken);
        var elsewhere = await db.TenantMemberships.IgnoreQueryFilters()
            .Where(item => item.TenantId != tenantId && memberIds.Contains(item.UserId))
            .Select(item => item.UserId).Distinct().ToListAsync(cancellationToken);
        var platformRoleIds = await db.Roles.Where(role => role.Name == PlatformRole.PlatformAdmin)
            .Select(role => role.Id).ToListAsync(cancellationToken);
        var operators = await db.UserRoles.Where(item => platformRoleIds.Contains(item.RoleId))
            .Select(item => item.UserId).ToListAsync(cancellationToken);
        var ownIds = memberIds.Except(elsewhere).Except(operators).ToList();

        var invitationIds = await db.InviteTokens.IgnoreQueryFilters()
            .Where(item => item.TenantId == tenantId).Select(item => item.Id).ToListAsync(cancellationToken);
        db.InvitationDeliveryAttempts.RemoveRange(await db.InvitationDeliveryAttempts.IgnoreQueryFilters()
            .Where(item => invitationIds.Contains(item.InvitationId)).ToListAsync(cancellationToken));

        // Every table that carries the company's id, so one added later is covered without touching this.
        foreach (var type in db.Model.GetEntityTypes())
        {
            var property = type.FindProperty("TenantId");
            if (type.ClrType == typeof(Tenant) || property is null || type.IsOwned()) continue;
            var method = property.ClrType == typeof(Guid) ? nameof(RowsOf) : nameof(NullableRowsOf);
            var rows = (IQueryable<object>)typeof(DevCompanyDeletion)
                .GetMethod(method, System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Static)!
                .MakeGenericMethod(type.ClrType).Invoke(null, [db, tenantId])!;
            db.RemoveRange(await rows.ToListAsync(cancellationToken));
        }

        db.RefreshTokens.RemoveRange(await db.RefreshTokens.Where(item => ownIds.Contains(item.UserId)).ToListAsync(cancellationToken));
        db.Users.RemoveRange(await db.Users.IgnoreQueryFilters().Where(item => ownIds.Contains(item.Id)).ToListAsync(cancellationToken));
        db.Tenants.Remove(tenant);

        if (!db.Database.IsRelational())
        {
            await db.SaveChangesAsync(cancellationToken);
            return true;
        }

        // The database refuses to drop a company's Core HR entitlement, which is right for every real company. Here
        // the company itself goes, so the guard is lifted inside this transaction only and back before it commits;
        // any failure rolls the lift back with the rest.
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await db.Database.ExecuteSqlRawAsync(
            "ALTER TABLE identity.\"TenantModuleEntitlements\" DISABLE TRIGGER trg_prevent_core_hr_entitlement_removal",
            cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        await db.Database.ExecuteSqlRawAsync(
            "ALTER TABLE identity.\"TenantModuleEntitlements\" ENABLE TRIGGER trg_prevent_core_hr_entitlement_removal",
            cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return true;
    }

    private static IQueryable<object> RowsOf<T>(AppIdentityDbContext db, Guid tenantId) where T : class
        => db.Set<T>().IgnoreQueryFilters().Where(row => EF.Property<Guid>(row, "TenantId") == tenantId);

    private static IQueryable<object> NullableRowsOf<T>(AppIdentityDbContext db, Guid tenantId) where T : class
        => db.Set<T>().IgnoreQueryFilters().Where(row => EF.Property<Guid?>(row, "TenantId") == tenantId);
}
