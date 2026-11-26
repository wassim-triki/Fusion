using System.Security.Claims;
using EY.HRPlatform.CoreHR.Features.Security;
using EY.HRPlatform.CoreHR.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.CoreHR.Features.CompanyImport;

/// <summary>
/// Gives a local company's imports a past (B-557), so Platform shows people brought in weeks ago: Development only,
/// the signed-in company's own imports, for whoever may import. Every finished import moves by the same amount so the
/// first was brought in this many days ago.
/// <c>PUT /api/corehr/dev-history/imports</c> with <c>{ "firstBroughtInDaysAgo": 40 }</c>
/// </summary>
public static class DevImportHistory
{
    public sealed record Body(int FirstBroughtInDaysAgo);

    public static void Map(WebApplication app)
        => app.MapPut("/api/corehr/dev-history/imports",
                async (Body body, ClaimsPrincipal user, ICoreAccessPolicyService access, CoreHRDbContext db, CancellationToken cancellationToken) =>
                {
                    if (!access.CanImportEmployees(user)) return Results.Forbid();
                    return await MoveBackAsync(db, DateTime.UtcNow.AddDays(-body.FirstBroughtInDaysAgo), cancellationToken)
                        ? Results.NoContent() : Results.NotFound();
                })
            .RequireAuthorization();

    /// <summary>The tenant is the caller's, through the query filters.</summary>
    public static async Task<bool> MoveBackAsync(CoreHRDbContext db, DateTime firstBroughtInAt, CancellationToken cancellationToken)
    {
        var sessions = await db.CompanyImportSessions
            .Where(session => session.Status == CompanyImportStatus.BroughtIn && session.BroughtInAt != null)
            .ToListAsync(cancellationToken);
        if (sessions.Count == 0) return false;

        var by = firstBroughtInAt - sessions.Min(session => session.BroughtInAt!.Value);
        foreach (var session in sessions)
        foreach (var property in db.Entry(session).Properties)
        {
            if (property.CurrentValue is DateTime at)
                property.CurrentValue = DateTime.SpecifyKind(at + by, DateTimeKind.Utc);
        }

        await db.SaveChangesAsync(cancellationToken);
        return true;
    }
}
