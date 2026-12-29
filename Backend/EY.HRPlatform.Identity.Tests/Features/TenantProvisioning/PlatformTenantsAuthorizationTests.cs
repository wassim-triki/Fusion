using System.Reflection;
using EY.HRPlatform.Identity.Controllers;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc.Routing;

namespace EY.HRPlatform.Identity.Tests.Features.TenantProvisioning;

/// <summary>
/// The Platform control plane reads and writes across every customer tenant, so
/// authentication alone is not the bar: an ordinary authenticated account —
/// including a customer's own administrator — must not reach cross-tenant tenant
/// data or provisioning activity.
///
/// These assertions are deliberately about the contract rather than one endpoint,
/// so an action added later cannot quietly ship without the role behind it.
/// </summary>
public class PlatformTenantsAuthorizationTests
{
    private static readonly Type Controller = typeof(PlatformTenantsController);

    private static IEnumerable<MethodInfo> Endpoints => Controller
        .GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly)
        .Where(method => method.GetCustomAttributes<HttpMethodAttribute>().Any());

    [Fact]
    public void No_endpoint_opts_out_of_the_role_requirement()
    {
        foreach (var endpoint in Endpoints)
        {
            Assert.Empty(endpoint.GetCustomAttributes<AllowAnonymousAttribute>());

            // An action-level [Authorize] with different roles would replace the
            // controller's requirement for that action rather than add to it.
            foreach (var authorize in endpoint.GetCustomAttributes<AuthorizeAttribute>())
            {
                Assert.Equal(PlatformRole.PlatformAdmin, authorize.Roles);
            }
        }
    }
}
