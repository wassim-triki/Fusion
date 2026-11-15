using System.Security.Claims;
using EY.HRPlatform.CoreHR.Controllers;
using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Domain.Enums;
using EY.HRPlatform.CoreHR.Features.People;
using EY.HRPlatform.CoreHR.Features.Security;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;
using EY.HRPlatform.CoreHR.Tests.TestSupport;
using EY.HRPlatform.SharedKernel.Api;
using EY.HRPlatform.SharedKernel.Auth;
using MediatR;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;

namespace EY.HRPlatform.CoreHR.Tests.Features.People;

public class AroundTheCompanyTests
{
    // Tuesday 3 November 2026: the window runs from Saturday 31 October to Tuesday 10 November.
    private static readonly DateTime Today = new(2026, 11, 3, 0, 0, 0, DateTimeKind.Utc);
    private static DateOnly Day(int offset) => DateOnly.FromDateTime(Today.AddDays(offset));

    [Fact]
    public async Task The_companys_joiners_anniversaries_and_returns_this_week_without_the_viewer_or_another_company()
    {
        var tenantA = Guid.NewGuid(); var tenantB = Guid.NewGuid(); var database = Guid.NewGuid().ToString();
        await using var seed = TestDbContextFactory.CreateWithoutTenant(database);
        var unit = OrgUnit.Create(tenantA, "UNIT", "Unit", "Department", null); seed.OrgUnits.Add(unit);
        Employee Person(Guid tenant, string name, DateTime start, DateTime? end = null)
        {
            var person = Employee.Create(tenant, name, "Test", $"{Guid.NewGuid()}@example.test", employeeNumber: Guid.NewGuid().ToString());
            seed.Employees.Add(person);
            var employment = Employment.Start(tenant, person.Id, start, null, WorkforceSourceType.Manual);
            if (end is { } last) employment.End(last);
            seed.Employments.Add(employment);
            seed.WorkAssignments.Add(WorkAssignment.Create(tenant, employment.Id, person.Id, unit.Id, seed.Job(tenant, name + " job"), seed.Place(tenant, null), true, start, null, WorkforceSourceType.Manual));
            return person;
        }
        void Leave(Guid tenant, Employee person, int from, int lastDay) => seed.WorkforceChanges.Add(WorkforceChange.Create(tenant, person.Id,
            WorkforceChangeKind.Leave, Day(from), null, """{"leaveType":"Sick leave"}""", null, [], Day(lastDay)));

        var viewer = Person(tenantA, "Viewer", Today.AddYears(-2).AddDays(2));
        var joiner = Person(tenantA, "Rania", Today.AddDays(6));
        var anniversary = Person(tenantA, "Tarek", Today.AddYears(-4).AddDays(2));
        Person(tenantA, "Old", Today.AddYears(-3).AddDays(20));
        var gone = Person(tenantA, "Gone", Today.AddYears(-5).AddDays(1), Today);
        var back = Person(tenantA, "Khaled", Today.AddYears(-1).AddDays(-40));
        var shortLeave = Person(tenantA, "Short", Today.AddYears(-1).AddDays(-40));
        Leave(tenantA, back, -22, -1);
        Leave(tenantA, shortLeave, -3, -1);
        Leave(tenantA, viewer, -14, -1);
        Person(tenantB, "Foreign", Today.AddDays(1));
        await seed.SaveChangesAsync();

        await using var db = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantA), database);
        var moments = await new AroundTheCompanyQueryHandler(db).Handle(new(viewer.Id, Day(0)), default);

        Assert.Equal(
            [(CompanyMomentKind.Back, Day(0), "Khaled Test", (int?)null, (int?)22), (CompanyMomentKind.Anniversary, Day(2), "Tarek Test", 4, null),
                (CompanyMomentKind.Joins, Day(6), "Rania Test", null, null)],
            moments.Select(item => (item.Kind, item.Date, item.DisplayName, item.Years, item.DaysOff)));
        Assert.Equal(("Rania job", joiner.StableEmployeeKey, joiner.Id), (moments[2].JobTitle, moments[2].EmployeeKey, moments[2].EmployeeId));
        Assert.DoesNotContain(moments, item => item.EmployeeId == gone.Id || item.EmployeeId == viewer.Id || item.EmployeeId == anniversary.Id && item.Kind != CompanyMomentKind.Anniversary);
        // Ask Fusion reads further ahead (B-147): "Old"'s anniversary in 20 days joins; the window never passes 60 days.
        var month = await new AroundTheCompanyQueryHandler(db).Handle(new(viewer.Id, Day(0), 30), default);
        Assert.Equal((CompanyMomentKind.Anniversary, Day(20), 3), month.Where(item => item.DisplayName == "Old Test").Select(item => (item.Kind, item.Date, item.Years!.Value)).Single());
        Assert.Equal(month.Count, (await new AroundTheCompanyQueryHandler(db).Handle(new(viewer.Id, Day(0), 9999), default)).Count);

        await using var other = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantB), database);
        Assert.Equal(["Foreign Test"], (await new AroundTheCompanyQueryHandler(other).Handle(new(viewer.Id, Day(0)), default)).Select(item => item.DisplayName));
        await using var unresolved = TestDbContextFactory.Create(TestTenantContext.Unresolved(), database);
        Assert.Empty(await new AroundTheCompanyQueryHandler(unresolved).Handle(new(viewer.Id, Day(0)), default));
    }

    [Theory]
    [InlineData(true, true)] [InlineData(true, false)] [InlineData(false, true)]
    public async Task Only_a_linked_member_reads_and_the_viewer_comes_from_the_token(bool tenant, bool employee)
    {
        var id = Guid.NewGuid(); var claims = new List<Claim>();
        if (tenant) claims.Add(new(CustomClaimTypes.TenantId, Guid.NewGuid().ToString()));
        if (employee) claims.Add(new(CustomClaimTypes.EmployeeId, id.ToString()));
        var sender = new Mock<ISender>(MockBehavior.Strict);
        sender.Setup(s => s.Send(It.Is<AroundTheCompanyQuery>(q => q.ViewerId == id), It.IsAny<CancellationToken>()))
            .ReturnsAsync((IReadOnlyList<CompanyMomentDto>)[]);
        var controller = new MeController(sender.Object, Mock.Of<ICoreAccessPolicyService>(MockBehavior.Strict)) { ControllerContext = new() { HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity(claims, "test")) } } };
        var result = await controller.GetAround(null, default);
        if (tenant && employee) Assert.IsType<ApiResponse<IReadOnlyList<CompanyMomentDto>>>(Assert.IsType<OkObjectResult>(result).Value);
        else { Assert.IsType<NotFoundObjectResult>(result); sender.VerifyNoOtherCalls(); }
    }
}
