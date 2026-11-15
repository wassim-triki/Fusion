using System.Net;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.Configuration;

namespace EY.HRPlatform.SharedKernel.Security;

/// <summary>
/// The client address a service takes from X-Forwarded-For: the last hop's entry, and only when that hop is trusted.
/// Loopback is always trusted (one machine, as locally); a hosted hop on another machine is named in
/// <c>ForwardedHeaders:KnownProxies</c>, so a caller reaching the service from anywhere else can't name its own address
/// (B-297, B-310).
/// </summary>
public static class ForwardedClientAddress
{
    public const string KnownProxiesKey = "ForwardedHeaders:KnownProxies";

    public static ForwardedHeadersOptions Options(IConfiguration configuration)
    {
        var options = new ForwardedHeadersOptions { ForwardedHeaders = ForwardedHeaders.XForwardedFor, ForwardLimit = 1 };
        foreach (var entry in configuration.GetSection(KnownProxiesKey).Get<string[]>() ?? [])
        {
            if (!IPAddress.TryParse(entry, out var address))
                throw new InvalidOperationException($"{KnownProxiesKey} has '{entry}', which isn't an IP address.");
            options.KnownProxies.Add(address);
        }
        return options;
    }
}
