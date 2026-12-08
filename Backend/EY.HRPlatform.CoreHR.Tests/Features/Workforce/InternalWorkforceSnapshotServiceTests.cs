using EY.HRPlatform.CoreHR.Tests.TestSupport;
using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Domain.Enums;
using EY.HRPlatform.CoreHR.Features.Workforce.Services;
using EY.HRPlatform.CoreHR.Controllers;
using EY.HRPlatform.CoreHR.Features.Workforce.Dtos;
using EY.HRPlatform.CoreHR.Infrastructure.Persistence;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Security;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace EY.HRPlatform.CoreHR.Tests.Features.Workforce;

public sealed class InternalWorkforceSnapshotServiceTests
{
    [Fact]
    public async Task ResolveEmployeesAsync_ResolvesJobOrgAndManagerFromCanonicalFactsAsOfDate()
    {
        var tenantId = Guid.NewGuid();
        await using var db = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantId));
        var start = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        var changeDate = new DateTime(2026, 7, 1, 0, 0, 0, DateTimeKind.Utc);
        var asOf = changeDate.AddDays(-1);

        var engineering = OrgUnit.Create(tenantId, "ENG", "Engineering", "Department", null);
        var operations = OrgUnit.Create(tenantId, "OPS", "Operations", "Department", null);
        var managerA = Employee.Create(tenantId, "Maya", "Lead", "maya@example.com", start, employeeNumber: TestEmployeeNumbers.Next());
        var managerB = Employee.Create(tenantId, "Omar", "Director", "omar@example.com", start, employeeNumber: TestEmployeeNumbers.Next());
        var employee = Employee.Create(tenantId, "Alice", "Adams", "alice@example.com", start, employeeNumber: TestEmployeeNumbers.Next());
        db.AddRange(engineering, operations, managerA, managerB, employee);
        await db.SaveChangesAsync();

        var managerAEmployment = Employment.Start(tenantId, managerA.Id, start, null, WorkforceSourceType.Manual);
        var managerBEmployment = Employment.Start(tenantId, managerB.Id, start, null, WorkforceSourceType.Manual);
        var employeeEmployment = Employment.Start(tenantId, employee.Id, start, null, WorkforceSourceType.Manual);
        db.AddRange(managerAEmployment, managerBEmployment, employeeEmployment);
        await db.SaveChangesAsync();

        var managerAAssignment = WorkAssignment.Create(tenantId, managerAEmployment.Id, managerA.Id, engineering.Id, TestCatalog.Job(tenantId, "Manager"), TestCatalog.Place(tenantId, null), true, start, null, WorkforceSourceType.Manual);
        var managerBAssignment = WorkAssignment.Create(tenantId, managerBEmployment.Id, managerB.Id, operations.Id, TestCatalog.Job(tenantId, "Director"), TestCatalog.Place(tenantId, null), true, start, null, WorkforceSourceType.Manual);
        var employeeOriginalAssignment = WorkAssignment.Create(tenantId, employeeEmployment.Id, employee.Id, engineering.Id, TestCatalog.Job(tenantId, "Engineer"), TestCatalog.Place(tenantId, null), true, start, changeDate, WorkforceSourceType.Manual);
        var employeeFutureAssignment = WorkAssignment.Create(tenantId, employeeEmployment.Id, employee.Id, operations.Id, TestCatalog.Job(tenantId, "Senior Engineer"), TestCatalog.Place(tenantId, null), true, changeDate, null, WorkforceSourceType.Manual);
        db.AddRange(managerAAssignment, managerBAssignment, employeeOriginalAssignment, employeeFutureAssignment);
        await db.SaveChangesAsync();

        var originalManager = ManagerRelationship.Create(
            tenantId,
            employee.Id,
            managerA.Id,
            employeeOriginalAssignment.Id,
            managerAAssignment.Id,
            ReportingRelationshipType.PrimaryManager,
            start,
            WorkforceSourceType.Manual,
            effectiveTo: changeDate);
        var futureManager = ManagerRelationship.Create(
            tenantId,
            employee.Id,
            managerB.Id,
            employeeFutureAssignment.Id,
            managerBAssignment.Id,
            ReportingRelationshipType.PrimaryManager,
            changeDate,
            WorkforceSourceType.Manual);
        db.AddRange(originalManager, futureManager);
        await db.SaveChangesAsync();

        var snapshots = await new InternalWorkforceSnapshotService(db)
            .ResolveEmployeesAsync(asOf, [employee.Id], CancellationToken.None);

        var snapshot = Assert.Single(snapshots);
        Assert.True(snapshot.IsActive);
        Assert.Equal("Engineer", snapshot.JobTitle);
        Assert.Equal(engineering.Id, snapshot.OrgUnit!.OrgUnitId);
        Assert.Equal("Engineering", snapshot.OrgUnit.Name);
        Assert.Equal(managerA.Id, snapshot.Manager!.EmployeeId);
        Assert.Equal("Maya Lead", snapshot.Manager.DisplayName);
    }

    private static readonly DateTime Start = new(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
    private static readonly DateTime AsOf = new(2026, 6, 1, 0, 0, 0, DateTimeKind.Utc);

    private sealed record Hired(Employee Employee, WorkAssignment Assignment);

    /// <summary>One employee with a primary assignment from <see cref="Start"/>, optionally ended, optionally reporting to a manager.</summary>
    private static async Task<Hired> HireAsync(CoreHRDbContext db, Guid tenantId, OrgUnit unit, string first, string last,
        Hired? manager = null, DateTime? endedAt = null, DateTime? managerUntil = null)
    {
        var employee = Employee.Create(tenantId, first, last, $"{first.ToLowerInvariant()}.{last.ToLowerInvariant()}@example.com", Start,
            employeeNumber: TestEmployeeNumbers.Next());
        db.Add(employee);
        await db.SaveChangesAsync();
        var employment = Employment.Start(tenantId, employee.Id, Start, null, WorkforceSourceType.Manual);
        db.Add(employment);
        await db.SaveChangesAsync();
        var assignment = WorkAssignment.Create(tenantId, employment.Id, employee.Id, unit.Id, TestCatalog.Job(tenantId, "Engineer"), TestCatalog.Place(tenantId, null), true, Start, null, WorkforceSourceType.Manual);
        db.Add(assignment);
        await db.SaveChangesAsync();
        if (endedAt is DateTime end)
        {
            employment.End(end);
            await db.SaveChangesAsync();
        }
        if (manager is not null)
        {
            db.Add(ManagerRelationship.Create(tenantId, employee.Id, manager.Employee.Id, assignment.Id, manager.Assignment.Id,
                ReportingRelationshipType.PrimaryManager, Start, WorkforceSourceType.Manual, effectiveTo: managerUntil));
            await db.SaveChangesAsync();
        }
        return new Hired(employee, assignment);
    }

    private static async Task<OrgUnit> UnitAsync(CoreHRDbContext db, Guid tenantId)
    {
        var unit = OrgUnit.Create(tenantId, "ENG", "Engineering", "Department", null);
        db.Add(unit);
        await db.SaveChangesAsync();
        return unit;
    }

    [Fact]
    public async Task GetDirectReportsAsync_DoesNotCrossTenants()
    {
        var databaseName = Guid.NewGuid().ToString();
        var tenantA = Guid.NewGuid();
        var tenantB = Guid.NewGuid();
        Guid managerInB;
        await using (var dbB = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantB), databaseName))
        {
            var unit = await UnitAsync(dbB, tenantB);
            var manager = await HireAsync(dbB, tenantB, unit, "Bella", "Boss");
            await HireAsync(dbB, tenantB, unit, "Bob", "Report", manager);
            managerInB = manager.Employee.Id;
        }

        await using var dbA = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantA), databaseName);
        Assert.Empty(await new InternalWorkforceSnapshotService(dbA).GetDirectReportsAsync(AsOf, [managerInB], CancellationToken.None));
        Assert.Empty(await new InternalWorkforceSnapshotService(dbA).SearchActiveAsync(AsOf, "bella", 20, CancellationToken.None));
    }

    [Fact]
    public async Task NewSnapshotEndpoints_RejectUnsignedCalls()
    {
        await using var db = TestDbContextFactory.Create(TestTenantContext.WithTenant(Guid.NewGuid()));
        var controller = new InternalWorkforceSnapshotsController(new RejectingAuthorizer(), new InternalWorkforceSnapshotService(db))
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() },
        };

        var reports = await controller.GetDirectReports(new InternalWorkforceDirectReportsRequest(AsOf, [Guid.NewGuid()]), CancellationToken.None);
        var search = await controller.Search(new InternalWorkforceSearchRequest(AsOf, "Rim"), CancellationToken.None);

        Assert.IsType<UnauthorizedResult>(reports.Result);
        Assert.IsType<UnauthorizedResult>(search.Result);
    }

    private sealed class RejectingAuthorizer : IInternalServiceRequestAuthorizer
    {
        public Task<bool> AuthorizeAsync(HttpRequest request, CancellationToken cancellationToken = default) => Task.FromResult(false);
    }
}
