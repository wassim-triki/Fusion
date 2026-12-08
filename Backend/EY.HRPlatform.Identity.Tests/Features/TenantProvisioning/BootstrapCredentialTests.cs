using EY.HRPlatform.Identity.Features.TenantProvisioning;

namespace EY.HRPlatform.Identity.Tests.Features.TenantProvisioning;

/// <summary>
/// Credential safety: nothing reusable is stored, and verification does not leak
/// how close a guess was.
/// </summary>
public sealed class BootstrapCredentialTests
{
    [Fact]
    public void Digest_does_not_contain_the_secret()
    {
        var credential = BootstrapCredential.Issue();
        var digest = BootstrapCredential.Digest(credential.Secret);

        // The stored value must not be the secret, nor contain it.
        Assert.NotEqual(credential.Secret, digest);
        Assert.DoesNotContain(credential.Secret, digest, StringComparison.Ordinal);
        Assert.Equal(64, digest.Length); // SHA-256 hex
    }

    [Fact]
    public void Matching_accepts_only_the_issued_secret()
    {
        var credential = BootstrapCredential.Issue();
        var digest = BootstrapCredential.Digest(credential.Secret);

        Assert.True(BootstrapCredential.MatchesDigest(credential.Secret, digest));
        Assert.False(BootstrapCredential.MatchesDigest(BootstrapCredential.Issue().Secret, digest));
        Assert.False(BootstrapCredential.MatchesDigest(null, digest));
        Assert.False(BootstrapCredential.MatchesDigest(credential.Secret, null));
        Assert.False(BootstrapCredential.MatchesDigest("", digest));
    }
}
