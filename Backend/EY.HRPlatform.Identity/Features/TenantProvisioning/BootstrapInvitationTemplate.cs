using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Features.Branding;
using EY.HRPlatform.Identity.Features.Invitations;
using EY.HRPlatform.SharedKernel.Localization;
using EY.HRPlatform.SharedKernel.Notifications;

namespace EY.HRPlatform.Identity.Features.TenantProvisioning;

/// <summary>The message shared by bootstrap and recovery invitation delivery.</summary>
public sealed record BootstrapInvitationMessage(
    string TenantName,
    string Email,
    string ActivationLink,
    DateTime ExpiresAtUtc,
    InvitationPurpose Purpose = InvitationPurpose.OrganizationBootstrap,
    string? RecipientName = null,
    InvitationBranding? Branding = null);

public static class BootstrapInvitationTemplate
{
    public static RenderedEmail Render(BootstrapInvitationMessage message)
    {
        ArgumentNullException.ThrowIfNull(message);
        return CanonicalInvitationRenderer.Render(new CanonicalInvitation(
            Purpose: message.Purpose,
            TenantName: message.TenantName,
            ActionUrl: message.ActivationLink,
            ExpiresAtUtc: message.ExpiresAtUtc,
            RecipientName: message.RecipientName,
            Language: message.Branding?.Language ?? FusionLanguages.English,
            Brand: message.Branding?.Brand));
    }
}
