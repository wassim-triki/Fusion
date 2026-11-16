using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Features.Conversations;
using EY.HRPlatform.Performance.Features.Goals;
using EY.HRPlatform.Performance.Features.Security;
using EY.HRPlatform.Performance.Features.Security.Policies;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.Performance.Infrastructure.Search;
using EY.HRPlatform.SharedKernel.CQRS;
using EY.HRPlatform.SharedKernel.Multitenancy;
using EY.HRPlatform.SharedKernel.Results;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Features.Search;

// --- Contracts ------------------------------------------------------------------------------------

/// <param name="Kind">goal, update, feedback, praise, agenda (a 1:1 topic) or note (the asker's own 1:1 note).</param>
/// <param name="Who">Who wrote it, when the asker may know.</param>
/// <param name="About">The goal, the person it was for, or the other person in the 1:1.</param>
public sealed record TextHitDto(string Kind, Guid Id, string Text, string? Who, string? About, DateTime At, double Similarity,
    Guid? CycleId, Guid? ObjectiveId, Guid? SeriesId);

/// <param name="Available">False when the embedding model isn't installed here: text search is off, not empty.</param>
public sealed record TextSearchDto(bool Available, IReadOnlyList<TextHitDto> Hits);

/// <summary>
/// Ask Fusion's free-text search (B-147 build 2b): goals, goal updates, feedback, praise and 1:1 notes, by meaning, in
/// any of the company's languages. Only what the asker may read is ranked at all: each kind's own read policy picks
/// the candidates before the vectors are compared, so nothing else reaches the assistant.
/// </summary>
public sealed record TextSearchQuery(string Text, GoalActorContext Actor) : IQuery<Result<TextSearchDto>>
{
    public const int MaxTextLength = 200;
    public const int Take = 6;
    public const int Candidates = 40;
    /// <summary>e5 scores sit high; below this a hit is about something else.</summary>
    public const double Minimum = 0.78;
}

// --- Handler --------------------------------------------------------------------------------------

public sealed class TextSearchHandler(PerformanceDbContext db, PerformanceViewer viewer, TextIndex index, ITextVectorStore store,
    ITextEmbedder embedder, ITenantContext tenant) : IQueryHandler<TextSearchQuery, Result<TextSearchDto>>
{
    private const int MaxSnippet = 600;

    public async Task<Result<TextSearchDto>> Handle(TextSearchQuery request, CancellationToken ct)
    {
        if (!embedder.IsAvailable) return Result.Success(new TextSearchDto(false, []));
        var text = request.Text.Trim();
        if (text.Length > TextSearchQuery.MaxTextLength) text = text[..TextSearchQuery.MaxTextLength];
        if (text.Length == 0 || !tenant.IsResolved) return Result.Success(new TextSearchDto(true, []));

        await index.SyncAsync(ct);
        var readable = await ReadableAsync(request.Actor, ct);
        var hits = await store.NearestAsync(tenant.TenantId, embedder.Embed(text, query: true), readable.Keys, TextSearchQuery.Minimum,
            TextSearchQuery.Candidates, ct);
        var shown = new List<TextHitDto>();
        foreach (var hit in hits)
        {
            if (shown.Count == TextSearchQuery.Take) break;
            if (!readable.TryGetValue(hit.SourceId, out var project) || await project(ct) is not { } dto) continue;
            // A goal copied into many plans or a topic carried from meeting to meeting is one hit.
            if (shown.Any(seen => seen.Kind == dto.Kind && seen.Text == dto.Text)) continue;
            shown.Add(dto with { Similarity = Math.Round(hit.Similarity, 3) });
        }
        return Result.Success(new TextSearchDto(true, shown));
    }

    private delegate Task<TextHitDto?> Project(CancellationToken ct);

    /// <summary>Every text id the asker may read, each with how to show it. The kinds' own policies decide.</summary>
    private async Task<Dictionary<Guid, Project>> ReadableAsync(GoalActorContext actor, CancellationToken ct)
    {
        var me = actor.CallerEmployeeId;
        var readable = new Dictionary<Guid, Project>();

        // Goals: the one objective policy, cycle by cycle; their updates follow the stricter progress-history rule.
        var withHistory = new Dictionary<Guid, Objective>();
        foreach (var cycle in await db.Cycles.AsNoTracking().ToListAsync(ct))
        {
            var cycleViewer = await viewer.ForCycleAsync(cycle, actor, ct);
            var inCycle = await ObjectivePolicy.Readable(db.Objectives.AsNoTracking(), db.EmployeePlans, cycleViewer)
                .Where(o => o.CycleId == cycle.Id).ToListAsync(ct);
            var planIds = inCycle.Select(o => o.EmployeePlanId).OfType<Guid>().Distinct().ToList();
            var plans = planIds.Count == 0 ? [] : await db.EmployeePlans.AsNoTracking().Include(p => p.Decisions)
                .Where(p => planIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, ct);
            foreach (var objective in inCycle)
            {
                readable[objective.Id] = _ => Task.FromResult<TextHitDto?>(new TextHitDto(TextKinds.Goal, objective.Id,
                    Snippet(string.IsNullOrWhiteSpace(objective.Description) ? objective.Title : objective.Title + "\n" + objective.Description),
                    null, objective.Title, objective.CreatedAt, 0, objective.CycleId, objective.Id, null));
                var plan = objective.EmployeePlanId is Guid planId ? plans.GetValueOrDefault(planId) : null;
                if (ObjectivePolicy.CanReadProgressHistory(cycleViewer, objective, plan)) withHistory[objective.Id] = objective;
            }
        }
        var historyIds = withHistory.Keys.ToList();
        var updates = historyIds.Count == 0 ? [] : await db.ProgressUpdates.AsNoTracking()
            .Where(u => historyIds.Contains(u.ObjectiveId) && u.ContextNote != null)
            .Select(u => new { u.Id, u.ObjectiveId, u.ContextNote, u.RecordedAt }).ToListAsync(ct);
        foreach (var update in updates)
        {
            var objective = withHistory[update.ObjectiveId];
            readable[update.Id] = _ => Task.FromResult<TextHitDto?>(new TextHitDto(TextKinds.Update, update.Id, Snippet(update.ContextNote!),
                null, objective.Title, update.RecordedAt, 0, objective.CycleId, objective.Id, null));
        }

        // Feedback: the one feedback policy, with the asker's current reports from Core HR.
        var feedbackViewer = await new FeedbackReader(db, viewer).ViewerAsync(
            new FeedbackActor(me, actor.IsAdmin, actor.CanReviewReports, actor.HasOrgManageGrant, actor.CanPublishStrategy), ct);
        foreach (var id in await FeedbackPolicy.Readable(db.Feedback.AsNoTracking(), feedbackViewer).Select(f => f.Id).ToListAsync(ct))
            readable[id] = async token => await db.Feedback.AsNoTracking().Where(f => f.Id == id)
                .Select(f => new TextHitDto(TextKinds.Feedback, f.Id, f.Message, f.AuthorName, f.ReceiverName, f.SentAt, 0, f.CycleId, f.ObjectiveId, null))
                .FirstOrDefaultAsync(token) is { } hit ? hit with { Text = Snippet(hit.Text) } : null;

        // Praise: public to every Performance entrant, until taken down.
        foreach (var id in await PraisePolicy.Readable(db.Praise.AsNoTracking()).Select(p => p.Id).ToListAsync(ct))
            readable[id] = async token =>
            {
                var praise = await db.Praise.AsNoTracking().Include(p => p.Recipients).FirstOrDefaultAsync(p => p.Id == id, token);
                return praise is null ? null : new TextHitDto(TextKinds.Praise, praise.Id, Snippet(praise.Message), praise.AuthorName,
                    string.Join(", ", praise.Recipients.Select(r => r.Name)), praise.GivenAt, 0, null, null, null);
            };

        // 1:1s: topics belong to the series' two people; a private note only to its author.
        var series = await OneOnOnePolicy.Readable(db.OneOnOneSeries.AsNoTracking(), me)
            .Select(s => new { s.Id, Name = s.ManagerEmployeeId == me ? s.ReportName : s.ManagerName }).ToDictionaryAsync(s => s.Id, ct);
        if (series.Count > 0)
        {
            var seriesIds = series.Keys.ToList();
            var meetings = await db.OneOnOneMeetings.AsNoTracking().Where(m => seriesIds.Contains(m.SeriesId))
                .Select(m => new { m.Id, m.SeriesId, m.ScheduledAt }).ToDictionaryAsync(m => m.Id, ct);
            var meetingIds = meetings.Keys.ToList();
            var topics = await db.OneOnOneAgendaItems.AsNoTracking().Where(a => meetingIds.Contains(a.MeetingId))
                .Select(a => new { a.Id, a.MeetingId, a.Text, a.Note, a.SourceKind }).ToListAsync(ct);
            foreach (var topic in topics)
            {
                if (TextIndex.AgendaText(topic.Text, topic.Note, topic.SourceKind) is not { } words) continue;
                var meeting = meetings[topic.MeetingId];
                readable[topic.Id] = _ => Task.FromResult<TextHitDto?>(new TextHitDto(TextKinds.Agenda, topic.Id, Snippet(words),
                    null, With(series[meeting.SeriesId].Name), meeting.ScheduledAt, 0, null, null, meeting.SeriesId));
            }
            var notes = await db.OneOnOnePrivateNotes.AsNoTracking().Where(n => n.AuthorEmployeeId == me && meetingIds.Contains(n.MeetingId))
                .Select(n => new { n.Id, n.MeetingId, n.Text }).ToListAsync(ct);
            foreach (var note in notes)
            {
                var meeting = meetings[note.MeetingId];
                readable[note.Id] = _ => Task.FromResult<TextHitDto?>(new TextHitDto(TextKinds.PrivateNote, note.Id, Snippet(note.Text),
                    null, With(series[meeting.SeriesId].Name), meeting.ScheduledAt, 0, null, null, meeting.SeriesId));
            }
        }
        return readable;
    }

    private static string? With(string name) => string.IsNullOrWhiteSpace(name) ? null : name;

    private static string Snippet(string text)
    {
        text = text.Trim();
        return text.Length <= MaxSnippet ? text : text[..MaxSnippet] + "…";
    }
}
