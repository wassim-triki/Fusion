using System.Security.Cryptography;
using EY.HRPlatform.Identity.Infrastructure.Services;
using Microsoft.Extensions.Configuration;

namespace EY.HRPlatform.Identity.Tests.TestHelpers;

/// <summary>The key pair Identity signs with in tests, made fresh for each run.</summary>
public static class TestAccessTokens
{
    public static readonly string PrivateKey = CreatePrivateKey();

    public static readonly AccessTokenSigningKey SigningKey = AccessTokenSigningKey.From(
        new ConfigurationBuilder().AddInMemoryCollection(
            new Dictionary<string, string?> { [AccessTokenSigningKey.Setting] = PrivateKey }).Build());

    private static string CreatePrivateKey()
    {
        using var rsa = RSA.Create(2048);
        return Convert.ToBase64String(rsa.ExportPkcs8PrivateKey());
    }
}
