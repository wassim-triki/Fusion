using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Features.People.Changes;
using EY.HRPlatform.CoreHR.Infrastructure.Persistence;
using EY.HRPlatform.SharedKernel.CQRS;
using EY.HRPlatform.SharedKernel.Results;
using EY.HRPlatform.TextSearch;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.CoreHR.Features.Search;

/// <summary>The kinds of Core HR text Ask Fusion reads (B-504).</summary>
public static class CoreTextKinds
{
    public const string About = "about";
    public const string Change = "change";
    public const string Request = "request";
}

/// <summary>What Core HR lets Ask Fusion find: people's About, the notes on changes, and the words on change requests.</summary>
public sealed class CoreTextSources(CoreHRDbContext db) : ITextSources
{
    public async Task<IReadOnlyList<TextSource>> AllAsync(CancellationToken ct)
    {
        var all = new List<TextSource>();
        all.AddRange((await db.Employees.AsNoTracking().Where(e => e.About != null).Select(e => new { e.Id, e.About }).ToListAsync(ct))
            .Select(e => new TextSource(CoreTextKinds.About, e.Id, e.About)));
        all.AddRange((await db.WorkforceChanges.AsNoTracking().Where(c => c.Note != null && !c.IsCancelled).Select(c => new { c.Id, c.Note }).ToListAsync(ct))
            .Select(c => new TextSource(CoreTextKinds.Change, c.Id, c.Note)));
        all.AddRange((await db.WorkforceChangeRequests.AsNoTracking()
                .Select(r => new { r.Id, r.Description, r.Note, r.Reason, r.DeclineReason }).ToListAsync(ct))
            .Select(r => new TextSource(CoreTextKinds.Request, r.Id, RequestText(r.Description, r.Note, r.Reason, r.DeclineReason))));
        return all;
    }

    public static string RequestText(params string?[] parts) => string.Join("\n", parts.Where(part => !string.IsNullOrWhiteSpace(part)));
}

// --- Contracts ------------------------------------------------------------------------------------

/// <param name="Kind">about, change (a scheduled change's note) or request (a change request's words).</param>
/// <param name="Who">Who wrote it: the person for an About, whoever made the change or asked.</param>
/// <param name="About">Whom it is about, for a change or a request.</param>
/// <param name="EmployeeKey">Whose page it lives on, for an About or a change.</param>
public sealed record CoreTextHitDto(string Kind, Guid Id, string Text, string? Who, string? About, DateTime? At, double Similarity, string? EmployeeKey);

/// <param name="Available">False when the embedding model isn't installed here: text search is off, not empty.</param>
public sealed record CoreTextSearchDto(bool Available, IReadOnlyList<CoreTextHitDto> Hits);

/// <summary>Who is asking, as Core HR's own endpoints see them.</summary>
/// <param name="OpensProfiles">May open colleagues' profiles (the directory's right): every About.</param>
/// <param name="UpcomingBranchOf">The upcoming changes' rule: null for everyone's (People viewers), a manager's own id for their branch.</param>
/// <param name="SeesUpcoming">May read upcoming changes at all.</param>
public sealed record CoreTextActor(bool OpensProfiles, bool SeesUpcoming, Guid? UpcomingBranchOf, ChangeActor Requests);

/// <summary>
/// Ask Fusion's search by meaning over Core HR's text (B-504). Only what the asker may read is ranked at all: an About
/// for whoever may open profiles, a change's note for whoever sees that upcoming change, a request's words for its
/// requester and approvers — each by the rule the endpoint that shows it already applies.
/// </summary>
public sealed record CoreTextSearchQuery(string Text, CoreTextActor Actor) : IQuery<Result<CoreTextSearchDto>>;

public sealed class CoreTextSearchHandler(CoreHRDbContext db, WorkforceChangeReader changes, TextSearcher searcher)
    : IQueryHandler<CoreTextSearchQuery, Result<CoreTextSearchDto>>
{
    public async Task<Result<CoreTextSearchDto>> Handle(CoreTextSearchQuery request, CancellationToken ct)
    {
        if (!searcher.IsAvailable) return Result.Success(new CoreTextSearchDto(false, []));
        if (TextSearcher.Clean(request.Text) is not { } text) return Result.Success(new CoreTextSearchDto(true, []));

        var readable = await ReadableAsync(request.Actor, ct);
        var hits = await searcher.RankAsync(text, readable.Keys, ct);
        var shown = new List<CoreTextHitDto>();
        foreach (var hit in hits.Where(hit => readable.ContainsKey(hit.SourceId)).Take(TextSearcher.Take))
            shown.Add(readable[hit.SourceId] with { Similarity = Math.Round(hit.Similarity, 3) });
        return Result.Success(new CoreTextSearchDto(true, shown));
    }

    /// <summary>Every text the asker may read, as it would be shown.</summary>
    private async Task<Dictionary<Guid, CoreTextHitDto>> ReadableAsync(CoreTextActor actor, CancellationToken ct)
    {
        var readable = new Dictionary<Guid, CoreTextHitDto>();

        // About: the profile shows it to anyone who may open colleagues' profiles.
        if (actor.OpensProfiles)
        {
            var people = await db.Employees.AsNoTracking().Where(e => e.About != null)
                .Select(e => new { e.Id, e.StableEmployeeKey, e.PreferredName, e.FirstName, e.LastName, e.About }).ToListAsync(ct);
            foreach (var person in people)
                readable[person.Id] = new CoreTextHitDto(CoreTextKinds.About, person.Id, TextSearcher.Snippet(person.About!),
                    $"{(string.IsNullOrWhiteSpace(person.PreferredName) ? person.FirstName : person.PreferredName)} {person.LastName}".Trim(),
                    null, null, 0, person.StableEmployeeKey);
        }

        // A change's note: the upcoming changes the asker sees, by that endpoint's own rule (everyone's, or a manager's branch).
        if (actor.SeesUpcoming)
        {
            var upcoming = await new UpcomingWorkforceChangesQueryHandler(db, changes).Handle(new UpcomingWorkforceChangesQuery(actor.UpcomingBranchOf), ct);
            if (upcoming.IsSuccess)
                foreach (var change in upcoming.Value.Where(change => !string.IsNullOrWhiteSpace(change.Note)))
                    readable[change.Id] = new CoreTextHitDto(CoreTextKinds.Change, change.Id, TextSearcher.Snippet(change.Note!), change.CreatedBy,
                        change.Person.DisplayName, change.CreatedAt, 0, change.Person.EmployeeKey);
        }

        // A request's words: approvers read every request, anyone else only their own.
        var requests = await ChangeRequestService.Visible(db.WorkforceChangeRequests.AsNoTracking(), actor.Requests)
            .Select(r => new { r.Id, r.SubjectEmployeeId, r.Description, r.Note, r.Reason, r.DeclineReason, r.RequestedByName, r.CreatedAt })
            .ToListAsync(ct);
        var subjects = requests.Select(r => r.SubjectEmployeeId).Distinct().ToList();
        var names = subjects.Count == 0 ? [] : await db.Employees.AsNoTracking().Where(e => subjects.Contains(e.Id))
            .Select(e => new { e.Id, e.PreferredName, e.FirstName, e.LastName })
            .ToDictionaryAsync(e => e.Id, e => $"{(string.IsNullOrWhiteSpace(e.PreferredName) ? e.FirstName : e.PreferredName)} {e.LastName}".Trim(), ct);
        foreach (var item in requests)
        {
            var words = CoreTextSources.RequestText(item.Description, item.Note, item.Reason, item.DeclineReason);
            if (words.Length == 0) continue;
            readable[item.Id] = new CoreTextHitDto(CoreTextKinds.Request, item.Id, TextSearcher.Snippet(words), item.RequestedByName,
                names.GetValueOrDefault(item.SubjectEmployeeId), item.CreatedAt, 0, null);
        }
        return readable;
    }
}
