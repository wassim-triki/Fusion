using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Infrastructure.Persistence;

/// <summary>
/// Creates the local platform administrator a Development host configures, when no account has
/// that email yet. An existing account is never changed. Elsewhere: <see cref="PlatformAdministratorCommand"/>.
/// </summary>
public static class DevelopmentPlatformAdminBootstrap
{
    private const string EmailKey = "DevelopmentBootstrap:PlatformAdmin:Email";
    private const string PasswordKey = "DevelopmentBootstrap:PlatformAdmin:Password";

    public static async Task SeedIfConfiguredAsync(
        AppIdentityDbContext dbContext,
        UserManager<ApplicationUser> userManager,
        IConfiguration configuration,
        CancellationToken cancellationToken = default)
    {
        var email = configuration[EmailKey]?.Trim();
        var password = configuration[PasswordKey];
        if (string.IsNullOrWhiteSpace(email) && string.IsNullOrWhiteSpace(password))
            return;
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
            throw new InvalidOperationException(
                "Configure both DevelopmentBootstrap:PlatformAdmin:Email and Password to bootstrap the local administrator.");

        // Platform accounts have no tenant membership, so the normal user filter can hide them.
        var normalizedEmail = userManager.NormalizeEmail(email);
        if (await dbContext.Users.IgnoreQueryFilters()
                .AnyAsync(existing => existing.NormalizedEmail == normalizedEmail, cancellationToken))
            return;

        var result = await PlatformAdministratorCommand.CreateAsync(userManager, email, password);
        if (!result.Succeeded)
            throw new InvalidOperationException(
                "Failed to create the configured Development platform administrator: "
                + string.Join(", ", result.Errors.Select(error => error.Description)));
    }
}
