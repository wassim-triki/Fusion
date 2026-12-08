using EY.HRPlatform.Identity.Features.AccessProfiles;
using EY.HRPlatform.SharedKernel.Auth;

namespace EY.HRPlatform.Identity.Tests.Features.TenantAdministration;

public sealed class PerformanceCalibrationPermissionTests
{
    [Fact]
    public void Tenant_administrator_receives_calibration_only_when_performance_is_enabled()
    {
        var disabled = AccessProfileTemplates.BuildTenantAdministrator([]).Grants;
        var enabled = AccessProfileTemplates.BuildTenantAdministrator([PermissionModuleKeys.Performance]).Grants;

        Assert.DoesNotContain(disabled, grant => grant.PermissionKey == PerformancePermissions.ReviewCalibrate);
        Assert.Contains(enabled, grant => grant.PermissionKey == PerformancePermissions.ReviewCalibrate
            && grant.Scope == PermissionScopes.Tenant);
    }
}
