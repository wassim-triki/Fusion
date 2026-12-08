using EY.HRPlatform.Identity.Domain.Entities;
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

/// <summary>A company's colour, its checked PNG logo when present, and its look (email presentation, invitation wording).</summary>
public sealed record InvitationBrand(string? Color, byte[]? LogoPng, BrandLook? Look = null);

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

        // The company's own wording (B-585) replaces Fusion's in the invitations that bring someone in, not recovery.
        var look = invitation.Brand?.Look;
        var own = look is not null && invitation.Purpose != InvitationPurpose.TenantAdministratorRecovery;
        string Own(string? text, string fusion) => own ? Fill(text, invitation.TenantName, name) ?? fusion : fusion;

        var subject = Own(look?.InvitationSubject, Purpose("subject"));
        var fusionHeading = string.IsNullOrEmpty(name) ? null : Copy.Text(language, $"{invitation.Purpose}.heading", values);
        var heading = Own(look?.InvitationHeading, fusionHeading ?? Purpose("subject"));
        var lead = Own(look?.InvitationIntro, Purpose(string.IsNullOrEmpty(name) ? "lead" : "personalized"));
        var logo = invitation.Brand?.LogoPng is { Length: > 0 } png
            ? new FusionEmailImage(FusionEmailLayout.LogoContentId, png)
            : null;
        return FusionEmailLayout.Render(new FusionEmailContent(
            language, subject, heading, lead,
            Own(look?.InvitationButton, Purpose("cta")), invitation.ActionUrl, Purpose("reason"),
            Detail: Say("expires"),
            Brand: new FusionEmailBrand(invitation.TenantName, invitation.Brand?.Color, logo, look?.Email)));
    }

    /// <summary>
    /// A company's text with <c>{company}</c> and <c>{first}</c> in place; without a first name the gap it leaves at the
    /// start ("{first}, welcome") is closed. Null or blank is null: Fusion's wording.
    /// </summary>
    internal static string? Fill(string? text, string company, string? first)
    {
        var filled = FusionEmailLayout.FillCompany(text, company);
        if (filled is null) return null;
        filled = filled.Replace(BrandLook.FirstToken, first ?? string.Empty, StringComparison.Ordinal);
        if (string.IsNullOrEmpty(first)) filled = filled.TrimStart(' ', ',', '،');
        filled = filled.Trim();
        return filled.Length == 0 ? null : filled;
    }
}
