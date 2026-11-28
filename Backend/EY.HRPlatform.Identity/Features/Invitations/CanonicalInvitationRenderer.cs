using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.SharedKernel.Localization;
using EY.HRPlatform.SharedKernel.Notifications;

namespace EY.HRPlatform.Identity.Features.Invitations;

public sealed record CanonicalInvitation(
    InvitationPurpose Purpose,
    string TenantName,
    string ActionUrl,
    DateTime ExpiresAtUtc,
    string? RecipientName = null,
    string Language = FusionLanguages.English,
    InvitationBrand? Brand = null);

/// <summary>A company's colour and its checked PNG logo, when present.</summary>
public sealed record InvitationBrand(string? Color, byte[]? LogoPng);

public static class CanonicalInvitationRenderer
{
    private static readonly NotificationCatalog Copy =
        NotificationCatalog.FromAssembly(typeof(CanonicalInvitationRenderer).Assembly, "EY.HRPlatform.Identity.Notifications.Text.invitation");

    public static RenderedEmail Render(CanonicalInvitation invitation)
    {
        ArgumentNullException.ThrowIfNull(invitation);
        if (!Enum.IsDefined(invitation.Purpose))
            throw new ArgumentOutOfRangeException(nameof(invitation), invitation.Purpose, "Unsupported invitation purpose.");

        var language = FusionLanguages.IsSupported(invitation.Language) ? invitation.Language : FusionLanguages.Default;
        var name = invitation.RecipientName?.Trim();
        var values = new Dictionary<string, string>
        {
            ["company"] = invitation.TenantName,
            ["name"] = name ?? string.Empty,
            ["date"] = invitation.ExpiresAtUtc.ToString("d MMM", NotificationCatalog.Culture(language)),
        };
        string Say(string key) => Copy.Text(language, key, values)!;
        string Purpose(string part) => Say($"{invitation.Purpose}.{part}");

        var heading = Purpose("subject");
        var logo = invitation.Brand?.LogoPng is { Length: > 0 } png
            ? new FusionEmailImage(FusionEmailLayout.LogoContentId, png)
            : null;
        return FusionEmailLayout.Render(new FusionEmailContent(
            language, heading, heading, Purpose(string.IsNullOrEmpty(name) ? "lead" : "personalized"),
            Purpose("cta"), invitation.ActionUrl, Purpose("reason"),
            Detail: Say("expires"),
            Brand: new FusionEmailBrand(invitation.TenantName, invitation.Brand?.Color, logo)));
    }
}
