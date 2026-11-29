
using EY.HRPlatform.SharedKernel.Notifications;

namespace EY.HRPlatform.Identity.Domain.Entities;

/// <summary>
/// What a company makes its own beyond name, colour, logo and language (B-585): the sidebar's style, the sign-in
/// cover, the sign-in and join headings, and its emails' sender, header, invitation wording and footer. A text left
/// empty is Fusion's own wording, never a blank. Saved whole with the rest of the brand; a photo cover's image is kept
/// apart, like the logo, and named here by its version.
/// </summary>
public sealed record BrandLook(
    string SidebarStyle = BrandLook.Sidebar.Graphite,
    string Cover = BrandLook.Covers.None,
    string? CoverPattern = null,
    string CoverLayout = BrandLook.Layouts.Beside,
    string? CoverPhotoVersion = null,
    string? SignInHeadline = null,
    string? JoinHeading = null,
    string? EmailSender = null,
    string EmailHeader = BrandLook.Headers.Left,
    string? InvitationSubject = null,
    string? InvitationHeading = null,
    string? InvitationIntro = null,
    string? InvitationButton = null,
    string? EmailFooter = null)
{
    public static class Sidebar
    {
        public const string Graphite = "graphite";
        public const string Tinted = "tinted";
        public const string Filled = "filled";
        public static readonly string[] All = [Graphite, Tinted, Filled];
    }

    public static class Covers
    {
        public const string None = "none";
        public const string Band = "band";
        public const string Pattern = "pattern";
        public const string Photo = "photo";
        public static readonly string[] All = [None, Band, Pattern, Photo];
    }

    public static class Patterns
    {
        public static readonly string[] All = ["dots", "lines", "waves"];
    }

    public static class Layouts
    {
        public const string Beside = "beside";
        public const string Behind = "behind";
        public static readonly string[] All = [Beside, Behind];
    }

    public static class Headers
    {
        public const string Left = "left";
        public const string Center = "center";
        public const string Band = "band";
        public static readonly string[] All = [Left, Center, Band];
    }

    public const string FirstToken = "{first}";
    public const string CompanyToken = "{company}";

    public const int SignInHeadlineMaxLength = 60;
    public const int JoinHeadingMaxLength = 80;
    public const int EmailSenderMaxLength = 60;
    public const int InvitationSubjectMaxLength = 120;
    public const int InvitationHeadingMaxLength = 80;
    public const int InvitationIntroMaxLength = 600;
    public const int InvitationButtonMaxLength = 30;
    public const int EmailFooterMaxLength = 300;

    /// <summary>Fusion's own look: every choice at its default, every text Fusion's wording.</summary>
    public static readonly BrandLook Fusion = new();

    /// <summary>What every email the company sends takes from it: sender, header and footer.</summary>
    public FusionEmailLook Email => new(EmailSender, EmailHeader, EmailFooter);

    /// <summary>
    /// The look a save asks for, checked and tidied: choices from their lists, texts trimmed (empty is Fusion's
    /// wording), within length, on one line unless they are paragraphs, and naming only the tokens their place can
    /// fill. The photo's version is the caller's to set. Throws <see cref="ArgumentException"/> in words.
    /// </summary>
    public static BrandLook Of(
        string? sidebarStyle, string? cover, string? coverPattern, string? coverLayout,
        string? signInHeadline, string? joinHeading,
        string? emailSender, string? emailHeader,
        string? invitationSubject, string? invitationHeading, string? invitationIntro, string? invitationButton,
        string? emailFooter)
    {
        var chosenCover = Choice(cover, Covers.All, Covers.None, "Choose no cover, a colour band, a pattern or a photo.");
        return new BrandLook(
            Choice(sidebarStyle, Sidebar.All, Sidebar.Graphite, "Choose a graphite, tinted or filled sidebar."),
            chosenCover,
            chosenCover == Covers.Pattern
                ? Choice(coverPattern, Patterns.All, null, "Choose one of the three patterns.")
                : null,
            Choice(coverLayout, Layouts.All, Layouts.Beside, "Put the cover beside the sign-in card or behind it."),
            null,
            Text(signInHeadline, "sign-in headline", SignInHeadlineMaxLength, multiline: false, CompanyToken),
            Text(joinHeading, "join heading", JoinHeadingMaxLength, multiline: false, CompanyToken),
            Text(emailSender, "sender name", EmailSenderMaxLength, multiline: false, CompanyToken),
            Choice(emailHeader, Headers.All, Headers.Left, "Choose a header with the logo on the left, centred, or on a colour band."),
            Text(invitationSubject, "invitation subject", InvitationSubjectMaxLength, multiline: false, FirstToken, CompanyToken),
            Text(invitationHeading, "invitation heading", InvitationHeadingMaxLength, multiline: false, FirstToken, CompanyToken),
            Text(invitationIntro, "invitation text", InvitationIntroMaxLength, multiline: true, FirstToken, CompanyToken),
            Text(invitationButton, "button label", InvitationButtonMaxLength, multiline: false, FirstToken, CompanyToken),
            Text(emailFooter, "email footer", EmailFooterMaxLength, multiline: true, CompanyToken));
    }

    private static string Choice(string? value, string[] allowed, string? fallback, string refusal)
    {
        var trimmed = value?.Trim().ToLowerInvariant();
        if (string.IsNullOrEmpty(trimmed) && fallback is not null) return fallback;
        return allowed.Contains(trimmed) ? trimmed! : throw new ArgumentException(refusal);
    }

    private static string? Text(string? value, string label, int maxLength, bool multiline, params string[] tokens)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var text = value.Trim().ReplaceLineEndings("\n");
        if (text.Length > maxLength)
            throw new ArgumentException($"Keep the {label} to {maxLength} characters.");
        if (text.Any(c => char.IsControl(c) && !(multiline && c == '\n')))
            throw new ArgumentException($"Write the {label} on one line.");
        var rest = tokens.Aggregate(text, (current, token) => current.Replace(token, string.Empty, StringComparison.Ordinal));
        if (rest.Contains('{') || rest.Contains('}'))
            throw new ArgumentException(tokens.Length == 1
                ? $"The {label} can only use {tokens[0]}."
                : $"The {label} can only use {string.Join(" and ", tokens)}.");
        return text;
    }
}
