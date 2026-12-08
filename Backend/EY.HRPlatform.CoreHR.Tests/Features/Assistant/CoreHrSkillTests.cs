using System.Net;
using System.Security.Claims;
using System.Text.Json.Nodes;
using EY.HRPlatform.CoreHR.Features.Assistant;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Assistant;
using Microsoft.Extensions.Logging.Abstractions;

namespace EY.HRPlatform.CoreHR.Tests.Features.Assistant;

/// <summary>
/// Core HR's skills for Ask Fusion (B-502): each reads Core HR's own endpoints through the Gateway as the asker, so what
/// the asker can't open never becomes a row, and nothing is changed until they confirm.
/// </summary>
public sealed class CoreHrSkillTests
{
    private readonly FakeGateway fake = new();
    private readonly TimeProvider clock = TimeProvider.System;

    private CoreHrPeople People() => new(fake.Client());

    private AssistantSkillHost Host() => new(
        [new FindPeopleSkill(fake.Client()), new PersonSkill(People()), new JobHistorySkill(fake.Client(), People(), clock), new CountPeopleSkill(fake.Client(), clock),
            new CompanyMomentsSkill(fake.Client(), clock), new MyTeamSkill(fake.Client()), new DraftManagerChangeSkill(fake.Client(), People(), clock)],
        new CoreHrAssistantModule(fake.Client()), NullLogger<AssistantSkillHost>.Instance);

    private static string Profile(string key, string id, string name, string? managerKey = null, params string[] reports) => new JsonObject
    {
        ["identity"] = new JsonObject { ["employeeKey"] = key, ["employeeId"] = id, ["displayName"] = name, ["photoUrl"] = null },
        ["work"] = new JsonObject { ["jobTitle"] = "Engineer", ["organizationName"] = "Platform" },
        ["employment"] = new JsonObject { ["start"] = "2021-03-01" },
        ["primaryManager"] = managerKey is null ? null : new JsonObject { ["employeeKey"] = managerKey, ["displayName"] = managerKey },
        ["directReports"] = new JsonArray(reports.Select(report => (JsonNode)new JsonObject { ["employeeKey"] = report, ["displayName"] = report }).ToArray()),
        ["directReportCount"] = reports.Length,
    }.ToJsonString();

    [Fact]
    public async Task The_manifest_offers_every_skill_and_names_a_person_page_only_when_the_asker_may_open_it()
    {
        fake.Answer("/api/corehr/employees/people/omar", Profile("omar", "e-omar", "Omar Mansour", "amira"));
        fake.Answer("/api/corehr/employees/people/omar/timeline", """{"timeline":[]}""");
        var manifest = await Host().ManifestAsync(new ClaimsPrincipal(), "/core/people/omar?tab=job", CancellationToken.None);

        Assert.Equal(["find_people", "person", "job_history", "count_people", "company_moments", "my_team", "draft_manager_change"], manifest.Skills.Select(skill => skill.Name));
        Assert.Contains(manifest.Pages, page => page.Id == "people");
        Assert.Equal(("omar", "Omar Mansour", "amira", true), (manifest.Context!.EmployeeKey, manifest.Context.Name, manifest.Context.ManagerName, manifest.Context.History));

        // Another company's person: Core HR's tenant filter answers 404, so the page names nobody.
        Assert.Null((await Host().ManifestAsync(new ClaimsPrincipal(), "/core/people/other-company-person", CancellationToken.None)).Context);
        Assert.Null(await Host().RunAsync(new ClaimsPrincipal(), "no_such_skill", [], CancellationToken.None));
    }

    [Fact]
    public async Task Moments_and_people_are_read_as_the_asker_and_shaped_into_rows()
    {
        fake.Answer("/api/corehr/me/around?days=30",
            """[{"kind":"Anniversary","date":"2026-11-15","employeeId":"e1","employeeKey":"aymen","displayName":"Aymen Ben Salem","jobTitle":"Recruitment Partner","photoUrl":null,"years":3}]""");
        fake.Answer("/api/corehr/search?q=omar",
            """{"people":[{"employeeKey":"omar","employeeId":"e2","displayName":"Omar Mansour","photoUrl":null,"jobTitle":"VP, Engineering","unitName":"Engineering","relation":"Report"}],"peopleTotal":1,"units":[],"places":[]}""");

        var moments = await Host().RunAsync(new ClaimsPrincipal(), "company_moments", new JsonObject { ["days"] = 30 }, CancellationToken.None);
        var row = Assert.Single(moments!.People);
        Assert.Equal((SkillStates.Done, "aymen", 3, "anniversary"), (moments.State, row.EmployeeKey, row.Years, row.Moment));

        var found = await Host().RunAsync(new ClaimsPrincipal(), "find_people", new JsonObject { ["query"] = " omar " }, CancellationToken.None);
        Assert.Equal((SkillStates.Done, "Report", 1), (found!.State, Assert.Single(found.People).Relation, found.Total));
        Assert.All(fake.Calls, call => Assert.Equal("Bearer asker-token", call.Authorization));
    }

    [Fact]
    public async Task A_refused_read_is_refused_and_a_key_that_is_not_one_never_becomes_part_of_an_address()
    {
        fake.Answer("/api/corehr/employees/people/someone-else/timeline", "{}", HttpStatusCode.Forbidden);
        var refused = await Host().RunAsync(new ClaimsPrincipal(), "job_history", new JsonObject { ["employee_key"] = "someone-else" }, CancellationToken.None);
        Assert.Equal(SkillStates.Refused, refused!.State);
        Assert.Null(refused.Model);

        var before = fake.Calls.Count;
        Assert.Equal(SkillStates.Empty, (await Host().RunAsync(new ClaimsPrincipal(), "person", new JsonObject { ["employee_key"] = ".." }, CancellationToken.None))!.State);
        Assert.Equal(SkillStates.Empty, (await Host().RunAsync(new ClaimsPrincipal(), "job_history", new JsonObject { ["employee_key"] = "x/../../identity" }, CancellationToken.None))!.State);
        Assert.Null((await Host().ManifestAsync(new ClaimsPrincipal(), "/core/people/..", CancellationToken.None)).Context);
        Assert.DoesNotContain(fake.Calls.Skip(before), call => call.PathAndQuery.Contains("/employees", StringComparison.Ordinal));
    }

    [Fact]
    public async Task A_history_hidden_from_someone_who_can_open_the_person_is_not_theirs_to_see_and_an_unknown_person_has_none()
    {
        fake.Answer("/api/corehr/employees/people/E-0000000000000000000000000000000a/timeline", "{}", HttpStatusCode.NotFound);
        fake.Answer("/api/corehr/employees/people/E-0000000000000000000000000000000a", Profile("E-0000000000000000000000000000000a", "e-0a", "Ahmed Ben Slimane"));
        var hidden = await Host().RunAsync(new ClaimsPrincipal(), "job_history", new JsonObject { ["employee_key"] = "E-0000000000000000000000000000000a" }, CancellationToken.None);
        Assert.Equal(SkillStates.Refused, hidden!.State);

        fake.Answer("/api/corehr/employees/people/E-0000000000000000000000000000000b/timeline", "{}", HttpStatusCode.NotFound);
        fake.Answer("/api/corehr/employees/people/E-0000000000000000000000000000000b", "{}", HttpStatusCode.NotFound);
        var unknown = await Host().RunAsync(new ClaimsPrincipal(), "job_history", new JsonObject { ["employee_key"] = "E-0000000000000000000000000000000b" }, CancellationToken.None);
        Assert.Equal(SkillStates.Empty, unknown!.State);
    }

    [Fact]
    public async Task A_change_is_checked_person_by_person_as_the_asker_and_nothing_is_made()
    {
        fake.Answer("/api/corehr/employees/people/tarek", Profile("tarek", "m-tarek", "Tarek Ayari", null, "lina"));
        fake.Answer("/api/corehr/employees/people/mariam", Profile("mariam", "m-mariam", "Mariam Gharbi", null, "meriem", "sofiene", "salah"));
        fake.Answer("/api/corehr/employees/people/meriem", Profile("meriem", "e-meriem", "Meriem Haddad", "mariam"));
        fake.Answer("/api/corehr/employees/people/sofiene", Profile("sofiene", "e-sofiene", "Sofiene Jaziri", "mariam"));
        fake.Answer("/api/corehr/changes/people/meriem/check", """{"change":{},"approval":[],"canUndo":true}""");
        fake.Refuse("/api/corehr/changes/people/sofiene/check", HttpStatusCode.Forbidden, "You can propose changes for your team. Sofiene Jaziri isn't on it.");

        // Someone of another company: Core HR's tenant filter answers 404, so they are never named back or checked.
        var result = await Host().RunAsync(new ClaimsPrincipal(), "draft_manager_change", new JsonObject
        {
            ["employee_keys"] = new JsonArray("meriem", "sofiene", "other-company-person"), ["manager_key"] = "tarek", ["date"] = "2026-12-01",
        }, CancellationToken.None);

        var draft = Assert.IsType<ChangeDraftBlock>(result!.Draft);
        Assert.Equal("2026-12-01", draft.Date);
        Assert.Equal(["meriem", "sofiene"], draft.Items.Select(item => item.Person.EmployeeKey));
        Assert.Equal(("ready", true), (draft.Items[0].State, draft.Items[0].CanUndo));
        Assert.Equal("m-tarek", draft.Items[0].Request!["job"]!["managerEmployeeId"]!.GetValue<string>());
        Assert.True(draft.Items[0].Request!["throughAssistant"]!.GetValue<bool>());
        Assert.Equal(("refused", "You can propose changes for your team. Sofiene Jaziri isn't on it."), (draft.Items[1].State, draft.Items[1].Message));
        Assert.Null(draft.Items[1].Request);
        // Only the person who can move counts: Tarek's team 1 → 2, Mariam's 3 → 2.
        Assert.Equal([(1, 2), (3, 2)], draft.Reach.Select(team => (team.Before, team.After)));

        // Checked through Core HR's own rules, as the asker; nothing proposed, nothing for the other company.
        Assert.Equal(["/api/corehr/changes/people/meriem/check", "/api/corehr/changes/people/sofiene/check"], fake.Posts.Select(post => post.PathAndQuery));
        Assert.Contains("\"managerEmployeeId\":\"m-tarek\"", fake.Posts.First().Body);
        Assert.DoesNotContain(fake.Calls, call => call.PathAndQuery.Contains("propose", StringComparison.Ordinal)
            || call.PathAndQuery.Contains("other-company-person/check", StringComparison.Ordinal));
    }
}
