using System.Security.Cryptography;
using EY.HRPlatform.SharedKernel.Security;
using Microsoft.IdentityModel.Tokens;

namespace EY.HRPlatform.Identity.Infrastructure.Services;

/// <summary>The private key user tokens are signed with. Only Identity has it.</summary>
public sealed class AccessTokenSigningKey
{
    public const string Setting = "Jwt:PrivateKey";
    private const int MinimumKeySize = 2048;

    private AccessTokenSigningKey(RSA rsa)
    {
        Credentials = new SigningCredentials(
            new RsaSecurityKey(rsa.ExportParameters(includePrivateParameters: true)), AccessTokenValidation.Algorithm);
        PublicKey = new RsaSecurityKey(rsa.ExportParameters(includePrivateParameters: false));
    }

    public SigningCredentials Credentials { get; }

    public RsaSecurityKey PublicKey { get; }

    public static AccessTokenSigningKey From(IConfiguration configuration)
    {
        using var rsa = RSA.Create();
        try
        {
            rsa.ImportPkcs8PrivateKey(Convert.FromBase64String(configuration[Setting] ?? ""), out _);
        }
        catch (Exception exception) when (exception is FormatException or CryptographicException)
        {
            throw new InvalidOperationException(
                $"{Setting} must be an RSA private key (base64 PKCS#8). Locally, run fusion-dev's token-keys.ps1.", exception);
        }
        if (rsa.KeySize < MinimumKeySize)
            throw new InvalidOperationException($"{Setting} must be at least {MinimumKeySize} bits.");
        return new AccessTokenSigningKey(rsa);
    }
}
