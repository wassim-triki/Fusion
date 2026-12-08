using EY.HRPlatform.Identity.Features.AccessProfiles;
using EY.HRPlatform.SharedKernel.Auth;

namespace EY.HRPlatform.Identity.Tests.Features.Roles;

/// <summary>The roles model's mapping (B-177): a role's cells read from its grants, and saving writes exactly those cells.</summary>
public sealed class RoleAreasTests
{
    [Fact]
    public void Saving_writes_what_was_read()
    {
        foreach (var template in AccessProfileTemplates.ComposeSeeded(performanceEnabled: true))
        {
            var cells = RoleAreas.Read(template.Grants);
            var saved = RoleAreas.Compose(cells, []);
            Assert.Equal(cells, RoleAreas.Read(saved));
        }
    }

    [Fact]
    public void Brand_and_roles_are_refused_to_any_role_but_administrators()
    {
        Assert.Throws<InvalidOperationException>(() => RoleAreas.Compose([new RoleAreaCell("brand", RoleLevels.Change, null)], []));
        Assert.Throws<InvalidOperationException>(() => RoleAreas.Compose([new RoleAreaCell("roles", RoleLevels.Change, null)], []));
        Assert.All(RoleAreas.AdministratorOnlyKeys, key => Assert.DoesNotContain(
            AccessProfileTemplates.ComposeSeeded(performanceEnabled: true).SelectMany(template => template.Grants),
            grant => grant.PermissionKey == key));
    }

    [Fact]
    public void Grants_no_area_owns_survive_a_save_and_owned_ones_follow_the_cells()
    {
        EffectivePermissionGrant[] existing =
        [
            new(ModuleSettingsPermissions.LearningManage, PermissionScopes.Module),
            new(CorePermissions.EmployeeManage, PermissionScopes.Tenant),
            new(CorePermissions.SettingsPeopleDataView, PermissionScopes.Tenant),
        ];

        var saved = RoleAreas.Compose([new RoleAreaCell("job", RoleLevels.See, RoleReaches.Everyone)], existing);

        Assert.Contains(saved, grant => grant.PermissionKey == ModuleSettingsPermissions.LearningManage);
        Assert.DoesNotContain(saved, grant => grant.PermissionKey == CorePermissions.EmployeeManage);
        Assert.DoesNotContain(saved, grant => grant.PermissionKey == CorePermissions.SettingsPeopleDataView);
    }

    private static string Key(EffectivePermissionGrant grant) => $"{grant.PermissionKey}@{grant.Scope}";
}
