using System.Text.Json.Nodes;
using EY.HRPlatform.Assistant.Answers;

namespace EY.HRPlatform.Assistant.Lookups;

/// <summary>
/// Ask Fusion's drafts (B-147 build 2, C3): it never acts alone. A change is checked person by person through Core HR's
/// own propose rules, rolled back; praise is written for the asker to read and edit. Nothing is made until the asker's
/// one Confirm in the window sends the module's own command, which checks everything again as them.
/// </summary>
public sealed partial class AssistantLookups
{
    public const int MaxDraftPeople = 10;
    public const int MaxPraisePeople = 5;

    private static JsonObject[] DraftTools() =>
    [
        Tool("draft_manager_change", "Draft a change of manager for one or more people from a date, for the asker to confirm. Each person is checked by Fusion's own rules (who the asker may change, approvals, dates); nothing changes until the asker confirms. Use it when the asker asks to move people to someone's team or give them a new manager.",
            Props(("employee_keys", new JsonObject
                {
                    ["type"] = "array", ["items"] = new JsonObject { ["type"] = "string" }, ["maxItems"] = MaxDraftPeople,
                    ["description"] = "The employee_keys of the people who move, from find_people, another lookup or the page context; never names.",
                }),
                ("manager_key", Str("The new manager's employee_key; never a name.")),
                ("date", Str("The first day with the new manager, YYYY-MM-DD. Today when the asker names no date."))),
            "employee_keys", "manager_key"),
        Tool("draft_praise", "Draft public praise for one to five colleagues, tagged with one of the company's values, for the asker to read, edit and post. Nothing is posted until they do.",
            Props(("employee_keys", new JsonObject
                {
                    ["type"] = "array", ["items"] = new JsonObject { ["type"] = "string" }, ["maxItems"] = MaxPraisePeople,
                    ["description"] = "The employee_keys of the people to praise; never names.",
                }),
                ("value", Str("Optional: the company value it shows, by name.")),
                ("message", Str("The praise in the asker's voice and language: one to three warm, specific sentences about what they did, from what the asker said. No hashtags or emoji."))),
            "employee_keys", "message"),
    ];

    private async Task<LookupResult> DraftManagerChangeAsync(string id, JsonObject args, CancellationToken ct)
    {
        const string kind = "draftChange";
        var date = IsDate(Arg(args, "date")) ? Arg(args, "date")! : Today();
        var managerKey = await ResolveKeyAsync(Arg(args, "manager_key"), ct);
        if (managerKey is null) return Ended(id, kind, "empty");
        var manager = await gateway.GetAsync($"api/corehr/employees/people/{Uri.EscapeDataString(managerKey)}", ct);
        if (manager.Status != LookupStatus.Ok) return Failed(id, kind, manager.Status);
        var to = ProfileRow(manager.Data!, managerKey);
        if (to.EmployeeId is null) return Ended(id, kind, "failed");

        var keys = new List<string>();
        foreach (var raw in Strings(args["employee_keys"]).Take(MaxDraftPeople))
            if (await ResolveKeyAsync(raw, ct) is { } key && key != to.EmployeeKey && !keys.Contains(key))
                keys.Add(key);
        if (keys.Count == 0) return Ended(id, kind, "empty", to.Name);

        var items = new List<ChangeDraftItem>();
        var fromManagers = new List<string?>();
        foreach (var key in keys)
        {
            var escaped = Uri.EscapeDataString(key);
            var profile = await gateway.GetAsync($"api/corehr/employees/people/{escaped}", ct);
            if (profile.Status != LookupStatus.Ok)
            {
                // Someone the asker can't open is never named back to them.
                continue;
            }
            var person = ProfileRow(profile.Data!, key);
            fromManagers.Add(S(profile.Data!["primaryManager"], "employeeKey"));
            var request = new JsonObject
            {
                ["job"] = new JsonObject { ["effectiveDate"] = date, ["managerEmployeeId"] = to.EmployeeId },
                ["throughAssistant"] = true,
            };
            var check = await gateway.PostAsync($"api/corehr/changes/people/{escaped}/check", request, ct);
            items.Add(check.Status switch
            {
                LookupStatus.Ok => new ChangeDraftItem(person,
                    (check.Data?["approval"] as JsonArray)?.Count > 0 ? "approval" : "ready", null,
                    check.Data?["canUndo"] is JsonValue undo && undo.TryGetValue<bool>(out var can) && can, request),
                LookupStatus.Refused or LookupStatus.Declined => new ChangeDraftItem(person, "refused", check.Message, false, null),
                _ => new ChangeDraftItem(person, "refused", null, false, null),
            });
        }
        if (items.Count == 0) return Ended(id, kind, "empty", to.Name);

        // Both teams before and after, when the asker may see them: one "from" manager only when everyone shares one.
        var moving = items.Where(item => item.State != "refused").Select(item => item.Person).ToList();
        var reach = new List<TeamReach>();
        var toReports = Items(manager.Data!["directReports"]).Select(report => S(report, "employeeKey")).ToHashSet();
        var joining = moving.Where(person => !toReports.Contains(person.EmployeeKey)).ToList();
        var toBefore = I(manager.Data!, "directReportCount") ?? toReports.Count;
        reach.Add(new TeamReach(to.Name, Faces(manager.Data!), joining.Select(person => new FaceDto(person.Name, person.PhotoUrl)).ToList(), toBefore, toBefore + joining.Count));
        PersonRow? from = null;
        if (fromManagers.Count > 0 && fromManagers.Distinct().Count() == 1 && fromManagers[0] is { } fromKey && fromKey != to.EmployeeKey && IsEmployeeKey(fromKey))
        {
            var fromProfile = await gateway.GetAsync($"api/corehr/employees/people/{Uri.EscapeDataString(fromKey)}", ct);
            if (fromProfile.Status == LookupStatus.Ok)
            {
                from = ProfileRow(fromProfile.Data!, fromKey);
                var leaving = moving.Select(person => person.EmployeeKey).ToHashSet();
                var stays = Items(fromProfile.Data!["directReports"]).Where(report => !leaving.Contains(S(report, "employeeKey") ?? "")).ToList();
                var fromBefore = I(fromProfile.Data!, "directReportCount") ?? Items(fromProfile.Data!["directReports"]).Count();
                reach.Add(new TeamReach(from.Name, stays.Take(6).Select(report => new FaceDto(S(report, "displayName") ?? "", S(report, "photoUrl"))).ToList(), [],
                    fromBefore, Math.Max(0, fromBefore - moving.Count)));
            }
        }

        var block = new ChangeDraftBlock(date, to, from, items, reach);
        return new LookupResult
        {
            Id = id, Kind = kind, Subject = to.Name, State = "done", Count = items.Count, People = items.Select(item => item.Person).ToList(),
            Draft = block,
            Model = new JsonObject
            {
                ["drafted"] = "A change of manager, shown to the asker with a Confirm button. Nothing has changed yet.",
                ["new_manager"] = to.Name, ["from"] = date,
                ["people"] = new JsonArray(items.Select(item => (JsonNode)new JsonObject
                {
                    ["name"] = item.Person.Name,
                    ["check"] = item.State switch
                    {
                        "ready" => "ready: changes on confirm",
                        "approval" => "goes for approval on confirm",
                        _ => "can't be made: " + (item.Message ?? "not allowed"),
                    },
                }).ToArray()),
            },
        };
    }

    private async Task<LookupResult> DraftPraiseAsync(string id, JsonObject args, CancellationToken ct)
    {
        const string kind = "draftPraise";
        var message = Arg(args, "message");
        if (message is null) return Ended(id, kind, "empty");
        if (message.Length > 500) message = message[..500].TrimEnd();

        // Reading the values is what the asker needs to give praise at all; Performance refuses anyone else.
        var values = await gateway.GetAsync("api/performance/values", ct);
        if (values.Status != LookupStatus.Ok) return Failed(id, kind, values.Status);
        var list = Items(values.Data).Select(value => new PraiseValue(S(value, "id") ?? "", S(value, "name") ?? ""))
            .Where(value => value.Id.Length > 0 && value.Name.Length > 0).ToList();
        if (list.Count == 0) return Ended(id, kind, "failed");
        var asked = Arg(args, "value");
        var value = list.FirstOrDefault(item => asked is not null && string.Equals(item.Name, asked, StringComparison.CurrentCultureIgnoreCase)) ?? list[0];

        var people = new List<PersonRow>();
        foreach (var raw in Strings(args["employee_keys"]).Take(MaxPraisePeople))
        {
            if (await ResolveKeyAsync(raw, ct) is not { } key || people.Any(person => person.EmployeeKey == key)) continue;
            var profile = await gateway.GetAsync($"api/corehr/employees/people/{Uri.EscapeDataString(key)}", ct);
            if (profile.Status == LookupStatus.Ok && ProfileRow(profile.Data!, key) is { EmployeeId: not null } person)
                people.Add(person);
        }
        if (people.Count == 0) return Ended(id, kind, "empty");

        return new LookupResult
        {
            Id = id, Kind = kind, Subject = string.Join(", ", people.Select(person => person.Name)), State = "done", Count = people.Count, People = people,
            Draft = new PraiseDraftBlock(people, list, value.Id, message),
            Model = new JsonObject
            {
                ["drafted"] = "Praise, shown to the asker to edit and post. Nothing is posted yet.",
                ["for"] = new JsonArray(people.Select(person => (JsonNode)JsonValue.Create(person.Name)!).ToArray()),
                ["value"] = value.Name,
            },
        };
    }

    private static PersonRow ProfileRow(JsonNode data, string key) => new(
        S(data["identity"], "employeeKey") ?? key, S(data["identity"], "employeeId"), S(data["identity"], "displayName") ?? "",
        S(data["identity"], "photoUrl"), S(data["work"], "jobTitle"), S(data["work"], "organizationName"));

    private static List<FaceDto> Faces(JsonNode data)
        => Items(data["directReports"]).Take(6).Select(report => new FaceDto(S(report, "displayName") ?? "", S(report, "photoUrl"))).ToList();

    private static IEnumerable<string> Strings(JsonNode? node)
        => (node as JsonArray ?? []).Select(item => (item as JsonValue)?.TryGetValue<string>(out var text) == true ? text : null).OfType<string>();
}
