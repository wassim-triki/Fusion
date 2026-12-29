using System.Reflection;
using System.Security.Claims;
using System.Text.Json;
using EY.HRPlatform.CoreHR.Controllers;
using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Features.Security;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Commands.UpdateTenantSettings;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Dtos;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Queries.GetTenantSettings;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Services;
using EY.HRPlatform.CoreHR.Features.Workforce.Services;
using EY.HRPlatform.CoreHR.Infrastructure.Persistence;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Api;
using EY.HRPlatform.SharedKernel.Auth;
using EY.HRPlatform.SharedKernel.Multitenancy;
using MediatR;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Routing;
using Moq;

namespace EY.HRPlatform.CoreHR.Tests.Features.TenantSettings;

/// <summary>
/// Core HR in Fusion Settings (B-071): the six sections per caller with their last change, the field policy every
/// member reads, the name lock, and the removed brand colour and overview.
/// </summary>
public class SettingsSectionRegistryTests
{
    private static readonly Guid TenantA = Guid.NewGuid();

    [Fact]
    public void An_employee_and_a_platform_administrator_get_no_sections()
    {
        Assert.Empty(Registry(TenantA).GetVisibleSections(Principal((CorePermissions.ProfileSelfView, PermissionScopes.Self))));
        Assert.Empty(Registry(TenantA).GetVisibleSections(Principal([PlatformRole.PlatformAdmin])));
    }

    [Fact]
    public void Whoever_manages_the_organization_manages_Jobs_and_Places_and_nothing_else()
    {
        var sections = Registry(TenantA).GetVisibleSections(Principal((CorePermissions.OrganizationManage, PermissionScopes.Tenant)));

        Assert.Equal(["jobs", "places"], sections.Select(section => section.Id));
        Assert.All(sections, section => Assert.Equal(FusionSettingsSectionDto.Manage, section.Access));
        Assert.Empty(Registry(TenantA).GetVisibleSections(Principal((CorePermissions.OrganizationView, PermissionScopes.Tenant))));
    }

    [Fact]
    public async Task The_field_policy_needs_a_tenant()
    {
        await using var db = TestDbContextFactory.Create(TestTenantContext.Unresolved());
        var controller = Controller(db, Mock.Of<ICoreAccessPolicyService>(), TestTenantContext.Unresolved(), Principal([PlatformRole.PlatformAdmin]));

        Assert.IsType<ForbidResult>(await controller.GetFieldVisibility(CancellationToken.None));
    }

    [Fact]
    public async Task The_field_catalogue_requires_people_data_access_and_manage_access_to_write()
    {
        await using var db = TestDbContextFactory.Create(TestTenantContext.WithTenant(TenantA));
        var policy = new Mock<ICoreAccessPolicyService>();
        var controller = Controller(db, policy.Object, TestTenantContext.WithTenant(TenantA), Principal());

        policy.Setup(item => item.CanViewPeopleDataSettings(It.IsAny<ClaimsPrincipal>())).Returns(false);
        policy.Setup(item => item.CanManagePeopleDataSettings(It.IsAny<ClaimsPrincipal>())).Returns(false);
        Assert.IsType<ForbidResult>(await controller.GetEmployeeFields(default));
        Assert.IsType<ForbidResult>(await controller.PutEmployeeFields(new(null), null, default));

        policy.Setup(item => item.CanViewPeopleDataSettings(It.IsAny<ClaimsPrincipal>())).Returns(true);
        policy.Setup(item => item.CanManagePeopleDataSettings(It.IsAny<ClaimsPrincipal>())).Returns(true);
        Assert.IsType<OkObjectResult>(await controller.GetEmployeeFields(default));
        Assert.IsType<BadRequestObjectResult>(await controller.PutEmployeeFields(new(null), null, default));
    }

    private static SettingsSectionRegistry Registry(Guid tenantId, string? database = null, IWorkforceAccessIdentityClient? identity = null)
        => new(new CoreAccessPolicyService(), TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantId), database),
            identity ?? Mock.Of<IWorkforceAccessIdentityClient>());

    private static TenantSettingsController Controller(CoreHRDbContext db, ICoreAccessPolicyService policy, ITenantContext tenant, ClaimsPrincipal user)
    {
        var sender = new Mock<ISender>();
        sender.Setup(x => x.Send(It.IsAny<GetTenantSettingsQuery>(), It.IsAny<CancellationToken>()))
            .Returns((GetTenantSettingsQuery query, CancellationToken token) => new GetTenantSettingsQueryHandler(new TenantSettingsReadService(db)).Handle(query, token));
        return new TenantSettingsController(sender.Object, policy, Mock.Of<ISettingsSectionRegistry>(), Mock.Of<ISettingsAuditService>(), tenant,
            new EY.HRPlatform.CoreHR.Features.EmployeeFields.EmployeeFieldService(db, tenant))
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = user } },
        };
    }

    private static ClaimsPrincipal Principal(params (string PermissionKey, string Scope)[] grants) => Principal(null, grants);

    private static ClaimsPrincipal Principal(IEnumerable<string>? roles, params (string PermissionKey, string Scope)[] grants)
    {
        var claims = new List<Claim>();
        claims.AddRange((roles ?? []).Select(role => new Claim(ClaimTypes.Role, role)));
        claims.AddRange(grants.Select(grant => new Claim(
            CustomClaimTypes.CorePermission,
            CorePermissionClaimValue.Encode(grant.PermissionKey, grant.Scope))));
        return new ClaimsPrincipal(new ClaimsIdentity(claims, "Test"));
    }
}
