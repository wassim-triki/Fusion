using System.Diagnostics;
using System.Net;
using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Features.PlatformCompanies;

/// <summary>One of Fusion's services, asked a moment ago.</summary>
public sealed record FusionServiceDto(string Name, bool Running, int Milliseconds);

/// <summary>The last company invitation Fusion handed to the mail server, and whether it was taken.</summary>
public sealed record FusionEmailDto(DateTime At, bool Sent);

public sealed record FusionHealthDto(IReadOnlyList<FusionServiceDto> Services, FusionEmailDto? LastEmail);

public interface IPlatformHealthReader
{
    Task<FusionHealthDto> GetAsync(CancellationToken cancellationToken);
}

/// <summary>
/// Whether Fusion's own services answer, asked through the gateway as a customer's request would be (B-877).
/// </summary>
public sealed class PlatformHealthReader(HttpClient gateway, AppIdentityDbContext dbContext) : IPlatformHealthReader
{
    /// <summary>A service that takes longer than this isn't running, as far as the people using it can tell.</summary>
    public static readonly TimeSpan Patience = TimeSpan.FromSeconds(4);

    public async Task<FusionHealthDto> GetAsync(CancellationToken cancellationToken)
    {
        // Sign-in is Identity itself: its own work is reading its database.
        var clock = Stopwatch.StartNew();
        var lastEmail = await dbContext.InvitationDeliveryAttempts.AsNoTracking().IgnoreQueryFilters()
            .OrderByDescending(attempt => attempt.AttemptedAt)
            .Select(attempt => new FusionEmailDto(attempt.AttemptedAt, attempt.Outcome == InvitationDeliveryOutcome.Sent))
            .FirstOrDefaultAsync(cancellationToken);
        var signIn = new FusionServiceDto("SignIn", true, (int)clock.ElapsedMilliseconds);
        var learningInUse = await dbContext.TenantModuleEntitlements.AsNoTracking().IgnoreQueryFilters()
            .AnyAsync(entitlement => entitlement.Module == TenantModule.Learning, cancellationToken);

        var asked = new List<Task<FusionServiceDto>>
        {
            AskAsync("CoreHR", "api/corehr/health/ready", status => status == HttpStatusCode.OK, cancellationToken),
            AskAsync("Performance", "api/performance/health/ready", status => status == HttpStatusCode.OK, cancellationToken),
        };
        // Learning has no public readiness route: any answer of its own means it runs. Asked only once a company has it.
        if (learningInUse)
            asked.Add(AskAsync("Learning", "api/training/health", Answered, cancellationToken));
        // Ask Fusion refuses a caller who isn't signed in, which it can only do while running.
        asked.Add(AskAsync("Assistant", "api/assistant/health", Answered, cancellationToken));

        return new FusionHealthDto([signIn, .. await Task.WhenAll(asked)], lastEmail);
    }

    private static bool Answered(HttpStatusCode status) => (int)status < 500;

    private async Task<FusionServiceDto> AskAsync(
        string name, string path, Func<HttpStatusCode, bool> running, CancellationToken cancellationToken)
    {
        var clock = Stopwatch.StartNew();
        try
        {
            using var response = await gateway.GetAsync(path, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
            return new(name, running(response.StatusCode), (int)clock.ElapsedMilliseconds);
        }
        catch (Exception exception) when (
            exception is HttpRequestException or InvalidOperationException
            || exception is OperationCanceledException && !cancellationToken.IsCancellationRequested)
        {
            return new(name, false, (int)clock.ElapsedMilliseconds);
        }
    }
}
