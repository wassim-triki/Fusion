using System.Security.Cryptography;

namespace EY.HRPlatform.Identity.Domain.Entities;

/// <summary>
/// A sign-in cover photo the brand may store (B-585): a JPEG or PNG, told by its signature and never by what the
/// client says it is, at most 5 MB. The browser crops it to 16:9 with the shared image editor before saving.
/// </summary>
public sealed record BrandCoverPhoto(byte[] Content, string ContentType, string Version)
{
    public const int MaxBytes = 5 * 1024 * 1024;

    private static ReadOnlySpan<byte> PngSignature => [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
    private static ReadOnlySpan<byte> JpegSignature => [0xFF, 0xD8, 0xFF];

    /// <summary>A photo sent as base64 or a data URL, or an <see cref="ArgumentException"/> saying why it can't be one.</summary>
    public static BrandCoverPhoto FromBase64(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            throw new ArgumentException("Choose a photo for the sign-in cover.");
        var comma = value.IndexOf(',');
        var data = value.StartsWith("data:", StringComparison.Ordinal) && comma > 0 ? value[(comma + 1)..] : value;
        byte[] content;
        try { content = Convert.FromBase64String(data); }
        catch (FormatException) { throw new ArgumentException("The cover photo isn't a JPEG or PNG image."); }
        return Read(content);
    }

    public static BrandCoverPhoto Read(byte[] content)
    {
        ArgumentNullException.ThrowIfNull(content);
        if (content.Length > MaxBytes)
            throw new ArgumentException("The cover photo is larger than 5 MB.");
        var type = content.AsSpan().StartsWith(PngSignature) ? "image/png"
            : content.AsSpan().StartsWith(JpegSignature) ? "image/jpeg"
            : throw new ArgumentException("The cover photo isn't a JPEG or PNG image.");
        return new BrandCoverPhoto(content, type, Convert.ToHexStringLower(SHA256.HashData(content))[..16]);
    }
}

/// <summary>A company's sign-in cover photo, one per tenant, kept apart from <see cref="Tenant"/> like its logo.</summary>
public class TenantCoverPhoto
{
    private TenantCoverPhoto() { } // EF constructor

    public Guid TenantId { get; private set; }
    public byte[] Content { get; private set; } = [];
    public string ContentType { get; private set; } = string.Empty;
    public string Version { get; private set; } = string.Empty;
    public DateTime UpdatedAt { get; private set; }

    public static TenantCoverPhoto Create(Guid tenantId, BrandCoverPhoto photo)
        => new() { TenantId = tenantId, Content = photo.Content, ContentType = photo.ContentType, Version = photo.Version, UpdatedAt = DateTime.UtcNow };

    public void Replace(BrandCoverPhoto photo)
    {
        Content = photo.Content;
        ContentType = photo.ContentType;
        Version = photo.Version;
        UpdatedAt = DateTime.UtcNow;
    }
}
