namespace EY.HRPlatform.SharedKernel.Notifications;

/// <summary>What a notification email says in the recipient's language.</summary>
public sealed record NotificationEmailText(string Subject, string? Lead, string ActionLabel, string? Detail = null);

/// <summary>The email group and whether the recipient can turn it off.</summary>
public sealed record NotificationEmailGroup(string Name, bool CanTurnOff);

public sealed record NotificationCompany(string Name, string? Color = null, byte[]? LogoPng = null);

public static class FusionNotificationEmail
{
    public const string SettingsPath = "/settings/notifications";
    public static NotificationCatalog Text => FusionEmailLayout.Copy;

    public static RenderedEmail Render(string language, NotificationEmailText text, string actionUrl, NotificationEmailGroup group,
        NotificationCompany company, string shellBaseUrl, string? reason = null)
    {
        reason ??= Text.Text(language, group.CanTurnOff ? "footer.why" : "footer.locked",
            new Dictionary<string, string> { ["group"] = group.Name })!;
        var brand = new FusionEmailBrand(company.Name, company.Color,
            company.LogoPng is { Length: > 0 } logo ? new FusionEmailImage(FusionEmailLayout.LogoContentId, logo) : null);
        return FusionEmailLayout.Render(new FusionEmailContent(
            language, text.Subject, text.Subject, text.Lead, text.ActionLabel, actionUrl, reason,
            Detail: text.Detail,
            FooterLink: new FusionEmailLink(Text.Text(language, "footer.settings")!, $"{shellBaseUrl.TrimEnd('/')}{SettingsPath}"),
            Brand: brand));
    }
}
