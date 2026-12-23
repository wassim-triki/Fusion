using System.Text.RegularExpressions;
using EY.HRPlatform.Identity.Domain.Entities;
using Microsoft.Extensions.Configuration;

namespace EY.HRPlatform.Identity.Infrastructure.Services;

/// <summary>
/// Every company signs in at its own address (B-542): its slug under Fusion's domain, <c>carthage.fusion.example</c>,
/// beside Fusion's own <c>app.fusion.example</c> (D-153); locally <c>carthage.localhost:3000</c> and
/// <c>localhost:3000</c>. The shell reads the company from the host and tells the services in
/// <see cref="Header"/>; links Fusion sends point at the company's address.
/// </summary>
public static partial class CompanyAddress
{
    private const string FusionPrefix = "app.";

    public const string DefaultPublicBaseUrl = "http://localhost:3000";

    /// <summary>The company the request's address names, written by the shell's <c>/api</c> proxy.</summary>
    public const string Header = "X-Fusion-Company";

    /// <summary>A slug that can be a host label (63 characters at most), lowercased; null for anything else and for Fusion's own names.</summary>
    public static string? Label(string? slug)
    {
        var value = slug?.Trim().ToLowerInvariant();
        return value is { Length: >= 2 and <= 63 } && LabelPattern().IsMatch(value)
               && !Tenant.ReservedSlugs.Contains(value) ? value : null;
    }

    /// <summary>Fusion's own address, from <c>Application:PublicBaseUrl</c>.</summary>
    public static string FusionBaseUrl(IConfiguration configuration)
        => configuration["Application:PublicBaseUrl"] is { Length: > 0 } url ? url.TrimEnd('/') : DefaultPublicBaseUrl;

    /// <summary>The company's address, or Fusion's own when there is no company (or its slug can't be a host label).</summary>
    public static string BaseUrl(IConfiguration configuration, string? slug) => BaseUrl(FusionBaseUrl(configuration), slug);

    public static string BaseUrl(string? fusionBaseUrl, string? slug)
    {
        var fusion = string.IsNullOrWhiteSpace(fusionBaseUrl) ? DefaultPublicBaseUrl : fusionBaseUrl.TrimEnd('/');
        if (Label(slug) is not { } label || !Uri.TryCreate(fusion, UriKind.Absolute, out var uri)) return fusion;
        var domain = uri.Host.StartsWith(FusionPrefix, StringComparison.OrdinalIgnoreCase) ? uri.Host[FusionPrefix.Length..] : uri.Host;
        return new UriBuilder(uri) { Host = $"{label}.{domain}" }.Uri.GetLeftPart(UriPartial.Authority);
    }

    /// <summary>
    /// Where an account signs in (B-545): its company's sign-in, or Fusion's own without a company, with the address
    /// filled in.
    /// </summary>
    public static string SignInUrl(string? fusionBaseUrl, string? slug, string email)
        => $"{BaseUrl(fusionBaseUrl, slug)}/auth/signin?email={Uri.EscapeDataString(email)}";

    [GeneratedRegex("^[a-z0-9]([a-z0-9-]*[a-z0-9])?$")]
    private static partial Regex LabelPattern();
}
