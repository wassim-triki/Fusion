using EY.HRPlatform.CoreHR.Tests.TestSupport;
using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Domain.Enums;
using EY.HRPlatform.CoreHR.Features.Workforce.Services;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;

namespace EY.HRPlatform.CoreHR.Tests.Features.Workforce;

public sealed class ApplicabilityOptionsServiceTests
{
    [Fact]
    public async Task GetAsync_ReturnsActiveOrgUnitsForTenant()
    {
        var tenantId = Guid.NewGuid();
        await using var db = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantId));

        var active = OrgUnit.Create(tenantId, "ENG", "Engineering", "Department", null);
        var archived = OrgUnit.Create(tenantId, "ARC", "Archived Dept", "Department", null);
        archived.Deactivate();
        db.AddRange(active, archived);
        await db.SaveChangesAsync();

        var svc = new ApplicabilityOptionsService(db);
        var result = await svc.GetAsync(CancellationToken.None);

        Assert.Single(result.OrgUnits);
        Assert.Equal(active.Id, result.OrgUnits[0].Id);
        Assert.Equal("Engineering", result.OrgUnits[0].Name);
        Assert.Equal("ENG", result.OrgUnits[0].Code);
    }

    [Fact]
    public async Task GetAsync_OrgUnitsTenantIsolated()
    {
        var dbName = Guid.NewGuid().ToString();
        var tenantA = Guid.NewGuid();
        var tenantB = Guid.NewGuid();

        // seed both tenants without the filter so both rows land in the same in-memory db
        await using var seedDb = TestDbContextFactory.CreateWithoutTenant(dbName);
        var orgA = OrgUnit.Create(tenantA, "A1", "Tenant A Org", "Department", null);
        var orgB = OrgUnit.Create(tenantB, "B1", "Tenant B Org", "Department", null);
        seedDb.AddRange(orgA, orgB);
        await seedDb.SaveChangesAsync();

        await using var db = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantA), dbName);
        var svc = new ApplicabilityOptionsService(db);
        var result = await svc.GetAsync(CancellationToken.None);

        Assert.Single(result.OrgUnits);
        Assert.Equal(orgA.Id, result.OrgUnits[0].Id);
        Assert.DoesNotContain(result.OrgUnits, u => u.Id == orgB.Id);
    }
}
