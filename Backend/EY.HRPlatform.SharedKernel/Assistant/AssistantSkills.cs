using System.Security.Claims;
using System.Text.Json.Nodes;

namespace EY.HRPlatform.SharedKernel.Assistant;

// ── The plug (B-502): what a module tells Ask Fusion, and what a skill answers ──

/// <summary>
/// One thing a module lets Ask Fusion do for the asker. <c>Parameters</c> is the JSON schema of its arguments;
/// <c>Kind</c> names it in the window ("Looked at …"); <c>Subject</c> is the argument shown while it runs.
/// </summary>
public sealed record AssistantSkillDto(string Name, string Kind, string Description, JsonObject Parameters, string? Subject);

/// <summary>A page of the module's the model may point to for "where do I…", by the id the window knows.</summary>
public sealed record AssistantPageDto(string Id, string Description);

/// <summary>
/// What one module offers this asker: its skills, its pages, a few lines on when to use them, and whose page the asker
/// is on when the page is the module's.
/// </summary>
public sealed record AssistantManifestDto(IReadOnlyList<AssistantSkillDto> Skills, IReadOnlyList<AssistantPageDto> Pages, string? Guidance, PageContextDto? Context);

public sealed record SkillRunRequest(JsonObject? Arguments);

public static class SkillStates
{
    public const string Done = "done";
    public const string Empty = "empty";
    public const string Refused = "refused";
    public const string Failed = "failed";
}

/// <summary>
/// What one skill returned: what the model reads (compact, only this question's data) and what the window may show.
/// <c>People</c> are the rows the model may pick from by key; <c>DefaultPeople</c> are shown when it names none.
/// A <c>Draft</c> is always shown: it is what the asker confirms.
/// </summary>
public sealed record SkillResultDto
{
    public required string State { get; init; }
    public string? Subject { get; init; }
    public int? Count { get; init; }
    public JsonNode? Model { get; init; }
    public IReadOnlyList<PersonRow> People { get; init; } = [];
    public IReadOnlyList<PersonRow>? DefaultPeople { get; init; }
    public int? Total { get; init; }
    public AnswerBlock? Block { get; init; }
    public AnswerBlock? Draft { get; init; }

    public static SkillResultDto Ended(string state, string? subject = null) => new() { State = state, Subject = subject, Count = 0 };

    /// <summary>The module's own answer when it wasn't a yes: nothing there, outside the asker's reach, or unreadable.</summary>
    public static SkillResultDto Failed(GatewayStatus status, string? subject = null)
        => Ended(status switch { GatewayStatus.NotFound => SkillStates.Empty, GatewayStatus.Refused => SkillStates.Refused, _ => SkillStates.Failed }, subject);
}

/// <summary>
/// A skill: an adapter over the module's own public API, called through the Gateway as the asker, so reach, field rules
/// and company isolation stay in the endpoints that already enforce them. A skill can't reach further than the asker
/// could with their own calls.
/// </summary>
public abstract class AssistantSkill
{
    public abstract string Name { get; }
    public abstract string Kind { get; }
    public abstract string Description { get; }
    public virtual JsonObject Parameters => SkillSchema.Object();
    public virtual string? Subject => null;

    /// <summary>False leaves it out of the asker's list: a smaller prompt, and nothing offered that can only say no.</summary>
    public virtual bool IsOfferedTo(ClaimsPrincipal asker) => true;

    public abstract Task<SkillResultDto> RunAsync(JsonObject arguments, CancellationToken cancellationToken);

    public AssistantSkillDto Describe() => new(Name, Kind, Description, Parameters, Subject);
}

/// <summary>A module's pages, its guidance for the model, and whose page a path is, when the page is one of its own.</summary>
public interface IAssistantModule
{
    IReadOnlyList<AssistantPageDto> Pages { get; }
    string? Guidance { get; }
    Task<PageContextDto?> PageContextAsync(string? page, CancellationToken cancellationToken);
}
