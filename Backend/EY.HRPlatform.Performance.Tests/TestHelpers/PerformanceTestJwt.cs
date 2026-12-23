using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.IdentityModel.Tokens;

namespace EY.HRPlatform.Performance.Tests.TestHelpers;

public static class PerformanceTestJwt
{
    private static readonly RSA Rsa = RSA.Create(2048);
    internal static readonly string PublicKey = Convert.ToBase64String(Rsa.ExportSubjectPublicKeyInfo());
    private static readonly SigningCredentials Identity = SignedBy(Rsa);
    internal const string Issuer = "fusion-performance-tests";
    internal const string Audience = "fusion-performance-api-tests";

    public static string Issue(
        Guid? tenantId,
        Guid? employeeId = null,
        IEnumerable<EffectivePermissionGrant>? permissions = null,
        IEnumerable<string>? modules = null,
        Guid? userId = null,
        SigningCredentials? signedWith = null)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, (userId ?? Guid.NewGuid()).ToString()),
            new(ClaimTypes.Email, "caller@performance.test"),
        };
        if (tenantId is not null) claims.Add(new(CustomClaimTypes.TenantId, tenantId.Value.ToString()));
        if (employeeId is not null) claims.Add(new(CustomClaimTypes.EmployeeId, employeeId.Value.ToString()));
        claims.AddRange((permissions ?? []).Select(grant => new Claim(
            CustomClaimTypes.CorePermission, CorePermissionClaimValue.Encode(grant.PermissionKey, grant.Scope))));
        claims.AddRange((modules ?? []).Select(module => new Claim(CustomClaimTypes.ModuleEntitlement, module)));

        var token = new JwtSecurityToken(
            issuer: Issuer,
            audience: Audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(10),
            signingCredentials: signedWith ?? Identity);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    internal static SigningCredentials SignedBy(RSA rsa, string algorithm = SecurityAlgorithms.RsaSha256)
        => new(new RsaSecurityKey(rsa.ExportParameters(true)), algorithm);

    /// <summary>Identity's own key with an algorithm the services don't accept.</summary>
    internal static SigningCredentials IdentityWith(string algorithm) => SignedBy(Rsa, algorithm);
}
