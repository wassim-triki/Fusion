using System.Text.Json.Nodes;
using EY.HRPlatform.SharedKernel.Assistant;
using static EY.HRPlatform.SharedKernel.Assistant.SkillJson;
using static EY.HRPlatform.SharedKernel.Assistant.SkillSchema;

namespace EY.HRPlatform.CoreHR.Features.Assistant;

/// <summary>
/// A change of manager drafted for the asker (B-147 build 2, C3): each person checked through Core HR's own propose
/// rules, rolled back. Nothing is made until the asker's one Confirm in the window sends Core HR's propose, which checks
/// everything again as them.
/// </summary>
public sealed class DraftManagerChangeSkill(FusionGateway gateway, CoreHrPeople people, TimeProvider clock) : AssistantSkill
{
    public const int MaxPeople = 10;

    public override string Name => "draft_manager_change";
    public override string Kind => "draftChange";
    public override string? Subject => "employee_keys";
    public override string Description => "Draft a change of manager for one or more people from a date, for the asker to confirm. Each person is checked by Fusion's own rules (who the asker may change, approvals, dates); nothing changes until the asker confirms. Use it when the asker asks to move people to someone's team or give them a new manager.";
    public override JsonObject Parameters => Object([
        ("employee_keys", Strings("The employee_keys of the people who move, from find_people, another lookup or the page context; never names.", MaxPeople)),
        ("manager_key", Str("The new manager's employee_key; never a name.")),
        ("date", Str("The first day with the new manager, YYYY-MM-DD. Today when the asker names no date."))], "employee_keys", "manager_key");

    public override async Task<SkillResultDto> RunAsync(JsonObject arguments, CancellationToken ct)
    {
        var date = Arg(arguments, "date") is { } asked && IsDate(asked) ? asked : Today(clock);
        var managerKey = await people.ResolveKeyAsync(Arg(arguments, "manager_key"), ct);
        if (managerKey is null) return SkillResultDto.Ended(SkillStates.Empty);
        var manager = await people.ProfileAsync(managerKey, ct);
        if (manager.Status != GatewayStatus.Ok) return SkillResultDto.Failed(manager.Status);
        var to = CoreHrPeople.ProfileRow(manager.Data!, managerKey);
        if (to.EmployeeId is null) return SkillResultDto.Ended(SkillStates.Failed);

        var keys = new List<string>();
        foreach (var raw in SkillJson.Strings(arguments["employee_keys"]).Take(MaxPeople))
            if (await people.ResolveKeyAsync(raw, ct) is { } key && key != to.EmployeeKey && !keys.Contains(key))
                keys.Add(key);
        if (keys.Count == 0) return SkillResultDto.Ended(SkillStates.Empty, to.Name);

        var items = new List<ChangeDraftItem>();
        var fromManagers = new List<string?>();
        foreach (var key in keys)
        {
            var profile = await people.ProfileAsync(key, ct);
            // Someone the asker can't open is never named back to them.
            if (profile.Status != GatewayStatus.Ok) continue;
            var person = CoreHrPeople.ProfileRow(profile.Data!, key);
            fromManagers.Add(S(profile.Data!["primaryManager"], "employeeKey"));
            var request = new JsonObject
            {
                ["job"] = new JsonObject { ["effectiveDate"] = date, ["managerEmployeeId"] = to.EmployeeId },
                ["throughAssistant"] = true,
            };
            var check = await gateway.PostAsync($"api/corehr/changes/people/{Uri.EscapeDataString(key)}/check", request, ct);
            items.Add(check.Status switch
            {
                GatewayStatus.Ok => new ChangeDraftItem(person,
                    (check.Data?["approval"] as JsonArray)?.Count > 0 ? "approval" : "ready", null,
                    check.Data?["canUndo"] is JsonValue undo && undo.TryGetValue<bool>(out var can) && can, request),
                GatewayStatus.Refused or GatewayStatus.Declined => new ChangeDraftItem(person, "refused", check.Message, false, null),
                _ => new ChangeDraftItem(person, "refused", null, false, null),
            });
        }
        if (items.Count == 0) return SkillResultDto.Ended(SkillStates.Empty, to.Name);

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
            var fromProfile = await people.ProfileAsync(fromKey, ct);
            if (fromProfile.Status == GatewayStatus.Ok)
            {
                from = CoreHrPeople.ProfileRow(fromProfile.Data!, fromKey);
                var leaving = moving.Select(person => person.EmployeeKey).ToHashSet();
                var stays = Items(fromProfile.Data!["directReports"]).Where(report => !leaving.Contains(S(report, "employeeKey") ?? "")).ToList();
                var fromBefore = I(fromProfile.Data!, "directReportCount") ?? Items(fromProfile.Data!["directReports"]).Count();
                reach.Add(new TeamReach(from.Name, stays.Take(6).Select(report => new FaceDto(S(report, "displayName") ?? "", S(report, "photoUrl"))).ToList(), [],
                    fromBefore, Math.Max(0, fromBefore - moving.Count)));
            }
        }

        return new SkillResultDto
        {
            State = SkillStates.Done, Subject = to.Name, Count = items.Count, People = items.Select(item => item.Person).ToList(),
            Draft = new ChangeDraftBlock(date, to, from, items, reach),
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

    private static List<FaceDto> Faces(JsonNode data)
        => Items(data["directReports"]).Take(6).Select(report => new FaceDto(S(report, "displayName") ?? "", S(report, "photoUrl"))).ToList();
}
