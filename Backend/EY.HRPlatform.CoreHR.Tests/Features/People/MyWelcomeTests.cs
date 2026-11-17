using System.Security.Claims;
using EY.HRPlatform.CoreHR.Controllers;
using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Domain.Enums;
using EY.HRPlatform.CoreHR.Features.People;
using EY.HRPlatform.CoreHR.Features.Security;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Commands.UpdateTenantSettings;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Dtos;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Services;
using EY.HRPlatform.CoreHR.Features.Workforce.Services;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;
using EY.HRPlatform.CoreHR.Tests.TestSupport;
using EY.HRPlatform.SharedKernel.Api;
using EY.HRPlatform.SharedKernel.Auth;
using EY.HRPlatform.SharedKernel.Results;
using MediatR;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;

namespace EY.HRPlatform.CoreHR.Tests.Features.People;

/// <summary>B-516: the joiner's welcome and the company's welcome message.</summary>
public class MyWelcomeTests
{
    private static readonly DateTime Today = new(2026, 11, 17, 0, 0, 0, DateTimeKind.Utc);

    [Fact]
    public async Task Welcome_reads_the_message_the_person_their_line_and_their_reports_inside_their_company()
    {
        var tenantA = Guid.NewGuid(); var tenantB = Guid.NewGuid(); var database = Guid.NewGuid().ToString();
        await using var seed = TestDbContextFactory.CreateWithoutTenant(database);
        var parent = OrgUnit.Create(tenantA, "PRD", "Product B", "Department", null); seed.OrgUnits.Add(parent);
        var unit = OrgUnit.Create(tenantA, "CORE", "Product B Core", "Team", parent.Id); seed.OrgUnits.Add(unit);
        seed.OrgUnitEffectiveStates.Add(OrgUnitEffectiveState.Create(tenantA, parent.Id, OrganizationalUnitTypeCatalog.DepartmentId, null, "Product B",
            OrgUnitLifecycleState.Active, DateOnly.FromDateTime(Today.AddYears(-5))));
        seed.OrgUnitEffectiveStates.Add(OrgUnitEffectiveState.Create(tenantA, unit.Id, OrganizationalUnitTypeCatalog.DepartmentId, parent.Id, "Product B Core",
            OrgUnitLifecycleState.Active, DateOnly.FromDateTime(Today.AddYears(-5))));
        Employee Person(Guid tenant, string name, DateTime start, DateTime? end = null)
        {
            var person = Employee.Create(tenant, name, "Test", $"{Guid.NewGuid()}@example.test", employeeNumber: Guid.NewGuid().ToString());
            seed.Employees.Add(person);
            var employment = Employment.Start(tenant, person.Id, start, null, WorkforceSourceType.Manual);
            if (end is { } last) employment.End(last);
            seed.Employments.Add(employment);
            seed.WorkAssignments.Add(WorkAssignment.Create(tenant, employment.Id, person.Id, unit.Id, seed.Job(tenant, name + " job"), seed.Place(tenant, "Monastir"), true, start, null, WorkforceSourceType.Manual));
            return person;
        }
        void Line(Guid tenant, Employee subject, Employee boss) =>
            seed.ManagerRelationships.Add(ManagerRelationship.Create(tenant, subject.Id, boss.Id, Guid.NewGuid(), Guid.NewGuid(), ReportingRelationshipType.PrimaryManager, Today.AddYears(-1), WorkforceSourceType.Manual));
        var above = Person(tenantA, "Omar", Today.AddYears(-5));
        var boss = Person(tenantA, "Hela", Today.AddYears(-4));
        var leila = Person(tenantA, "Leila", Today.AddYears(-4));
        var peers = new[] { "Rania", "Sabrine" }.Select(n => Person(tenantA, n, Today.AddYears(-1))).ToList();
        var left = Person(tenantA, "Left", Today.AddYears(-1), Today.AddDays(-1));
        var report = Person(tenantA, "Moncef", Today.AddYears(-1));
        var foreign = Person(tenantB, "Foreign", Today.AddYears(-1));
        Line(tenantA, boss, above); Line(tenantA, leila, boss); Line(tenantA, left, boss); Line(tenantA, report, leila);
        foreach (var peer in peers) Line(tenantA, peer, boss);
        Line(tenantB, foreign, boss);
        await seed.SaveChangesAsync();

        // Hela, in company A, writes the message.
        var contextA = TestTenantContext.WithTenant(tenantA);
        await using var db = TestDbContextFactory.Create(contextA, database);
        await new UpdateTenantSettingsCommandHandler(db, contextA).Handle(new(null, null, null,
            Welcome: new WelcomeMessageSettings("Start with your photo.", boss.Id, "Hela Test", DateTimeOffset.UtcNow)), default);

        var welcome = (await new MyWelcomeQueryHandler(db, new WorkforceCanonicalResolver(db)).Handle(new(leila.Id, Today), default)).Value;
        Assert.Equal("Start with your photo.", welcome.Message!.Text);
        Assert.Equal(("Hela Test", boss.StableEmployeeKey), (welcome.Message.Author.Name, welcome.Message.Author.EmployeeKey));
        Assert.Equal(("Leila job", "Product B Core", "Product B", "Monastir"), (welcome.Me.JobTitle, welcome.Me.Unit, welcome.Me.ParentUnit, welcome.Me.Place));
        Assert.Equal(DateOnly.FromDateTime(Today.AddYears(-4)), welcome.Me.StartedOn);
        Assert.False(welcome.Me.HasAbout);
        Assert.Equal("Hela Test", welcome.Manager!.DisplayName);
        Assert.Equal("Product B Core", welcome.ManagerUnit);
        Assert.Equal("Omar Test", welcome.ManagersManager!.DisplayName);
        Assert.Equal(["Rania Test", "Sabrine Test"], welcome.Teammates.Select(p => p.DisplayName));
        Assert.Equal(2, welcome.TeammateCount);
        Assert.Equal(["Moncef Test"], welcome.Reports.Select(p => p.DisplayName));

        // A company keeping its chart to managers and HR: Rania (no reports) loses the line above; Leila (Moncef reports to her) keeps it.
        var saved = await new TenantSettingsReadService(db).GetCurrentAsync(default);
        await new UpdateTenantSettingsCommandHandler(db, contextA).Handle(new(saved.Version, null, null,
            OrgChart: new OrgChartSettingsInput(OrgChartAudiences.ManagersAndHr)), default);
        var handlerA = new MyWelcomeQueryHandler(db, new WorkforceCanonicalResolver(db));
        Assert.Null((await handlerA.Handle(new(peers[0].Id, Today), default)).Value.ManagersManager);
        Assert.Equal("Omar Test", (await handlerA.Handle(new(leila.Id, Today), default)).Value.ManagersManager!.DisplayName);

        // Someone at the top: no manager, their reports only.
        var top = (await new MyWelcomeQueryHandler(db, new WorkforceCanonicalResolver(db)).Handle(new(above.Id, Today), default)).Value;
        Assert.Null(top.Manager);
        Assert.Equal(["Hela Test"], top.Reports.Select(p => p.DisplayName));

        // Company B sees neither A's people nor A's message.
        await using var other = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantB), database);
        Assert.True((await new MyWelcomeQueryHandler(other, new WorkforceCanonicalResolver(other)).Handle(new(leila.Id, Today), default)).IsFailure);
        Assert.Null((await new MyWelcomeQueryHandler(other, new WorkforceCanonicalResolver(other)).Handle(new(foreign.Id, Today), default)).Value.Message);
        Assert.Null((await new TenantSettingsReadService(other).GetCurrentAsync(default)).Welcome);
    }

    [Fact]
    public async Task An_empty_message_removes_it_and_a_long_one_is_refused()
    {
        var context = TestTenantContext.WithTenant(Guid.NewGuid());
        await using var db = TestDbContextFactory.Create(context, Guid.NewGuid().ToString());
        var handler = new UpdateTenantSettingsCommandHandler(db, context);
        var saved = (await handler.Handle(new(null, null, null, Welcome: new WelcomeMessageSettings("Hello.", null, "Amira", DateTimeOffset.UtcNow)), default)).Value;
        Assert.Equal("Hello.", saved.Welcome!.Text);
        await Assert.ThrowsAsync<ArgumentException>(() => handler.Handle(new(saved.Version, null, null,
            Welcome: new WelcomeMessageSettings(new string('a', WelcomeMessageSettings.MaxLength + 1), null, "Amira", DateTimeOffset.UtcNow)), default));
        var cleared = (await handler.Handle(new(saved.Version, null, null, ClearWelcome: true), default)).Value;
        Assert.Null(cleared.Welcome);
    }

    [Fact]
    public async Task Only_company_management_writes_the_message_and_only_settings_viewers_read_it_there()
    {
        var tenant = TestTenantContext.WithTenant(Guid.NewGuid());
        var policy = new Mock<ICoreAccessPolicyService>();
        var sender = new Mock<ISender>(MockBehavior.Strict);
        TenantSettingsController Controller(EY.HRPlatform.SharedKernel.Multitenancy.ITenantContext context) => new(sender.Object, policy.Object, null!, null!, context)
        {
            ControllerContext = new() { HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity([], "test")) } },
        };

        Assert.IsType<ForbidResult>(await Controller(tenant).GetWelcome(default));
        Assert.IsType<ForbidResult>(await Controller(tenant).PutWelcome(new("Hello"), default));
        // Every other settings permission still can't write it.
        policy.Setup(p => p.CanManageSettings(It.IsAny<ClaimsPrincipal>())).Returns(true);
        policy.Setup(p => p.CanViewOrganizationSettings(It.IsAny<ClaimsPrincipal>())).Returns(true);
        Assert.IsType<ForbidResult>(await Controller(tenant).PutWelcome(new("Hello"), default));
        policy.Setup(p => p.CanManageOrganizationSettings(It.IsAny<ClaimsPrincipal>())).Returns(true);
        Assert.IsType<ForbidResult>(await Controller(TestTenantContext.Unresolved()).PutWelcome(new("Hello"), default));
        Assert.IsType<BadRequestObjectResult>(await Controller(tenant).PutWelcome(new(new string('a', WelcomeMessageSettings.MaxLength + 1)), default));
        sender.VerifyNoOtherCalls();
    }

    [Theory]
    [InlineData(true, true)] [InlineData(true, false)] [InlineData(false, true)]
    public async Task The_welcome_is_read_only_for_the_token_employee(bool tenant, bool employee)
    {
        var id = Guid.NewGuid(); var claims = new List<Claim>();
        if (tenant) claims.Add(new(CustomClaimTypes.TenantId, Guid.NewGuid().ToString()));
        if (employee) claims.Add(new(CustomClaimTypes.EmployeeId, id.ToString()));
        var sender = new Mock<ISender>(MockBehavior.Strict);
        var me = new WelcomeSelfDto("k", "Leila", null, null, null, null, null, null, false);
        sender.Setup(s => s.Send(It.Is<MyWelcomeQuery>(q => q.EmployeeId == id), It.IsAny<CancellationToken>()))
            .ReturnsAsync(Result.Success(new MyWelcomeDto(null, me, null, null, null, [], 0, [], 0)));
        var controller = new MeController(sender.Object, Mock.Of<ICoreAccessPolicyService>(MockBehavior.Strict)) { ControllerContext = new() { HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity(claims, "test")) } } };
        var result = await controller.GetWelcome(default);
        if (tenant && employee) Assert.IsType<ApiResponse<MyWelcomeDto>>(Assert.IsType<OkObjectResult>(result).Value);
        else { Assert.IsType<NotFoundObjectResult>(result); sender.VerifyNoOtherCalls(); }
    }
}
