using EY.HRPlatform.CoreHR.Tests.TestSupport;
using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Exceptions;
using EY.HRPlatform.CoreHR.Features.Organization;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.CoreHR.Tests.Features.Organization;

public sealed class OrganizationServiceTests
{
    [Fact]
    public async Task Scheduled_operations_on_the_same_date_remain_individually_cancellable()
    {
        var tenantId = Guid.NewGuid();
        await using var db = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantId));
        var service = new OrganizationService(db, TestTenantContext.WithTenant(tenantId));
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var future = today.AddDays(7);
        var root = await service.CreateRootAsync(new CreateOrganizationRootRequest("ORG", "Fusion", today), default);
        var unit = await service.CreateUnitAsync(new CreateOrganizationUnitRequest("TECH", "Technology", OrganizationalUnitTypeCatalog.DepartmentId, root.Id, today), default);

        await service.ChangeAsync(unit.Id, unit.Version, new ChangeOrganizationUnitRequest("Engineering", null, future), default);
        var changed = await service.GetUnitAsync(unit.Id, today, default);
        await service.MoveAsync(unit.Id, changed.Version, new MoveOrganizationUnitRequest(root.Id, future), default);
        var upcoming = await service.GetUpcomingChangesAsync(default);

        Assert.Equal(2, upcoming.Count(change => change.OrgUnitId == unit.Id));
        var rename = upcoming.Single(change => change.OrgUnitId == unit.Id && change.Kind == OrganizationChangeKind.Change);
        Assert.Equal((await db.OrganizationChanges.SingleAsync(change => change.Id == rename.Id)).CreatedAt, rename.CreatedAt);
        var latest = await service.GetUnitAsync(unit.Id, today, default);
        await service.CancelChangeAsync(rename.Id, latest.Version, default);

        var remaining = await service.GetUpcomingChangesAsync(default);
        Assert.DoesNotContain(remaining, change => change.Id == rename.Id);
        Assert.Contains(remaining, change => change.OrgUnitId == unit.Id && change.Kind == OrganizationChangeKind.Move);
    }

    [Fact]
    public async Task Structural_changes_preserve_existing_work_assignment_org_unit_identity()
    {
        var tenantId = Guid.NewGuid();
        await using var db = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantId));
        var service = new OrganizationService(db, TestTenantContext.WithTenant(tenantId));
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var root = await service.CreateRootAsync(new CreateOrganizationRootRequest("ORG", "Fusion", today), default);
        var unit = await service.CreateUnitAsync(new CreateOrganizationUnitRequest("TECH", "Technology", OrganizationalUnitTypeCatalog.DepartmentId, root.Id, today), default);
        var assignment = WorkAssignment.Create(tenantId, Guid.NewGuid(), Guid.NewGuid(), unit.Id, TestCatalog.Job(tenantId, "Engineer"), TestCatalog.Place(tenantId, null), true,
            DateTime.UtcNow, null, EY.HRPlatform.CoreHR.Domain.Enums.WorkforceSourceType.Manual);
        db.WorkAssignments.Add(assignment);
        await db.SaveChangesAsync();

        await service.ChangeAsync(unit.Id, unit.Version,
            new ChangeOrganizationUnitRequest("Engineering", null, today, "Rename"), default);

        Assert.Equal(unit.Id, (await db.WorkAssignments.SingleAsync()).OrgUnitId);
    }

    [Fact]
    public async Task Names_are_repeatable_but_business_codes_are_not()
    {
        var tenantId = Guid.NewGuid();
        await using var db = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantId));
        var service = new OrganizationService(db, TestTenantContext.WithTenant(tenantId));
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var root = await service.CreateRootAsync(new CreateOrganizationRootRequest("ORG", "Fusion", today), default);

        var first = await service.CreateUnitAsync(new CreateOrganizationUnitRequest("OPS-A", "Operations", OrganizationalUnitTypeCatalog.DepartmentId, root.Id, today), default);
        var second = await service.CreateUnitAsync(new CreateOrganizationUnitRequest("OPS-B", "Operations", OrganizationalUnitTypeCatalog.DepartmentId, root.Id, today), default);

        Assert.NotEqual(first.Id, second.Id);
        await Assert.ThrowsAsync<DuplicateEntityException>(() => service.CreateUnitAsync(
            new CreateOrganizationUnitRequest("OPS-A", "Other", OrganizationalUnitTypeCatalog.DepartmentId, root.Id, today), default));
    }

}
