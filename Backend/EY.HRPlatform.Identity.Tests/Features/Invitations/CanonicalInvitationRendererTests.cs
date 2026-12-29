using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Features.Invitations;

namespace EY.HRPlatform.Identity.Tests.Features.Invitations;

public sealed class CanonicalInvitationRendererTests
{
    private const string Url = "https://app.fusion.local/activate/opaque-token";
    private static readonly DateTime Expiry = new(2026, 12, 5, 9, 30, 0, DateTimeKind.Utc);

    private static CanonicalInvitation Invite(
        InvitationPurpose purpose,
        string tenant = "Atlas Group",
        string url = Url,
        string? recipient = null)
        => new(purpose, tenant, url, Expiry, recipient);

    [Fact]
    public void Dynamic_values_are_html_escaped_and_text_stays_literal()
    {
        const string url = "https://app.fusion.local/activate?t=a&b=<x>";
        var rendered = CanonicalInvitationRenderer.Render(Invite(
            InvitationPurpose.WorkforceAccount,
            tenant: "Atlas <b>Group</b>",
            url: url,
            recipient: "O'Neil <script>"));

        Assert.Equal("Welcome to Atlas <b>Group</b>", rendered.Subject);
        Assert.Contains("Atlas &lt;b&gt;Group&lt;/b&gt;", rendered.Html);
        Assert.Contains("O&#39;Neil &lt;script&gt;", rendered.Html);
        Assert.Contains("https://app.fusion.local/activate?t=a&amp;b=&lt;x&gt;", rendered.Html);
        Assert.Contains("O'Neil <script>", rendered.Text);
        Assert.Contains(url, rendered.Text);
    }
}
