using EY.HRPlatform.Performance.Domain.Conversations;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.TextSearch;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Features.Search;

/// <summary>The kinds of free text Ask Fusion reads (B-147 build 2b).</summary>
public static class TextKinds
{
    public const string Goal = "goal";
    public const string Update = "update";
    public const string Feedback = "feedback";
    public const string Praise = "praise";
    public const string Agenda = "agenda";
    public const string PrivateNote = "note";
}

/// <summary>What Performance lets Ask Fusion find (B-504): the company's goals, updates, feedback, praise, 1:1 topics and private notes.</summary>
public sealed class PerformanceTextSources(PerformanceDbContext db) : ITextSources
{
    public async Task<IReadOnlyList<TextSource>> AllAsync(CancellationToken ct)
    {
        var all = new List<TextSource>();
        all.AddRange((await db.Objectives.AsNoTracking().Select(o => new { o.Id, o.Title, o.Description }).ToListAsync(ct))
            .Select(o => new TextSource(TextKinds.Goal, o.Id, string.IsNullOrWhiteSpace(o.Description) ? o.Title : o.Title + "\n" + o.Description)));
        all.AddRange((await db.ProgressUpdates.AsNoTracking().Where(u => u.ContextNote != null).Select(u => new { u.Id, u.ContextNote }).ToListAsync(ct))
            .Select(u => new TextSource(TextKinds.Update, u.Id, u.ContextNote)));
        all.AddRange((await db.Feedback.AsNoTracking().Select(f => new { f.Id, f.Message }).ToListAsync(ct))
            .Select(f => new TextSource(TextKinds.Feedback, f.Id, f.Message)));
        all.AddRange((await db.Praise.AsNoTracking().Where(p => p.DeletedAt == null).Select(p => new { p.Id, p.Message }).ToListAsync(ct))
            .Select(p => new TextSource(TextKinds.Praise, p.Id, p.Message)));
        all.AddRange((await db.OneOnOneAgendaItems.AsNoTracking().Select(a => new { a.Id, a.Text, a.Note, a.SourceKind }).ToListAsync(ct))
            .Select(a => new TextSource(TextKinds.Agenda, a.Id, AgendaText(a.Text, a.Note, a.SourceKind))));
        all.AddRange((await db.OneOnOnePrivateNotes.AsNoTracking().Select(n => new { n.Id, n.Text }).ToListAsync(ct))
            .Select(n => new TextSource(TextKinds.PrivateNote, n.Id, n.Text)));
        return all;
    }

    /// <summary>A 1:1 topic's words: a starter topic's text is a key the client words, so only its note is the person's.</summary>
    public static string? AgendaText(string text, string? note, AgendaSourceKind? source)
    {
        var topic = source == AgendaSourceKind.Starter ? null : text;
        return string.IsNullOrWhiteSpace(note) ? topic : topic is null ? note : topic + "\n" + note;
    }
}
