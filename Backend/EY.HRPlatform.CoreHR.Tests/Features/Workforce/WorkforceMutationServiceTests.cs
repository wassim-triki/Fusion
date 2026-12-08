using EY.HRPlatform.CoreHR.Tests.TestSupport;
using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Domain.Enums;
using EY.HRPlatform.CoreHR.Features.Workforce.Services;
using EY.HRPlatform.CoreHR.Infrastructure.Persistence;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.CoreHR.Tests.Features.Workforce;

public class WorkforceMutationServiceTests
{
    private static readonly Guid Tenant = Guid.NewGuid();
    private static readonly DateTime Hire = new(2024, 1, 15, 0, 0, 0, DateTimeKind.Utc);
    private const string Actor = "admin@ey-hr.com";

    private static (CoreHRDbContext Context, WorkforceMutationService Service) NewService()
    {
        var tenantContext = TestTenantContext.WithTenant(Tenant);
        var context = TestDbContextFactory.Create(tenantContext);
        var resolver = new WorkforceCanonicalResolver(context);
        return (context, new WorkforceMutationService(context, tenantContext, resolver));
    }

    private static OrgUnit SeedOrgUnit(string code = "ENG", bool active = true)
    {
        var org = OrgUnit.Create(Tenant, code, $"{code} Unit", "Department", parentId: null);
        if (!active)
            org.Deactivate();
        return org;
    }

    private static Employee SeedEmployee(string first)
        => Employee.Create(Tenant, first, "Doe", $"{first}@ey-hr.com", Hire, employeeNumber: TestEmployeeNumbers.Next());

    /// <summary>Seeds an employee with an active employment + active primary work assignment.</summary>
    private static async Task<(Employee Employee, Employment Employment, WorkAssignment Assignment)> SeedEmployedAsync(
        CoreHRDbContext context, string first, Guid orgUnitId, DateTime? from = null)
    {
        var effectiveFrom = from ?? Hire;
        var employee = SeedEmployee(first);
        var employment = Employment.Start(Tenant, employee.Id, effectiveFrom, null, WorkforceSourceType.Manual);
        var assignment = WorkAssignment.Create(
            Tenant, employment.Id, employee.Id, orgUnitId, TestCatalog.Job(Tenant, "Engineer"), TestCatalog.Place(Tenant, "HQ"),
            isPrimary: true, effectiveFrom, effectiveTo: null, WorkforceSourceType.Manual);
        context.AddRange(employee, employment, assignment);
        await context.SaveChangesAsync();
        return (employee, employment, assignment);
    }

    // --- UpdateEmployeeProfile -----------------------------------------------------------------

    [Fact]
    public async Task UpdateEmployeeProfile_UpdatesIdentityFields_AndWritesAudit()
    {
        var (context, service) = NewService();
        var employee = SeedEmployee("Ada");
        context.Add(employee);
        await context.SaveChangesAsync();

        var result = await service.UpdateEmployeeProfileAsync(
            employee.Id,
            new UpdateEmployeeProfileInput("Augusta", "Lovelace", "AUGUSTA@EY-HR.com", "Ada", "+1 555"),
            Actor, CancellationToken.None);
        await context.SaveChangesAsync();

        Assert.True(result.IsSuccess);
        var stored = await context.Employees.SingleAsync(e => e.Id == employee.Id);
        Assert.Equal("Augusta", stored.FirstName);
        Assert.Equal("augusta@ey-hr.com", stored.Email);
        Assert.Equal("Ada", stored.PreferredName);

        var audit = await context.WorkforceAuditEntries.SingleAsync();
        Assert.Equal(WorkforceAuditAction.EmployeeProfileUpdated, audit.Action);
        Assert.Equal("Employee", audit.EntityType);
        Assert.Equal(Actor, audit.Actor);
    }

    // --- StartEmployment -----------------------------------------------------------------------

    [Fact]
    public async Task StartEmployment_CreatesActiveEmployment_AndWritesAudit()
    {
        var (context, service) = NewService();
        var employee = SeedEmployee("Linus");
        context.Add(employee);
        await context.SaveChangesAsync();

        var result = await service.StartEmploymentAsync(
            employee.Id, new StartEmploymentInput(Hire, null), Actor, CancellationToken.None);
        await context.SaveChangesAsync();

        Assert.True(result.IsSuccess);
        Assert.Equal(EmploymentStatus.Active, result.Value.Status);
        Assert.Null(result.Value.EffectiveTo);

        var audit = await context.WorkforceAuditEntries.SingleAsync();
        Assert.Equal(WorkforceAuditAction.EmploymentStarted, audit.Action);
        Assert.Equal(Hire, audit.EffectiveDate);
    }

    // --- EndEmployment -------------------------------------------------------------------------

    [Fact]
    public async Task TerminateEmployee_EndsEmploymentAssignmentAndSubjectSideManagerLink_WithoutClosingManagerSideLinks()
    {
        var (context, service) = NewService();
        var org = SeedOrgUnit();
        context.Add(org);
        await context.SaveChangesAsync();

        var (manager, _, managerAssignment) = await SeedEmployedAsync(context, "Manager", org.Id);
        var (employee, employment, assignment) = await SeedEmployedAsync(context, "Employee", org.Id);
        var (report, _, reportAssignment) = await SeedEmployedAsync(context, "Report", org.Id);

        var employeeManagerRelationship = ManagerRelationship.Create(
            Tenant,
            employee.Id,
            manager.Id,
            assignment.Id,
            managerAssignment.Id,
            ReportingRelationshipType.PrimaryManager,
            Hire.AddMonths(1),
            WorkforceSourceType.Manual);
        var reportRelationship = ManagerRelationship.Create(
            Tenant,
            report.Id,
            employee.Id,
            reportAssignment.Id,
            assignment.Id,
            ReportingRelationshipType.PrimaryManager,
            Hire.AddMonths(2),
            WorkforceSourceType.Manual);
        reportRelationship.End(Hire.AddMonths(5));
        context.ManagerRelationships.AddRange(employeeManagerRelationship, reportRelationship);
        await context.SaveChangesAsync();

        var terminationDate = Hire.AddMonths(6);
        var result = await service.TerminateEmployeeAsync(
            employee.Id,
            new TerminateEmployeeInput(terminationDate, "Voluntary termination"),
            Actor,
            CancellationToken.None);
        await context.SaveChangesAsync();

        Assert.True(result.IsSuccess);

        var storedEmployment = await context.Employments.SingleAsync(e => e.Id == employment.Id);
        var storedAssignment = await context.WorkAssignments.SingleAsync(w => w.Id == assignment.Id);
        var storedEmployeeRelationship = await context.ManagerRelationships.SingleAsync(m => m.Id == employeeManagerRelationship.Id);
        var storedReportRelationship = await context.ManagerRelationships.SingleAsync(m => m.Id == reportRelationship.Id);
        var audit = await context.WorkforceAuditEntries.SingleAsync();

        Assert.Equal(terminationDate, storedEmployment.EffectiveTo);
        Assert.Equal(EmploymentStatus.Ended, storedEmployment.Status);
        Assert.Equal(terminationDate, storedAssignment.EffectiveTo);
        Assert.Equal(terminationDate, storedEmployeeRelationship.EffectiveTo);
        Assert.Equal(Hire.AddMonths(5), storedReportRelationship.EffectiveTo);
        Assert.Equal(WorkforceAuditAction.EmploymentEnded, audit.Action);
        Assert.Contains("Voluntary termination", audit.ChangeDetails, StringComparison.Ordinal);
    }

    // --- ChangeWorkAssignment ------------------------------------------------------------------

    [Fact]
    public async Task ChangeWorkAssignment_ClosesCurrentAndSucceeds()
    {
        var (context, service) = NewService();
        var org = SeedOrgUnit();
        var newOrg = SeedOrgUnit("OPS");
        context.AddRange(org, newOrg);
        await context.SaveChangesAsync();
        var (employee, _, original) = await SeedEmployedAsync(context, "Tim", org.Id);
        var changeDate = Hire.AddMonths(6);

        var result = await service.ChangeWorkAssignmentAsync(
            employee.Id, new ChangeWorkAssignmentInput(newOrg.Id, context.JobId(Tenant, "Lead Engineer"), context.PlaceId(Tenant, "Remote"), changeDate),
            Actor, CancellationToken.None);
        await context.SaveChangesAsync();

        Assert.True(result.IsSuccess);
        var closed = await context.WorkAssignments.SingleAsync(w => w.Id == original.Id);
        Assert.Equal(changeDate, closed.EffectiveTo);
        Assert.Equal(changeDate, result.Value.EffectiveFrom);
        Assert.Equal(newOrg.Id, result.Value.OrgUnitId);

        var audit = await context.WorkforceAuditEntries
            .SingleAsync(a => a.Action == WorkforceAuditAction.WorkAssignmentChanged);
        Assert.Equal(changeDate, audit.EffectiveDate);
    }

    // --- ChangeManager -------------------------------------------------------------------------

    [Fact]
    public async Task ChangeManager_ClosesCurrentAndReassigns()
    {
        var (context, service) = NewService();
        var org = SeedOrgUnit();
        context.Add(org);
        await context.SaveChangesAsync();
        var (firstMgr, _, _) = await SeedEmployedAsync(context, "Alan", org.Id);
        var (secondMgr, _, _) = await SeedEmployedAsync(context, "Barbara", org.Id);
        var (report, _, _) = await SeedEmployedAsync(context, "Clara", org.Id);

        await service.ChangeManagerAsync(report.Id, new ChangeManagerInput(firstMgr.Id, Hire.AddMonths(1)), Actor, CancellationToken.None);
        await context.SaveChangesAsync();

        var changeDate = Hire.AddMonths(3);
        var result = await service.ChangeManagerAsync(report.Id, new ChangeManagerInput(secondMgr.Id, changeDate), Actor, CancellationToken.None);
        await context.SaveChangesAsync();

        Assert.True(result.IsSuccess);
        var relationships = await context.ManagerRelationships
            .Where(m => m.SubjectEmployeeId == report.Id)
            .OrderBy(m => m.EffectiveFrom)
            .ToListAsync();
        Assert.Equal(2, relationships.Count);
        Assert.Equal(changeDate, relationships[0].EffectiveTo);
        Assert.Null(relationships[1].EffectiveTo);
        Assert.Equal(secondMgr.Id, relationships[1].ManagerEmployeeId);
    }
}
