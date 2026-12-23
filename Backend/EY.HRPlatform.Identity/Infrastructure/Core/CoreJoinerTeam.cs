using System.Net.Http.Json;
using EY.HRPlatform.SharedKernel.Security;

namespace EY.HRPlatform.Identity.Infrastructure.Core;

/// <summary>
/// Who an invited person will work with (B-756 2.2): their manager and up to five people beside them, or the people
/// who report to them when <see cref="Reports"/>. Names only; the invitation page shows them before sign-in.
/// </summary>
public sealed record JoinerTeam(string? ManagerName, string? ManagerJobTitle, IReadOnlyList<string> People, int PeopleCount, bool Reports);

public interface ICoreJoinerTeam
{
    /// <summary>The person's team as Core HR sees it today, or null when there is none or Core HR can't be reached.</summary>
    Task<JoinerTeam?> GetAsync(Guid tenantId, Guid employeeId, CancellationToken cancellationToken);
}

public sealed class CoreJoinerTeam(
    HttpClient httpClient,
    IInternalServiceRequestSigner signer,
    ILogger<CoreJoinerTeam> logger) : ICoreJoinerTeam
{
    private const string TeamPath = "internal/corehr/joiner-team";

    public async Task<JoinerTeam?> GetAsync(Guid tenantId, Guid employeeId, CancellationToken cancellationToken)
    {
        if (httpClient.BaseAddress is null)
            return null;

        try
        {
            var requestUri = new Uri(httpClient.BaseAddress, TeamPath);
            using var request = new HttpRequestMessage(HttpMethod.Post, requestUri) { Content = JsonContent.Create(new { EmployeeId = employeeId }) };
            request.Headers.TryAddWithoutValidation("X-Tenant-Id", tenantId.ToString());
            await signer.SignAsync(request, cancellationToken);

            using var response = await httpClient.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
                return null;
            var team = await response.Content.ReadFromJsonAsync<JoinerTeam>(cancellationToken: cancellationToken);
            // A team of nobody is no team: the page keeps the company's side as it is.
            return team is null || (team.ManagerName is null && team.PeopleCount == 0) ? null : team;
        }
        catch (Exception exception) when (exception is HttpRequestException or TaskCanceledException && !cancellationToken.IsCancellationRequested)
        {
            // The invitation still opens without its team.
            logger.LogWarning(exception, "The team for an invitation in tenant {TenantId} could not be read.", tenantId);
            return null;
        }
    }
}
