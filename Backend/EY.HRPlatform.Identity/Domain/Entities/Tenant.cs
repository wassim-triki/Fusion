using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.SharedKernel.Localization;

namespace EY.HRPlatform.Identity.Domain.Entities;

/// <summary>
/// Represents a tenant (client organization) in the HR platform.
/// </summary>
public class Tenant
{
    private Tenant() { } // EF constructor

    public Guid Id { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string Slug { get; private set; } = string.Empty;
    public bool IsActive { get; private set; } = true;
    /// <summary>Soft-offboarded customer; distinct from suspended (governance pause).</summary>
    public bool IsArchived { get; private set; }
    /// <summary>A copy Fusion's team keeps for practice or demos (B-571): Platform leaves it out of its counts and lists.</summary>
    public bool IsSandbox { get; private set; }
    public string? InternalNotes { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime? UpdatedAt { get; private set; }

    /// <summary>
    /// Canonical bootstrap lifecycle. Provisioning creates a tenant awaiting
    /// administrator activation; successful bootstrap activation is the only
    /// supported transition to Active. This is distinct from the suspend and
    /// archive flags, which express separate administrative concerns.
    /// </summary>
    public TenantAdministratorActivationStatus AdministratorActivationStatus { get; private set; }
        = TenantAdministratorActivationStatus.AwaitingAdministratorActivation;

    /// <summary>Initial tenant locale, for example <c>en-US</c>.</summary>
    public string Locale { get; private set; } = DefaultLocale;

    /// <summary>Initial tenant IANA time zone, for example <c>Europe/Paris</c>.</summary>
    public string TimeZone { get; private set; } = DefaultTimeZone;

    /// <summary>
    /// Optional industry the customer operates in, chosen from a curated list at
    /// provisioning. Descriptive metadata only — it does not gate behaviour — so
    /// it is nullable and absence is a legitimate state rather than a default.
    /// </summary>
    public string? Industry { get; private set; }

    /// <summary>The company's colour as <c>#rrggbb</c>; null keeps Fusion's own.</summary>
    public string? BrandColor { get; private set; }

    /// <summary>The stored logo's version (a content hash, part of its address); null when the company has no logo.</summary>
    public string? LogoVersion { get; private set; }

    /// <summary>One sentence the company writes for its sign-in page (B-210); null shows none.</summary>
    public string? WelcomeLine { get; private set; }

    public const int WelcomeLineMaxLength = 160;

    /// <summary>Sidebar, sign-in cover, headings and emails as the company made them its own (B-585).</summary>
    public BrandLook Look { get; private set; } = BrandLook.Fusion;

    /// <summary>When someone at the company last saved its brand; null while it still wears what Fusion opened it with.</summary>
    public DateTime? BrandedAt { get; private set; }

    /// <summary>Whether people here may sign in with Microsoft work or school accounts (B-191); off until the company turns it on (B-581).</summary>
    public bool AllowMicrosoftSignIn { get; private set; }

    /// <summary>Whether people here may sign in with Google; off until the company turns it on (B-581).</summary>
    public bool AllowGoogleSignIn { get; private set; }

    public void SetFusionSignIn(bool allowMicrosoft, bool allowGoogle)
    {
        AllowMicrosoftSignIn = allowMicrosoft;
        AllowGoogleSignIn = allowGoogle;
        UpdatedAt = DateTime.UtcNow;
    }

    /// <summary>Applied when a caller does not choose a locale.</summary>
    public const string DefaultLocale = "en-US";

    /// <summary>Applied to tenants that predate explicit time-zone selection.</summary>
    public const string DefaultTimeZone = "UTC";

    public const int LocaleMaxLength = 35;

    public const int TimeZoneMaxLength = 100;

    public const int IndustryMaxLength = 100;

    /// <summary>
    /// Creates a new tenant with validation.
    /// </summary>
    /// <param name="id">Unique identifier for the tenant.</param>
    /// <param name="name">Display name (2-100 characters).</param>
    /// <returns>A new Tenant instance.</returns>
    /// <exception cref="ArgumentException">Thrown when id is empty or name is invalid.</exception>
    public static Tenant Create(Guid id, string name)
    {
        if (id == Guid.Empty)
            throw new ArgumentException("Id cannot be empty.", nameof(id));

        ValidateName(name);

        return new Tenant
        {
            Id = id,
            Name = name.Trim(),
            Slug = GenerateSlug(name),
            IsActive = true,
            IsArchived = false,
            CreatedAt = DateTime.UtcNow
        };
    }

    /// <summary>
    /// Creates a new tenant with an auto-generated ID.
    /// </summary>
    /// <param name="name">Display name (2-100 characters).</param>
    /// <returns>A new Tenant instance.</returns>
    public static Tenant Create(string name) => Create(Guid.NewGuid(), name);

    public static Tenant Create(Guid id, string name, string slug)
    {
        if (id == Guid.Empty)
            throw new ArgumentException("Id cannot be empty.", nameof(id));

        ValidateName(name);
        ValidateSlug(slug);

        return new Tenant
        {
            Id = id,
            Name = name.Trim(),
            Slug = slug.Trim().ToLowerInvariant(),
            IsActive = true,
            IsArchived = false,
            CreatedAt = DateTime.UtcNow
        };
    }

    /// <summary>Names in front of Fusion's domain that are Fusion's own (<c>app.fusion.example</c>), so no company's.</summary>
    public static readonly IReadOnlySet<string> ReservedSlugs = new HashSet<string> { "app", "mail", "www" };

    public static string GenerateSlug(string name)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Name is required to generate slug.", nameof(name));

        // Accents fold to their letter ("Ingénierie" → "ingenierie") before the rest become dashes.
        var folded = new string(name.Trim().ToLowerInvariant().Normalize(System.Text.NormalizationForm.FormD)
            .Where(c => System.Globalization.CharUnicodeInfo.GetUnicodeCategory(c)
                != System.Globalization.UnicodeCategory.NonSpacingMark)
            .ToArray());

        var slug = System.Text.RegularExpressions.Regex.Replace(
            folded,
            @"[^a-z0-9]+",
            "-").Trim('-');

        if (slug.Length > 100)
            slug = slug[..100].Trim('-');

        if (slug.Length == 0)
            slug = "tenant";

        if (ReservedSlugs.Contains(slug))
            slug += "-company";

        return slug;
    }

    private static void ValidateSlug(string slug)
    {
        if (string.IsNullOrWhiteSpace(slug))
            throw new ArgumentException("Slug is required.", nameof(slug));

        var trimmed = slug.Trim().ToLowerInvariant();
        if (trimmed.Length < 2 || trimmed.Length > 100)
            throw new ArgumentException("Slug must be 2-100 characters.", nameof(slug));

        if (!System.Text.RegularExpressions.Regex.IsMatch(trimmed, @"^[a-z0-9]([a-z0-9-]*[a-z0-9])?$"))
            throw new ArgumentException("Slug must contain only lowercase letters, digits, and hyphens, and cannot start or end with a hyphen.", nameof(slug));

        if (ReservedSlugs.Contains(trimmed))
            throw new ArgumentException("Slug is reserved for Fusion.", nameof(slug));
    }

    /// <summary>
    /// Updates the tenant name.
    /// </summary>
    /// <param name="name">New display name (2-100 characters).</param>
    public void Update(string name)
    {
        ValidateName(name);

        Name = name.Trim();
        UpdatedAt = DateTime.UtcNow;
    }

    /// <summary>
    /// Deactivates the tenant (access suspended).
    /// Throws if already inactive or archived.
    /// </summary>
    public void Deactivate()
    {
        if (IsArchived)
            throw new InvalidOperationException("Cannot suspend an archived tenant.");
        if (!IsActive)
            throw new InvalidOperationException("Tenant is already suspended.");

        IsActive = false;
        UpdatedAt = DateTime.UtcNow;
    }

    /// <summary>
    /// Reactivates a suspended tenant.
    /// Throws if already active or archived.
    /// </summary>
    public void Reactivate()
    {
        if (IsActive && !IsArchived)
            throw new InvalidOperationException("Tenant is already active.");
        if (IsArchived)
            throw new InvalidOperationException("Cannot reactivate an archived tenant.");

        IsActive = true;
        UpdatedAt = DateTime.UtcNow;
    }

    /// <summary>
    /// Archives an offboarded customer (inactive + archived flag).
    /// Throws if already archived.
    /// </summary>
    public void Archive()
    {
        if (IsArchived)
            throw new InvalidOperationException("Tenant is already archived.");

        IsArchived = true;
        IsActive = false;
        UpdatedAt = DateTime.UtcNow;
    }

    /// <summary>Marks the tenant as a sandbox, or a customer again; nothing else about it changes.</summary>
    public void SetSandbox(bool sandbox)
    {
        IsSandbox = sandbox;
        UpdatedAt = DateTime.UtcNow;
    }

    /// <summary>Platform admin notes (not visible to tenant users).</summary>
    public void SetInternalNotes(string? notes)
    {
        if (string.IsNullOrWhiteSpace(notes))
        {
            InternalNotes = null;
        }
        else
        {
            var t = notes.Trim();
            if (t.Length > 4000)
                throw new ArgumentException("Internal notes cannot exceed 4000 characters.", nameof(notes));
            InternalNotes = t;
        }

        UpdatedAt = DateTime.UtcNow;
    }

    /// <summary>
    /// Applies the initial locale, time zone, and industry chosen during
    /// provisioning.
    /// </summary>
    public void ApplyInitialSettings(string? locale, string timeZone, string? industry)
    {
        Locale = NormalizeLocale(locale);
        TimeZone = NormalizeTimeZone(timeZone);
        Industry = NormalizeIndustry(industry);
        UpdatedAt = DateTime.UtcNow;
    }

    /// <summary>The colour and logo Platform opens the company with (B-560); the company can change both later.</summary>
    public void ApplyOpeningBrand(string? brandColor, string? logoVersion)
    {
        BrandColor = NormalizeBrandColor(brandColor);
        LogoVersion = string.IsNullOrWhiteSpace(logoVersion) ? null : logoVersion.Trim();
        UpdatedAt = DateTime.UtcNow;
    }

    /// <summary>
    /// Marks the tenant Active after its Initial Tenant Administrator completes
    /// bootstrap activation. Called inside the activation transaction.
    /// </summary>
    public void CompleteAdministratorActivation()
    {
        if (AdministratorActivationStatus == TenantAdministratorActivationStatus.Active)
            throw new InvalidOperationException("Administrator activation is already complete.");

        AdministratorActivationStatus = TenantAdministratorActivationStatus.Active;
        UpdatedAt = DateTime.UtcNow;
    }

    /// <summary>
    /// The brand studio's one save: name, colour, default language and the logo's version together, so nobody sees
    /// half a brand. The language becomes the locale unless the locale already speaks it (<c>fr-FR</c> stays for
    /// French); people who chose their own language keep it.
    /// </summary>
    public void Rebrand(string name, string? brandColor, string language, string? logoVersion, string? welcomeLine, BrandLook look)
    {
        ArgumentNullException.ThrowIfNull(look);
        if (look.Cover == BrandLook.Covers.Photo && look.CoverPhotoVersion is null)
            throw new ArgumentException("Upload a photo for the sign-in cover.", nameof(look));
        ValidateName(name);
        if (!FusionLanguages.IsSupported(language))
            throw new ArgumentException("Choose English, French or Arabic.", nameof(language));
        var welcome = string.IsNullOrWhiteSpace(welcomeLine) ? null : welcomeLine.Trim();
        if (welcome?.Length > WelcomeLineMaxLength)
            throw new ArgumentException($"Keep the welcome line to {WelcomeLineMaxLength} characters.", nameof(welcomeLine));

        Name = name.Trim();
        BrandColor = NormalizeBrandColor(brandColor);
        if (FusionLanguages.FromLocale(Locale) != language)
            Locale = language;
        LogoVersion = string.IsNullOrWhiteSpace(logoVersion) ? null : logoVersion.Trim();
        WelcomeLine = welcome;
        Look = look.Cover == BrandLook.Covers.Photo ? look : look with { CoverPhotoVersion = null };
        UpdatedAt = DateTime.UtcNow;
        BrandedAt = UpdatedAt;
    }

    /// <summary><c>#rrggbb</c> in lower case, or null for Fusion's own colour.</summary>
    public static string? NormalizeBrandColor(string? color)
    {
        if (string.IsNullOrWhiteSpace(color)) return null;
        var trimmed = color.Trim().ToLowerInvariant();
        if (!System.Text.RegularExpressions.Regex.IsMatch(trimmed, "^#[0-9a-f]{6}$"))
            throw new ArgumentException("A colour is written as #rrggbb.", nameof(color));
        return trimmed;
    }

    public static string NormalizeLocale(string? locale)
    {
        if (string.IsNullOrWhiteSpace(locale))
            return DefaultLocale;

        var trimmed = locale.Trim();
        if (trimmed.Length > LocaleMaxLength)
            throw new ArgumentException($"Locale cannot exceed {LocaleMaxLength} characters.", nameof(locale));

        return trimmed;
    }

    public static string? NormalizeIndustry(string? industry)
    {
        if (string.IsNullOrWhiteSpace(industry))
            return null;

        var trimmed = industry.Trim();
        if (trimmed.Length > IndustryMaxLength)
            throw new ArgumentException($"Industry cannot exceed {IndustryMaxLength} characters.", nameof(industry));

        return trimmed;
    }

    public static string NormalizeTimeZone(string timeZone)
    {
        if (string.IsNullOrWhiteSpace(timeZone))
            throw new ArgumentException("Time zone is required.", nameof(timeZone));

        var trimmed = timeZone.Trim();
        if (trimmed.Length > TimeZoneMaxLength)
            throw new ArgumentException($"Time zone cannot exceed {TimeZoneMaxLength} characters.", nameof(timeZone));

        return trimmed;
    }

    private static void ValidateName(string name)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Name is required.", nameof(name));
        if (name.Trim().Length < 2 || name.Trim().Length > 100)
            throw new ArgumentException("Name must be 2-100 characters.", nameof(name));
    }
}
