using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.SharedKernel.CQRS;
using EY.HRPlatform.SharedKernel.Results;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Features.Insights;

/// <summary>
/// Performance's columns in Core HR's Reports (B-775), for the people a report found, answered as the caller.
/// Admin: whoever administers years, who sees everyone; a manager with the review-reports grant sees the people they manage directly or review.
/// </summary>
public sealed record GetReportFieldsQuery(IReadOnlyList<Guid> EmployeeIds, bool Admin, Guid? ViewerEmployeeId, bool ReviewsReports = false) : IQuery<Result<ReportFieldsDto>>;

/// <summary>Rating: the final rating of the latest year whose reviews were released (RatingYear names it). Review: where this year's review is.</summary>
public sealed record ReportFieldsDto(string? RatingYear, string? ReviewYear, IReadOnlyList<ReportFieldsPersonDto> People);

/// <summary>Review is one of self, manager, calibration, ready, released.</summary>
public sealed record ReportFieldsPersonDto(Guid EmployeeId, string? Rating, string? Review);

public sealed class GetReportFieldsHandler(PerformanceDbContext db) : IQueryHandler<GetReportFieldsQuery, Result<ReportFieldsDto>>
{
    public const int MaxPeople = 5000;

    public async Task<Result<ReportFieldsDto>> Handle(GetReportFieldsQuery request, CancellationToken token)
    {
        if (request.EmployeeIds.Count > MaxPeople) return Result.Failure<ReportFieldsDto>(Error.Validation("Reports.TooMany", "Too many people."));
        var asked = request.EmployeeIds.ToHashSet();

        // The latest year with released reviews gives the rating; the latest started year gives where reviews are.
        var released = await db.PerformanceReviews.AsNoTracking().Where(r => r.State == PerformanceReviewState.Finalized)
            .Join(db.ReviewRounds.AsNoTracking(), r => r.ReviewRoundId, round => round.Id, (r, round) => round.CycleId)
            .Distinct().ToListAsync(token);
        var ratingCycle = released.Count == 0 ? null : await db.Cycles.AsNoTracking().Where(c => released.Contains(c.Id))
            .OrderByDescending(c => c.StartDate).FirstOrDefaultAsync(token);
        var reviewCycle = await InsightsData.PickAsync(db, null, token);

        var ratings = new Dictionary<Guid, string>();
        if (ratingCycle is not null)
        {
            var visible = await VisibleAsync(ratingCycle.Id, request, asked, token);
            var rows = await (from r in db.PerformanceReviews.AsNoTracking()
                              join rated in db.ReviewRounds.AsNoTracking() on r.ReviewRoundId equals rated.Id
                              where rated.CycleId == ratingCycle.Id && r.State == PerformanceReviewState.Finalized && r.FinalRating != null
                                  && visible.Contains(r.SubjectEmployeeId)
                              select new { r.SubjectEmployeeId, r.FinalRating, r.RatingScaleSnapshotJson }).ToListAsync(token);
            foreach (var row in rows)
            {
                var scale = JsonSerializer.Deserialize<RatingScaleLevel[]>(row.RatingScaleSnapshotJson) ?? [];
                if (scale.FirstOrDefault(level => level.Value == row.FinalRating)?.Label is { } label) ratings[row.SubjectEmployeeId] = label;
            }
        }

        var stages = new Dictionary<Guid, string>();
        var round = reviewCycle is null ? null : await db.ReviewRounds.AsNoTracking()
            .Where(r => r.CycleId == reviewCycle.Id && r.LaunchedAt != null).OrderByDescending(r => r.LaunchedAt).FirstOrDefaultAsync(token);
        if (round is not null)
        {
            var visible = await VisibleAsync(reviewCycle!.Id, request, asked, token);
            var rows = await db.PerformanceReviews.AsNoTracking()
                .Where(r => r.ReviewRoundId == round.Id && r.State != PerformanceReviewState.Closed && visible.Contains(r.SubjectEmployeeId))
                .Select(r => new { r.SubjectEmployeeId, r.State }).ToListAsync(token);
            foreach (var row in rows)
                stages[row.SubjectEmployeeId] = row.State switch
                {
                    PerformanceReviewState.SelfAssessment => "self",
                    PerformanceReviewState.ManagerAssessment => "manager",
                    PerformanceReviewState.Calibration => "calibration",
                    PerformanceReviewState.ReadyToFinalize => "ready",
                    _ => "released",
                };
        }

        var people = asked.Where(id => ratings.ContainsKey(id) || stages.ContainsKey(id))
            .Select(id => new ReportFieldsPersonDto(id, ratings.GetValueOrDefault(id), stages.GetValueOrDefault(id))).ToList();
        return Result.Success(new ReportFieldsDto(ratingCycle?.Name, round is null ? null : reviewCycle!.Name, people));
    }

    /// <summary>
    /// Of the people asked about, those the caller may see in that year, as the person summary allows: everyone for an
    /// admin; else, with the review-reports grant, the people they manage directly or review.
    /// </summary>
    private async Task<HashSet<Guid>> VisibleAsync(Guid cycleId, GetReportFieldsQuery request, HashSet<Guid> asked, CancellationToken token)
    {
        if (request.Admin) return asked;
        if (!request.ReviewsReports || request.ViewerEmployeeId is not Guid viewer) return [];
        var managed = await db.Participants.AsNoTracking().Where(p => p.CycleId == cycleId && p.ManagerEmployeeId == viewer)
            .Select(p => p.EmployeeId).ToListAsync(token);
        var reviewed = await (from r in db.PerformanceReviews.AsNoTracking()
                              join round in db.ReviewRounds.AsNoTracking() on r.ReviewRoundId equals round.Id
                              where round.CycleId == cycleId && r.ReviewerEmployeeId == viewer
                              select r.SubjectEmployeeId).ToListAsync(token);
        return managed.Concat(reviewed).Where(asked.Contains).ToHashSet();
    }
}
