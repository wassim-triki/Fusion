using System.Net.Http.Json;
using System.Text.Json;
using EY.HRPlatform.Performance.Features.Cycles;
using EY.HRPlatform.Performance.Features.Failures;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using EY.HRPlatform.SharedKernel.Results;
using MediatR;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace EY.HRPlatform.Performance.Tests;

public sealed class FailureHttpTests
{
    private sealed class FailureHandler(Error? error = null, Exception? exception = null)
        : IRequestHandler<GetCycleDetailQuery, Result<CycleDetailDto>>
    {
        public Task<Result<CycleDetailDto>> Handle(GetCycleDetailQuery request, CancellationToken cancellationToken)
        {
            if (exception is not null) throw exception;
            return Task.FromResult(Result.Failure<CycleDetailDto>(error!));
        }
    }

    [Fact]
    public async Task Controller_capability_denial_returns_the_structured_failure_contract()
    {
        await using var factory = new PerformanceApiFactory();
        using var client = factory.CreateAuthenticatedClient(employeeId: Guid.NewGuid(),
            permissions: [new(PerformancePermissions.CycleView, PermissionScopes.Self)]);
        using var response = await client.GetAsync("/api/performance/settings");
        Assert.Equal(403, (int)response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.False(body.GetProperty("isSuccess").GetBoolean());
        Assert.Equal("Performance.CapabilityForbidden", body.GetProperty("details").GetProperty("code").GetString());
        Assert.Equal("Forbidden", body.GetProperty("details").GetProperty("kind").GetString());
        Assert.Equal("You do not have permission to do this.", body.GetProperty("errors")[0].GetString());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Core_connection_and_timeout_failures_return_503_without_internal_details(bool timeout)
        => await AssertFailure(new FailureHandler(exception: timeout
            ? new TaskCanceledException("Internal connection information")
            : new HttpRequestException("Internal connection information")), 503, "Core.Unavailable", FailureKind.UpstreamUnavailable);

    private static async Task AssertFailure(FailureHandler handler, int status, string code, FailureKind kind)
    {
        await using var parent = new PerformanceApiFactory();
        await using var factory = parent.WithWebHostBuilder(builder => builder.ConfigureServices(services =>
        {
            services.RemoveAll<IRequestHandler<GetCycleDetailQuery, Result<CycleDetailDto>>>();
            services.AddSingleton<IRequestHandler<GetCycleDetailQuery, Result<CycleDetailDto>>>(handler);
        }));
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new("Bearer", PerformanceTestJwt.Issue(parent.Store.TenantId,
            Guid.NewGuid(), [new(PerformancePermissions.CycleView, PermissionScopes.Self)], [ModuleEntitlements.Performance]));
        using var response = await client.GetAsync($"/api/performance/cycles/{Guid.NewGuid()}");
        Assert.Equal(status, (int)response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(code, body.GetProperty("details").GetProperty("code").GetString());
        Assert.Equal(kind.ToString(), body.GetProperty("details").GetProperty("kind").GetString());
        Assert.DoesNotContain("Internal connection", body.ToString());
        Assert.DoesNotContain("Private SQL", body.ToString());
    }
}
