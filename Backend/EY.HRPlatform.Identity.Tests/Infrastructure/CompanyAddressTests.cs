using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Infrastructure.Services;

namespace EY.HRPlatform.Identity.Tests.Infrastructure;

/// <summary>Companies sit beside Fusion's own address, never under it, and can't take its names (D-153).</summary>
public sealed class CompanyAddressTests
{
    [Theory]
    [InlineData("https://app.fusion.example", "https://atlas.fusion.example")]
    [InlineData("http://localhost:3000", "http://atlas.localhost:3000")]
    public void A_company_address_is_beside_Fusions_own(string fusion, string company)
        => Assert.Equal(company, CompanyAddress.BaseUrl(fusion, "atlas"));

    [Theory]
    [InlineData("App")]
    [InlineData("Mail")]
    [InlineData("WWW")]
    public void A_company_never_gets_one_of_Fusions_names(string name)
    {
        Assert.Equal($"{name.ToLowerInvariant()}-company", Tenant.Create(name).Slug);
        Assert.Throws<ArgumentException>(() => Tenant.Create(Guid.NewGuid(), name, name));
        Assert.Equal("https://app.fusion.example", CompanyAddress.BaseUrl("https://app.fusion.example", name));
    }
}
