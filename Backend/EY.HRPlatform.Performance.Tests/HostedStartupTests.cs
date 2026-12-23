using System.Net;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using Microsoft.AspNetCore.Hosting;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>Fusion hosted (B-547): Performance runs in Production once its evidence folder is named, never without one.</summary>
public sealed class HostedStartupTests
{
    [Fact]
    public async Task Production_starts_with_a_named_evidence_folder_and_refuses_the_demo_clock()
    {
        await using var app = new PerformanceApiFactory("Production");
        await using var hosted = app.WithWebHostBuilder(builder => builder
            .UseSetting("Evidence:LocalRootPath", Path.Combine(Path.GetTempPath(), $"fusion-hosted-{Guid.NewGuid():N}")));
        using var client = hosted.CreateClient();

        using var live = await client.GetAsync("/health/live");
        Assert.Equal(HttpStatusCode.OK, live.StatusCode);

        client.DefaultRequestHeaders.Add("X-Demo-Clock", DateTime.UtcNow.AddDays(-30).ToString("O"));
        using var clock = await client.GetAsync("/api/performance/cycles");
        Assert.NotEqual(HttpStatusCode.OK, clock.StatusCode);
    }

    [Fact]
    public async Task Production_refuses_to_start_without_an_evidence_folder()
    {
        await using var app = new PerformanceApiFactory("Production");
        await using var hosted = app.WithWebHostBuilder(builder => builder.UseSetting("Evidence:LocalRootPath", ""));

        var error = Assert.ThrowsAny<InvalidOperationException>(() => hosted.CreateClient());
        Assert.Contains("Evidence:LocalRootPath", error.Message);
    }
}
