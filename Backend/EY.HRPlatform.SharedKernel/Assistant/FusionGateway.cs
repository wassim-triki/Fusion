using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Http;

namespace EY.HRPlatform.SharedKernel.Assistant;

public enum GatewayStatus
{
    Ok,
    /// <summary>Nothing by that key in the asker's company, or nothing they may see.</summary>
    NotFound,
    /// <summary>The module refused the asker: outside their reach.</summary>
    Refused,
    /// <summary>The module's own rules said no (a draft that can't be made as asked), in its words.</summary>
    Declined,
    Unavailable,
}

/// <param name="Message">The module's own words when it refused or declined.</param>
public sealed record GatewayResponse(GatewayStatus Status, JsonNode? Data, string? Message = null);

/// <summary>
/// Every skill reads through the Gateway with the asker's own sign-in (B-147 C1, B-502): the module that owns the data
/// decides what the asker may see, and the Gateway re-checks their company access on each call. A skill never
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
                ?? throw new InvalidOperationException("A skill runs only inside the asker's request.");
            if (!incoming.Headers.TryGetValue("Authorization", out var authorization) || authorization.Count != 1)
                return new(GatewayStatus.Refused, null);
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
                return new(GatewayStatus.Unavailable, null);
            }

            using (response)
            {
                if (response.StatusCode is HttpStatusCode.NotFound) return new(GatewayStatus.NotFound, null);
                if (response.StatusCode is HttpStatusCode.Forbidden or HttpStatusCode.Unauthorized)
                    return new(GatewayStatus.Refused, null, await ErrorAsync(response, cancellationToken));
                if (response.StatusCode is HttpStatusCode.BadRequest or HttpStatusCode.Conflict or HttpStatusCode.UnprocessableEntity)
                    return new(GatewayStatus.Declined, null, await ErrorAsync(response, cancellationToken));
                if (!response.IsSuccessStatusCode) return new(GatewayStatus.Unavailable, null);
                try
                {
                    var envelope = await response.Content.ReadFromJsonAsync<JsonNode>(cancellationToken);
                    return new(GatewayStatus.Ok, envelope?["data"]);
                }
                catch (JsonException)
                {
                    return new(GatewayStatus.Unavailable, null);
                }
            }
        }
    }

    /// <summary>The first of the module's <c>errors</c>, when it sent words.</summary>
    private static async Task<string?> ErrorAsync(HttpResponseMessage response, CancellationToken cancellationToken)
    {
        try
        {
            var envelope = await response.Content.ReadFromJsonAsync<JsonNode>(cancellationToken);
            var first = (envelope?["errors"] as JsonArray)?.FirstOrDefault() as JsonValue;
            return first is not null && first.TryGetValue<string>(out var text) && text.Length is > 0 and <= 400 ? text : null;
        }
        catch (Exception exception) when (exception is JsonException or NotSupportedException or InvalidOperationException)
        {
            return null;
        }
    }
}
