using System.Globalization;
using System.Security.Claims;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using EY.HRPlatform.SharedKernel.Assistant;
using EY.HRPlatform.SharedKernel.Auth;

namespace EY.HRPlatform.Assistant.Skills;

/// <summary>
/// Which modules can plug into Ask Fusion, and where each serves its skills through the Gateway (<c>Assistant:Modules</c>,
/// module entitlement → route prefix, in the order they are asked). A module joins with a line here and its two endpoints.
/// </summary>
public sealed class AssistantModules(IReadOnlyList<(string Module, string Prefix)> modules)
{
    public IReadOnlyList<(string Module, string Prefix)> All => modules;

    public static AssistantModules From(IConfiguration configuration)
        => new(configuration.GetSection("Assistant:Modules").GetChildren()
            .Where(entry => !string.IsNullOrWhiteSpace(entry.Value))
            .Select(entry => (entry.Key, entry.Value!.Trim('/')))
            .ToList());
}

/// <summary>
/// Everything the asker's modules offer for one question: their skills (each with the modules that serve it; only
/// <see cref="SearchTextSkill"/> is served by several), pages, guidance and the page's context.
/// </summary>
public sealed class SkillCatalog(IReadOnlyDictionary<string, (IReadOnlyList<string> Prefixes, AssistantSkillDto Skill)> skills, IReadOnlyList<AssistantPageDto> pages,
    IReadOnlyList<string> guidance, PageContextDto? context)
{
    public static readonly SkillCatalog Empty = new(new Dictionary<string, (IReadOnlyList<string>, AssistantSkillDto)>(), [], [], null);

    public IReadOnlyDictionary<string, (IReadOnlyList<string> Prefixes, AssistantSkillDto Skill)> Skills => skills;
    public IReadOnlyList<AssistantPageDto> Pages => pages;
    public IReadOnlyList<string> Guidance => guidance;
    public PageContextDto? Context => context;

    /// <summary>The skills as tool definitions for the model.</summary>
    public JsonArray Tools() => new(skills.Values.Select(entry => (JsonNode)new JsonObject
    {
        ["type"] = "function",
        ["function"] = new JsonObject
        {
            ["name"] = entry.Skill.Name,
            ["description"] = entry.Skill.Description,
            ["parameters"] = entry.Skill.Parameters.DeepClone(),
        },
    }).ToArray());

    /// <summary>What the window shows while a skill runs: the argument the skill named, or how many when it is a list.</summary>
    public string? Subject(string name, JsonObject args)
        => skills.TryGetValue(name, out var entry) && entry.Skill.Subject is { } argument
            ? args[argument] switch
            {
                JsonArray list => list.Count.ToString(CultureInfo.InvariantCulture),
                JsonValue value => value.ToString(),
                _ => null,
            }
            : null;
}

/// <summary>
/// The plug's other end (B-502): asks each module the asker's company has for what it offers them, and runs a skill in
/// the module that offers it. Every call goes through the Gateway with the asker's own sign-in; the Assistant holds no
/// module's addresses, data shapes or rules.
/// </summary>
public sealed partial class ModuleSkills(FusionGateway gateway, AssistantModules modules, ILogger<ModuleSkills> logger)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    [GeneratedRegex("^[a-z][a-z0-9_]{1,47}$")]
    private static partial Regex SkillName();

    public async Task<SkillCatalog> LoadAsync(ClaimsPrincipal asker, string? page, CancellationToken cancellationToken)
    {
        var entitled = asker.GetModuleEntitlements().ToHashSet(StringComparer.OrdinalIgnoreCase);
        var plugged = modules.All.Where(module => entitled.Contains(module.Module)).ToList();
        var query = string.IsNullOrWhiteSpace(page) ? "" : $"?page={Uri.EscapeDataString(page)}";
        var manifests = await Task.WhenAll(plugged.Select(module => ManifestAsync(module.Prefix, query, cancellationToken)));

        var skills = new Dictionary<string, (IReadOnlyList<string>, AssistantSkillDto)>(StringComparer.Ordinal);
        var pages = new List<AssistantPageDto>();
        var guidance = new List<string>();
        PageContextDto? context = null;
        for (var i = 0; i < plugged.Count; i++)
        {
            if (manifests[i] is not { } manifest) continue;
            foreach (var skill in manifest.Skills ?? [])
            {
                if (skill is null || !SkillName().IsMatch(skill.Name ?? "") || skill.Parameters is null) continue;
                if (skills.TryAdd(skill.Name!, ([plugged[i].Prefix], skill))) continue;
                // Text search is one skill every module with text serves; the question goes to each (B-504).
                if (skill.Name == SearchTextSkill.SkillName) skills[skill.Name] = ([.. skills[skill.Name].Item1, plugged[i].Prefix], skills[skill.Name].Item2);
                else logger.LogWarning("Ask Fusion skill {Skill} is offered by two modules; the first one is used", skill.Name);
            }
            pages.AddRange((manifest.Pages ?? []).Where(item => item is not null && !pages.Any(seen => seen.Id == item.Id)));
            if (!string.IsNullOrWhiteSpace(manifest.Guidance)) guidance.Add(manifest.Guidance.Trim());
            context ??= manifest.Context;
        }
        return new SkillCatalog(skills, pages, guidance, context);
    }

    /// <summary>A module that refuses the asker, can't be reached or answers in another shape offers nothing.</summary>
    private async Task<AssistantManifestDto?> ManifestAsync(string prefix, string query, CancellationToken cancellationToken)
    {
        var response = await gateway.GetAsync($"{prefix}/assistant/skills{query}", cancellationToken);
        if (response.Status != GatewayStatus.Ok || response.Data is null) return null;
        try { return response.Data.Deserialize<AssistantManifestDto>(Json); }
        catch (JsonException) { return null; }
    }

    public async Task<LookupResult> RunAsync(SkillCatalog catalog, string id, string name, JsonObject args, CancellationToken cancellationToken)
    {
        if (!catalog.Skills.TryGetValue(name, out var entry)) return LookupResult.Ended(id, "unknown", SkillStates.Failed);
        if (entry.Prefixes.Count == 1) return new LookupResult(id, entry.Skill.Kind, await RunInAsync(entry.Prefixes[0], name, args, cancellationToken));
        var answers = await Task.WhenAll(entry.Prefixes.Select(prefix => RunInAsync(prefix, name, args, cancellationToken)));
        return new LookupResult(id, entry.Skill.Kind, SearchTextSkill.Merge(SkillJson.Arg(args, "query"), answers));
    }

    /// <summary>One module's answer; anything but a well-formed one is a failure of that module only.</summary>
    private async Task<SkillResultDto> RunInAsync(string prefix, string name, JsonObject args, CancellationToken cancellationToken)
    {
        var response = await gateway.PostAsync($"{prefix}/assistant/skills/{name}", new SkillRunRequest(args), cancellationToken);
        if (response.Status != GatewayStatus.Ok || response.Data is null)
            return SkillResultDto.Ended(response.Status == GatewayStatus.Refused ? SkillStates.Refused : SkillStates.Failed);
        try
        {
            var result = response.Data.Deserialize<SkillResultDto>(Json);
            return result is { State: SkillStates.Done or SkillStates.Empty or SkillStates.Refused or SkillStates.Failed }
                ? result
                : SkillResultDto.Ended(SkillStates.Failed);
        }
        catch (JsonException)
        {
            return SkillResultDto.Ended(SkillStates.Failed);
        }
    }
}

/// <summary>One skill's answer within this question: what the model reads, and what the window may show under the answer.</summary>
public sealed class LookupResult(string id, string kind, SkillResultDto result)
{
    public string Id => id;
    public string Kind => kind;
    public string State => result.State;
    public string? Subject => result.Subject;
    public int? Count => result.Count;
    public JsonNode Model => result.Model ?? new JsonObject();
    public AnswerBlock? Draft => State == SkillStates.Done ? result.Draft : null;

    public IReadOnlyList<FaceDto> Faces => result.People.Take(12).Select(person => new FaceDto(person.Name, person.PhotoUrl)).ToList();

    public static LookupResult Ended(string id, string kind, string state) => new(id, kind, SkillResultDto.Ended(state));

    /// <summary>The block to show, narrowed to the people the model named (in its order) and pinned to its date.</summary>
    public AnswerBlock? Block(IReadOnlyList<string>? keys, string? on)
    {
        if (State != SkillStates.Done) return null;
        if (result.Draft is not null) return result.Draft;
        if (result.Block is TimelineBlock timeline)
        {
            if (!SkillJson.IsDate(on)) return timeline;
            var segment = timeline.Segments.LastOrDefault(item => string.CompareOrdinal(item.From, on) <= 0 && (item.To is null || string.CompareOrdinal(on, item.To) < 0));
            return timeline with { Asked = on, AskedManager = segment?.Manager, AskedSince = segment?.From };
        }
        if (result.Block is not null) return result.Block;
        if (result.People.Count == 0) return null;
        var rows = keys is { Count: > 0 }
            ? keys.Select(key => result.People.FirstOrDefault(person => person.EmployeeKey == key)).OfType<PersonRow>().DistinctBy(person => person.EmployeeKey).ToList()
            : (result.DefaultPeople ?? result.People).ToList();
        return rows.Count == 0 ? null : new PeopleBlock(rows.Take(SkillJson.MaxRows).ToList(), result.Total);
    }
}
