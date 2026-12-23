using Microsoft.Extensions.Configuration;

namespace EY.HRPlatform.SharedKernel.Ai;

/// <summary>One provider of an OpenAI-style chat completions API.</summary>
public sealed class AiProviderOptions
{
    public string Name { get; set; } = "";
    public string Endpoint { get; set; } = "";
    public string Model { get; set; } = "";
    public string? ApiKey { get; set; }
    public string? KeyVariable { get; set; }

    /// <summary>Fills each empty key from the variable the provider names.</summary>
    public static void ReadKeys(IEnumerable<AiProviderOptions> providers, IConfiguration configuration)
    {
        foreach (var provider in providers.Where(item => string.IsNullOrWhiteSpace(item.ApiKey) && !string.IsNullOrWhiteSpace(item.KeyVariable)))
            provider.ApiKey = configuration[provider.KeyVariable!];
    }

    public bool Usable => !string.IsNullOrWhiteSpace(ApiKey) && !string.IsNullOrWhiteSpace(Model) && AiEndpoints.IsAllowed(Endpoint);
}

/// <summary>Where a module may send AI requests: the providers Fusion knows, over HTTPS, or this machine in tests.</summary>
public static class AiEndpoints
{
    private static readonly string[] Hosts = ["api.groq.com", "generativelanguage.googleapis.com"];

    public static bool IsAllowed(string? endpoint)
        => Uri.TryCreate(endpoint, UriKind.Absolute, out var uri)
            && (uri.IsLoopback || (uri.Scheme == Uri.UriSchemeHttps && Hosts.Contains(uri.Host, StringComparer.OrdinalIgnoreCase)))
            && string.IsNullOrEmpty(uri.UserInfo) && string.IsNullOrEmpty(uri.Query) && string.IsNullOrEmpty(uri.Fragment);

    /// <summary>The base address with a trailing slash, so "chat/completions" resolves under it.</summary>
    public static Uri BaseAddress(string endpoint) => new(endpoint.EndsWith('/') ? endpoint : endpoint + "/");
}
