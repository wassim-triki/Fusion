using EY.HRPlatform.Identity.Domain.Entities;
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
        Assert.Equal("Atlas Group via Fusion", mail.From!.DisplayName);
        Assert.Equal("no-reply@fusion.test", mail.From.Address);
    }

    private static readonly BrandLook OwnWording = BrandLook.Of(
        null, null, null, null, null, null,
        emailSender: "{company} People", emailHeader: "band",
        invitationSubject: "{first}, your place at {company}", invitationHeading: "Hello {first} <welcome>",
        invitationIntro: "We're glad you're here.\nYour desk is ready.", invitationButton: "Come in",
        emailFooter: "{company} · 12 Rue du Lac, Tunis\nhelp@atlas.test");

    [Fact]
    public void A_company_invites_in_its_own_words_sender_header_and_footer()
    {
        var rendered = CanonicalInvitationRenderer.Render(
            Invitation(InvitationPurpose.WorkforceAccount, "en", new InvitationBrand("#3e63dd", Logo, OwnWording)));

        Assert.Equal("Casey, your place at Atlas Group", rendered.Subject);
        Assert.Equal("Atlas Group People", rendered.SenderName);
        Assert.Contains("Hello Casey &lt;welcome&gt;", rendered.Html);
        Assert.Contains("We&#39;re glad you&#39;re here.<br />Your desk is ready.", rendered.Html);
        Assert.Contains(">Come in</a>", rendered.Html);
        Assert.Contains("Atlas Group · 12 Rue du Lac, Tunis<br />help@atlas.test", System.Net.WebUtility.HtmlDecode(rendered.Html));
        Assert.Contains("Atlas Group · 12 Rue du Lac, Tunis\nhelp@atlas.test", rendered.Text.ReplaceLineEndings("\n"));
        // The band carries the logo and the name on the colour; the logo isn't drawn a second time above the heading.
        Assert.Contains("bgcolor=\"#3e63dd\"", rendered.Html);
        Assert.Contains("color:#ffffff; font-size:15px; line-height:20px; font-weight:700;\">Atlas Group</td>", rendered.Html);
        Assert.Single(System.Text.RegularExpressions.Regex.Matches(rendered.Html, "cid:company-logo"));
    }

    [Fact]
    public void Recovery_keeps_fusions_words_but_the_companys_sender_and_footer()
    {
        var rendered = CanonicalInvitationRenderer.Render(
            Invitation(InvitationPurpose.TenantAdministratorRecovery, "en", new InvitationBrand(null, null, OwnWording)));

        Assert.Equal("Restore administrator access to Atlas Group", rendered.Subject);
        Assert.Contains(">Restore access</a>", rendered.Html);
        Assert.Equal("Atlas Group People", rendered.SenderName);
        Assert.Contains("help@atlas.test", rendered.Text);
    }

    [Fact]
    public void Without_a_first_name_the_greeting_closes_up_and_a_centred_header_centres_the_heading()
    {
        var look = BrandLook.Of(null, null, null, null, null, null, null, "center", null, "{first}, welcome to {company}", null, null, null);
        var rendered = CanonicalInvitationRenderer.Render(
            Invitation(InvitationPurpose.OrganizationBootstrap, "en", new InvitationBrand(null, Logo, look)) with { RecipientName = null });

        Assert.Contains(">welcome to Atlas Group</h1>", rendered.Html);
        Assert.Contains("text-align:center;", rendered.Html);
        Assert.Contains("<table role=\"presentation\" align=\"center\"", rendered.Html);
        Assert.Equal("Set up Atlas Group on Fusion", rendered.Subject);
    }

    [Fact]
    public void The_first_administrators_invitation_comes_from_the_companys_sender()
    {
        var invitation = Invitation(InvitationPurpose.OrganizationBootstrap, "fr", new InvitationBrand(null, null, OwnWording));
        using var mail = SmtpBootstrapInvitationEmailSender.BuildMessage(
            new BootstrapInvitationMessage(invitation.TenantName, "casey@example.test", invitation.ActionUrl,
                invitation.ExpiresAtUtc, RecipientName: invitation.RecipientName,
                Branding: new InvitationBranding(invitation.Language, invitation.Brand!)),
            new BootstrapInvitationEmailOptions { FromEmail = "no-reply@fusion.test" });

        Assert.Equal("Atlas Group People", mail.From!.DisplayName);
        Assert.Equal("Casey, your place at Atlas Group", mail.Subject);
    }
}
