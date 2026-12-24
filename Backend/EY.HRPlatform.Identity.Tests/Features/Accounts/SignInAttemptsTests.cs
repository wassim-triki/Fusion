using System.Net;
using System.Text.Json;
using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Tests.TestHelpers;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace EY.HRPlatform.Identity.Tests.Features.Accounts;

/// <summary>B-841: wrong passwords are limited per account and client, and per client; right ones never count.</summary>
public sealed class SignInAttemptsTests : IAsyncLifetime
{
    private const string Password = "Member@123456";
    private const string Home = "192.0.2.10";
    private const string Elsewhere = "192.0.2.11";
    private readonly SignInFactory _factory = new();

    public async Task InitializeAsync()
    {
        using var scope = _factory.Services.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        foreach (var name in new[] { "nadia", "karim" })
            Assert.True((await users.CreateAsync(new ApplicationUser
            {
                UserName = $"{name}@example.test", Email = $"{name}@example.test", FirstName = name, LastName = "Test", IsActive = true,
            }, Password)).Succeeded);
    }

    public async Task DisposeAsync() => await _factory.DisposeAsync();

    [Fact]
    public async Task Guessing_one_account_stops_the_guesser_and_no_one_else()
    {
        for (var i = 0; i < SignInFactory.PerAccount; i++)
            Assert.Equal(HttpStatusCode.Unauthorized, await SignInAsync("nadia", "wrong", Home));

        // Even the right password, in any spelling of the email and whatever address the caller claims.
        Assert.Equal(HttpStatusCode.TooManyRequests, await SignInAsync("nadia", Password, Home));
        Assert.Equal(HttpStatusCode.TooManyRequests, await SignInAsync("NADIA", Password, $"198.51.100.1, {Home}"));
        // An email nobody has answers the same way.
        for (var i = 0; i < SignInFactory.PerAccount; i++)
            Assert.Equal(HttpStatusCode.Unauthorized, await SignInAsync("nobody", "wrong", Elsewhere));
        Assert.Equal(HttpStatusCode.TooManyRequests, await SignInAsync("nobody", "wrong", Elsewhere));

        Assert.Equal(HttpStatusCode.OK, await SignInAsync("karim", Password, Home));
        Assert.Equal(HttpStatusCode.OK, await SignInAsync("nadia", Password, Elsewhere));
    }

    [Fact]
    public async Task Trying_many_accounts_from_one_address_stops_that_address()
    {
        for (var i = 0; i < SignInFactory.PerAddress; i++)
            Assert.Equal(HttpStatusCode.Unauthorized, await SignInAsync($"person{i}", "wrong", Home));

        Assert.Equal(HttpStatusCode.TooManyRequests, await SignInAsync("karim", Password, Home));
        Assert.Equal(HttpStatusCode.OK, await SignInAsync("karim", Password, Elsewhere));
    }

    [Fact]
    public async Task Signing_in_correctly_is_never_limited()
    {
        for (var i = 0; i < SignInFactory.PerAddress * 3; i++)
            Assert.Equal(HttpStatusCode.OK, await SignInAsync(i % 2 == 0 ? "nadia" : "karim", Password, Home));
    }

    private async Task<HttpStatusCode> SignInAsync(string name, string password, string forwardedFor)
    {
        var body = JsonSerializer.SerializeToUtf8Bytes(new { email = $"{name}@example.test", password });
        var context = await _factory.Server.SendAsync(http =>
        {
            http.Request.Method = HttpMethods.Post;
            http.Request.Path = "/api/identity/auth/login";
            http.Request.ContentType = "application/json";
            http.Request.ContentLength = body.Length;
            http.Request.Body = new MemoryStream(body);
            http.Request.Headers["X-Forwarded-For"] = forwardedFor;
            http.Connection.RemoteIpAddress = IPAddress.Loopback; // the Gateway
        });
        return (HttpStatusCode)context.Response.StatusCode;
    }

    private sealed class SignInFactory : WebApplicationFactory<Program>
    {
        public const int PerAccount = 3;
        public const int PerAddress = 5;
        private readonly string _database = $"identity_sign_in_{Guid.NewGuid():N}";

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Production");
            builder.UseSetting("Database:Provider", "inmemory");
            builder.UseSetting("Database:InMemoryName", _database);
            builder.UseSetting("Jwt:PrivateKey", TestAccessTokens.PrivateKey);
            builder.UseSetting("SignIn:WrongPasswordsPerAccount", PerAccount.ToString());
            builder.UseSetting("SignIn:WrongPasswordsPerAddress", PerAddress.ToString());
        }
    }
}
