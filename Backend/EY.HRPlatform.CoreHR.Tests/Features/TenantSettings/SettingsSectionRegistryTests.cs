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
    public void An_HR_partner_with_field_view_only_sees_employee_fields_and_lists_as_view()
    {
        var sections = Registry(TenantA).GetVisibleSections(Principal((CorePermissions.SettingsPeopleDataView, PermissionScopes.Tenant)));

        Assert.Equal([CoreSettingsSectionIds.EmployeeFields, CoreSettingsSectionIds.Lists, CoreSettingsSectionIds.Approvals, CoreSettingsSectionIds.Checklists], sections.Select(section => section.Id));
        Assert.All(sections, section => Assert.Equal(FusionSettingsSectionDto.View, section.Access));
        Assert.Equal("/core/settings/employee-fields", sections[0].Path);
        Assert.Equal("/core/settings/lists", sections[1].Path);
    }

    [Fact]
    public void An_employee_and_a_platform_administrator_get_no_sections()
    {
        Assert.Empty(Registry(TenantA).GetVisibleSections(Principal((CorePermissions.ProfileSelfView, PermissionScopes.Self))));
        Assert.Empty(Registry(TenantA).GetVisibleSections(Principal([PlatformRole.PlatformAdmin])));
    }

    [Fact]
    public void Legacy_settings_manage_lists_every_section_in_order()
    {
        var sections = Registry(TenantA).GetVisibleSections(Principal(
            (CorePermissions.SettingsManage, PermissionScopes.Tenant),
            (CorePermissions.AccessProfilesManageV2, PermissionScopes.Tenant)));

        Assert.Equal(["brand", "details", "employee-fields", "lists", "jobs", "places", "roles", "approvals", "checklists", "sign-in", "ai", "notifications", "change-history"], sections.Select(section => section.Id));
        Assert.Equal(["Brand", "Details", "Fields", "Lists", "Jobs", "Places", "Roles", "Changes and approvals", "Joining and leaving", "Sign-in", "AI", "Notifications", "Change history"], sections.Select(section => section.Label));
        Assert.Equal([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], sections.Select(section => section.Order));
        Assert.Equal(FusionSettingsSectionDto.Manage, sections[0].Access);
        Assert.Equal(FusionSettingsSectionDto.Manage, sections[1].Access);
        Assert.All(sections.Skip(2).Take(2), section => Assert.Equal(FusionSettingsSectionDto.Manage, section.Access));
        // Jobs and Places are managed by whoever manages the organization, not by settings grants.
        Assert.All(sections.Skip(4).Take(2), section => Assert.Equal(FusionSettingsSectionDto.View, section.Access));
        Assert.All(sections.Skip(6).Take(6), section => Assert.Equal(FusionSettingsSectionDto.Manage, section.Access));
        Assert.Equal(FusionSettingsSectionDto.View, sections[12].Access);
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
    public async Task Each_section_names_its_own_last_change_from_its_own_tenant()
    {
        var database = Guid.NewGuid().ToString();
        var tenantB = Guid.NewGuid();
        await using (var seedB = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantB), database))
        {
            seedB.SettingsAuditEvents.Add(Change(tenantB, SettingsSectionIds.Organization, "Borealis Admin", DateTime.UtcNow));
            await seedB.SaveChangesAsync();
        }
        await using (var seedA = TestDbContextFactory.Create(TestTenantContext.WithTenant(TenantA), database))
        {
            seedA.SettingsAuditEvents.Add(Change(TenantA, SettingsSectionIds.PeopleData, "Someone Earlier", DateTime.UtcNow.AddDays(-2)));
            seedA.SettingsAuditEvents.Add(Change(TenantA, SettingsSectionIds.PeopleData, "Amira Khelifi", DateTime.UtcNow.AddMinutes(-1)));
            seedA.SettingsAuditEvents.Add(Change(TenantA, SettingsSectionIds.Provisioning, "Unknown", DateTime.UtcNow.AddDays(-1)));
            await seedA.SaveChangesAsync();
        }

        var sections = (await Registry(TenantA, database).GetSectionsAsync(
                Principal((CorePermissions.SettingsManage, PermissionScopes.Tenant)), CancellationToken.None))
            .ToDictionary(section => section.Id);

        Assert.Equal("Amira Khelifi", sections["employee-fields"].LastChange?.ActorName);
        Assert.Equal("Someone", sections["sign-in"].LastChange?.ActorName);
        Assert.Null(sections["brand"].LastChange);
        Assert.Null(sections["change-history"].LastChange);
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

    [Fact]
    public async Task The_field_policy_is_the_callers_tenant()
    {
        var database = Guid.NewGuid().ToString();
        var tenantB = Guid.NewGuid();
        await using (var dbB = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantB), database))
        {
            await new UpdateTenantSettingsCommandHandler(dbB, TestTenantContext.WithTenant(tenantB)).Handle(new UpdateTenantSettingsCommand(
                null, new() { ["phone"] = new FieldConfigInput(null, null, null, false) }, null), CancellationToken.None);
        }

        await using var dbA = TestDbContextFactory.Create(TestTenantContext.WithTenant(TenantA), database);
        var controller = Controller(dbA, Mock.Of<ICoreAccessPolicyService>(), TestTenantContext.WithTenant(TenantA),
            Principal((CorePermissions.ProfileSelfView, PermissionScopes.Self)));
        var result = Assert.IsType<OkObjectResult>(await controller.GetFieldVisibility(CancellationToken.None));
        var data = Assert.IsType<ApiResponse<FieldVisibilityDto>>(result.Value).Data!;
        Assert.True(data.Fields["phone"].VisibleToManager);
    }

    private static SettingsSectionRegistry Registry(Guid tenantId, string? database = null, IWorkforceAccessIdentityClient? identity = null)
        => new(new CoreAccessPolicyService(), TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantId), database),
            identity ?? Mock.Of<IWorkforceAccessIdentityClient>());

    private static SettingsAuditEvent Change(Guid tenantId, string sectionId, string actor, DateTime at)
    {
        var change = SettingsAuditEvent.Create(tenantId, Guid.NewGuid(), actor, "HRAdmin", sectionId, $"settings.{sectionId}.updated",
            "TenantSettings", null, "Updated.", null, null, null);
        typeof(SettingsAuditEvent).GetProperty(nameof(SettingsAuditEvent.OccurredAt))!.SetValue(change, at);
        return change;
    }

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
