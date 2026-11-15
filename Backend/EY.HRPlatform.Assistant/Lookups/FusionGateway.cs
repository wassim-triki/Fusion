using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace EY.HRPlatform.Assistant.Lookups;

public enum LookupStatus
{
    Ok,
    /// <summary>Nothing by that key in the asker's company, or nothing they may see.</summary>
    NotFound,
    /// <summary>The module refused the asker: outside their reach.</summary>
    Refused,
    Unavailable,
}

public sealed record GatewayResponse(LookupStatus Status, JsonNode? Data);

/// <summary>
/// Every lookup goes back through the Gateway with the asker's own sign-in (B-147, C1): the module that owns the data
/// decides what the asker may see, and the Gateway re-checks their company access on each call. The assistant never
/// names a company or a person's authority itself; there is no service identity to fall back on.
/// </summary>
public sealed class FusionGateway(HttpClient http, IHttpContextAccessor accessor)
{
    public Task<GatewayResponse> GetAsync(string path, CancellationToken cancellationToken)
        => SendAsync(new HttpRequestMessage(HttpMethod.Get, path), cancellationToken);

    public Task<GatewayResponse> PostAsync(string path, object body, CancellationToken cancellationToken)
        => SendAsync(new HttpRequestMessage(HttpMethod.Post, path) { Content = JsonContent.Create(body, options: new JsonSerializerOptions(JsonSerializerDefaults.Web)) }, cancellationToken);

    private async Task<GatewayResponse> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        using (request)
        {
            var incoming = accessor.HttpContext?.Request
                ?? throw new InvalidOperationException("A lookup runs only inside the asker's request.");
            if (!incoming.Headers.TryGetValue("Authorization", out var authorization) || authorization.Count != 1)
                return new(LookupStatus.Refused, null);
            request.Headers.TryAddWithoutValidation("Authorization", authorization.ToString());
            if (incoming.Headers.TryGetValue("Accept-Language", out var language))
                request.Headers.TryAddWithoutValidation("Accept-Language", language.ToString());

            HttpResponseMessage response;
            try
            {
                response = await http.SendAsync(request, cancellationToken);
            }
            catch (Exception exception) when (exception is HttpRequestException or TaskCanceledException && !cancellationToken.IsCancellationRequested)
            {
                return new(LookupStatus.Unavailable, null);
            }

            using (response)
            {
                if (response.StatusCode is HttpStatusCode.NotFound) return new(LookupStatus.NotFound, null);
                if (response.StatusCode is HttpStatusCode.Forbidden or HttpStatusCode.Unauthorized) return new(LookupStatus.Refused, null);
                if (!response.IsSuccessStatusCode) return new(LookupStatus.Unavailable, null);
                try
                {
                    var envelope = await response.Content.ReadFromJsonAsync<JsonNode>(cancellationToken);
                    return new(LookupStatus.Ok, envelope?["data"]);
                }
                catch (JsonException)
                {
                    return new(LookupStatus.Unavailable, null);
                }
            }
        }
    }
}
