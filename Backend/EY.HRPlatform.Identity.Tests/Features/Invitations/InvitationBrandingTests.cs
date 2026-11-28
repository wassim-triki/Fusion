using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Features.Branding;
using EY.HRPlatform.Identity.Features.Invitations;
using EY.HRPlatform.Identity.Features.TenantProvisioning;
using EY.HRPlatform.Identity.Features.WorkforceAccounts;
using EY.HRPlatform.SharedKernel.Notifications;

namespace EY.HRPlatform.Identity.Tests.Features.Invitations;

public class InvitationBrandingTests
{
    private static readonly byte[] Logo = Controllers.BrandControllerTests.Png();

    private static CanonicalInvitation Invitation(InvitationPurpose purpose, string language, InvitationBrand? brand) => new(
        purpose, "Atlas Group", "http://localhost:3000/invite/accept?token=x",
        new DateTime(2026, 11, 6, 9, 30, 0, DateTimeKind.Utc), RecipientName: "Casey", Language: language, Brand: brand);

    [Fact]
    public void A_workforce_invitation_carries_the_company_name_logo_and_colour()
    {
        var rendered = CanonicalInvitationRenderer.Render(
            Invitation(InvitationPurpose.WorkforceAccount, "en", new InvitationBrand("#3e63dd", Logo)));

        Assert.Contains("cid:company-logo", rendered.Html);
        Assert.Contains("background:#3e63dd; color:#ffffff;", rendered.Html);
        Assert.Contains("Atlas Group · Sent with Fusion", rendered.Text);
        Assert.Equal(FusionEmailLayout.LogoContentId, Assert.Single(rendered.Images).ContentId);
    }

    [Fact]
    public void A_light_colour_gets_dark_text()
    {
        var rendered = CanonicalInvitationRenderer.Render(
            Invitation(InvitationPurpose.WorkforceAccount, "en", new InvitationBrand("#ffd84d", null)));
        Assert.Contains("background:#ffd84d; color:#22242b;", rendered.Html);
        Assert.Empty(rendered.Images);
    }

    [Fact]
    public void In_arabic_the_invitation_reads_right_to_left_on_the_gregorian_calendar()
    {
        var rendered = CanonicalInvitationRenderer.Render(
            Invitation(InvitationPurpose.WorkforceAccount, "ar", new InvitationBrand(null, null)));

        Assert.Contains("lang=\"ar\" dir=\"rtl\"", rendered.Html);
        Assert.Equal("مرحبًا بك في Atlas Group", rendered.Subject);
        Assert.Contains("Casey، اختر كلمة مرور", rendered.Text);
        Assert.Contains("6 نوفمبر", rendered.Text);
        Assert.Contains("background:#ffe600; color:#22242b;", rendered.Html);
    }

    [Fact]
    public void In_french_the_expiry_is_written_the_french_way()
    {
        var rendered = CanonicalInvitationRenderer.Render(Invitation(InvitationPurpose.TenantAdministratorRecovery, "fr", null));
        Assert.Equal("Rétablissez l'accès administrateur à Atlas Group", rendered.Subject);
        Assert.Contains("Ce lien est valable jusqu'au 6 nov.", rendered.Text);
    }

    [Fact]
    public void The_first_administrators_smtp_invitation_carries_the_company_colour_and_inline_logo()
    {
        var invitation = Invitation(InvitationPurpose.OrganizationBootstrap, "en", new InvitationBrand("#3e63dd", Logo));
        using var mail = SmtpBootstrapInvitationEmailSender.BuildMessage(
            new BootstrapInvitationMessage(invitation.TenantName, "casey@example.test", invitation.ActionUrl,
                invitation.ExpiresAtUtc, RecipientName: invitation.RecipientName,
                Branding: new InvitationBranding(invitation.Language, invitation.Brand!)),
            new BootstrapInvitationEmailOptions());

        var html = Assert.Single(mail.AlternateViews);
        var logo = Assert.Single(html.LinkedResources);
        Assert.Equal(FusionEmailLayout.LogoContentId, logo.ContentId);
        Assert.Equal("image/png", logo.ContentType.MediaType);
        using var bytes = new MemoryStream();
        logo.ContentStream.CopyTo(bytes);
        Assert.Equal(Logo, bytes.ToArray());
        using var reader = new StreamReader(html.ContentStream);
        var markup = reader.ReadToEnd();
        Assert.Contains($"cid:{logo.ContentId}", markup);
        Assert.Contains("background:#3e63dd; color:#ffffff;", markup);
        Assert.Contains("Atlas Group · Sent with Fusion", mail.Body);
    }

    [Fact]
    public void Every_language_has_every_line()
    {
        var catalog = NotificationCatalog.FromAssembly(typeof(CanonicalInvitationRenderer).Assembly,
            "EY.HRPlatform.Identity.Notifications.Text.invitation");
        var english = catalog.Entries["en"];
        foreach (var language in new[] { "fr", "ar" })
        {
            var entries = catalog.Entries[language];
            Assert.Equal(english.Keys.Order(), entries.Keys.Order());
            foreach (var (key, text) in english)
                Assert.True(NotificationCatalog.PlaceholdersOf(text).SetEquals(NotificationCatalog.PlaceholdersOf(entries[key])), $"{language} {key}");
        }
    }

    [Fact]
    public void The_workforce_smtp_invitation_carries_the_logo_inside_the_html_part()
    {
        using var mail = WorkforceInvitationMailAssembly.Build(
            new WorkforceInvitationEmailMessage(Guid.NewGuid(), Guid.NewGuid(), "Atlas Group", null, "casey@example.test", "Casey",
                "http://localhost:3000/invite/accept?token=x", DateTime.UtcNow.AddDays(7),
                new InvitationBranding("en", new InvitationBrand("#3e63dd", Logo))),
            new WorkforceInvitationEmailOptions { FromEmail = "no-reply@fusion.test", FromName = "Fusion" });

        var logo = Assert.Single(Assert.Single(mail.AlternateViews).LinkedResources);
        Assert.Equal(FusionEmailLayout.LogoContentId, logo.ContentId);
        Assert.Equal("image/png", logo.ContentType.MediaType);
    }
}
