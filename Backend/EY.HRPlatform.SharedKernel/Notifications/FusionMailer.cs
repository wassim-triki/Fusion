using System.Net;
using System.Net.Mail;
using System.Net.Mime;
using System.Text;

namespace EY.HRPlatform.SharedKernel.Notifications;

public sealed class FusionSmtpOptions
{
    public string Host { get; set; } = string.Empty;
    public int Port { get; set; } = 587;
    public string From { get; set; } = string.Empty;
    public bool UseSsl { get; set; } = true;
    public string? Username { get; set; }
    public string? Password { get; set; }
}

/// <summary>
/// One email on its way out. <paramref name="MessageId"/> is stable for the durable message, so a retry is the same
/// email. <paramref name="UnsubscribeUrl"/> is set for groups a person may turn off: it becomes the one-click
/// <c>List-Unsubscribe</c> header (RFC 8058) that mail apps show as "Unsubscribe". <paramref name="Calendar"/> is an
/// iCalendar invite (RFC 6047): mail apps offer it as an event to add, update or cancel.
/// </summary>
public sealed record FusionOutgoingEmail(string To, RenderedEmail Content, string MessageId, string? UnsubscribeUrl = null,
    FusionCalendarPart? Calendar = null);

/// <summary>An invite's iCalendar text and its method (REQUEST or CANCEL).</summary>
public sealed record FusionCalendarPart(string Ics, string Method);

/// <summary>Sends a Fusion email as HTML with its plain-text twin. Headers carry no business content.</summary>
public static class FusionMailer
{
    public static MailMessage Compose(FusionSmtpOptions smtp, FusionOutgoingEmail email)
    {
        var mail = new MailMessage
        {
            From = From(smtp.From, email.Content.SenderName),
            Subject = email.Content.Subject,
            SubjectEncoding = Encoding.UTF8,
            BodyEncoding = Encoding.UTF8,
            Body = email.Content.Text,
            IsBodyHtml = false,
        };
        mail.To.Add(email.To);
        mail.AlternateViews.Add(HtmlView(email.Content.Html, email.Content.Images));
        if (email.Calendar is { } calendar)
        {
            var type = new ContentType("text/calendar") { CharSet = "UTF-8" };
            type.Parameters.Add("method", calendar.Method);
            mail.AlternateViews.Add(AlternateView.CreateAlternateViewFromString(calendar.Ics, type));
            mail.Attachments.Add(new Attachment(new MemoryStream(Encoding.UTF8.GetBytes(calendar.Ics)), "invite.ics", "application/ics"));
        }
        mail.Headers.Add("Message-ID", email.MessageId);
        if (email.UnsubscribeUrl is not null)
        {
            mail.Headers.Add("List-Unsubscribe", $"<{email.UnsubscribeUrl}>");
            mail.Headers.Add("List-Unsubscribe-Post", "List-Unsubscribe=One-Click");
        }
        return mail;
    }

    /// <summary>
    /// The transport's address under the company's sender name when the email carries one. The name is one line (Identity
    /// refuses line breaks in it) and is encoded as UTF-8.
    /// </summary>
    public static MailAddress From(string address, string? senderName)
    {
        var from = new MailAddress(address);
        return string.IsNullOrWhiteSpace(senderName) ? from : new MailAddress(from.Address, senderName, Encoding.UTF8);
    }

    /// <summary>The HTML part, with the images it shows by <c>cid:</c> attached to it.</summary>
    public static AlternateView HtmlView(string html, IReadOnlyList<FusionEmailImage> images)
    {
        var view = AlternateView.CreateAlternateViewFromString(html, Encoding.UTF8, MediaTypeNames.Text.Html);
        foreach (var image in images)
        {
            view.LinkedResources.Add(new LinkedResource(new MemoryStream(image.Content), image.MediaType)
            {
                ContentId = image.ContentId,
                TransferEncoding = TransferEncoding.Base64,
            });
        }
        return view;
    }

    public static async Task SendAsync(FusionSmtpOptions smtp, FusionOutgoingEmail email, CancellationToken cancellationToken)
    {
        using var mail = Compose(smtp, email);
        using var client = new SmtpClient(smtp.Host, smtp.Port)
        {
            EnableSsl = smtp.UseSsl, DeliveryMethod = SmtpDeliveryMethod.Network, UseDefaultCredentials = false,
        };
        if (!string.IsNullOrWhiteSpace(smtp.Username))
            client.Credentials = new NetworkCredential(smtp.Username, smtp.Password ?? string.Empty);
        await DeliverAsync(client, mail, TimeSpan.FromSeconds(30), cancellationToken);
    }

    /// <summary>
    /// Sends within <paramref name="timeout"/>. <see cref="SmtpClient.Timeout"/> bounds only the synchronous
    /// <c>Send</c>: an async send to a relay that accepts the connection and then goes quiet waits for ever, so every
    /// async send goes through here (B-445).
    /// </summary>
    public static async Task DeliverAsync(SmtpClient client, MailMessage mail, TimeSpan timeout, CancellationToken cancellationToken)
    {
        using var bounded = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        bounded.CancelAfter(timeout);
        try
        {
            await client.SendMailAsync(mail, bounded.Token);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            throw new TimeoutException($"The mail server did not answer within {timeout.TotalSeconds:0} seconds.");
        }
    }
}
