using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Features.Calibration;
using EY.HRPlatform.Performance.Features.Failures;
using EY.HRPlatform.Performance.Features.Security.Policies;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.SharedKernel.CQRS;
using EY.HRPlatform.SharedKernel.Results;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Features.Reviews;

/// <summary>Why calibration would look at the review being written at this rating (D-185), null when it would not.</summary>
public sealed record ReviewCalibrationLookDto(CalibrationFlagDto? Flag);

public sealed record GetReviewCalibrationLookQuery(Guid ReviewId, int Rating, ReviewActor Actor) : IQuery<Result<ReviewCalibrationLookDto>>;

/// <summary>
/// The flag rules (D-35) run on the manager's draft rating before sending, so the manager learns beforehand what
/// calibration will ask. Only the review's reviewer of record reads it; anyone else gets not found.
/// </summary>
public sealed class GetReviewCalibrationLookHandler(PerformanceDbContext db) : IQueryHandler<GetReviewCalibrationLookQuery, Result<ReviewCalibrationLookDto>>
{
    public async Task<Result<ReviewCalibrationLookDto>> Handle(GetReviewCalibrationLookQuery query, CancellationToken token)
    {
        var review = await db.PerformanceReviews.AsNoTracking().FirstOrDefaultAsync(item => item.Id == query.ReviewId, token);
        var actor = query.Actor;
        if (review is null || !actor.CanReviewReports || actor.EmployeeId == Guid.Empty || actor.EmployeeId != review.ReviewerEmployeeId)
            return Result.Failure<ReviewCalibrationLookDto>(PerformanceErrors.NotFound("PerformanceReview", query.ReviewId));
        if (review.State != PerformanceReviewState.ManagerAssessment) return Result.Success(new ReviewCalibrationLookDto(null));
        var round = await db.ReviewRounds.AsNoTracking().SingleAsync(item => item.Id == review.ReviewRoundId, token);
        if (!round.CalibrationEnabled) return Result.Success(new ReviewCalibrationLookDto(null));
        var state = await CalibrationState.LoadAsync(db, round, null, token, (review.Id, query.Rating));
        return Result.Success(new ReviewCalibrationLookDto(state.Flags.TryGetValue(review.Id, out var flag) ? CalibrationSessions.Flag(flag) : null));
    }
}
