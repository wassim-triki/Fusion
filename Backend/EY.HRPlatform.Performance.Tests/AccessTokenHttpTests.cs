using System.Net;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using EY.HRPlatform.SharedKernel.Security;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>
/// B-827: only Identity can issue a user token. The setup is shared by every service (<see cref="AccessTokenValidation"/>),
/// so it is proven once here, over HTTP.
/// </summary>
public sealed class AccessTokenHttpTests
{
    [Theory]
    [InlineData("identity", HttpStatusCode.OK)]
    [InlineData("another key", HttpStatusCode.Unauthorized)]
    [InlineData("hmac with the public key", HttpStatusCode.Unauthorized)]
    [InlineData("identity key, other algorithm", HttpStatusCode.Unauthorized)]
    [InlineData("unsigned", HttpStatusCode.Unauthorized)]
    public async Task Only_a_token_signed_by_identity_is_accepted(string signer, HttpStatusCode expected)
    {
        using var otherKey = RSA.Create(2048);
        var signedWith = signer switch
        {
            "another key" => PerformanceTestJwt.SignedBy(otherKey),
            "hmac with the public key" => new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(PerformanceTestJwt.PublicKey)), SecurityAlgorithms.HmacSha256),
            "identity key, other algorithm" => PerformanceTestJwt.IdentityWith(SecurityAlgorithms.RsaSha512),
            _ => null,
        };
        await using var factory = new PerformanceApiFactory();
        var token = PerformanceTestJwt.Issue(factory.Store.TenantId,
            permissions: [new(PerformancePermissions.CycleView, PermissionScopes.Self)],
            modules: [ModuleEntitlements.Performance], signedWith: signedWith);
        if (signer == "unsigned")
            token = $"{Base64UrlEncoder.Encode("""{"alg":"none","typ":"JWT"}""")}.{token.Split('.')[1]}.";
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        using var response = await client.GetAsync("/api/performance/context");

        Assert.Equal(expected, response.StatusCode);
    }

    [Fact]
    public void A_service_given_the_private_key_or_none_refuses_to_start()
    {
        using var rsa = RSA.Create(2048);
        foreach (var value in new[] { Convert.ToBase64String(rsa.ExportPkcs8PrivateKey()), "", null })
        {
            var configuration = new ConfigurationBuilder().AddInMemoryCollection(
                new Dictionary<string, string?> { [AccessTokenValidation.PublicKeySetting] = value }).Build();
            Assert.Throws<InvalidOperationException>(() => new ServiceCollection().AddAccessTokenAuthentication(configuration));
        }
    }
}
