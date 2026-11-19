using Microsoft.Extensions.Configuration;

namespace EY.HRPlatform.Identity.Infrastructure.Services;

public static class InvitationLinkBuilder
{
    private const string InviteAcceptPath = "/invite/accept";

    /// <summary><paramref name="company"/>: the company's slug; the link opens at its address, in its brand (B-542).</summary>
    public static string Build(IConfiguration configuration, string token, string? company = null)
        => Build(CompanyAddress.FusionBaseUrl(configuration), token, company);

    public static string Build(string? publicBaseUrl, string token, string? company = null)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(token);
        return $"{CompanyAddress.BaseUrl(publicBaseUrl, company)}{InviteAcceptPath}?token={Uri.EscapeDataString(token)}";
    }
}
