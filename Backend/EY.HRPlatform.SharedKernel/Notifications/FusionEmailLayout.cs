using System.Net;
using EY.HRPlatform.SharedKernel.Localization;

namespace EY.HRPlatform.SharedKernel.Notifications;

public sealed record FusionEmailContent(
    string Language,
    string Subject,
    string Heading,
    string? Lead,
    string ActionLabel,
    string ActionUrl,
    string Reason,
    string? Detail = null,
    FusionEmailLink? FooterLink = null,
    FusionEmailBrand? Brand = null,
    FusionEmailList? List = null);

/// <summary>A short list in an email, under its heading: each row a label and, at its end, a value.</summary>
public sealed record FusionEmailList(string Heading, IReadOnlyList<FusionEmailListRow> Rows);

public sealed record FusionEmailListRow(string Label, string? Value);

/// <summary>The company the email was sent for. Its colour is a #rrggbb value or null for Fusion yellow.</summary>
public sealed record FusionEmailBrand(string CompanyName, string? Color, FusionEmailImage? Logo = null, FusionEmailLook? Look = null);

/// <summary>
/// How a company's emails present themselves (B-585): the sender's name, the header (logo on the left, centred, or on
/// a band of the colour) and a footer of its own. Texts are raw and may name <c>{company}</c>; null is Fusion's.
/// </summary>
public sealed record FusionEmailLook(string? Sender = null, string Header = FusionEmailLook.Headers.Left, string? Footer = null)
{
    public static class Headers
    {
        public const string Left = "left";
        public const string Center = "center";
        public const string Band = "band";
    }
}

/// <summary>An image carried inside the HTML part and referenced by its content ID.</summary>
public sealed record FusionEmailImage(string ContentId, byte[] Content, string MediaType = "image/png");

public sealed record FusionEmailLink(string Label, string Url);

public sealed record RenderedEmail(string Subject, string Html, string Text)
{
    public IReadOnlyList<FusionEmailImage> Images { get; init; } = [];

    /// <summary>The From name for an email sent for a company; null keeps the transport's own.</summary>
    public string? SenderName { get; init; }
}

/// <summary>The shared email card and its plain-text equivalent.</summary>
public static class FusionEmailLayout
{
    public const string FusionAccent = "#ffe600";
    public const string LogoContentId = "company-logo";
    /// <summary>Fusion's logo (symbol and wordmark), in ink for light mail and white for dark, in every header.</summary>
    public static readonly FusionEmailImage FusionLogo = new("fusion-lockup", Load("fusion-lockup.png"));
    public static readonly FusionEmailImage FusionLogoDark = new("fusion-lockup-dark", Load("fusion-lockup-dark.png"));

    private static byte[] Load(string file)
    {
        using var stream = typeof(FusionEmailLayout).Assembly.GetManifestResourceStream($"EY.HRPlatform.SharedKernel.Notifications.{file}")!;
        using var copy = new MemoryStream();
        stream.CopyTo(copy);
        return copy.ToArray();
    }

    /// <summary>For an in-app preview, where <c>cid:</c> doesn't resolve: Fusion's logo as data URIs.</summary>
    public static string InlineFusionMark(string html)
        => new[] { FusionLogo, FusionLogoDark }.Aggregate(html, (text, image) =>
            text.Replace($"cid:{image.ContentId}\"", $"data:image/png;base64,{Convert.ToBase64String(image.Content)}\"", StringComparison.Ordinal));
    private const string ButtonInk = "#22242b";
    internal static readonly NotificationCatalog Copy =
        NotificationCatalog.FromAssembly(typeof(FusionEmailLayout).Assembly, "EY.HRPlatform.SharedKernel.Notifications.Text.email");

    public static RenderedEmail Render(FusionEmailContent content)
    {
        ArgumentNullException.ThrowIfNull(content);
        var language = FusionLanguages.IsSupported(content.Language) ? content.Language : FusionLanguages.Default;
        var company = content.Brand?.CompanyName.Trim();
        var sentWith = Copy.Text(language, "footer.sentWith")!;
        var signature = sentWith;
        var fallback = Copy.Text(language, "footer.fallback")!;
        var logo = content.Brand?.Logo is { Content.Length: > 0 } image ? image : null;
        var look = content.Brand?.Look ?? new FusionEmailLook();
        var footer = string.IsNullOrEmpty(company) ? null : FillCompany(look.Footer, company);
        var sender = string.IsNullOrEmpty(company) ? null
            : FillCompany(look.Sender, company)
                ?? Copy.Text(language, "sender.default", new Dictionary<string, string> { ["company"] = company });
        return new RenderedEmail(content.Subject,
            BuildHtml(content, language, signature, fallback, logo, look.Header, footer),
            BuildText(content, signature, footer))
        {
            Images = logo is null ? [FusionLogo, FusionLogoDark] : [logo, FusionLogo, FusionLogoDark],
            SenderName = sender,
        };
    }

    /// <summary>A company's own text with its name in place; null or blank stays null (Fusion's wording).</summary>
    public static string? FillCompany(string? text, string company)
        => string.IsNullOrWhiteSpace(text) ? null : text.Replace("{company}", company, StringComparison.Ordinal).Trim();

    /// <summary>Chooses readable white or dark button text based on contrast.</summary>
    public static string ReadableTextOn(string color)
    {
        var luminance = RelativeLuminance(color);
        var withWhite = 1.05 / (luminance + 0.05);
        var withInk = (luminance + 0.05) / (RelativeLuminance(ButtonInk) + 0.05);
        return withWhite >= withInk ? "#ffffff" : ButtonInk;
    }

    private static double RelativeLuminance(string hex)
    {
        static double Channel(string hex, int index)
        {
            var value = Convert.ToInt32(hex.Substring(1 + index * 2, 2), 16) / 255.0;
            return value <= 0.04045 ? value / 12.92 : Math.Pow((value + 0.055) / 1.055, 2.4);
        }
        return 0.2126 * Channel(hex, 0) + 0.7152 * Channel(hex, 1) + 0.0722 * Channel(hex, 2);
    }

    private static bool IsHexColor(string? value)
        => value is { Length: 7 } && value[0] == '#' && value.Skip(1).All(Uri.IsHexDigit);

    private static string BuildText(FusionEmailContent content, string signature, string? footer)
    {
        var lines = new List<string> { content.Heading };
        if (!string.IsNullOrWhiteSpace(content.Lead)) lines.AddRange(["", content.Lead]);
        if (content.List is { Rows.Count: > 0 } list)
        {
            lines.AddRange(["", list.Heading]);
            lines.AddRange(list.Rows.Select(row => string.IsNullOrWhiteSpace(row.Value) ? $"- {row.Label}" : $"- {row.Label}: {row.Value}"));
        }
        lines.AddRange(["", content.ActionLabel, content.ActionUrl]);
        if (!string.IsNullOrWhiteSpace(content.Detail)) lines.AddRange(["", content.Detail]);
        lines.AddRange(["", content.Reason]);
        if (content.FooterLink is { } link) lines.AddRange([link.Label, link.Url]);
        if (footer is not null) lines.Add(footer);
        lines.Add(signature);
        return string.Join(Environment.NewLine, lines);
    }

    private static string BuildHtml(FusionEmailContent content, string language, string signature, string fallback,
        FusionEmailImage? logo, string header, string? footer)
    {
        static string E(string value) => WebUtility.HtmlEncode(value);
        // Paragraph texts (a company's intro or footer) keep their line breaks.
        static string Lines(string value) => E(value).ReplaceLineEndings("<br />");
        var rtl = language == FusionLanguages.Arabic;
        var direction = rtl ? "rtl" : "ltr";
        var align = rtl ? "right" : "left";
        var url = E(content.ActionUrl);
        var color = content.Brand?.Color;
        var accent = IsHexColor(color) ? color!.ToLowerInvariant() : FusionAccent;
        var accentText = ReadableTextOn(accent);
        var companyName = content.Brand?.CompanyName.Trim() ?? string.Empty;
        var band = header == FusionEmailLook.Headers.Band && companyName.Length > 0;
        var headAlign = header == FusionEmailLook.Headers.Center ? "center" : align;
        // The company's row above the heading, as Open a company previews it: logo, name, "via Fusion" (B-597).
        var headLogo = logo is null ? string.Empty
            : $"""<td style="padding:0 0 18px; padding-{(rtl ? "left" : "right")}:12px; width:40px;"><img src="cid:{E(logo.ContentId)}" width="40" height="40" alt="" style="display:block; width:40px; height:40px; border:0; border-radius:10px;" /></td>""";
        var centred = header == FusionEmailLook.Headers.Center;
        var via = centred ? string.Empty
            : $"""<td align="{(rtl ? "left" : "right")}" style="padding:0 0 18px; line-height:40px; white-space:nowrap;"><img class="email-light" src="cid:{FusionLogo.ContentId}" width="96" height="24" alt="Fusion" style="display:inline-block; width:96px; height:24px; border:0; vertical-align:middle;" /><img class="email-dark" src="cid:{FusionLogoDark.ContentId}" width="96" height="24" alt="Fusion" style="display:none; width:96px; height:24px; border:0; vertical-align:middle; mso-hide:all;" /></td>""";
        var logoMarkup = band || companyName.Length == 0 ? string.Empty : $"""
            <table role="presentation" class="email-rule" {(centred ? "align=\"center\"" : "width=\"100%\"")} cellpadding="0" cellspacing="0" border="0" dir="{direction}" style="margin:0 0 26px;{(centred ? "" : " border-bottom:1px solid #eceef2;")}"><tr>
            {headLogo}<td class="email-heading" style="padding:0 0 18px; color:#1b2230; font-size:16px; line-height:40px; font-weight:700;">{E(companyName)}</td>{via}
            </tr></table>
            """;
        var bandLogo = logo is null ? string.Empty
            : $"""<td style="padding-{(rtl ? "left" : "right")}:12px;"><img src="cid:{E(logo.ContentId)}" width="32" height="32" alt="" style="display:block; width:32px; height:32px; border:0; border-radius:7px;" /></td>""";
        var bandMarkup = !band ? string.Empty : $"""
            <tr><td align="{align}" bgcolor="{accent}" class="email-inset" style="background:{accent}; padding:16px 36px; border-radius:14px 14px 0 0;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" dir="{direction}"><tr>
            {bandLogo}<td style="color:{accentText}; font-size:15px; line-height:20px; font-weight:700;">{E(companyName)}</td>
            </tr></table>
            </td></tr>
            """;
        var lead = string.IsNullOrWhiteSpace(content.Lead) ? string.Empty
            : $"""<p class="email-copy" style="margin:12px 0 0; color:#4b5563; font-size:15px; line-height:1.6; text-align:{headAlign};">{Lines(content.Lead)}</p>""";
        var listMarkup = content.List is not { Rows.Count: > 0 } items ? string.Empty
            : $"""<p class="email-heading" style="margin:20px 0 6px; color:#1b2230; font-size:14px; font-weight:700; text-align:{headAlign};">{E(items.Heading)}</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" dir="{direction}">"""
                + string.Concat(items.Rows.Select(row => $"""<tr><td class="email-copy" style="padding:9px 0; border-top:1px solid #eef0f3; color:#1b2230; font-size:15px; line-height:1.4; font-weight:600;">{E(row.Label)}</td><td class="email-copy" align="{(rtl ? "left" : "right")}" style="padding:9px 0 9px 12px; border-top:1px solid #eef0f3; color:#374151; font-size:14px; white-space:nowrap;">{E(row.Value ?? string.Empty)}</td></tr>"""))
                + "</table>";
        var footerMarkup = footer is null ? string.Empty : $"""<p style="margin:6px 0 0;">{Lines(footer)}</p>""";
        var detail = string.IsNullOrWhiteSpace(content.Detail) ? string.Empty
            : $"""<p style="margin:12px 0 0; font-size:13px; line-height:1.5; text-align:center;">{E(content.Detail)}</p>""";
        var footerLink = content.FooterLink is { } link
            ? $""" <a class="email-muted" href="{E(link.Url)}" style="color:#545e70; text-decoration:underline; text-underline-offset:2px;">{E(link.Label)}</a>"""
            : string.Empty;

        return $$"""
            <!doctype html>
            <html lang="{{language}}" dir="{{direction}}">
            <head>
            <meta charset="utf-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1" />
            <meta name="color-scheme" content="light dark" />
            <meta name="supported-color-schemes" content="light dark" />
            <title>{{E(content.Subject)}}</title>
            <style>
            :root { color-scheme:light dark; supported-color-schemes:light dark; }
            @media screen and (max-width:600px) {
                .email-stage { padding:10px !important; }
                .email-inset { padding-left:22px !important; padding-right:22px !important; }
            }
            @media (prefers-color-scheme:dark) {
                .email-page, .email-stage { background-color:#1e2026 !important; }
                .email-card { background-color:#2a2c34 !important; }
                .email-heading { color:#f6f7fa !important; }
                .email-copy { color:#dcdee6 !important; }
                .email-muted { color:#b5b9c6 !important; }
                .email-rule { border-color:#3b3e48 !important; }
                .email-light { display:none !important; }
                .email-dark { display:inline-block !important; }
            }
            [data-ogsb] .email-page, [data-ogsb] .email-stage { background-color:#1e2026 !important; }
            [data-ogsb] .email-card { background-color:#2a2c34 !important; }
            [data-ogsc] .email-heading { color:#f6f7fa !important; }
            [data-ogsc] .email-copy { color:#dcdee6 !important; }
            [data-ogsc] .email-muted { color:#b5b9c6 !important; }
            [data-ogsc] .email-light { display:none !important; }
            [data-ogsc] .email-dark { display:inline-block !important; }
            </style>
            </head>
            <body class="email-page" style="margin:0; padding:0; background:#eef1f6;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" dir="{{direction}}" class="email-page" style="background:#eef1f6;">
            <tr><td align="center" class="email-stage" style="padding:32px 18px;">
            <!--[if mso]><table role="presentation" width="540" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="email-card" style="width:100%; max-width:540px; table-layout:fixed; background:#ffffff; border-radius:18px; font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
            {{bandMarkup}}
            <tr><td align="{{headAlign}}" class="email-inset" style="padding:32px 40px 0;">
            {{logoMarkup}}
            <h1 class="email-heading" style="margin:0; color:#1b2230; font-family:Charter,'Sitka Text',Cambria,Georgia,serif; font-size:28px; line-height:1.2; font-weight:400; letter-spacing:-0.01em; text-align:{{headAlign}};">{{E(content.Heading)}}</h1>
            {{lead}}
            {{listMarkup}}
            </td></tr>
            <tr><td align="{{align}}" class="email-inset email-muted" style="padding:28px 40px 0; color:#6b7280;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr><td align="center" bgcolor="{{accent}}" style="background:{{accent}}; border-radius:12px; mso-padding-alt:15px 20px;">
            <a href="{{url}}" style="display:block; background:{{accent}}; color:{{accentText}}; padding:15px 20px; border-radius:12px; font-size:15px; font-weight:600; line-height:20px; text-align:center; text-decoration:none; mso-padding-alt:0;">{{E(content.ActionLabel)}}</a>
            </td></tr></table>
            {{detail}}
            </td></tr>
            <tr><td align="{{align}}" class="email-inset email-muted" style="padding:28px 40px 0; color:#6b7280; font-size:12px; line-height:1.55;">
            <p class="email-rule" style="margin:0; padding-top:20px; border-top:1px solid #eceef2;">{{E(fallback)}}<br /><a class="email-muted" href="{{url}}" dir="ltr" style="color:#6b7280; overflow-wrap:anywhere; word-break:break-all; text-decoration:underline; text-underline-offset:2px;">{{url}}</a></p>
            <p style="margin:10px 0 0;">{{E(content.Reason)}}{{footerLink}}</p>
            {{footerMarkup}}
            </td></tr>
            <tr><td align="{{align}}" class="email-inset email-muted" style="padding:18px 40px 30px; color:#6b7280; font-size:12px; line-height:18px;">
            {{E(signature)}}
            </td></tr>
            </table>
            <!--[if mso]></td></tr></table><![endif]-->
            </td></tr>
            </table>
            </body>
            </html>
            """;
    }
}
