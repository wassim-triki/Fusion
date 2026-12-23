using System.Security.Cryptography;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;

namespace EY.HRPlatform.SharedKernel.Security;

/// <summary>
/// How every service checks a user's access token (B-827). Identity alone holds the private key and issues tokens;
/// the others hold only the public key, so a compromised service can read tokens but never make one.
/// </summary>
public static class AccessTokenValidation
{
    /// <summary>The one accepted algorithm. Without it, a token's own header would choose how it is checked.</summary>
    public const string Algorithm = SecurityAlgorithms.RsaSha256;

    public const string PublicKeySetting = "Jwt:PublicKey";

    /// <summary>Sign-in by access token as the default scheme, checked with the configured public key.</summary>
    public static IServiceCollection AddAccessTokenAuthentication(this IServiceCollection services, IConfiguration configuration)
        => services.AddAccessTokenAuthentication(configuration, ReadPublicKey(configuration));

    /// <summary>For Identity, which derives the public key from its private one.</summary>
    public static IServiceCollection AddAccessTokenAuthentication(
        this IServiceCollection services, IConfiguration configuration, RsaSecurityKey publicKey)
    {
        services.AddAuthentication(options =>
            {
                // All three: in Identity, ASP.NET Identity's cookies have already claimed the last two.
                options.DefaultScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
            })
            .AddJwtBearer(options => options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                ValidIssuer = configuration["Jwt:Issuer"],
                ValidAudience = configuration["Jwt:Audience"],
                ValidAlgorithms = [Algorithm],
                IssuerSigningKey = publicKey,
                ClockSkew = TimeSpan.Zero,
            });
        return services;
    }

    private static RsaSecurityKey ReadPublicKey(IConfiguration configuration)
    {
        using var rsa = RSA.Create();
        try
        {
            // Reads public keys only: a private key pasted here stops the service instead of being accepted.
            rsa.ImportSubjectPublicKeyInfo(Convert.FromBase64String(configuration[PublicKeySetting] ?? ""), out _);
        }
        catch (Exception exception) when (exception is FormatException or CryptographicException)
        {
            throw new InvalidOperationException(
                $"{PublicKeySetting} must be Identity's RSA public key (base64 SubjectPublicKeyInfo). Locally, run fusion-dev's token-keys.ps1.",
                exception);
        }
        return new RsaSecurityKey(rsa.ExportParameters(includePrivateParameters: false));
    }
}
