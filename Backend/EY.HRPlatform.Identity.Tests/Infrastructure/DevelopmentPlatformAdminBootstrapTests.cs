using System.Net;
using System.Net.Http.Json;
using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using EY.HRPlatform.SharedKernel.Auth;
using EY.HRPlatform.Identity.Tests.TestHelpers;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace EY.HRPlatform.Identity.Tests.Infrastructure;

public sealed class DevelopmentPlatformAdminBootstrapTests
{
    [Fact]
    public async Task Non_development_host_ignores_configured_bootstrap_credentials()
    {
        using var factory = new BootstrapFactory("Production", configureCredentials: true);
        using var client = factory.CreateClient();
        using var scope = factory.Services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();

        Assert.Null(await userManager.FindByEmailAsync(BootstrapFactory.Email));
    }

    [Fact]
    public async Task Creates_the_configured_administrator_beside_the_existing_ones_and_never_changes_an_account()
    {
        using var factory = new BootstrapFactory("Development", configureCredentials: false);
        using var client = factory.CreateClient();
        using var scope = factory.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppIdentityDbContext>();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var employee = new ApplicationUser
        {
            UserName = "employee@example.test", Email = "employee@example.test",
            FirstName = "Existing", LastName = "Employee", IsActive = true
        };
        Assert.True((await userManager.CreateAsync(employee, BootstrapFactory.Password)).Succeeded);
        var employeeHash = employee.PasswordHash;

        Task Bootstrap(string email, string password) => DevelopmentPlatformAdminBootstrap.SeedIfConfiguredAsync(
            dbContext, userManager, new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["DevelopmentBootstrap:PlatformAdmin:Email"] = email,
                ["DevelopmentBootstrap:PlatformAdmin:Password"] = password
            }).Build());

        await Bootstrap("first@example.test", BootstrapFactory.Password);
        await Bootstrap(BootstrapFactory.Email, BootstrapFactory.Password);
        await Bootstrap(BootstrapFactory.Email.ToUpperInvariant(), "Another-Password-456!");
        await Bootstrap("employee@example.test", "Another-Password-456!");

        var administrators = await dbContext.Users.IgnoreQueryFilters().AsNoTracking()
            .Where(user => user.Email != "employee@example.test").ToListAsync();
        Assert.Equal(["first@example.test", BootstrapFactory.Email], administrators.Select(user => user.Email).Order());
        foreach (var administrator in administrators)
        {
            Assert.True(await userManager.IsInRoleAsync(administrator, PlatformRole.PlatformAdmin));
            Assert.True(await userManager.CheckPasswordAsync(administrator, BootstrapFactory.Password));
        }

        var unchanged = await dbContext.Users.IgnoreQueryFilters().AsNoTracking()
            .SingleAsync(user => user.Id == employee.Id);
        Assert.Equal(employeeHash, unchanged.PasswordHash);
        Assert.False(await userManager.IsInRoleAsync(unchanged, PlatformRole.PlatformAdmin));
    }

    [Fact]
    public async Task The_server_command_makes_the_first_administrator_changes_their_password_and_never_raises_a_person()
    {
        using var factory = new BootstrapFactory("Production", configureCredentials: false);
        using var client = factory.CreateClient();
        using var scope = factory.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppIdentityDbContext>();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        Task<string?> Command(string email, string? password) => PlatformAdministratorCommand.RunAsync(dbContext, userManager, email, password);
        async Task<HttpStatusCode> SignIn(string email, string password)
            => (await client.PostAsJsonAsync("/api/identity/auth/login", new { email, password })).StatusCode;

        Assert.NotNull(await Command(BootstrapFactory.Email, null));
        Assert.NotNull(await Command(BootstrapFactory.Email, "short1"));
        Assert.Equal(HttpStatusCode.Unauthorized, await SignIn(BootstrapFactory.Email, "short1"));

        Assert.Null(await Command(BootstrapFactory.Email, BootstrapFactory.Password));
        Assert.Equal(HttpStatusCode.OK, await SignIn(BootstrapFactory.Email, BootstrapFactory.Password));

        Assert.Null(await Command(BootstrapFactory.Email, "Another-Password-456!"));
        Assert.Equal(HttpStatusCode.Unauthorized, await SignIn(BootstrapFactory.Email, BootstrapFactory.Password));
        Assert.Equal(HttpStatusCode.OK, await SignIn(BootstrapFactory.Email, "Another-Password-456!"));
        Assert.Single(await dbContext.RefreshTokens.AsNoTracking().Where(token => token.RevokedAt == null).ToListAsync());

        var person = new ApplicationUser
        {
            UserName = "employee@example.test", Email = "employee@example.test", FirstName = "Existing", LastName = "Employee", IsActive = true
        };
        Assert.True((await userManager.CreateAsync(person, BootstrapFactory.Password)).Succeeded);
        Assert.NotNull(await Command(person.Email, "Another-Password-456!"));
        Assert.False(await userManager.IsInRoleAsync(person, PlatformRole.PlatformAdmin));
        Assert.True(await userManager.CheckPasswordAsync(person, BootstrapFactory.Password));
    }

    private sealed class BootstrapFactory(string environment, bool configureCredentials)
        : WebApplicationFactory<Program>
    {
        public const string Email = "local.bootstrap@example.test";
        public const string Password = "Bootstrap-Test-Only-123!";
        private readonly string _databaseName = $"identity_bootstrap_{Guid.NewGuid():N}";

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment(environment);
            builder.UseSetting("Database:Provider", "inmemory");
            builder.UseSetting("Database:InMemoryName", _databaseName);
            builder.UseSetting("Jwt:PrivateKey", TestAccessTokens.PrivateKey);
            if (!configureCredentials)
                return;
            builder.UseSetting("DevelopmentBootstrap:PlatformAdmin:Email", Email);
            builder.UseSetting("DevelopmentBootstrap:PlatformAdmin:Password", Password);
        }
    }
}
