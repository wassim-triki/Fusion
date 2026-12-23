using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.SharedKernel.Localization;

namespace EY.HRPlatform.Identity.Features.Branding;

/// <summary>What happens to the logo or the cover photo on save: kept as it is, replaced by the request's image, or removed.</summary>
public static class ImageChange
{
    public const string Keep = "keep";
    public const string Replace = "replace";
    public const string Remove = "remove";
}

/// <summary>
/// The brand studio's one save. <c>Color</c> is <c>#rrggbb</c> or null for Fusion's own; <c>Language</c> is en, fr or
/// ar; <c>Logo</c> is a <see cref="ImageChange"/>; <c>LogoPng</c> (base64) is read only when it is replace;
/// <c>WelcomeLine</c> is the sign-in page's optional sentence. <c>Look</c> is the rest of the brand (B-585), left as it
/// is when absent; <c>CoverPhoto</c> is an <see cref="ImageChange"/> for the photo cover, <c>CoverPhotoData</c> (base64
/// JPEG or PNG) read only when it is replace. A cover that isn't a photo lets the stored photo go.
/// </summary>
public sealed record SaveBrandRequest(
    string Name, string? Color, string Language, string Logo, string? LogoPng, string? WelcomeLine = null,
    BrandLookRequest? Look = null, string CoverPhoto = ImageChange.Keep, string? CoverPhotoData = null);

/// <summary>The look as the brand panel sends it; empty texts are Fusion's wording. See <see cref="BrandLook.Of"/>.</summary>
public sealed record BrandLookRequest(
    string? SidebarStyle = null,
    string? Cover = null,
    string? CoverPattern = null,
    string? CoverLayout = null,
    string? SignInHeadline = null,
    string? JoinHeading = null,
    string? EmailSender = null,
    string? EmailHeader = null,
    string? InvitationSubject = null,
    string? InvitationHeading = null,
    string? InvitationIntro = null,
    string? InvitationButton = null,
    string? EmailFooter = null)
{
    public BrandLook ToLook() => BrandLook.Of(
        SidebarStyle, Cover, CoverPattern, CoverLayout, SignInHeadline, JoinHeading, EmailSender, EmailHeader,
        InvitationSubject, InvitationHeading, InvitationIntro, InvitationButton, EmailFooter);
}

/// <summary>The whole look for the company's own people and its brand panel; the cover photo by its address.</summary>
public sealed record BrandLookDto(
    string SidebarStyle,
    string Cover,
    string? CoverPattern,
    string CoverLayout,
    string? CoverPhotoUrl,
    string? SignInHeadline,
    string? JoinHeading,
    string? EmailSender,
    string EmailHeader,
    string? InvitationSubject,
    string? InvitationHeading,
    string? InvitationIntro,
    string? InvitationButton,
    string? EmailFooter);

/// <summary>The sign-in cover as anyone may see it: its kind, pattern, layout and photo address.</summary>
public sealed record PublicCoverDto(string Kind, string? Pattern, string Layout, string? PhotoUrl);

/// <summary>Draft values the email preview renders, before anything is saved. A look that wouldn't save renders as Fusion's.</summary>
/// <summary><c>Recipient</c>: the first name the preview greets (the invite page's first person); none greets the viewer.</summary>
public sealed record BrandEmailPreviewRequest(string Name, string? Color, string Language, bool HasLogo, BrandLookRequest? Look = null,
    [System.ComponentModel.DataAnnotations.MaxLength(100)] string? Recipient = null);

/// <summary>The invitation as it would arrive: who it is from, its subject and its HTML.</summary>
public sealed record BrandEmailPreviewDto(string Subject, string Html, string LogoContentId, string? Sender);

/// <summary>
/// A company's brand as anyone may see it before signing in: what its sign-in page shows. Nothing else about the
/// company leaves through it.
/// </summary>
public sealed record PublicBrandDto(
    string Name, string Slug, string? Color, string? LogoUrl, string Language, string? WelcomeLine,
    string? SignInHeadline, string? JoinHeading, PublicCoverDto Cover);

public static class BrandAddresses
{
    /// <summary>The logo's address through the gateway; the version makes a new logo a new address, cached for good.</summary>
    public static string? LogoUrl(Guid tenantId, string? version)
        => version is null ? null : $"/api/identity/brand/logos/{tenantId}/{version}.png";

    /// <summary>The cover photo's address; like the logo's, a new photo is a new address.</summary>
    public static string? CoverPhotoUrl(Guid tenantId, string? version)
        => version is null ? null : $"/api/identity/brand/covers/{tenantId}/{version}";

    public static BrandLookDto LookOf(Tenant tenant)
    {
        var look = tenant.Look;
        return new BrandLookDto(
            look.SidebarStyle, look.Cover, look.CoverPattern, look.CoverLayout, CoverPhotoUrl(tenant.Id, look.CoverPhotoVersion),
            look.SignInHeadline, look.JoinHeading, look.EmailSender, look.EmailHeader, look.InvitationSubject,
            look.InvitationHeading, look.InvitationIntro, look.InvitationButton, look.EmailFooter);
    }

    public static PublicBrandDto PublicOf(Tenant tenant)
    {
        var look = tenant.Look;
        return new PublicBrandDto(
            tenant.Name, tenant.Slug, tenant.BrandColor, LogoUrl(tenant.Id, tenant.LogoVersion), LanguageOf(tenant),
            tenant.WelcomeLine, look.SignInHeadline, look.JoinHeading,
            new PublicCoverDto(look.Cover, look.CoverPattern, look.CoverLayout, CoverPhotoUrl(tenant.Id, look.CoverPhotoVersion)));
    }

    public static string LanguageOf(Tenant tenant) => FusionLanguages.FromLocale(tenant.Locale) ?? FusionLanguages.Default;
}
