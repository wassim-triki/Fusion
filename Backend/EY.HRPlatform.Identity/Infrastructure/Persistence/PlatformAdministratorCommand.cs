using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Infrastructure.Persistence;

/// <summary>
/// How an installation gets its first platform administrator, or a new password for one (B-856): a command someone runs on
/// the server itself, with the password on its standard input. No address leads here, and the password is never an argument,
/// a setting or a log line.
/// <code>dotnet EY.HRPlatform.Identity.dll platform-admin someone@example.com</code>
/// </summary>
public static class PlatformAdministratorCommand
{
    public const string Name = "platform-admin";

    /// <summary>Answers what is wrong, or null once the administrator can sign in with the password.</summary>
    public static async Task<string?> RunAsync(
        AppIdentityDbContext dbContext, UserManager<ApplicationUser> userManager, string? email, string? password)
    {
        email = email?.Trim();
        if (string.IsNullOrEmpty(email) || string.IsNullOrEmpty(password))
            return "Give the administrator's email after the command, and the password on standard input.";

        // Platform accounts have no tenant membership, so the normal user filter can hide them.
        var normalizedEmail = userManager.NormalizeEmail(email);
        var user = await dbContext.Users.IgnoreQueryFilters().FirstOrDefaultAsync(existing => existing.NormalizedEmail == normalizedEmail);
        if (user is null)
            return Errors(await CreateAsync(userManager, email, password));

        // Never raises someone's account: a company's person keeps theirs, whatever the command is given.
        if (!await userManager.IsInRoleAsync(user, PlatformRole.PlatformAdmin))
            return $"{email} is a person's account in a company. Use another email.";

        var changed = await userManager.ResetPasswordAsync(user, await userManager.GeneratePasswordResetTokenAsync(user), password);
        if (!changed.Succeeded)
            return Errors(changed);

        // Whoever was signed in with the old password signs in again.
        var now = DateTime.UtcNow;
        foreach (var session in await dbContext.RefreshTokens.Where(token => token.UserId == user.Id && token.RevokedAt == null).ToListAsync())
            session.RevokedAt = now;
        await dbContext.SaveChangesAsync();
        return null;
    }

    /// <summary>A new account that runs the platform, or none at all.</summary>
    public static async Task<IdentityResult> CreateAsync(UserManager<ApplicationUser> userManager, string email, string password)
    {
        var user = new ApplicationUser
        {
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FirstName = "Platform",
            LastName = "Admin",
            IsActive = true
        };

        var created = await userManager.CreateAsync(user, password);
        if (!created.Succeeded)
            return created;

        var assigned = await userManager.AddToRoleAsync(user, PlatformRole.PlatformAdmin);
        if (!assigned.Succeeded)
            await userManager.DeleteAsync(user);
        return assigned;
    }

    private static string? Errors(IdentityResult result)
        => result.Succeeded ? null : string.Join(" ", result.Errors.Select(error => error.Description));
}
