using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Domain.Enums;
using EY.HRPlatform.CoreHR.Features.CompanyImport;
using EY.HRPlatform.CoreHR.Infrastructure.Imports;
using EY.HRPlatform.CoreHR.Infrastructure.Persistence;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;
using EY.HRPlatform.CoreHR.Tests.TestSupport;

namespace EY.HRPlatform.CoreHR.Tests.Features.CompanyImport;

/// <summary>
/// What Platform reads of a company's Core HR (B-559): today's headcount and its finished imports, newest first,
/// counting only the caller's company.
/// </summary>
public sealed class CompanyFactsTests
{
    private static readonly DateTime Start = new(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);

    private static async Task SeedAsync(CoreHRDbContext db, Guid tenantId, int people, bool imported)
    {
        for (var index = 0; index < people; index++)
        {
            var employee = Employee.Create(tenantId, "Person", $"{index}", $"p{index}.{tenantId:N}@example.com", Start, employeeNumber: TestEmployeeNumbers.Next());
            db.Add(employee);
            await db.SaveChangesAsync();
            db.Add(Employment.Start(tenantId, employee.Id, Start, null, WorkforceSourceType.Import));
        }

        // One import brought in, one still open: only the first counts.
        if (imported)
        {
            var actor = new ImportActor(Guid.NewGuid(), "Leila Ben Salem");
            var done = CompanyImportSession.Start(tenantId, "Atlas", actor);
            done.RequestBringIn("fingerprint", actor);
            done.CompleteBringIn("""{"people":3,"units":2}""", "{}");
            db.AddRange(done, CompanyImportSession.Start(tenantId, "Atlas", actor));
        }

        await db.SaveChangesAsync();
    }

    [Fact]
    public async Task Headcount_and_imports_are_the_callers_company_only()
    {
        var database = Guid.NewGuid().ToString();
        var tenantA = Guid.NewGuid();
        var tenantB = Guid.NewGuid();
        await using (var seedA = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantA), database))
            await SeedAsync(seedA, tenantA, 3, imported: true);
        await using (var seedB = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantB), database))
            await SeedAsync(seedB, tenantB, 5, imported: false);

        await using var dbA = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantA), database);
        var factsA = await new CompanyFactsService(dbA).GetAsync(DateTime.UtcNow, CancellationToken.None);
        Assert.Equal(3, factsA.Headcount);
        var import = Assert.Single(factsA.Imports);
        Assert.Equal(3, import.People);
        Assert.Equal(2, import.Units);
        Assert.Equal("Leila Ben Salem", import.BroughtInBy);

        await using var dbB = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantB), database);
        var factsB = await new CompanyFactsService(dbB).GetAsync(DateTime.UtcNow, CancellationToken.None);
        Assert.Equal(5, factsB.Headcount);
        Assert.Empty(factsB.Imports);
    }
}
