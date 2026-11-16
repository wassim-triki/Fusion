using System.ComponentModel.DataAnnotations;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;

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

public sealed record PageContextDto(string Kind, string EmployeeKey, string Name, string? PhotoUrl, string? ManagerName, string? Start, bool History);

public sealed record FaceDto(string Name, string? PhotoUrl);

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
public sealed record ErrorEvent(string Code) : AskEvent;

public sealed record LookedAtDto(string Kind, string? Subject, int? Count);

// ── What an answer shows: always the lookups' own data, never numbers the model wrote ──

[JsonPolymorphic(TypeDiscriminatorPropertyName = "kind")]
[JsonDerivedType(typeof(PeopleBlock), "people")]
[JsonDerivedType(typeof(FigureBlock), "figure")]
[JsonDerivedType(typeof(TimelineBlock), "timeline")]
[JsonDerivedType(typeof(GoalsBlock), "goals")]
[JsonDerivedType(typeof(MeetingsBlock), "meetings")]
[JsonDerivedType(typeof(QuotesBlock), "quotes")]
[JsonDerivedType(typeof(ChangeDraftBlock), "change")]
[JsonDerivedType(typeof(PraiseDraftBlock), "praise")]
public abstract record AnswerBlock;

/// <summary>
/// A person as a row. <c>Moment</c> (anniversary, joins, back) with <c>Date</c> and <c>Years</c> groups rows by when;
/// <c>Status</c> and <c>Progress</c> are a plan's.
/// </summary>
public sealed record PersonRow(string EmployeeKey, string? EmployeeId, string Name, string? PhotoUrl, string? JobTitle, string? Unit,
    string? Relation = null, string? Moment = null, string? Date = null, int? Years = null, string? Status = null, int? Progress = null);

public sealed record PeopleBlock(IReadOnlyList<PersonRow> People, int? Total) : AnswerBlock;

public sealed record FigureBar(string Label, decimal Value, string? Group);

/// <summary>A count split by a field, with what Open in Reports needs to ask the same.</summary>
public sealed record FigureBlock(decimal Total, string Unit, string GroupBy, string GroupLabel, string On, IReadOnlyList<FigureBar> Bars) : AnswerBlock;

public sealed record TimelineSegment(string From, string? To, string? Manager);

/// <summary>Who someone reported to over time; <c>Asked</c> pins the date the question named.</summary>
public sealed record TimelineBlock(PersonRow Person, string Start, string? Asked, string? AskedManager, string? AskedSince, IReadOnlyList<TimelineSegment> Segments) : AnswerBlock;

public sealed record GoalRow(string? Title, int Progress, string? Status);

public sealed record GoalsBlock(PersonRow? Person, string CycleName, int Progress, IReadOnlyList<GoalRow> Goals) : AnswerBlock;

public sealed record MeetingRow(string SeriesId, string EmployeeId, string Name, string? JobTitle, string? NextMeetingAt);

public sealed record MeetingsBlock(IReadOnlyList<MeetingRow> Meetings) : AnswerBlock;

/// <summary>What someone wrote, found by meaning (B-147 build 2b): goal, update, feedback, praise, agenda or note, and where it lives.</summary>
public sealed record QuoteRow(string Kind, string Text, string? Who, string? About, string? Date, string Href);

public sealed record QuotesBlock(IReadOnlyList<QuoteRow> Quotes) : AnswerBlock;

// ── Drafts (B-147 build 2, C3): nothing is made until the asker's one Confirm ──

/// <summary>
/// A change of manager for one or more people from a date, each checked by Core HR's own rules and rolled back. On
/// Confirm the window sends each ready item's <c>Request</c> as it is to Core HR's propose, which checks it again.
/// </summary>
public sealed record ChangeDraftBlock(string Date, PersonRow To, PersonRow? From, IReadOnlyList<ChangeDraftItem> Items, IReadOnlyList<TeamReach> Reach) : AnswerBlock;

/// <summary><c>ready</c>: made on Confirm; <c>approval</c>: sent for approval on Confirm; <c>refused</c>: Core HR said no, in <c>Message</c>.</summary>
public sealed record ChangeDraftItem(PersonRow Person, string State, string? Message, bool CanUndo, JsonObject? Request);

/// <summary>A manager's team before and after the draft: who is on it, who joins, and the counts.</summary>
public sealed record TeamReach(string Name, IReadOnlyList<FaceDto> Faces, IReadOnlyList<FaceDto> Joining, int Before, int After);

/// <summary>Praise drafted for the asker to read, edit and post (D2); the company's values to pick from.</summary>
public sealed record PraiseDraftBlock(IReadOnlyList<PersonRow> People, IReadOnlyList<PraiseValue> Values, string ValueId, string Message) : AnswerBlock;

public sealed record PraiseValue(string Id, string Name);
