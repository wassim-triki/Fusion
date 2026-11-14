using EY.HRPlatform.SharedKernel.Multitenancy;

namespace EY.HRPlatform.Identity.Domain.Entities;

public class InviteAccessProfile : ITenantEntity
{
    private InviteAccessProfile() { }

    public Guid TenantId { get; private set; }
    public Guid InviteTokenId { get; private set; }
    public Guid AccessProfileId { get; private set; }
    public DateTime CreatedAt { get; private set; } = DateTime.UtcNow;

    /// <summary>
    /// Chosen for this person by name on a role's page or the Administrators page (D-137), rather than the
    /// invitation's own baseline. It becomes theirs when they accept; Administrators is only ever chosen this way.
    /// </summary>
    public bool IsChosen { get; private set; }

    /// <summary>Who chose it, kept so the grant on joining names them.</summary>
    public Guid? ChosenByUserId { get; private set; }

    public InviteToken? InviteToken { get; private set; }
    public AccessProfile? AccessProfile { get; private set; }

    /// <summary>A role chosen by name for someone only invited; it starts when they join.</summary>
    public static InviteAccessProfile Choose(Guid tenantId, Guid inviteTokenId, Guid accessProfileId, Guid? chosenByUserId)
    {
        var row = Create(tenantId, inviteTokenId, accessProfileId);
        row.MarkChosen(chosenByUserId);
        return row;
    }

    public void MarkChosen(Guid? chosenByUserId)
    {
        IsChosen = true;
        ChosenByUserId = chosenByUserId;
    }

    public static InviteAccessProfile Create(Guid tenantId, Guid inviteTokenId, Guid accessProfileId)
    {
        if (tenantId == Guid.Empty)
            throw new ArgumentException("TenantId is required.", nameof(tenantId));

        if (inviteTokenId == Guid.Empty)
            throw new ArgumentException("InviteTokenId is required.", nameof(inviteTokenId));

        if (accessProfileId == Guid.Empty)
            throw new ArgumentException("AccessProfileId is required.", nameof(accessProfileId));

        return new InviteAccessProfile
        {
            TenantId = tenantId,
            InviteTokenId = inviteTokenId,
            AccessProfileId = accessProfileId,
        };
    }
}
