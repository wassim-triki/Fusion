using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using EY.HRPlatform.SharedKernel.Assistant;

namespace EY.HRPlatform.Assistant.Answers;

/// <summary>An earlier question in this conversation and the answer's words (E3: one conversation, cleared on close).</summary>
public sealed record AskTurn([param: Required, MaxLength(500)] string Question, [param: MaxLength(1200)] string? Answer);

/// <summary>A question, the page it was asked on, and up to six earlier turns.</summary>
public sealed record AskRequest(
    [param: Required, MinLength(1), MaxLength(500)] string Question,
    [param: MaxLength(300)] string? Page,
    [param: MaxLength(6)] IReadOnlyList<AskTurn>? History);

/// <summary>Whether answers are on, and whose page the asker is on, so the window can name it.</summary>
public sealed record StartDto(string Answers, PageContextDto? Context);

/// <summary><c>on</c>; <c>off</c>: the company turned them off; <c>unavailable</c>: AI can't be reached right now.</summary>
public static class AnswersState
{
    public const string On = "on";
    public const string Off = "off";
    public const string Unavailable = "unavailable";
}

// ── The stream: one JSON object per line ──

[JsonPolymorphic(TypeDiscriminatorPropertyName = "type")]
[JsonDerivedType(typeof(LookupEvent), "lookup")]
[JsonDerivedType(typeof(AnswerEvent), "answer")]
[JsonDerivedType(typeof(ErrorEvent), "error")]
public abstract record AskEvent;

/// <summary>A lookup starting (<c>running</c>) or ending (<c>done</c>, <c>empty</c>, <c>refused</c>, <c>failed</c>).</summary>
public sealed record LookupEvent(string Id, string Kind, string State, string? Subject = null, int? Count = null, IReadOnlyList<FaceDto>? Faces = null) : AskEvent;

/// <summary>The words, the real UI built from what the lookups returned, refinements, and what it looked at.</summary>
public sealed record AnswerEvent(string Text, IReadOnlyList<AnswerBlock> Blocks, IReadOnlyList<string> Pages, IReadOnlyList<string> Followups,
    IReadOnlyList<LookedAtDto> LookedAt, string AsOf) : AskEvent;

/// <summary><c>off</c>, <c>unavailable</c>, <c>busy</c> or <c>failed</c>; the window says it in the person's words.</summary>
/// <param name="RetryInMinutes">When the AI's allowance is used up and the provider said when it frees up again.</param>
public sealed record ErrorEvent(string Code, int? RetryInMinutes = null) : AskEvent;

public sealed record LookedAtDto(string Kind, string? Subject, int? Count);
