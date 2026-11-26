using EY.HRPlatform.CoreHR.Features.CompanyImport;
using EY.HRPlatform.CoreHR.Infrastructure.Imports;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.CoreHR.Tests.Features.CompanyImport;

/// <summary>B-557: a local company's imports moved back for Platform's timeline, the caller's company only.</summary>
public sealed class DevImportHistoryTests
{
    private static CompanyImportSession BroughtIn(Guid tenantId)
    {
        var actor = new ImportActor(Guid.NewGuid(), "Leila Ben Salem");
        var session = CompanyImportSession.Start(tenantId, "Atlas", actor);
        session.RequestBringIn("fingerprint", actor);
        session.CompleteBringIn("""{"people":3,"units":2}""", "{}");
        return session;
    }

    [Fact]
    public async Task The_first_import_moves_back_and_the_others_keep_their_distance_in_the_callers_company_only()
    {
        var database = Guid.NewGuid().ToString();
        var tenantA = Guid.NewGuid();
        var tenantB = Guid.NewGuid();
        await using (var seedA = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantA), database))
        {
            seedA.AddRange(BroughtIn(tenantA), BroughtIn(tenantA));
            await seedA.SaveChangesAsync();
        }
        await using (var seedB = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantB), database))
        {
            seedB.Add(BroughtIn(tenantB));
            await seedB.SaveChangesAsync();
        }

        await using (var dbA = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantA), database))
        {
            var before = await dbA.CompanyImportSessions.Select(session => session.BroughtInAt!.Value).ToListAsync();
            var gap = before.Max() - before.Min();
            Assert.True(await DevImportHistory.MoveBackAsync(dbA, DateTime.UtcNow.AddDays(-40), CancellationToken.None));

            var after = await dbA.CompanyImportSessions.AsNoTracking().Select(session => session.BroughtInAt!.Value).ToListAsync();
            Assert.InRange((DateTime.UtcNow - after.Min()).TotalDays, 39.9, 40.1);
            Assert.Equal(gap, after.Max() - after.Min());
        }

        await using var dbB = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantB), database);
        var untouched = await dbB.CompanyImportSessions.AsNoTracking().SingleAsync();
        Assert.True(DateTime.UtcNow - untouched.BroughtInAt!.Value < TimeSpan.FromDays(1));

        await using var empty = TestDbContextFactory.Create(TestTenantContext.WithTenant(Guid.NewGuid()), database);
        Assert.False(await DevImportHistory.MoveBackAsync(empty, DateTime.UtcNow.AddDays(-40), CancellationToken.None));
    }
}
