using System.Collections.Concurrent;
using System.Net;
using System.Text;
using System.Text.Json.Nodes;
using EY.HRPlatform.SharedKernel.Assistant;
using Microsoft.AspNetCore.Http;

namespace EY.HRPlatform.Performance.Tests.TestHelpers;

/// <summary>The Gateway as Ask Fusion's skills see it: answers by path, and remembers who each call claimed to be.</summary>
public sealed class FakeGateway : HttpMessageHandler
{
    private readonly ConcurrentDictionary<string, (HttpStatusCode Status, string Body)> routes = new();
    public ConcurrentQueue<(string PathAndQuery, string? Authorization)> Calls { get; } = new();
    public ConcurrentQueue<(string PathAndQuery, string Body)> Posts { get; } = new();

    /// <summary>A gateway client for skills, inside a request signed in with <paramref name="token"/>.</summary>
    public FusionGateway Client(string token = "asker-token")
    {
        var context = new DefaultHttpContext();
        context.Request.Headers.Authorization = $"Bearer {token}";
        return new FusionGateway(new HttpClient(this) { BaseAddress = new Uri("http://gateway.test/") }, new HttpContextAccessor { HttpContext = context });
    }

    public void Answer(string pathAndQuery, string data, HttpStatusCode status = HttpStatusCode.OK)
        => routes[pathAndQuery] = (status, status == HttpStatusCode.OK ? $$"""{"data":{{data}},"errors":[]}""" : "{}");

    /// <summary>A module saying no in its own words.</summary>
    public void Refuse(string pathAndQuery, HttpStatusCode status, string message)
        => routes[pathAndQuery] = (status, new JsonObject { ["data"] = null, ["errors"] = new JsonArray(message) }.ToJsonString());

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var path = request.RequestUri!.PathAndQuery;
        Calls.Enqueue((path, request.Headers.Authorization?.ToString()));
        if (request.Method == HttpMethod.Post) Posts.Enqueue((path, await request.Content!.ReadAsStringAsync(cancellationToken)));
        var (status, body) = routes.TryGetValue(path, out var route) ? route : (HttpStatusCode.NotFound, "{}");
        return new HttpResponseMessage(status) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
    }
}
