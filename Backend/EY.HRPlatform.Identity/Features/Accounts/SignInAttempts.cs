using System.Threading.RateLimiting;

namespace EY.HRPlatform.Identity.Features.Accounts;

/// <summary>
/// The limit on wrong passwords at sign-in (B-841). Only refused sign-ins count, so any number of people can sign in from
/// one address. An account is counted per client address: someone guessing blocks themselves, never the account's owner.
/// </summary>
public sealed class SignInAttempts : IDisposable
{
    private readonly PartitionedRateLimiter<(string Address, string Email)> _perAccount;
    private readonly PartitionedRateLimiter<(string Address, string Email)> _perAddress;

    public SignInAttempts(IConfiguration configuration)
    {
        var window = TimeSpan.FromMinutes(configuration.GetValue("SignIn:WrongPasswordMinutes", 5));
        _perAccount = Limiter(key => key, configuration.GetValue("SignIn:WrongPasswordsPerAccount", 10), window);
        _perAddress = Limiter(key => key.Address, configuration.GetValue("SignIn:WrongPasswordsPerAddress", 50), window);
    }

    /// <summary>Taking no permit only asks whether any is left. The address first: past its limit, no more accounts are tracked.</summary>
    public bool Blocked(string address, string email)
    {
        using var ofAddress = _perAddress.AttemptAcquire((address, email), 0);
        if (!ofAddress.IsAcquired) return true;
        using var ofAccount = _perAccount.AttemptAcquire((address, email), 0);
        return !ofAccount.IsAcquired;
    }

    public void Refused(string address, string email)
    {
        _perAddress.AttemptAcquire((address, email)).Dispose();
        _perAccount.AttemptAcquire((address, email)).Dispose();
    }

    public void Dispose()
    {
        _perAccount.Dispose();
        _perAddress.Dispose();
    }

    private static PartitionedRateLimiter<(string Address, string Email)> Limiter<TKey>(
        Func<(string Address, string Email), TKey> keyOf, int permits, TimeSpan window) where TKey : notnull
        => PartitionedRateLimiter.Create<(string Address, string Email), TKey>(key => RateLimitPartition.GetFixedWindowLimiter(
            keyOf(key), _ => new FixedWindowRateLimiterOptions { PermitLimit = permits, Window = window, QueueLimit = 0 }));
}
