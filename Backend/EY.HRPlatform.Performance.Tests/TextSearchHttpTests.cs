using System.Net;
using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Conversations;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>
/// Ask Fusion's text search (B-147 build 2b). Karim manages Rim; Leila is a colleague. Every text mentions the launch,
/// so only the read rules decide who finds what.
/// </summary>
public sealed class TextSearchHttpTests
{
    private static readonly EffectivePermissionGrant[] Employee = [new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self)];
    private static readonly EffectivePermissionGrant[] Manager =
        [new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self), new(PerformancePermissions.CycleView, PermissionScopes.DirectReports)];

    private static async Task<JsonElement> SearchAsync(HttpClient client, string q, HttpStatusCode expected = HttpStatusCode.OK)
    {
        var response = await client.GetAsync($"/api/performance/search/text?q={Uri.EscapeDataString(q)}");
        var text = await response.Content.ReadAsStringAsync();
        Assert.True(response.StatusCode == expected, $"{(int)response.StatusCode}: {text}");
        var json = JsonDocument.Parse(text).RootElement;
        return expected == HttpStatusCode.OK ? json.GetProperty("data") : json;
    }

    private static HashSet<string> Texts(JsonElement data) => data.GetProperty("hits").EnumerateArray().Select(hit => hit.GetProperty("text").GetString()!).ToHashSet();

    [Fact]
    public async Task Each_asker_finds_only_the_text_Performance_lets_them_read_and_never_another_company()
    {
        await using var factory = new PerformanceApiFactory();
        var tenant = factory.Store.TenantId;
        var karim = factory.Core.Add("Karim Haddad").EmployeeId;
        var rim = factory.Core.Add("Rim Mahjoub", managerId: karim).EmployeeId;
        var leila = factory.Core.Add("Leila Baccouche").EmployeeId;
        var now = DateTime.UtcNow;
        await using (var db = factory.Store.NewContext())
        {
            db.Praise.Add(Praise.Give(Guid.NewGuid(), tenant, leila, "Leila Baccouche", Guid.NewGuid(), "Great launch, Rim!", [(rim, "Rim Mahjoub")], now));
            db.Praise.Add(Praise.Give(Guid.NewGuid(), tenant, leila, "Leila Baccouche", Guid.NewGuid(), "Thanks for the budget work", [(rim, "Rim Mahjoub")], now));
            // The same words twice are one hit.
            db.Praise.Add(Praise.Give(Guid.NewGuid(), tenant, leila, "Leila Baccouche", Guid.NewGuid(), "Great launch, Rim!", [(rim, "Rim Mahjoub")], now.AddDays(-1)));
            db.Feedback.Add(Feedback.Give(Guid.NewGuid(), tenant, leila, "Leila Baccouche", rim, "Rim Mahjoub", FeedbackVisibility.ManagerOnly,
                karim, "Karim Haddad", FeedbackSubject.None, "The launch slipped on Rim's side", now));
            var (series, meeting) = OneOnOneSeries.Start(tenant, karim, rim, OneOnOneCadence.Weekly, karim, now.AddHours(2), now);
            meeting.AddAgendaItem(Guid.NewGuid(), "Launch retro", karim, null, out _);
            // A starter topic's text is a key the client words: not the person's words, so never a hit.
            meeting.AddAgendaItem(Guid.NewGuid(), "theYearsPlan", karim, new AgendaSource(AgendaSourceKind.Starter, Guid.NewGuid(), null), out _);
            var note = OneOnOnePrivateNote.Create(tenant, meeting.Id, karim);
            note.Set("Worried about the launch dates", 0);
            db.OneOnOneSeries.Add(series);
            db.OneOnOneMeetings.Add(meeting);
            db.OneOnOnePrivateNotes.Add(note);
            await db.SaveChangesAsync();
        }
        var other = Guid.NewGuid();
        await using (var db = factory.Store.NewContext(TestTenantContext.WithTenant(other)))
        {
            db.Praise.Add(Praise.Give(Guid.NewGuid(), other, Guid.NewGuid(), "Someone Else", Guid.NewGuid(), "Another company's launch", [(Guid.NewGuid(), "X")], now));
            await db.SaveChangesAsync();
        }

        // The report: public praise and the 1:1's topics; not feedback kept for the manager, not the manager's own note.
        Assert.Equal(["Great launch, Rim!", "Launch retro"],
            Texts(await SearchAsync(factory.CreateAuthenticatedClient(employeeId: rim, permissions: Employee), "how did the launch go")).Order());
        Assert.Equal(2, (await SearchAsync(factory.CreateAuthenticatedClient(employeeId: rim, permissions: Employee), "launch")).GetProperty("hits").GetArrayLength());
        // The manager also reads the feedback addressed to them and their own note.
        Assert.Equal(["Great launch, Rim!", "Launch retro", "The launch slipped on Rim's side", "Worried about the launch dates"],
            Texts(await SearchAsync(factory.CreateAuthenticatedClient(employeeId: karim, permissions: Manager), "launch")).Order());
        // The author reads what she wrote; someone else's 1:1 stays closed.
        var asLeila = await SearchAsync(factory.CreateAuthenticatedClient(employeeId: leila, permissions: Employee), "launch");
        Assert.Equal(["Great launch, Rim!", "The launch slipped on Rim's side"], Texts(asLeila).Order());
        var praise = asLeila.GetProperty("hits").EnumerateArray().Single(hit => hit.GetProperty("kind").GetString() == "praise");
        Assert.Equal(("Leila Baccouche", "Rim Mahjoub"), (praise.GetProperty("who").GetString(), praise.GetProperty("about").GetString()));

        // Another company's text is never indexed from here nor found; off-topic text isn't a hit.
        Assert.DoesNotContain(factory.Embedder.Embedded, text => text.Contains("Another company", StringComparison.Ordinal));
        Assert.Empty((await SearchAsync(factory.CreateAuthenticatedClient(tenantId: other, employeeId: Guid.NewGuid(), permissions: Employee), "budget"))
            .GetProperty("hits").EnumerateArray());

        // Unchanged text isn't embedded again.
        var embedded = factory.Embedder.Embedded.Count;
        await SearchAsync(factory.CreateAuthenticatedClient(employeeId: rim, permissions: Employee), "launch");
        Assert.Equal(embedded, factory.Embedder.Embedded.Count);
    }

    [Fact]
    public async Task Someone_outside_Performance_is_refused_and_without_the_model_search_says_it_is_off()
    {
        await using var factory = new PerformanceApiFactory();
        var rim = factory.Core.Add("Rim Mahjoub").EmployeeId;
        await SearchAsync(factory.CreateAuthenticatedClient(employeeId: rim, permissions: Employee, modules: []), "launch", HttpStatusCode.Forbidden);

        factory.Embedder.IsAvailable = false;
        var off = await SearchAsync(factory.CreateAuthenticatedClient(employeeId: rim, permissions: Employee), "launch");
        Assert.False(off.GetProperty("available").GetBoolean());
    }
}
