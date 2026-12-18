using EY.HRPlatform.Performance.Domain.Audit;
using EY.HRPlatform.Performance.Domain.Common;
using EY.HRPlatform.Performance.Domain.Notifications;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Features.Failures;
using EY.HRPlatform.Performance.Infrastructure.Audit;
using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.SharedKernel.CQRS;
using EY.HRPlatform.SharedKernel.Results;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Features.Reviews;

/// <summary>
/// The people whose reviewer HR settles (B-760): the round records each person's manager from the start of the year, so
/// someone who reports to another manager today, or whose reviewer left, is HR's call. They wait while everyone else's
/// review opens, and theirs opens as soon as a reviewer is set. A reviewer HR chose is settled, whoever it is.
/// </summary>
internal static class ReviewerCases
{
    public const string ChangedManager = "changedManager";
    public const string NoReviewer = "noReviewer";

    /// <summary>Everyone still to settle, those with the same question together. Subjects who left the company aren't asked about.</summary>
    public static IReadOnlyList<ReviewerCaseDto> Of(IEnumerable<ReviewRoundSubject> subjects, IReadOnlyDictionary<Guid, WorkforceSnapshot> people,
        bool peerInput)
    {
        var open = new List<(string Kind, ReviewRoundSubject Subject, ReviewerDto? Recorded, ReviewerDto? Suggested)>();
        foreach (var subject in subjects.Where(s => !s.IsExcluded))
        {
            if (!people.TryGetValue(subject.SubjectEmployeeId, out var person) || !person.IsActive) continue;
            var manager = person.Manager is { IsActive: true } m && m.EmployeeId != subject.SubjectEmployeeId ? m : null;
            var recorded = subject.ReviewerEmployeeId is Guid id ? people.GetValueOrDefault(id) : null;
            var was = subject.ReviewerEmployeeId is Guid reviewerId && reviewerId != subject.SubjectEmployeeId
                ? new ReviewerDto(reviewerId, subject.ReviewerDisplayName ?? recorded?.DisplayName ?? string.Empty) : null;
            if (was is null || recorded is not { IsActive: true })
            {
                // Their manager today, else whoever the reviewer who left reported to.
                var next = manager ?? (recorded?.Manager is { IsActive: true } above && above.EmployeeId != subject.SubjectEmployeeId ? above : null);
                open.Add((NoReviewer, subject, was, next is null ? null : new ReviewerDto(next.EmployeeId, next.DisplayName)));
            }
            else if (manager is not null && manager.EmployeeId != was.EmployeeId && subject.ReviewerBasis == ReviewerBasis.CoreManagerAtCycleStart)
                open.Add((ChangedManager, subject, was, new ReviewerDto(manager.EmployeeId, manager.DisplayName)));
        }
        return open.GroupBy(c => (c.Kind, Recorded: c.Recorded?.EmployeeId, Suggested: c.Suggested?.EmployeeId))
            .Select(g => new ReviewerCaseDto(g.Key.Kind,
                g.OrderBy(c => c.Subject.SubjectDisplayName, StringComparer.OrdinalIgnoreCase)
                    .Select(c => new ReviewerCasePersonDto(c.Subject.ParticipantId, c.Subject.SubjectEmployeeId, c.Subject.SubjectDisplayName)).ToList(),
                g.First().Recorded, g.First().Suggested, peerInput && g.Key.Kind == ChangedManager))
            .OrderBy(c => c.Kind, StringComparer.Ordinal).ThenBy(c => c.People[0].Name, StringComparer.OrdinalIgnoreCase).ToList();
    }

    /// <summary>The year's round, drafted or running, with who still waits; null without one, or when Core HR doesn't answer.</summary>
    public static async Task<YearReviewersToSettleDto?> ForYearAsync(PerformanceDbContext db, ICoreWorkforceClient? workforce, Guid cycleId,
        CancellationToken token)
    {
        if (workforce is null) return null;
        var round = await db.ReviewRounds.AsNoTracking()
            .Where(r => r.CycleId == cycleId && (r.State == ReviewRoundState.Draft || r.State == ReviewRoundState.Active))
            .OrderByDescending(r => r.State == ReviewRoundState.Active).ThenByDescending(r => r.CreatedAt).FirstOrDefaultAsync(token);
        if (round is null) return null;
        var subjects = await WaitingAsync(db, round, token);
        if (subjects.Count == 0) return null;
        try
        {
            var readiness = await ReviewReadinessResolver.ResolveAsync(subjects, workforce, PerformanceClock.UtcNow, token);
            var cases = Of(subjects, readiness.People, round.PeerInputEnabled);
            return cases.Count == 0 ? null : new YearReviewersToSettleDto(round.Id, cases.Sum(c => c.People.Count), cases);
        }
        catch (HttpRequestException) { return null; }
    }

    /// <summary>The round's included subjects without a review yet: all of a Draft's, whoever waited of a running one's.</summary>
    public static Task<List<ReviewRoundSubject>> WaitingAsync(PerformanceDbContext db, ReviewRound round, CancellationToken token)
        => db.ReviewRoundSubjects.Where(s => s.ReviewRoundId == round.Id && !s.IsExcluded
            && !db.PerformanceReviews.Any(r => r.ReviewRoundId == round.Id && r.SubjectEmployeeId == s.SubjectEmployeeId)).ToListAsync(token);
}

/// <summary>Opening reviews: the same for everyone at launch and for someone whose reviewer is settled after it.</summary>
internal static class ReviewOpening
{
    public static async Task<List<PerformanceReview>> OpenAsync(PerformanceDbContext db, IPerformanceNotifications notifications, ReviewRound round,
        IReadOnlyList<ReviewRoundSubject> subjects, IReadOnlyDictionary<Guid, WorkforceSnapshot> people, Guid scaleVersionId, string levelsJson,
        DateTime now, CancellationToken token)
    {
        var reviews = subjects.Select(subject =>
        {
            var person = people[subject.SubjectEmployeeId];
            return PerformanceReview.Open(round.TenantId, round, subject, scaleVersionId, levelsJson, person.DisplayName, person.JobTitle,
                person.OrgUnit?.OrgUnitId, person.OrgUnit?.Name, people[subject.ReviewerEmployeeId!.Value].DisplayName, subject.ReviewerBasis, now);
        }).ToList();
        db.PerformanceReviews.AddRange(reviews);
        foreach (var review in reviews)
            notifications.EnqueueReview(review,
                round.SelfAssessmentEnabled ? PerformanceNotificationKind.SelfAssessmentOpened : PerformanceNotificationKind.ManagerAssessmentOpened,
                round.Name);
        if (round.PeerInputEnabled) await AskPeersAsync(db, notifications, round, reviews, now, token);
        return reviews;
    }

    /// <summary>
    /// Fusion asks each person's three closest colleagues in the year at once (D-40), nobody's approval first; each is
    /// told, opening on Home. Someone nobody worked with gets no peers; their manager may add some. When another manager
    /// reviews them than the one who had them at the start of the year, that first manager is one of the three (B-760).
    /// </summary>
    private static async Task AskPeersAsync(PerformanceDbContext db, IPerformanceNotifications notifications, ReviewRound round,
        IReadOnlyList<PerformanceReview> reviews, DateTime now, CancellationToken token)
    {
        var affinity = await PeerAffinity.LoadAsync(db, round.CycleId, round.PeriodStart, round.PeriodEnd, null, token);
        var participants = await db.Participants.AsNoTracking().Where(p => p.CycleId == round.CycleId)
            .Select(p => new { p.EmployeeId, p.DisplayName, p.ManagerEmployeeId }).ToListAsync(token);
        var names = participants.ToDictionary(p => p.EmployeeId, p => p.DisplayName);
        var firstManagers = participants.ToDictionary(p => p.EmployeeId, p => p.ManagerEmployeeId);
        foreach (var review in reviews)
        {
            var picks = affinity.Pick(review.SubjectEmployeeId, review.ReviewerEmployeeId, names.Keys).ToList();
            if (firstManagers.GetValueOrDefault(review.SubjectEmployeeId) is Guid first && first != review.ReviewerEmployeeId && names.ContainsKey(first))
                picks = picks.Where(id => id != first).Prepend(first).Take(PeerAffinity.Picks).ToList();
            if (picks.Count == 0) continue;
            review.PickPeers(picks.Select(id => (id, names[id])).ToArray(), now);
            db.PeerNominations.AddRange(review.PeerNominations);
            foreach (var peer in picks)
            {
                var request = PeerRequest.Create(review, peer, names[peer], round.PeerInputDueDate, now);
                db.PeerRequests.Add(request);
                PeerInput.Tell(notifications, review, round, request);
            }
        }
    }
}

public sealed record SettleReviewerCommand(Guid RoundId, IReadOnlyList<Guid> ParticipantIds, Guid ReviewerEmployeeId) : ICommand<Result<ReviewersSettledDto>>;

/// <summary>HR's answer to a case: who reviews these people. In a running round their reviews open at once and they're told.</summary>
public sealed class SettleReviewerHandler(PerformanceDbContext db, ICoreWorkforceClient workforce, IPerformanceAudit audit,
    IPerformanceNotifications notifications) : ICommandHandler<SettleReviewerCommand, Result<ReviewersSettledDto>>
{
    public async Task<Result<ReviewersSettledDto>> Handle(SettleReviewerCommand command, CancellationToken cancellationToken)
    {
        var round = await db.ReviewRounds.FirstOrDefaultAsync(r => r.Id == command.RoundId, cancellationToken);
        if (round is null) return Result.Failure<ReviewersSettledDto>(PerformanceErrors.NotFound("ReviewRound", command.RoundId));
        if (round.State == ReviewRoundState.Closed)
            return Result.Failure<ReviewersSettledDto>(PerformanceErrors.InvalidState(PerformanceErrors.Codes.ReviewRoundNotDraft, "This round is closed."));
        var ids = command.ParticipantIds.Distinct().ToHashSet();
        var subjects = (await ReviewerCases.WaitingAsync(db, round, cancellationToken)).Where(s => ids.Contains(s.ParticipantId)).ToList();
        if (ids.Count == 0 || subjects.Count != ids.Count)
            return Result.Failure<ReviewersSettledDto>(PerformanceErrors.Validation(PerformanceErrors.Codes.ReviewRoundPopulationInvalid,
                "Choose people of this round whose review hasn't opened."));

        var now = PerformanceClock.UtcNow;
        Dictionary<Guid, WorkforceSnapshot> people;
        try
        {
            people = (await workforce.ResolveAsync(now, subjects.Select(s => s.SubjectEmployeeId).Append(command.ReviewerEmployeeId).Distinct().ToArray(),
                cancellationToken)).ToDictionary(p => p.EmployeeId);
        }
        catch (HttpRequestException) { return Result.Failure<ReviewersSettledDto>(PerformanceErrors.CoreUnavailable()); }
        if (!people.TryGetValue(command.ReviewerEmployeeId, out var reviewer) || !reviewer.IsActive)
            return Result.Failure<ReviewersSettledDto>(PerformanceErrors.Validation(PerformanceErrors.Codes.ReviewRoundReviewerInvalid,
                "Choose someone who works here today."));
        if (subjects.Any(s => !people.TryGetValue(s.SubjectEmployeeId, out var person) || !person.IsActive))
            return Result.Failure<ReviewersSettledDto>(PerformanceErrors.Validation(PerformanceErrors.Codes.ReviewRoundPopulationInvalid,
                "One of them no longer works here."));

        foreach (var subject in subjects)
        {
            var before = new { reviewerEmployeeId = subject.ReviewerEmployeeId, reviewerDisplayName = subject.ReviewerDisplayName, reviewerBasis = subject.ReviewerBasis };
            try { subject.AssignReviewer(round, reviewer.EmployeeId, reviewer.DisplayName); }
            catch (ArgumentException ex) { return Result.Failure<ReviewersSettledDto>(PerformanceErrors.Validation(PerformanceErrors.Codes.ReviewRoundReviewerInvalid, ex.Message)); }
            audit.Record(round.TenantId, "ReviewRoundSubject", subject.Id, round.CycleId, PerformanceAuditActions.ReviewRoundReviewerAssigned,
                new { subject.ParticipantId, subject.SubjectEmployeeId, subject.SubjectDisplayName, before,
                    after = new { reviewerEmployeeId = subject.ReviewerEmployeeId, reviewerDisplayName = subject.ReviewerDisplayName, reviewerBasis = subject.ReviewerBasis } });
        }
        var opened = 0;
        if (round.State == ReviewRoundState.Active)
        {
            var scale = await db.RatingScaleVersions.AsNoTracking().SingleAsync(v => v.Id == round.RatingScaleVersionId, cancellationToken);
            opened = (await ReviewOpening.OpenAsync(db, notifications, round, subjects, people, scale.Id, scale.LevelsJson, now, cancellationToken)).Count;
        }
        // The round's own version moves, so settling and launching at the same moment can't both win.
        round.Touch();
        await db.SaveChangesAsync(cancellationToken);
        return new ReviewersSettledDto(subjects.Count, opened);
    }
}
