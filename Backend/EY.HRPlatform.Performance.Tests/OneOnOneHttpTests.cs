using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Conversations;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Domain.Plans;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Domain.Progress;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Features.OneOnOnes;
using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>
/// performance-one-on-ones over HTTP: Karim manages Nour and Sami; Amira administers HR and manages Karim. Only the two
/// people in a series ever see it.
/// </summary>
public sealed class OneOnOneHttpTests
{
    private static readonly DateOnly Today = DateOnly.FromDateTime(DateTime.UtcNow);
    private static readonly EffectivePermissionGrant[] Employee = [new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self)];
    private static readonly EffectivePermissionGrant[] Manager =
        [new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self), new(PerformancePermissions.CycleView, PermissionScopes.DirectReports)];
    private static readonly EffectivePermissionGrant[] Admin =
        [new(PerformancePermissions.CycleView, PermissionScopes.Tenant), new(PerformancePermissions.CycleManage, PermissionScopes.Tenant),
         new(PerformancePermissions.ObjectiveSelfManage, PermissionScopes.Self)];

    private sealed record World(PerformanceApiFactory Factory, Guid Amira, Guid Karim, Guid Nour, Guid Sami, Guid Leila)
    {
        public HttpClient As(Guid employee, EffectivePermissionGrant[]? grants = null)
            => Factory.CreateAuthenticatedClient(employeeId: employee, permissions: grants ?? Employee);
    }

    private static World Arrange()
    {
        var factory = new PerformanceApiFactory();
        var amira = factory.Core.Add("Amira Khelifi").EmployeeId;
        var karim = factory.Core.Add("Karim Haddad", managerId: amira).EmployeeId;
        var nour = factory.Core.Add("Nour Trabelsi", managerId: karim).EmployeeId;
        var sami = factory.Core.Add("Sami Kefi", managerId: karim).EmployeeId;
        var leila = factory.Core.Add("Leila Baccouche", managerId: amira).EmployeeId;
        return new World(factory, amira, karim, nour, sami, leila);
    }

    private static async Task<JsonElement> DataAsync(HttpResponseMessage response, HttpStatusCode expected = HttpStatusCode.OK)
    {
        var body = await response.Content.ReadAsStringAsync();
        Assert.True(response.StatusCode == expected, $"{(int)response.StatusCode}: {body}");
        var json = JsonDocument.Parse(body).RootElement;
        // Successes return their data; failures return the envelope, whose details carry the code and any extra.
        return expected == HttpStatusCode.OK ? json.GetProperty("data") : json;
    }

    private static string? Code(JsonElement failure) => failure.GetProperty("details").GetProperty("code").GetString();

    private static async Task<JsonElement> StartAsync(World w, Guid caller, Guid with, EffectivePermissionGrant[] grants,
        HttpStatusCode expected = HttpStatusCode.OK, string? cadence = null)
        => await DataAsync(await w.As(caller, grants).PostAsJsonAsync("/api/performance/one-on-ones",
            new { withEmployeeId = with, cadence, firstMeetingAt = DateTime.UtcNow.AddHours(3) }), expected);

    private static JsonElement Upcoming(JsonElement series) => series.GetProperty("upcoming");
    private static Guid Id(JsonElement element) => element.GetProperty("id").GetGuid();

    /// <summary>The meeting is over: the reconciler completes it, as it does on its own, and the series is read back.</summary>
    private static async Task<JsonElement> CompleteAsync(World w, JsonElement series, HttpClient reader)
    {
        await using (var db = w.Factory.Store.NewContext())
        {
            var meetingId = Id(Upcoming(series));
            var at = (await db.OneOnOneMeetings.SingleAsync(m => m.Id == meetingId)).ScheduledAt;
            await OneOnOneReconciler.CompleteOverAsync(db, at + OneOnOneSchedule.Length + TimeSpan.FromMinutes(1), CancellationToken.None);
        }
        return await DataAsync(await reader.GetAsync($"/api/performance/one-on-ones/{Id(series)}"));
    }

    private static int Starters => OneOnOneStarters.Keys.Count;

    [Fact]
    public async Task The_report_starts_with_their_manager_who_is_notified_and_both_get_the_invite()
    {
        var w = Arrange();
        await using var _ = w.Factory;
        var series = await StartAsync(w, w.Nour, w.Karim, Employee);
        Assert.Equal("Report", series.GetProperty("viewerRole").GetString());
        Assert.Equal("EveryTwoWeeks", series.GetProperty("cadence").GetString());
        Assert.Equal("Upcoming", Upcoming(series).GetProperty("state").GetString());
        Assert.True(series.GetProperty("first").GetBoolean());
        // A first 1:1 opens on the starter agenda.
        var agenda = Upcoming(series).GetProperty("agenda").EnumerateArray().ToList();
        Assert.Equal(OneOnOneStarters.Keys, agenda.Select(i => i.GetProperty("text").GetString()));
        Assert.All(agenda, i => Assert.Equal("Starter", i.GetProperty("sourceKind").GetString()));

        await using var db = w.Factory.Store.NewContext();
        var notification = Assert.Single(await db.Notifications.Where(n => n.RecipientEmployeeId == w.Karim).ToListAsync());
        Assert.Equal($"/performance/one-on-ones/{Id(series)}", notification.Href);
        Assert.Equal(w.Nour, notification.ActorEmployeeId);
        Assert.Empty(await db.Notifications.Where(n => n.RecipientEmployeeId == w.Nour).ToListAsync());
        var invites = await db.OutboxMessages.Where(m => m.Kind == Domain.Notifications.PerformanceNotificationKind.OneOnOneInvite).ToListAsync();
        Assert.Equal(new[] { w.Karim, w.Nour }.OrderBy(x => x), invites.Select(m => m.RecipientEmployeeId).OrderBy(x => x));
    }

    [Fact]
    public async Task The_manager_starts_with_a_report_but_only_with_the_direct_reports_grant()
    {
        var w = Arrange();
        await using var _ = w.Factory;
        var refused = await StartAsync(w, w.Karim, w.Nour, Employee, HttpStatusCode.Forbidden);
        Assert.Equal("OneOnOne.Forbidden", Code(refused));
        var series = await StartAsync(w, w.Karim, w.Nour, Manager, cadence: "Weekly");
        Assert.Equal("Manager", series.GetProperty("viewerRole").GetString());
        Assert.Equal("Weekly", series.GetProperty("cadence").GetString());
    }

    [Fact]
    public async Task Someone_outside_the_reporting_line_and_a_second_active_series_are_refused()
    {
        var w = Arrange();
        await using var _ = w.Factory;
        Assert.Equal("OneOnOne.NotReportingLine", Code(await StartAsync(w, w.Nour, w.Sami, Employee, HttpStatusCode.BadRequest)));
        Assert.Equal("OneOnOne.NotReportingLine", Code(await StartAsync(w, w.Karim, w.Leila, Manager, HttpStatusCode.BadRequest)));

        var first = await StartAsync(w, w.Nour, w.Karim, Employee);
        var duplicate = await StartAsync(w, w.Karim, w.Nour, Manager, HttpStatusCode.Conflict);
        Assert.Equal("OneOnOne.AlreadyActive", Code(duplicate));
        Assert.Contains(Id(first).ToString(), duplicate.GetRawText());
    }

    [Fact]
    public async Task A_meeting_completes_once_when_over_carrying_what_was_not_noted_and_inviting_both_to_the_next()
    {
        var w = Arrange();
        await using var _ = w.Factory;
        var series = await StartAsync(w, w.Karim, w.Nour, Manager, cadence: "Weekly");
        var meeting = Upcoming(series);
        var karim = w.As(w.Karim, Manager);
        var noted = Guid.NewGuid();
        await DataAsync(await karim.PostAsJsonAsync($"/api/performance/one-on-ones/meetings/{Id(meeting)}/agenda",
            new { id = noted, text = "Vendor timeline", note = "Agreed to push to March." }));
        var open = Guid.NewGuid();
        await DataAsync(await karim.PostAsJsonAsync($"/api/performance/one-on-ones/meetings/{Id(meeting)}/agenda",
            new { id = open, text = "Training budget" }));

        var completed = await CompleteAsync(w, series, karim);
        var next = Upcoming(completed);
        Assert.NotEqual(Id(meeting), Id(next));
        Assert.Equal(meeting.GetProperty("scheduledAt").GetDateTime().AddDays(7), next.GetProperty("scheduledAt").GetDateTime());
        var past = Assert.Single(completed.GetProperty("past").EnumerateArray());
        Assert.True(past.GetProperty("agenda").EnumerateArray().Single(i => Id(i) == noted).GetProperty("discussed").GetBoolean());
        // Everything without a note carries over (the starters and the budget); the noted item stays behind.
        var carried = next.GetProperty("agenda").EnumerateArray().ToList();
        Assert.Equal(Starters + 1, carried.Count);
        Assert.Contains(carried, i => i.GetProperty("text").GetString() == "Training budget"
            && i.GetProperty("carriedFromAt").GetDateTime() == meeting.GetProperty("scheduledAt").GetDateTime());
        Assert.DoesNotContain(carried, i => i.GetProperty("text").GetString() == "Vendor timeline");
        Assert.False(completed.GetProperty("first").GetBoolean());

        // Noting the budget after the meeting takes its carried copy off the next agenda.
        var noteOpen = await DataAsync(await karim.PutAsJsonAsync($"/api/performance/one-on-ones/meetings/{Id(meeting)}/agenda/{open}/note",
            new { text = "Approved after all.", expectedRevision = 0u }));
        Assert.DoesNotContain(Upcoming(noteOpen).GetProperty("agenda").EnumerateArray(), i => i.GetProperty("text").GetString() == "Training budget");

        // A second pass finds nothing over; the next meeting's invite went to both.
        await using var db = w.Factory.Store.NewContext();
        Assert.Equal(0, await OneOnOneReconciler.CompleteOverAsync(db, DateTime.UtcNow.AddHours(4), CancellationToken.None));
        Assert.Equal(2, await db.OneOnOneMeetings.CountAsync());
        Assert.Equal(2, await db.OutboxMessages.CountAsync(m => m.Kind == Domain.Notifications.PerformanceNotificationKind.OneOnOneInvite
            && m.ResourceId == Id(next)));
    }

    [Fact]
    public async Task Private_notes_never_reach_the_other_person_and_actions_carry_over()
    {
        var w = Arrange();
        await using var _ = w.Factory;
        var series = await StartAsync(w, w.Karim, w.Nour, Manager);
        var meetingId = Id(Upcoming(series));
        var karim = w.As(w.Karim, Manager);
        var nour = w.As(w.Nour);

        await DataAsync(await karim.PutAsJsonAsync($"/api/performance/one-on-ones/meetings/{meetingId}/notes/private",
            new { text = "KARIM-PRIVATE-ASK-ABOUT-WORKLOAD", expectedRevision = 0u }));
        await DataAsync(await nour.PutAsJsonAsync($"/api/performance/one-on-ones/meetings/{meetingId}/notes/private",
            new { text = "NOUR-PRIVATE-MENTION-LEAVE", expectedRevision = 0u }));
        var itemId = Id(Upcoming(series).GetProperty("agenda").EnumerateArray().First());
        var noted = await DataAsync(await nour.PutAsJsonAsync($"/api/performance/one-on-ones/meetings/{meetingId}/agenda/{itemId}/note",
            new { text = "Agreed the vendor timeline.", expectedRevision = 0u }));
        Assert.True(Upcoming(noted).GetProperty("agenda").EnumerateArray().First().GetProperty("discussed").GetBoolean());
        var conflict = await DataAsync(await karim.PutAsJsonAsync($"/api/performance/one-on-ones/meetings/{meetingId}/agenda/{itemId}/note",
            new { text = "Other text", expectedRevision = 0u }), HttpStatusCode.Conflict);
        Assert.Contains("Agreed the vendor timeline.", conflict.GetRawText());

        var asNour = (await nour.GetStringAsync($"/api/performance/one-on-ones/{Id(series)}"));
        var asKarim = (await karim.GetStringAsync($"/api/performance/one-on-ones/{Id(series)}"));
        Assert.DoesNotContain("KARIM-PRIVATE", asNour);
        Assert.Contains("NOUR-PRIVATE", asNour);
        Assert.DoesNotContain("NOUR-PRIVATE", asKarim);
        Assert.Contains("KARIM-PRIVATE", asKarim);

        var actionId = Guid.NewGuid();
        await DataAsync(await karim.PostAsJsonAsync($"/api/performance/one-on-ones/{Id(series)}/actions",
            new { id = actionId, text = "Send the vendor draft", ownerEmployeeId = w.Nour, dueDate = Today.AddDays(2) }));
        var outsider = await karim.PostAsJsonAsync($"/api/performance/one-on-ones/{Id(series)}/actions",
            new { id = Guid.NewGuid(), text = "Someone else", ownerEmployeeId = w.Sami });
        Assert.Equal(HttpStatusCode.BadRequest, outsider.StatusCode);

        var completed = await CompleteAsync(w, series, karim);
        var carried = Assert.Single(Upcoming(completed).GetProperty("actions").EnumerateArray());
        Assert.Equal(actionId, carried.GetProperty("id").GetGuid());
        Assert.True(carried.GetProperty("carriedOver").GetBoolean());

        await using var db = w.Factory.Store.NewContext();
        Assert.Single(await db.Notifications.Where(n => n.RecipientEmployeeId == w.Nour && n.Kind == Domain.Notifications.PerformanceNotificationKind.OneOnOneActionAssigned).ToListAsync());
    }

    [Fact]
    public async Task An_action_handed_over_tells_its_new_owner_and_nobody_when_only_reworded()
    {
        var w = Arrange();
        await using var _ = w.Factory;
        var series = Id(await StartAsync(w, w.Karim, w.Nour, Manager));
        var karim = w.As(w.Karim, Manager);
        var actionId = Guid.NewGuid();
        await DataAsync(await karim.PostAsJsonAsync($"/api/performance/one-on-ones/{series}/actions",
            new { id = actionId, text = "Send the draft", ownerEmployeeId = w.Karim }));
        await DataAsync(await karim.PutAsJsonAsync($"/api/performance/one-on-ones/{series}/actions/{actionId}",
            new { text = "Send the vendor draft", ownerEmployeeId = w.Nour }));
        await DataAsync(await karim.PutAsJsonAsync($"/api/performance/one-on-ones/{series}/actions/{actionId}",
            new { text = "Send the final vendor draft", ownerEmployeeId = w.Nour }));

        await using var db = w.Factory.Store.NewContext();
        var told = await db.Notifications.SingleAsync(n => n.Kind == Domain.Notifications.PerformanceNotificationKind.OneOnOneActionAssigned);
        Assert.Equal(w.Nour, told.RecipientEmployeeId);
    }

    /// <summary>An approved plan for the person with one goal measured from 0 to 10 and standing at 4.</summary>
    private static async Task<Guid> GoalAsync(World w, Guid person, Guid manager, Guid? tenantId = null)
    {
        var tenant = tenantId ?? w.Factory.Store.TenantId;
        var start = Today.AddMonths(-2);
        await using var db = tenantId is Guid other ? w.Factory.Store.NewContext(TestTenantContext.WithTenant(other)) : w.Factory.Store.NewContext();
        var cycle = await db.Cycles.FirstOrDefaultAsync();
        if (cycle is null) db.Cycles.Add(cycle = PerformanceCycle.CreateDraft(tenant, "FY2027", start, Today.AddMonths(10), Today.AddDays(-10)).Activated());
        var participant = Participant.Create(tenant, cycle.Id, person, "Person", null, null, "Learning", manager, "Manager", false, start);
        var plan = EmployeePlan.Create(tenant, cycle.Id, participant.Id, person, "Person", "Learning", manager, "Manager");
        plan.Submit(person, new PlanSubmissionFacts(1, true, 100m, true, false, PlanAlignmentPolicy.Optional));
        plan.Approve(manager);
        var goal = Objective.CreateEmployee(tenant, cycle.Id, plan.Id, person, "Publish ten guides", null, null,
            start, cycle.EndDate, ObjectiveMeasurement.NumericTarget(0m, 10m, "guides"), 100m, null, null, start, cycle.EndDate);
        goal.ApplyNumericActual(4m);
        goal.ReportStatus(ObjectiveStatus.AtRisk, DateTime.UtcNow.AddDays(-3));
        db.Participants.Add(participant);
        db.EmployeePlans.Add(plan);
        db.Objectives.Add(goal);
        await db.SaveChangesAsync();
        return goal.Id;
    }

    [Fact]
    public async Task A_task_keeps_the_goal_it_was_agreed_under_and_only_the_report_s_own_goal_counts()
    {
        var w = Arrange();
        await using var _ = w.Factory;
        var nours = await GoalAsync(w, w.Nour, w.Karim);
        var samis = await GoalAsync(w, w.Sami, w.Karim);
        var elsewhere = await GoalAsync(w, w.Nour, w.Karim, Guid.NewGuid());
        var series = Id(await StartAsync(w, w.Karim, w.Nour, Manager));
        var karim = w.As(w.Karim, Manager);
        Task<HttpResponseMessage> Add(Guid goal) => karim.PostAsJsonAsync($"/api/performance/one-on-ones/{series}/actions",
            new { id = Guid.NewGuid(), text = "Book the reviewers", ownerEmployeeId = w.Nour, objectiveId = goal });

        await DataAsync(await Add(nours));
        Assert.Equal(HttpStatusCode.BadRequest, (await Add(samis)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Add(elsewhere)).StatusCode);

        var read = await DataAsync(await w.As(w.Nour).GetAsync($"/api/performance/one-on-ones/{series}"));
        var task = Assert.Single(Upcoming(read).GetProperty("actions").EnumerateArray());
        Assert.Equal(nours, task.GetProperty("objectiveId").GetGuid());
        // A goal counted in guides still shows how far along it is.
        var goal = Assert.Single(read.GetProperty("context").GetProperty("goals").EnumerateArray());
        Assert.Equal(40m, goal.GetProperty("percent").GetDecimal());
    }

    [Fact]
    public async Task Nobody_but_the_two_people_sees_a_series_HR_included()
    {
        var w = Arrange();
        await using var _ = w.Factory;
        var series = await StartAsync(w, w.Karim, w.Nour, Manager);
        var path = $"/api/performance/one-on-ones/{Id(series)}";

        Assert.Equal(HttpStatusCode.NotFound, (await w.As(w.Amira, Admin).GetAsync(path)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await w.As(w.Sami).GetAsync(path)).StatusCode);
        var foreign = w.Factory.CreateAuthenticatedClient(tenantId: Guid.NewGuid(), employeeId: w.Karim, permissions: Manager);
        Assert.Equal(HttpStatusCode.NotFound, (await foreign.GetAsync(path)).StatusCode);

        // Amira manages Karim (skip level above Nour) and administers HR: her list holds her own line, not theirs.
        var amiraList = await w.As(w.Amira, Admin).GetStringAsync("/api/performance/one-on-ones");
        Assert.DoesNotContain(Id(series).ToString(), amiraList);
        Assert.DoesNotContain(w.Nour.ToString(), amiraList);
    }

    [Fact]
    public async Task The_calendar_feed_lists_only_its_owner_s_meetings_and_dies_when_revoked_or_used_elsewhere()
    {
        var w = Arrange();
        await using var _ = w.Factory;
        await StartAsync(w, w.Karim, w.Nour, Manager);
        await StartAsync(w, w.Karim, w.Sami, Manager);
        var nour = w.As(w.Nour);
        var anonymous = w.Factory.CreateClient();

        var off = await DataAsync(await nour.GetAsync("/api/performance/one-on-ones/calendar-feed"));
        Assert.False(off.GetProperty("on").GetBoolean());
        var made = await DataAsync(await nour.PostAsync("/api/performance/one-on-ones/calendar-feed", null));
        var url = made.GetProperty("url").GetString()!;
        var path = new Uri(url).AbsolutePath;
        // The link and its events open at the company's address (B-543).
        Assert.StartsWith($"{FakeNotificationAudienceClient.CompanyAddress}/api/performance/calendar/", url);
        // The link shows once: reading the status again never returns it.
        Assert.Equal(JsonValueKind.Null, (await DataAsync(await nour.GetAsync("/api/performance/one-on-ones/calendar-feed"))).GetProperty("url").ValueKind);

        var feed = await anonymous.GetAsync(path);
        Assert.Equal(HttpStatusCode.OK, feed.StatusCode);
        Assert.Equal("text/calendar", feed.Content.Headers.ContentType?.MediaType);
        var ics = await feed.Content.ReadAsStringAsync();
        Assert.Contains("BEGIN:VCALENDAR", ics);
        Assert.Single(System.Text.RegularExpressions.Regex.Matches(ics, "BEGIN:VEVENT"));
        Assert.Contains("SUMMARY:1:1 with Karim Haddad", ics);
        Assert.Contains($"{FakeNotificationAudienceClient.CompanyAddress}/performance/one-on-ones/", ics);
        Assert.DoesNotContain("Sami", ics);

        // A guess, the same secret under another tenant, and a replaced link all read nothing.
        var token = path["/api/performance/calendar/".Length..^".ics".Length];
        var secret = token[(token.IndexOf('.') + 1)..];
        Assert.Equal(HttpStatusCode.NotFound, (await anonymous.GetAsync($"/api/performance/calendar/{Guid.NewGuid():N}.{secret}.ics")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await anonymous.GetAsync("/api/performance/calendar/not-a-token.ics")).StatusCode);
        var foreign = w.Factory.CreateAuthenticatedClient(tenantId: Guid.NewGuid(), employeeId: w.Nour, permissions: Employee);
        Assert.Equal(HttpStatusCode.NotFound, (await foreign.GetAsync(path)).StatusCode);
        await DataAsync(await nour.PostAsync("/api/performance/one-on-ones/calendar-feed", null));
        Assert.Equal(HttpStatusCode.NotFound, (await anonymous.GetAsync(path)).StatusCode);

        await DataAsync(await nour.DeleteAsync("/api/performance/one-on-ones/calendar-feed"));
        Assert.False((await DataAsync(await nour.GetAsync("/api/performance/one-on-ones/calendar-feed"))).GetProperty("on").GetBoolean());
    }

    [Fact]
    public async Task A_leaver_s_calendar_feed_reads_nothing()
    {
        var w = Arrange();
        await using var _ = w.Factory;
        await StartAsync(w, w.Karim, w.Nour, Manager);
        var made = await DataAsync(await w.As(w.Nour).PostAsync("/api/performance/one-on-ones/calendar-feed", null));
        var path = new Uri(made.GetProperty("url").GetString()!).AbsolutePath;
        var anonymous = w.Factory.CreateClient();
        Assert.Equal(HttpStatusCode.OK, (await anonymous.GetAsync(path)).StatusCode);

        w.Factory.Core.ById[w.Nour] = w.Factory.Core.ById[w.Nour] with { IsActive = false };
        Assert.Equal(HttpStatusCode.NotFound, (await anonymous.GetAsync(path)).StatusCode);
    }
}
