using System.Net.Http.Json;
using EY.HRPlatform.SharedKernel.Security;

namespace EY.HRPlatform.Identity.Infrastructure.Core;

/// <summary>One finished Core HR import: when, by whom, how many people and units.</summary>
public sealed record CoreImportFact(DateTime BroughtInAt, string BroughtInBy, int People, int Units);

/// <summary>What Platform shows of a company's Core HR (B-559): headcount today and every import, newest first.</summary>
public sealed record CoreCompanyFact(int Headcount, IReadOnlyList<CoreImportFact> Imports);

public interface ICoreCompanyFacts
{
    /// <summary>The company's facts, or null when Core HR can't be reached (the page shows what Identity knows).</summary>
    Task<CoreCompanyFact?> GetAsync(Guid tenantId, CancellationToken cancellationToken);
}

public sealed class CoreCompanyFacts(
    HttpClient httpClient,
    IInternalServiceRequestSigner signer,
    ILogger<CoreCompanyFacts> logger) : ICoreCompanyFacts
{
    private const string FactsPath = "internal/corehr/company-facts";

    public async Task<CoreCompanyFact?> GetAsync(Guid tenantId, CancellationToken cancellationToken)
    {
        if (httpClient.BaseAddress is null)
            return null;

        try
        {
            var requestUri = new Uri(httpClient.BaseAddress, FactsPath);
            using var request = new HttpRequestMessage(HttpMethod.Post, requestUri) { Content = JsonContent.Create(new { }) };
            request.Headers.TryAddWithoutValidation("X-Tenant-Id", tenantId.ToString());
            await signer.SignAsync(request, cancellationToken);

            using var response = await httpClient.SendAsync(request, cancellationToken);
            response.EnsureSuccessStatusCode();
            return await response.Content.ReadFromJsonAsync<CoreCompanyFact>(cancellationToken: cancellationToken);
        }
        catch (Exception exception) when (exception is HttpRequestException or TaskCanceledException && !cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning(exception, "Core HR facts for tenant {TenantId} could not be read.", tenantId);
            return null;
        }
    }
}
