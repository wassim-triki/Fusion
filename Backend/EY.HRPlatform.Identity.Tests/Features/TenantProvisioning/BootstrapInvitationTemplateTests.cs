using EY.HRPlatform.Identity.Features.TenantProvisioning;

namespace EY.HRPlatform.Identity.Tests.Features.TenantProvisioning;

/// <summary>
/// What the recipient actually reads. These assert on the rendered message rather
/// than on the fact that a send was attempted, because a message that arrives
/// without the tenant, the expiry or a working action is a delivery that failed
/// in every way that matters to the recipient.
/// </summary>
public sealed class BootstrapInvitationTemplateTests
{
    private static readonly DateTime Expiry = new(2026, 8, 14, 9, 30, 0, DateTimeKind.Utc);

    private static BootstrapInvitationMessage AMessage(
        string tenantName = "Atlas Group",
        string email = "admin@atlas.example") => new(
            TenantName: tenantName,
            Email: email,
            ActivationLink: "http://localhost:3000/activate-invitation?credential=sel.secret",
            ExpiresAtUtc: Expiry);

    [Fact]
    public void Tenant_names_cannot_inject_markup()
    {
        var rendered = BootstrapInvitationTemplate.Render(
            AMessage(tenantName: "<script>alert(1)</script>"));

        Assert.DoesNotContain("<script>", rendered.Html);
        Assert.Contains("&lt;script&gt;", rendered.Html);
    }
}
