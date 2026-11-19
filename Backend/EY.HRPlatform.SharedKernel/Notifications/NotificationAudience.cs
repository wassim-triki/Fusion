namespace EY.HRPlatform.SharedKernel.Notifications;

// The internal contract a module asks Identity before it emails (B-002 N12): each recipient's account language and the
// company's name, time zone, brand (colour, logo) and address. Identity owns them all; no module keeps a copy that would go stale.

public sealed record NotificationAudienceRequest(Guid TenantId, IReadOnlyList<Guid> EmployeeIds)
{
    public const int MaxEmployees = 100;
}

/// <summary><paramref name="Language"/> is the person's choice, else the company's language, else English.</summary>
public sealed record NotificationRecipientLanguage(Guid EmployeeId, string Language);

/// <summary>Employees without an account get the company's language. <paramref name="Address"/> is where the company's
/// people sign in (B-542), so every link a module sends opens there (B-543). <paramref name="BrandColor"/> and
/// <paramref name="LogoPng"/> are null when the company keeps Fusion's look.</summary>
public sealed record NotificationAudience(string TenantName, string TimeZone, string Language,
    IReadOnlyList<NotificationRecipientLanguage> Recipients, string Address, string? BrandColor = null, byte[]? LogoPng = null)
{
    public NotificationCompany Company() => new(TenantName, BrandColor, LogoPng);

    public string LanguageOf(Guid employeeId)
        => Recipients.FirstOrDefault(recipient => recipient.EmployeeId == employeeId)?.Language ?? Language;
}
