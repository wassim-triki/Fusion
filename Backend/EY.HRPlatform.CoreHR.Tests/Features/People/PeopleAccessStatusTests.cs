using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Features.Employees.Services;
using EY.HRPlatform.CoreHR.Features.People;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;
using Moq;

namespace EY.HRPlatform.CoreHR.Tests.Features.People;

public sealed class PeopleAccessStatusTests
{
    [Theory]
    [InlineData("InvitePending", "InvitationPending", "Invitation pending")]
    public async Task Projects_authoritative_identity_state_without_collapsing_it(
        string provisioningState,
        string expectedState,
        string expectedLabel)
    {
        var tenantId = Guid.NewGuid();
        await using var db = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantId));
        var employee = Employee.Create(
            tenantId,
            "Ada",
            "Lovelace",
            "ada@example.com",
            DateTime.UtcNow.AddYears(-1),
            employeeNumber: "E-001");
        db.Employees.Add(employee);
        await db.SaveChangesAsync();

        var status = new WorkforceAccountStatusDto(
            employee.Id,
            "ada@example.com",
            "Ada Lovelace",
            "Employee",
            [],
            provisioningState,
            provisioningState is "Active" or "Inactive" ? Guid.NewGuid() : null,
            provisioningState == "Active",
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            provisioningState == "Conflict"
                ? new WorkforceAccountConflictDto("EmailConflict", "Review this identity.", true, null)
                : null);
        var reader = new Mock<IWorkforceAccountStatusReader>();
        reader.Setup(current => current.GetStatusesAsync(
                It.IsAny<IReadOnlyCollection<WorkforceAccountSubjectDto>>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(new Dictionary<Guid, WorkforceAccountStatusDto> { [employee.Id] = status });

        var result = await new PeopleAccessStatusQueryHandler(db, reader.Object)
            .Handle(new PeopleAccessStatusQuery(employee.StableEmployeeKey), CancellationToken.None);

        Assert.True(result.IsSuccess);
        Assert.Equal(expectedState, result.Value.State);
        Assert.Equal(expectedLabel, result.Value.Label);
    }
}
