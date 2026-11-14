using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Features.Roles;

/// <summary>
/// People invited to sign in who haven't yet (D-137): a role or Administrators can be chosen for them and starts when
/// they join. Expiry doesn't end it, because sending again refreshes the same invitation; revoking does. An
/// invitation's address never changes, so what waits on it can only reach the person it was sent to.
/// </summary>
public static class OpenInvitations
{
    public static IQueryable<InviteToken> Of(AppIdentityDbContext dbContext, Guid tenantId)
        => dbContext.InviteTokens.IgnoreQueryFilters()
            .Where(invite => invite.TenantId == tenantId
                && invite.Purpose == InvitationPurpose.WorkforceAccount
                && invite.EmployeeId != null
                && invite.AcceptedAt == null
                && !invite.IsRevoked
                && invite.SupersededAt == null);

    /// <summary>Each employee's open invitation (the newest, should there be two); employees without one are left out.</summary>
    public static async Task<Dictionary<Guid, Guid>> ForEmployeesAsync(
        AppIdentityDbContext dbContext, Guid tenantId, IReadOnlyCollection<Guid> employeeIds, CancellationToken cancellationToken)
    {
        if (employeeIds.Count == 0)
            return [];

        var invites = await Of(dbContext, tenantId).AsNoTracking()
            .Where(invite => employeeIds.Contains(invite.EmployeeId!.Value))
            .Select(invite => new { EmployeeId = invite.EmployeeId!.Value, invite.Id, invite.CreatedAt })
            .ToListAsync(cancellationToken);
        return invites.GroupBy(invite => invite.EmployeeId)
            .ToDictionary(group => group.Key, group => group.OrderByDescending(invite => invite.CreatedAt).First().Id);
    }

    /// <summary>Who holds a role chosen while only invited, on an open invitation.</summary>
    public static async Task<List<InvitedHolder>> ChosenAsync(
        AppIdentityDbContext dbContext, Guid tenantId, Guid accessProfileId, CancellationToken cancellationToken)
        => await (
                from row in dbContext.InviteAccessProfiles.IgnoreQueryFilters()
                join invite in Of(dbContext, tenantId) on row.InviteTokenId equals invite.Id
                where row.TenantId == tenantId && row.AccessProfileId == accessProfileId && row.IsChosen
                select new InvitedHolder(invite.Id, invite.EmployeeId!.Value,
                    ((invite.FirstName ?? "") + " " + (invite.LastName ?? "")).Trim(), invite.Email, row.CreatedAt, row.ChosenByUserId))
            .AsNoTracking()
            .ToListAsync(cancellationToken);

    /// <summary>Administrators waiting on an invitation hold only while whoever chose them still administers the company.</summary>
    public static async Task<List<InvitedHolder>> StillChosenByAnAdministratorAsync(
        AppIdentityDbContext dbContext, Guid tenantId, List<InvitedHolder> invited, CancellationToken cancellationToken)
    {
        var choosers = invited.Where(person => person.ChosenByUserId.HasValue).Select(person => person.ChosenByUserId!.Value).Distinct().ToList();
        if (choosers.Count == 0)
            return [];

        var administrators = await dbContext.TenantAdministratorAssignments.IgnoreQueryFilters().AsNoTracking()
            .Where(assignment => assignment.TenantId == tenantId && assignment.RevokedAt == null && choosers.Contains(assignment.UserId))
            .Select(assignment => assignment.UserId)
            .ToListAsync(cancellationToken);
        return invited.Where(person => person.ChosenByUserId is { } by && administrators.Contains(by)).ToList();
    }
}

public sealed record InvitedHolder(Guid InviteId, Guid EmployeeId, string Name, string Email, DateTime ChosenAt, Guid? ChosenByUserId)
{
    public string DisplayName => Name.Length > 0 ? Name : Email;
}
