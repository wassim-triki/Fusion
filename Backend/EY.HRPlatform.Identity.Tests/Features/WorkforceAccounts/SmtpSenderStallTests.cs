using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Text;
using EY.HRPlatform.Identity.Features.WorkforceAccounts;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace EY.HRPlatform.Identity.Tests.Features.WorkforceAccounts;

/// <summary>
/// B-445: a relay that accepts the connection and then goes quiet must cost one send its bounded wait, not hold the
/// sender: the send fails within its timeout and the next one goes out.
/// </summary>
public sealed class SmtpSenderStallTests
{
    private static WorkforceInvitationEmailMessage AMessage() => new(
        InviteId: Guid.NewGuid(),
        TenantId: Guid.NewGuid(),
        TenantName: "Atlas Group",
        EmployeeId: Guid.NewGuid(),
        Email: "casey@atlas.example",
        RecipientName: "Casey Rivera",
        InviteLink: "http://localhost:3000/activate-invitation?credential=sel.secret",
        ExpiresAt: DateTime.UtcNow.AddDays(7),
        AccessProfileNames: ["Employee"]);

    private static SmtpWorkforceInvitationEmailSender Sender(int port) => new(
        Options.Create(new WorkforceInvitationEmailOptions
        {
            Enabled = true, SmtpHost = "127.0.0.1", SmtpPort = port, UseSsl = false, TimeoutMilliseconds = 1_000,
        }),
        NullLogger<SmtpWorkforceInvitationEmailSender>.Instance);

    [Fact]
    public async Task A_stalled_relay_fails_one_send_within_its_timeout_and_the_next_send_goes_out()
    {
        using var quiet = new TcpListener(IPAddress.Loopback, 0);
        quiet.Start();
        var held = new List<TcpClient>();
        _ = Task.Run(async () => { while (true) held.Add(await quiet.AcceptTcpClientAsync()); });

        var clock = Stopwatch.StartNew();
        var stalled = await Sender(((IPEndPoint)quiet.LocalEndpoint).Port).SendInviteAsync(AMessage(), CancellationToken.None);
        clock.Stop();

        Assert.Equal("Failed", stalled.Status);
        Assert.InRange(clock.Elapsed, TimeSpan.Zero, TimeSpan.FromSeconds(10));

        using var relay = new TcpListener(IPAddress.Loopback, 0);
        relay.Start();
        var received = AnswerOneMail(relay);
        var sent = await Sender(((IPEndPoint)relay.LocalEndpoint).Port).SendInviteAsync(AMessage(), CancellationToken.None);

        Assert.Equal("Sent", sent.Status);
        Assert.Contains("casey@atlas.example", await received);
        held.ForEach(client => client.Dispose());
    }

    /// <summary>The smallest SMTP conversation SmtpClient needs; returns what the client said.</summary>
    private static async Task<string> AnswerOneMail(TcpListener listener)
    {
        using var client = await listener.AcceptTcpClientAsync();
        await using var stream = client.GetStream();
        using var reader = new StreamReader(stream, Encoding.ASCII);
        await using var writer = new StreamWriter(stream, Encoding.ASCII) { AutoFlush = true, NewLine = "\r\n" };
        var said = new StringBuilder();
        await writer.WriteLineAsync("220 test ready");
        while (await reader.ReadLineAsync() is { } line)
        {
            said.AppendLine(line);
            var verb = line.Split(' ')[0].ToUpperInvariant();
            if (verb is "EHLO" or "HELO") await writer.WriteLineAsync("250 test");
            else if (verb == "DATA")
            {
                await writer.WriteLineAsync("354 go on");
                while (await reader.ReadLineAsync() is { } data && data != ".") said.AppendLine(data);
                await writer.WriteLineAsync("250 queued");
            }
            else if (verb == "QUIT") { await writer.WriteLineAsync("221 bye"); break; }
            else await writer.WriteLineAsync("250 ok");
        }
        return said.ToString();
    }
}
