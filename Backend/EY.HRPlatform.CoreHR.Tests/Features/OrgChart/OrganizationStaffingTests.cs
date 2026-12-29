using EY.HRPlatform.CoreHR.Tests.TestSupport;
using System.Security.Claims;
using EY.HRPlatform.CoreHR.Controllers;
using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Domain.Enums;
using EY.HRPlatform.CoreHR.Features.OrgChart;
using EY.HRPlatform.CoreHR.Features.Security;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Dtos;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Services;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Api;
using EY.HRPlatform.SharedKernel.Auth;
using EY.HRPlatform.SharedKernel.Results;
using MediatR;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;

namespace EY.HRPlatform.CoreHR.Tests.Features.OrgChart;

/// <summary>
/// B-183: who works in each unit as of a date, for the Organization's Structure and List views, the time slider and
/// the unit pages. Counts include the units below; a head is whoever in the unit reports outside it; open roles are
/// a plan from today on; another date than today is HR only; heads and unit pages need the whole company's chart;
/// nothing crosses tenants.
/// </summary>
public sealed class OrganizationStaffingTests
{
    private static readonly Guid TenantA = Guid.NewGuid();
    private static readonly DateOnly Today = DateOnly.FromDateTime(DateTime.UtcNow);
    private static Mock<ITenantSettingsReadService> Settings()
    {
        var settings = new Mock<ITenantSettingsReadService>();
        settings.Setup(s => s.GetCurrentAsync(It.IsAny<CancellationToken>())).ReturnsAsync(new TenantSettingsDto());
        return settings;
    }

    // --- Who may read it ---------------------------------------------------------------------------

    private static readonly (string, string) OrgView = (CorePermissions.OrganizationView, PermissionScopes.Tenant);
    private static readonly (string, string) Everyone = (CorePermissions.OrgChartView, PermissionScopes.Tenant);
    private static readonly (string, string) Branch = (CorePermissions.OrgChartView, PermissionScopes.DirectReports);
    private static readonly (string, string) Hr = (CorePermissions.EmployeeView, PermissionScopes.Tenant);

    private static ClaimsPrincipal Caller(params (string Key, string Scope)[] grants)
    {
        var claims = new List<Claim> { new(CustomClaimTypes.TenantId, TenantA.ToString()), new(CustomClaimTypes.EmployeeId, Guid.NewGuid().ToString()) };
        claims.AddRange(grants.Select(grant => new Claim(CustomClaimTypes.CorePermission, CorePermissionClaimValue.Encode(grant.Key, grant.Scope))));
        return new ClaimsPrincipal(new ClaimsIdentity(claims, "Test"));
    }

    private static (OrgChartController Controller, Mock<ISender> Sender) Controller(params (string, string)[] grants)
    {
        var sender = new Mock<ISender>();
        sender.Setup(s => s.Send(It.IsAny<OrganizationStaffingQuery>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((OrganizationStaffingQuery q, CancellationToken _) => Result.Success(new OrganizationStaffingDto(q.AsOf, null, [])));
        sender.Setup(s => s.Send(It.IsAny<OrganizationUnitPeopleQuery>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((OrganizationUnitPeopleQuery q, CancellationToken _) => Result.Success(new OrganizationUnitPeopleDto(q.UnitId, q.AsOf, null, [], [])));
        return (new OrgChartController(sender.Object, new CoreAccessPolicyService(), Settings().Object)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = Caller(grants) } },
        }, sender);
    }

    [Fact]
    public async Task Without_Organization_view_both_are_forbidden()
    {
        var (controller, sender) = Controller(Everyone, Hr);
        Assert.IsType<ForbidResult>(await controller.GetStaffing(null, default));
        Assert.IsType<ForbidResult>(await controller.GetUnit(Guid.NewGuid(), null, default));
        sender.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task Another_date_than_today_is_for_HR_only()
    {
        var (viewer, viewerSender) = Controller(OrgView, Everyone);
        Assert.IsType<ForbidResult>(await viewer.GetStaffing(Today.AddDays(30), default));
        Assert.IsType<ForbidResult>(await viewer.GetUnit(Guid.NewGuid(), Today.AddDays(-30), default));
        viewerSender.VerifyNoOtherCalls();

        var (hr, hrSender) = Controller(OrgView, Everyone, Hr);
        Assert.IsType<OkObjectResult>(await hr.GetStaffing(Today.AddDays(-400), default));
        Assert.IsType<OkObjectResult>(await hr.GetUnit(Guid.NewGuid(), Today.AddDays(30), default));
        hrSender.Verify(s => s.Send(It.Is<OrganizationStaffingQuery>(q => q.HrAudience && q.WithHeads && q.AsOf == Today.AddDays(-400)), It.IsAny<CancellationToken>()), Times.Once);
        hrSender.Verify(s => s.Send(It.Is<OrganizationUnitPeopleQuery>(q => q.HrAudience && q.AsOf == Today.AddDays(30)), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Heads_and_unit_pages_need_the_whole_companys_chart()
    {
        var (branch, branchSender) = Controller(OrgView, Branch);
        Assert.IsType<OkObjectResult>(await branch.GetStaffing(null, default));
        branchSender.Verify(s => s.Send(It.Is<OrganizationStaffingQuery>(q => !q.WithHeads && !q.HrAudience), It.IsAny<CancellationToken>()), Times.Once);
        Assert.IsType<ForbidResult>(await branch.GetUnit(Guid.NewGuid(), null, default));

        var (noChart, noChartSender) = Controller(OrgView);
        Assert.IsType<OkObjectResult>(await noChart.GetStaffing(null, default));
        noChartSender.Verify(s => s.Send(It.Is<OrganizationStaffingQuery>(q => !q.WithHeads), It.IsAny<CancellationToken>()), Times.Once);
        Assert.IsType<ForbidResult>(await noChart.GetUnit(Guid.NewGuid(), null, default));

        var (whole, wholeSender) = Controller(OrgView, Everyone);
        Assert.IsType<OkObjectResult>(await whole.GetUnit(Guid.NewGuid(), null, default));
        wholeSender.Verify(s => s.Send(It.Is<OrganizationUnitPeopleQuery>(q => !q.HrAudience && q.AsOf == Today), It.IsAny<CancellationToken>()), Times.Once);
    }
}
