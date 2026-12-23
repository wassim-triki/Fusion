using EY.HRPlatform.Performance.Domain.Progress;

namespace EY.HRPlatform.Performance.Models;

/// <summary>A unit the Insights filter offers: the population's units and their parents, with their depth.</summary>
public sealed record InsightsUnitOptionDto(Guid UnitId, string Name, int Depth);

/// <summary>A year Insights can show: every year that has started, newest first.</summary>
public sealed record InsightsYearDto(Guid CycleId, string Name, DateOnly StartDate, DateOnly EndDate);

/// <summary>One point of a line: a day of the year shown and its figure.</summary>
public sealed record InsightsPointDto(DateOnly Date, decimal Value);

/// <summary>
/// One figure this year against last on the same days (D-80, D-90). Key: <c>on-track</c> (share of goals, %),
/// <c>at-risk</c> (goals at risk or off track; AtRisk and OffTrack split it), <c>not-updated</c> (people with an approved
/// plan and no update in 30 days), <c>supporting</c> (share of goals under a company goal, %), <c>progress</c> (goals' average progress, %, each capped at 100). Of: what a share is out of.
/// Last-year points carry this year's dates (last year's day plus the gap between the two starts).
/// </summary>
public sealed record InsightsTrendDto(string Key, decimal Now, int? Of, int? AtRisk, int? OffTrack, decimal? LastNow,
    IReadOnlyList<InsightsPointDto> This, IReadOnlyList<InsightsPointDto>? Last);

/// <summary>A department's share (goals on track during the year, goals met at its end) against last year's.</summary>
public sealed record InsightsUnitFigureDto(Guid? UnitId, string Name, int People, int Goals, decimal Share, decimal? LastShare)
{
    /// <summary>How many of the goals have been reported on at all; none means the department has not updated yet.</summary>
    public int Reported { get; init; }
}

public sealed record InsightsPersonRefDto(Guid EmployeeId, string Name);

/// <summary>A manager's people with an approved plan and no update in 30 days, to nudge.</summary>
public sealed record InsightsManagerNudgeDto(Guid ManagerId, string Name, int People, IReadOnlyList<InsightsPersonRefDto> NotUpdated);

public sealed record InsightsRatingDto(int Value, string Label, int Count, int? LastCount);

/// <summary>How a year's goals ended: met (graded in full), partly, not met, and carried into the next year's drafts.</summary>
public sealed record InsightsGoalsEndDto(int Met, int Partly, int NotMet, int Carried);

/// <summary>People rated at the strong level or above by time at the company (Core HR's start date): share of the rated.</summary>
public sealed record InsightsTenureDto(string Key, int People, int Rated, decimal? Share, decimal? LastShare);

public sealed record InsightsCarriedGoalDto(Guid ObjectiveId, Guid CycleId, string Title, Guid OwnerId, string OwnerName, decimal Progress);

public sealed record InsightsMonthDto(int Year, int Month, int Count, int? LastCount);

/// <summary>A point of the reviews' line: days since the round opened and the share of manager reviews done.</summary>
public sealed record InsightsDayPointDto(int Day, decimal Share);

public sealed record InsightsReviewsDto(DateOnly OpenedOn, DateOnly? ResultsOn, int Reviews, IReadOnlyList<InsightsDayPointDto> This,
    IReadOnlyList<InsightsDayPointDto>? Last);

/// <summary>Results calibration changed: how many, and how many went down or up from the manager's rating.</summary>
public sealed record InsightsCalibrationDto(int Changed, int Down, int Up);

/// <summary>Who has acknowledged their released result. NextReminderOn: the next reminder day for those who haven't (null when everyone has); RemindersStarted: the first one has passed.</summary>
public sealed record InsightsAcknowledgementsDto(int Released, int Acknowledged, DateOnly? NextReminderOn, bool RemindersStarted);

/// <summary>How the year ended (D-89): read once its results are out.</summary>
public sealed record InsightsEndDto(string? StrongLabel, IReadOnlyList<InsightsRatingDto> Ratings, InsightsGoalsEndDto Goals, InsightsGoalsEndDto? LastGoals,
    IReadOnlyList<InsightsUnitFigureDto> MetByDepartment, IReadOnlyList<InsightsTenureDto> ByTenure, InsightsReviewsDto? Reviews,
    IReadOnlyList<InsightsMonthDto> Updates, IReadOnlyList<InsightsCarriedGoalDto> Carried, int CarriedCount)
{
    public InsightsCalibrationDto Calibration { get; init; } = new(0, 0, 0);
    public InsightsAcknowledgementsDto Acknowledgements { get; init; } = new(0, 0, null, false);
    /// <summary>Everyone with a released result, one row each: the page draws them as dots and reads its findings off them.</summary>
    public IReadOnlyList<InsightsRatedDto> Rated { get; init; } = [];
}

/// <summary>A released result: the level, who reviewed (the manager in the year), the department, time at the company, the manager's own rating when calibration changed it, and whether HR checked the rating in calibration and kept it.</summary>
public sealed record InsightsRatedDto(Guid EmployeeId, string Name, int Level, Guid? ManagerId, string? ManagerName, string Department, string? Bucket,
    int? CalibratedFrom, bool KeptInCalibration);

/// <summary>A team's goal under a company goal: who owns it, which team, and how its owner says it is going (null: no update yet).</summary>
public sealed record InsightsTeamDto(Guid OwnerId, string? OwnerName, string Name, ObjectiveStatus? Status);

/// <summary>
/// A company goal in a year (D-182): its progress from its owner's updates (null before the first), where a straight line
/// from its start to its end puts it today (Pace), its progress at each month's end (Points, this year only) and its teams.
/// </summary>
public sealed record InsightsCompanyGoalDto(Guid Id, string Title, Guid OwnerId, string? OwnerName, decimal? Progress, decimal Pace,
    IReadOnlyList<InsightsPointDto> Points, IReadOnlyList<InsightsTeamDto> Teams)
{
    /// <summary>How fully the goal was met, 0 to 1 (1 is met, 0 not met).</summary>
    public decimal Grade { get; init; }
    /// <summary>A numeric goal's unit, where it started, its target and where it stands; null for percent and milestone goals.</summary>
    public string? Unit { get; init; }
    public decimal? Baseline { get; init; }
    public decimal? Target { get; init; }
    public decimal? Actual { get; init; }
}

/// <summary>
/// Insights › Performance for year administrators (D-88–D-90): a year against the one before, during the year and at its
/// end, scoped to a unit and everything below it. Counts and shares, and goals' average progress (B-773). NextYear: the year after, when one
/// exists (Launched once it is live), so an ended year offers setting it up.
/// </summary>
public sealed record InsightsDto(
    Guid CycleId, string Name, DateOnly StartDate, DateOnly EndDate, DateOnly AsOf, bool Ended, int Participants,
    InsightsYearDto? LastYear, InsightsYearDto? NextYear, bool NextYearLaunched, IReadOnlyList<InsightsYearDto> Years,
    Guid? UnitId, string ScopeName, IReadOnlyList<InsightsUnitOptionDto> Units,
    IReadOnlyList<InsightsTrendDto> Trends, IReadOnlyList<InsightsUnitFigureDto> OnTrackByDepartment,
    IReadOnlyList<InsightsManagerNudgeDto> NotUpdatedByManager, InsightsEndDto? End)
{
    /// <summary>The manager whose people the figures cover, when scoped to one (B-448).</summary>
    public Guid? LineOf { get; init; }
    /// <summary>The year's managers, with how many people are under each: the scope's choices.</summary>
    public IReadOnlyList<InsightsManagerOptionDto> Managers { get; init; } = [];
    /// <summary>The year's published company goals, which lead the page in a first year.</summary>
    public IReadOnlyList<InsightsCompanyGoalDto> CompanyGoals { get; init; } = [];
    /// <summary>Goals in approved plans by progress in tens: [0] is 0–9%, [9] 90–99%, [10] 100% and over. Empty before the year starts.</summary>
    public IReadOnlyList<int> ProgressBins { get; init; } = [];
    /// <summary>Each department's goals' average progress (Share, capped at 100 per goal) against last year's on the same day, highest first.</summary>
    public IReadOnlyList<InsightsUnitFigureDto> ProgressByDepartment { get; init; } = [];
}

/// <summary>A manager the figures can be scoped to, with how many people are under them.</summary>
public sealed record InsightsManagerOptionDto(Guid EmployeeId, string Name, int People);

/// <summary>One person behind a figure, with where the administrator opens them.</summary>
public sealed record InsightsPersonDto(Guid EmployeeId, string Name, string? JobTitle, string? UnitName, string? ManagerName, string? Href);

public sealed record InsightsPeoplePageDto(string Metric, int Total, int Page, int PageSize, IReadOnlyList<InsightsPersonDto> Items);
