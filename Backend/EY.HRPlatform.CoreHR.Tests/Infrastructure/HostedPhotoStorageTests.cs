using EY.HRPlatform.CoreHR.Extensions;
using EY.HRPlatform.CoreHR.Infrastructure.Photos;
using EY.HRPlatform.SharedKernel.Multitenancy;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Hosting.Internal;

namespace EY.HRPlatform.CoreHR.Tests.Infrastructure;

/// <summary>Fusion hosted (B-547): photos are kept only in a folder named on purpose.</summary>
public sealed class HostedPhotoStorageTests
{
    [Theory]
    [InlineData("Production", "photos", typeof(LocalEmployeePhotoStore))]
    [InlineData("Production", null, typeof(UnconfiguredEmployeePhotoStore))]
    [InlineData("Development", null, typeof(LocalEmployeePhotoStore))]
    public void Photo_storage_follows_the_named_folder(string environment, string? folder, Type expected)
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Photos:LocalRootPath"] = folder is null ? null : Path.Combine(Path.GetTempPath(), folder),
        }).Build();
        var services = new ServiceCollection();
        services.AddMultitenancy();
        services.AddSingleton<IHostEnvironment>(new HostingEnvironment { EnvironmentName = environment });
        services.AddCoreHRApplication(configuration);

        using var provider = services.BuildServiceProvider();
        using var scope = provider.CreateScope();
        Assert.IsType(expected, scope.ServiceProvider.GetRequiredService<IEmployeePhotoStore>());
    }
}
