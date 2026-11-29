using EY.HRPlatform.Identity.Features.WorkforceAccounts;

namespace EY.HRPlatform.Identity.Tests.Features.WorkforceAccounts;

/// <summary>
/// The workforce invitation is assembled from the one canonical renderer as a multipart
/// message — plain text body, HTML alternate — carrying Fusion branding and never the
/// legacy `EY HR Platform` name. This pins the 3.6 migration off the old inline HTML.
/// </summary>
public sealed class WorkforceInvitationMailAssemblyTests
{
    private static readonly DateTime Expiry = new(2026, 8, 24, 9, 30, 0, DateTimeKind.Utc);

    private static WorkforceInvitationEmailMessage AMessage(
        string? recipient = "Casey Rivera") => new(
            InviteId: Guid.NewGuid(),
            TenantId: Guid.NewGuid(),
            TenantName: "Atlas Group",
            EmployeeId: Guid.NewGuid(),
            Email: "casey@atlas.example",
            RecipientName: recipient,
            InviteLink: "http://localhost:3000/activate-invitation?credential=sel.secret",
            ExpiresAt: Expiry);

    [Fact]
    public void Rendered_workforce_invitation_uses_canonical_copy_and_fusion_branding()
    {
        var rendered = WorkforceInvitationMailAssembly.Render(AMessage());

        Assert.Equal("Welcome to Atlas Group", rendered.Subject);
        Assert.Contains("Casey Rivera, set a password to join your team on Fusion.", rendered.Html);
        Assert.Contains(">Set up your account</a>", rendered.Html);

        foreach (var body in new[] { rendered.Html, rendered.Text, rendered.Subject })
        {
            Assert.DoesNotContain("EY HR Platform", body);
        }
    }

    [Fact]
    public void The_assembled_mail_carries_text_body_and_html_alternate()
    {
        using var mail = WorkforceInvitationMailAssembly.Build(AMessage(), new WorkforceInvitationEmailOptions());

        Assert.False(mail.IsBodyHtml);
        Assert.StartsWith("Welcome to Atlas Group", mail.Body);
        Assert.DoesNotContain("<html", mail.Body, StringComparison.OrdinalIgnoreCase);
        Assert.Equal("casey@atlas.example", Assert.Single(mail.To).Address);
        Assert.Equal("Atlas Group via Fusion", mail.From!.DisplayName);

        var alternate = Assert.Single(mail.AlternateViews);
        Assert.Equal("text/html", alternate.ContentType.MediaType);

        using var reader = new StreamReader(alternate.ContentStream);
        var html = reader.ReadToEnd();
        Assert.Contains("<!doctype html>", html, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("Atlas Group", html);
    }
}
