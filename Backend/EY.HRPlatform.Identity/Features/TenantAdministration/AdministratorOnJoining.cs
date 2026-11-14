using System.Text.Json;
using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Features.TenantAdministration;

/// <summary>
/// Someone chosen as an administrator while only invited (D-137) becomes one when they accept, provided whoever chose
/// them still administers the company. Only adds authority, so the final-administrator rule has nothing to guard;
/// it is staged on the accepting request's context and saved with the rest of the acceptance.
/// </summary>
public static class AdministratorOnJoining
{
    public static async Task GrantAsync(
        AppIdentityDbContext dbContext, InviteToken invite, ApplicationUser user, Guid membershipId, Guid chosenBy,
        CancellationToken cancellationToken)
    {
        var stillAdministrator = await dbContext.TenantAdministratorAssignments.IgnoreQueryFilters().AnyAsync(assignment =>
            assignment.TenantId == invite.TenantId && assignment.UserId == chosenBy && assignment.RevokedAt == null, cancellationToken);
        if (!stillAdministrator)
            return;

        var membership = await dbContext.TenantMemberships.IgnoreQueryFilters()
            .FirstAsync(item => item.Id == membershipId && item.TenantId == invite.TenantId, cancellationToken);
        dbContext.TenantAdministratorAssignments.Add(TenantAdministratorAssignment.Grant(
            membership, TenantAdministratorGrantActor.TenantAdministrator, grantedByUserId: chosenBy, sourceInvitationId: invite.Id));

        var person = user.FullName.Trim();
        dbContext.AccessAuditEvents.Add(AccessAuditEvent.Create(
            invite.TenantId,
            chosenBy,
            actorName: string.Empty,
            actorRole: TenantAdministratorAuthority.DisplayName,
            action: AccessAuditActions.AuthorityGranted,
            resourceType: AccessAuditActions.ResourceTypeAdministrator,
            resourceId: membership.Id.ToString(),
            summary: "Administrator authority granted on joining.",
            beforeJson: JsonSerializer.Serialize(new { state = "Invited", person }),
            afterJson: JsonSerializer.Serialize(new { state = TenantAdministratorAuthority.DisplayName, person }),
            correlationId: invite.Id.ToString()));
    }
}
