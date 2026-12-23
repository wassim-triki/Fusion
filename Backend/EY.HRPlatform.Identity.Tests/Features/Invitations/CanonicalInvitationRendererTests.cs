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

    [Theory]
    [InlineData(InvitationPurpose.OrganizationBootstrap, "Casey, Atlas Group is ready for you",
        "Fusion has opened Atlas Group. You're its first administrator: set your password, then bring your people in from the spreadsheet you already keep.", "Set up Atlas Group",
        "You received an invitation to join Atlas Group.")]
    [InlineData(InvitationPurpose.TenantAdministratorRecovery, "Restore administrator access to Atlas Group",
        "Casey, use this link to get your administrator access back.", "Restore access",
        "You received an invitation to restore administrator access to Atlas Group.")]
    [InlineData(InvitationPurpose.WorkforceAccount, "Welcome to Atlas Group, Casey",
        "Your team is already on Fusion. Set a password to join them.", "Set up your account",
        "You received an invitation to join Atlas Group.")]
    public void Each_purpose_has_its_own_copy_and_the_same_action_in_both_parts(
        InvitationPurpose purpose, string heading, string lead, string action, string reason)
    {
        var rendered = CanonicalInvitationRenderer.Render(Invite(purpose, recipient: "Casey"));

        Assert.Contains("Atlas Group", rendered.Subject);
        Assert.DoesNotContain("Casey", rendered.Subject); // the subject leaves out the name
        Assert.StartsWith(heading, rendered.Text);
        Assert.Contains(lead, rendered.Text);
        Assert.Contains(System.Net.WebUtility.HtmlEncode(lead), rendered.Html);
        Assert.Contains($">{action}</a>", rendered.Html);
        Assert.Contains(reason, rendered.Text);
        Assert.Contains(reason, rendered.Html);
        Assert.Contains("This link works until 5 Dec", rendered.Text);
        Assert.Contains("This link works until 5 Dec", rendered.Html);
        Assert.Contains($"href=\"{Url}\"", rendered.Html);
        Assert.Contains(">Button not working? Use this link:<br /><a", rendered.Html);
        Assert.Contains($">{Url}</a>", rendered.Html);
        Assert.Contains(Url, rendered.Text);
    }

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
