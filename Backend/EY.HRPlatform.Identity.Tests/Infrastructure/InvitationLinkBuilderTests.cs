using EY.HRPlatform.Identity.Infrastructure.Services;
using Microsoft.Extensions.Configuration;

namespace EY.HRPlatform.Identity.Tests.Infrastructure;

public class InvitationLinkBuilderTests
{
    [Fact]
    public void Build_UsesConfiguredPublicBaseUrl()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Application:PublicBaseUrl"] = "https://demo.example.com/"
            })
            .Build();

        var link = InvitationLinkBuilder.Build(configuration, "abc123");

        Assert.Equal("https://demo.example.com/invite/accept?token=abc123", link);
    }

    [Fact]
    public void Build_UsesDefaultLocalBaseUrlWhenMissing()
    {
        var configuration = new ConfigurationBuilder().Build();

        var link = InvitationLinkBuilder.Build(configuration, "abc123");

        Assert.Equal("http://localhost:3000/invite/accept?token=abc123", link);
    }

    [Fact]
    public void Build_EncodesTokenForQueryString()
    {
        var link = InvitationLinkBuilder.Build("http://localhost:3000", "a+b/c?=");

        Assert.Equal("http://localhost:3000/invite/accept?token=a%2Bb%2Fc%3F%3D", link);
    }

    [Fact]
    public void Every_invitation_link_opens_at_its_company_address()
    {
        Assert.Equal("http://carthage-digital.localhost:3000/invite/accept?token=abc123",
            InvitationLinkBuilder.Build("http://localhost:3000", "abc123", "carthage-digital"));
        Assert.Equal("http://carthage-digital.localhost:3000/activate-invitation?credential=abc123",
            EY.HRPlatform.Identity.Features.TenantProvisioning.BootstrapActivationLinkBuilder.Build("http://localhost:3000", "abc123", "carthage-digital"));
        Assert.Equal("https://carthage-digital.fusion.example/recover-administrator-access?credential=abc123",
            EY.HRPlatform.Identity.Features.TenantAdministration.AdministrativeAcceptanceLinkBuilder.Build("https://fusion.example/", "abc123", "carthage-digital"));
        Assert.Equal("http://localhost:3000/invite/accept?token=abc123", InvitationLinkBuilder.Build("http://localhost:3000", "abc123", " "));
    }

    [Theory]
    [InlineData("Carthage", "carthage")]
    [InlineData("a", null)]
    [InlineData("-bad", null)]
    [InlineData("evil.example", null)]
    [InlineData("x@y", null)]
    public void A_company_label_is_only_ever_one_host_label(string slug, string? expected)
        => Assert.Equal(expected, CompanyAddress.Label(slug));

    [Fact]
    public void A_slug_too_long_for_a_host_label_keeps_Fusions_own_address()
        => Assert.Equal("http://localhost:3000", CompanyAddress.BaseUrl("http://localhost:3000", new string('a', 64)));
}
