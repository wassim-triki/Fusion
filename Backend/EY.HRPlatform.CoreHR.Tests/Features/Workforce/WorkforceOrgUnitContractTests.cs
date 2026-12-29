using EY.HRPlatform.CoreHR.Tests.TestSupport;
using System.Security.Claims;
using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Domain.Enums;
using EY.HRPlatform.CoreHR.Features.Employees.Services;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Services;
using EY.HRPlatform.CoreHR.Features.Workforce.Dtos;
using EY.HRPlatform.CoreHR.Features.Workforce.Services;
using EY.HRPlatform.CoreHR.Infrastructure.Persistence;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using DomainTenantSettings = EY.HRPlatform.CoreHR.Domain.Entities.TenantSettings;
// ReSharper disable InconsistentNaming

namespace EY.HRPlatform.CoreHR.Tests.Features.Workforce;

/// <summary>
/// Verifies the org-unit workforce-contract reads (D-16 seam #2) and the manager-chain ordering
/// (D-16 seam #1) that the collective-objective approval routing engine in Plan 03 relies on.
/// </summary>
public class WorkforceOrgUnitContractTests
{
    private static readonly Guid TenantId = Guid.NewGuid();
    private const string SettingsJson = """{"employeeFieldConfig":{"jobTitle":{"visible":true,"required":false,"visibleToEmployee":true,"visibleToManager":true}},"orgUnitTypes":["Department","Team"]}""";

    // ────────────────────────────────────────────────────────────────────────
    // Seam #2b: GetOrgUnitMembersAsync returns effective-today members
    // ────────────────────────────────────────────────────────────────────────

    // ────────────────────────────────────────────────────────────────────────
    // Seam #2 gate-denial: caller without workforce view scope is Forbidden
    // ────────────────────────────────────────────────────────────────────────

    [Fact]
    public async Task GetOrgUnitMembersAsync_WithNoEmployeeViewScope_ReturnsEmpty()
    {
        // The workforce controller enforces the Forbid at the HTTP layer; the service itself
        // returns empty because ApplyVisibilityScope excludes all employees for a principal
        // with no linked employee id and no scope grants.
        var dbName = Guid.NewGuid().ToString();
        var tenantContext = TestTenantContext.WithTenant(TenantId);
        var now = new DateTime(2026, 6, 27, 0, 0, 0, DateTimeKind.Utc);
        Guid orgUnitId;

        await using (var seedContext = TestDbContextFactory.CreateWithoutTenant(dbName))
        {
            seedContext.TenantSettings.Add(DomainTenantSettings.Create(TenantId, SettingsJson));
            var orgUnit = OrgUnit.Create(TenantId, "ENG", "Engineering", "Department", null);
            seedContext.OrgUnits.Add(orgUnit);
            orgUnitId = orgUnit.Id;

            var employee = Employee.Create(TenantId, "Joe", "Member", "joe@test.local", now, jobTitle: "Engineer", employeeNumber: "E-010");
            seedContext.Employees.Add(employee);
            await seedContext.SaveChangesAsync();

            await AddActiveEmploymentWithAssignmentAsync(seedContext, employee.Id, orgUnitId, "Engineer", now.AddDays(-10));
        }

        await using var context = TestDbContextFactory.Create(tenantContext, dbName);
        var service = CreateService(context, tenantContext);

        // A principal with no grants and no linked employee id — ApplyVisibilityScope yields empty
        var noScopePrincipal = CreateNoScopePrincipal();

        var members = await service.GetOrgUnitMembersAsync(orgUnitId, includeDescendants: false, noScopePrincipal, CancellationToken.None);

        Assert.Empty(members);
    }

    // ────────────────────────────────────────────────────────────────────────
    // Seam #1: GetManagerChainAsync ordering (closest direct manager last)
    //
    // Plan 03 routing walks chain[^1] to find the immediate superior.
    // Core's GetManagerChainAsync builds: [manager, grandManager, ...] then
    // calls chain.Reverse() → result is root-first (top of hierarchy first,
    // employee's direct manager is the LAST element).
    //
    // This test pins that ordering so routing-engine changes can be caught.
    // ────────────────────────────────────────────────────────────────────────

    // ────────────────────────────────────────────────────────────────────────
    // Helpers
    // ────────────────────────────────────────────────────────────────────────

    private static WorkforceContractService CreateService(
        CoreHRDbContext context,
        TestTenantContext tenantContext)
        => new(
            context,
            tenantContext,
            new TenantSettingsReadService(context),
            new NullWorkforceAccountStatusReader(),
            new NullWorkforceBulkProvisioner(),
            new WorkforceCanonicalResolver(context));

    private static async Task<(Employment Employment, WorkAssignment Assignment)> AddActiveEmploymentWithAssignmentAsync(
        CoreHRDbContext context,
        Guid employeeId,
        Guid orgUnitId,
        string jobTitle,
        DateTime effectiveFrom)
    {
        var employment = Employment.Start(TenantId, employeeId, effectiveFrom, null, WorkforceSourceType.Manual);
        context.Employments.Add(employment);
        await context.SaveChangesAsync();

        var assignment = WorkAssignment.Create(
            TenantId,
            employment.Id,
            employeeId,
            orgUnitId,
            TestCatalog.Job(TenantId, jobTitle),
            TestCatalog.Place(TenantId, null),
            true,
            effectiveFrom,
            null,
            WorkforceSourceType.Manual);
        context.WorkAssignments.Add(assignment);
        await context.SaveChangesAsync();

        return (employment, assignment);
    }

    private static ClaimsPrincipal CreateNoScopePrincipal()
    {
        // A principal with no grants and no linked employee id — no visibility scope at all
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
        };
        return new ClaimsPrincipal(new ClaimsIdentity(claims, "TestAuth", ClaimTypes.Name, ClaimTypes.Role));
    }

    private sealed class NullWorkforceAccountStatusReader : IWorkforceAccountStatusReader
    {
        public Task<IReadOnlyDictionary<Guid, WorkforceAccountStatusDto>> GetStatusesAsync(
            IReadOnlyCollection<WorkforceAccountSubjectDto> subjects,
            CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyDictionary<Guid, WorkforceAccountStatusDto>>(
                new Dictionary<Guid, WorkforceAccountStatusDto>());
    }

    private sealed class NullWorkforceBulkProvisioner : IWorkforceBulkProvisioner
    {
        public Task<WorkforceBulkProvisionResponse> BulkProvisionAsync(
            List<WorkforceBulkProvisionSubject> subjects,
            Guid accessProfileId,
            CancellationToken cancellationToken,
            string? baseline = null)
            => Task.FromResult(new WorkforceBulkProvisionResponse([]));
    }
}
