using System.Text.Json.Nodes;
using System.Text.Json.Serialization;

namespace EY.HRPlatform.SharedKernel.Assistant;

// Ask Fusion's answer vocabulary (B-147, B-502): what a module's skill may put under an answer. Modules build these
// from their own data; the Assistant shows them and never writes rows of its own.

/// <summary>Whose page the asker is on, named by the module that owns the page.</summary>
public sealed record PageContextDto(string Kind, string EmployeeKey, string Name, string? PhotoUrl, string? ManagerName, string? Start, bool History);

public sealed record FaceDto(string Name, string? PhotoUrl);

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

/// <summary>
/// What someone wrote, found by meaning (B-147 build 2b, B-504): its kind (Performance: goal, update, feedback, praise,
/// agenda, note; Core HR: about, change, request), and where it lives. <c>Similarity</c> ranks quotes from several modules.
/// </summary>
public sealed record QuoteRow(string Kind, string Text, string? Who, string? About, string? Date, string Href, double? Similarity = null);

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
