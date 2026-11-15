using System.Security.Claims;
using EY.HRPlatform.CoreHR.Controllers;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace EY.HRPlatform.CoreHR.Tests.Controllers;

/// <summary>
/// B-486: an account without an employee record (a new company's administrator before the import) has no Core HR feed;
/// the live nudge says so with 204, which the client stops on, instead of a 403 it retried on every page. A request
/// with no tenant is still refused.
/// </summary>
public sealed class NotificationStreamTests
{
    private static NotificationsController Controller(ClaimsPrincipal user) => new(null!, null!)
    {
        ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = user } },
    };

    private static ClaimsPrincipal NoRecord() => new(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString())], "test"));

    [Fact]
    public async Task No_employee_record_means_no_feed_and_no_content()
    {
        var controller = Controller(NoRecord());
        await controller.Stream(null!, TestTenantContext.WithTenant(Guid.NewGuid()), CancellationToken.None);
        Assert.Equal(StatusCodes.Status204NoContent, controller.Response.StatusCode);
    }

    [Fact]
    public async Task No_tenant_is_refused()
    {
        var controller = Controller(NoRecord());
        await controller.Stream(null!, new TestTenantContext(), CancellationToken.None);
        Assert.Equal(StatusCodes.Status403Forbidden, controller.Response.StatusCode);
    }
}
