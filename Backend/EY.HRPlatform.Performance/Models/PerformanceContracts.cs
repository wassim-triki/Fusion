using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Domain.Plans;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Domain.Progress;
using EY.HRPlatform.Performance.Domain.Reviews;

namespace EY.HRPlatform.Performance.Models;

// ----- Settings -----

public sealed record CycleSettingsDto(
    MeasurementMethod DefaultMeasurementMethod,
    int SuggestedObjectiveCountMin,
    int SuggestedObjectiveCountMax,
    int PlanningDeadlineOffsetDays,
    PlanAlignmentPolicy PlanAlignmentPolicy,
    bool DefaultSelfAssessmentEnabled,
    bool DefaultObjectiveRatingsEnabled,
    bool DefaultCalibrationEnabled,
    int EvidenceRetentionMonths)
{
    public uint Version { get; init; }
    public bool AiGoalSuggestionsEnabled { get; init; } = true;
    public bool AiGoalCoachEnabled { get; init; } = true;
    public bool AiReviewDraftsEnabled { get; init; } = true;
    public bool AiCompetencyDraftsEnabled { get; init; } = true;
    public EY.HRPlatform.Performance.Domain.Conversations.OneOnOneCadence DefaultOneOnOneCadence { get; init; }
    public int SelfAssessmentDueDays { get; init; }
    public int PeerInputDueDays { get; init; }
    public int ManagerAssessmentDueDays { get; init; }
    public int AcknowledgementReminderDays { get; init; }
    /// <summary>The nine-box bands in force for the current scale; custom is false while the default applies.</summary>
    public NineBoxBandsDto NineBoxBands { get; init; } = new(2, 3, false);
}

public sealed record NineBoxBandsDto(int LowTop, int MidTop, bool Custom);
/// <summary>Both cut points, or both null to return to the default split.</summary>
public sealed record NineBoxBandsRequest(int? LowTop, int? MidTop);

public sealed record UpdateCycleSettingsRequest(
    MeasurementMethod DefaultMeasurementMethod,
    int SuggestedObjectiveCountMin,
    int SuggestedObjectiveCountMax,
    int PlanningDeadlineOffsetDays,
    PlanAlignmentPolicy PlanAlignmentPolicy)
{
    public int EvidenceRetentionMonths { get; init; } = 36;
    public bool? DefaultSelfAssessmentEnabled { get; init; }
    public bool? DefaultObjectiveRatingsEnabled { get; init; }
    public bool? DefaultCalibrationEnabled { get; init; }
    /// <summary>Each AI feature's switch; omitted keeps the current value.</summary>
    public bool? AiGoalSuggestionsEnabled { get; init; }
    public bool? AiGoalCoachEnabled { get; init; }
    public bool? AiReviewDraftsEnabled { get; init; }
    public bool? AiCompetencyDraftsEnabled { get; init; }
    /// <summary>Omitted keeps the current default cadence for new 1:1 series.</summary>
    public EY.HRPlatform.Performance.Domain.Conversations.OneOnOneCadence? DefaultOneOnOneCadence { get; init; }
    /// <summary>Review due-date defaults in days; omitted keeps the current values. Only rounds created later use them.</summary>
    public int? SelfAssessmentDueDays { get; init; }
    public int? PeerInputDueDays { get; init; }
    public int? ManagerAssessmentDueDays { get; init; }
    public int? AcknowledgementReminderDays { get; init; }
    /// <summary>Omitted keeps the current bands. A session already open keeps the bands it copied.</summary>
    public NineBoxBandsRequest? NineBoxBands { get; init; }

    [System.Text.Json.Serialization.JsonRequired]
    public uint ExpectedVersion { get; init; }
}

public sealed record RatingScaleLevelDto(int Value, string Label, string? Description);
public sealed record RatingScaleDto(int ScaleVersion, IReadOnlyList<RatingScaleLevelDto> Levels)
{
    public uint Version { get; init; }
    /// <summary>Every version, newest first, with the launched review rounds that rated on it.</summary>
    public IReadOnlyList<RatingScaleVersionDto> Versions { get; init; } = [];
}
/// <summary>One version of the scale: when it was saved and the rounds ("FY2026 · Year-end review") that used it.</summary>
public sealed record RatingScaleVersionDto(int Number, DateTime CreatedAt, IReadOnlyList<string> UsedBy);
public sealed record UpdateRatingScaleRequest(IReadOnlyList<RatingScaleLevelDto>? Levels)
{
    [System.Text.Json.Serialization.JsonRequired]
    public uint ExpectedVersion { get; init; }
}

public sealed record CompetencyDto(Guid Id, string Name, string State, DateTime? FirstUsedAt, uint Version)
{
    /// <summary>The cycles whose launched review rounds rated this competency, oldest first.</summary>
    public IReadOnlyList<string> UsedIn { get; init; } = [];
}
/// <summary>A competency is its name; what each level asks lives in its expectations (B-696).</summary>
public sealed record CreateCompetencyRequest(string Name);
public sealed record UpdateCompetencyRequest([property: System.Text.Json.Serialization.JsonRequired] uint ExpectedVersion, string Name);
public sealed record CompetencyVersionRequest([property: System.Text.Json.Serialization.JsonRequired] uint ExpectedVersion);

/// <summary>Competencies by job (D-41): Core HR's job families with the levels their jobs use, and what each competency asks of each.</summary>
public sealed record CompetenciesByJobDto(IReadOnlyList<JobFamilyDto> Families, IReadOnlyList<CompetencyDto> Competencies,
    IReadOnlyList<CompetencyExpectationDto> Expectations, bool CanDraft);
/// <summary>A family with its people today and its levels, lowest first.</summary>
public sealed record JobFamilyDto(Guid Id, string Label, int People, IReadOnlyList<JobLevelDto> Levels);
/// <summary>A level, with someone who holds it in this family today (where an expectation lands), when anyone does.</summary>
/// <summary>A level of a family with its headcount and its first three holders by name, drawn as stacked faces.</summary>
public sealed record JobLevelDto(Guid Id, string Label, int People, IReadOnlyList<JobLevelPersonDto> Faces);
public sealed record JobLevelPersonDto(Guid EmployeeId, string DisplayName, string? PhotoUrl);
public sealed record CompetencyExpectationDto(Guid CompetencyId, Guid FamilyId, Guid LevelId, string Text, string Source);

/// <summary>Cells of one family to write; an empty text clears the cell.</summary>
public sealed record SaveCompetencyExpectationsRequest(Guid FamilyId, IReadOnlyList<CompetencyExpectationCellRequest> Cells);
public sealed record CompetencyExpectationCellRequest(Guid CompetencyId, Guid LevelId, string? Text, string Source);
/// <summary>A family's empty cells to draft; with a competency and a level, that one cell only (B-696).</summary>
public sealed record DraftCompetencyExpectationsRequest(Guid FamilyId, Guid? CompetencyId = null, Guid? LevelId = null);

/// <summary>Proposed words for cells, not saved: drafted from the jobs, or read from the company's own file.</summary>
public sealed record CompetencyExpectationProposalsDto(IReadOnlyList<CompetencyExpectationProposalDto> Cells)
{
    /// <summary>The file read, how many of the family's cells it filled, and the rows and columns it couldn't place.</summary>
    public string? FileName { get; init; }
    public int Of { get; init; }
    public IReadOnlyList<string> Unread { get; init; } = [];
}
public sealed record CompetencyExpectationProposalDto(Guid CompetencyId, Guid LevelId, string Text);

public sealed record ReviewQuestionDto(Guid Id, string Text, ReviewQuestionAudience Audience, int SortOrder,
    ReviewQuestionState State, DateTime? FirstUsedAt, uint Version)
{
    /// <summary>How many launched review rounds asked it.</summary>
    public int RoundCount { get; init; }
}
public sealed record CreateReviewQuestionRequest(string Text, ReviewQuestionAudience Audience);
public sealed record UpdateReviewQuestionRequest([property: System.Text.Json.Serialization.JsonRequired] uint ExpectedVersion, string Text);
public sealed record ReviewQuestionVersionRequest([property: System.Text.Json.Serialization.JsonRequired] uint ExpectedVersion);
/// <summary>Every active question of one audience, in its new order.</summary>
public sealed record ReorderReviewQuestionsRequest(ReviewQuestionAudience Audience, IReadOnlyList<Guid> QuestionIds);

// ----- Cycles -----

public sealed record CycleSummaryDto(
    Guid Id,
    string Name,
    string? Description,
    DateOnly StartDate,
    DateOnly EndDate,
    DateOnly PlanningDeadline,
    CycleLifecycleState State,
    DateTime? ActivatedAt)
{
    public uint Version { get; init; }
}

public sealed record CreateCycleRequest(
    string Name,
    DateOnly StartDate,
    DateOnly EndDate,
    DateOnly? PlanningDeadline,
    string? Description = null)
{
    /// <summary>The year's steps and moments as set up (D-91); the setup page always sends them.</summary>
    public YearPlanInput? Plan { get; init; }
}

public sealed record UpdateCycleRequest(
    string Name,
    DateOnly StartDate,
    DateOnly EndDate,
    DateOnly PlanningDeadline,
    string? Description = null)
{
    [System.Text.Json.Serialization.JsonRequired]
    public uint ExpectedVersion { get; init; }

    public YearPlanInput? Plan { get; init; }
}

/// <summary>When the review opens and results go out, the year's moments, who joins and which company goals stay behind.</summary>
public sealed record YearPlanInput(
    DateOnly ReviewOpensOn,
    DateOnly ResultsOutOn,
    DateOnly? MidYearCheckInOn,
    DateOnly? SelfReviewsDueOn,
    DateOnly? ManagerReviewsDueOn,
    DateOnly? CalibrationOn,
    bool JoinersJoin,
    IReadOnlyList<Guid>? DroppedCompanyGoalIds,
    WhoIsInInput? WhoIsIn = null,
    IReadOnlyList<SetupCompanyGoalInput>? NewCompanyGoals = null);

/// <summary>A company goal written while setting up the year (D-156): its title, owner and measure; null measure is a manual percentage.</summary>
public sealed record SetupCompanyGoalInput(string Title, Guid OwnerEmployeeId, MeasurementInput? Measurement = null, Guid? Id = null);

/// <summary>Who's in (D-104): the Leave out rules as written ("employmentType:Contractor", "unit:{id}", "team:{managerEmployeeId}", "startedAfter:2028-03-01", "onLeave") and exceptions by name.</summary>
public sealed record WhoIsInInput(
    IReadOnlyList<string> LeaveOut,
    IReadOnlyList<WhoIsInExceptionDto> Exceptions);

/// <summary>One person in or out by name, whatever the rules say, with why.</summary>
public sealed record WhoIsInExceptionDto(Guid EmployeeId, bool In, string Reason);

/// <summary>A year as set up: its name, dates, steps' ends and moments.</summary>
public sealed record YearPlanDto(
    string Name,
    DateOnly StartDate,
    DateOnly EndDate,
    DateOnly PlanningEndsOn,
    DateOnly ReviewOpensOn,
    DateOnly ResultsOutOn,
    DateOnly? MidYearCheckInOn,
    DateOnly? SelfReviewsDueOn,
    DateOnly? ManagerReviewsDueOn,
    DateOnly? CalibrationOn,
    bool JoinersJoin,
    IReadOnlyList<Guid> DroppedCompanyGoalIds);

/// <summary>Someone on the setup page: who can't be in, or carrying goals over.</summary>
public sealed record YearSetupPersonDto(Guid EmployeeId, string Name, string? UnitName);

/// <summary>
/// Someone in Core HR on the year's first day (D-104, B-708): where they sit, who reviews them (their manager), and the
/// facts the Leave out rules read. Problem names why they can't be in yet: "noPlace", "noManager" or "managerLeft".
/// </summary>
public sealed record YearSetupCandidateDto(
    Guid EmployeeId,
    string? EmployeeKey,
    string Name,
    string? PhotoUrl,
    string? JobTitle,
    Guid? ManagerId,
    string? ManagerName,
    Guid? UnitId,
    string? UnitName,
    string? EmploymentType,
    DateOnly? StartedOn,
    bool OnLeave,
    DateOnly? LeaveUntil,
    string? Problem = null);

/// <summary>A unit people sit in, or one above them, with the unit right above it.</summary>
public sealed record YearSetupUnitDto(Guid Id, string Name, Guid? ParentId);

/// <summary>A goal coming along into the next year, with whose it is.</summary>
public sealed record YearSetupGoalDto(Guid Id, string Title, Guid OwnerEmployeeId, string? OwnerName);

/// <summary>
/// Setting up a year (D-91): the draft or the year proposed from last year a year on, last year's steps to ghost under
/// it, who's in from Core HR on its first day, what comes along, and whether it can launch now.
/// </summary>
public sealed record YearSetupDto(
    Guid? DraftId,
    uint DraftVersion,
    YearPlanDto Year,
    string? LastYearName,
    YearPlanDto? LastYear,
    CyclePhase? LastYearPhase,
    string? LaunchBlocker,
    int PeopleCount,
    IReadOnlyList<YearSetupCandidateDto> Everyone,
    IReadOnlyList<YearSetupUnitDto> Units,
    IReadOnlyList<string> LeaveOut,
    IReadOnlyList<WhoIsInExceptionDto> Exceptions,
    IReadOnlyList<YearSetupCandidateDto> CannotBeIn,
    IReadOnlyList<YearSetupGoalDto> CompanyGoals,
    int UnfinishedGoals,
    IReadOnlyList<YearSetupPersonDto> UnfinishedOwners,
    IReadOnlyList<SetupCompanyGoalInput> NewCompanyGoals);

/// <summary>A year launched: who's in, what came along and the year before, ended.</summary>
public sealed record YearLaunchDto(Guid CycleId, int People, int CompanyGoals, int CarriedGoals, Guid? EndedCycleId);

public sealed record MilestoneStateDto(OperationalMilestone Milestone, bool Reached);

public sealed record LaunchReadinessAreaDto(string Key, string Label, bool Complete, string? Detail);

public sealed record LaunchReadinessDto(
    bool CanActivate,
    IReadOnlyList<LaunchReadinessAreaDto> Areas,
    IReadOnlyList<string> Blockers);

public sealed record CycleDetailDto(
    CycleSummaryDto Cycle,
    LaunchReadinessDto LaunchReadiness,
    IReadOnlyList<MilestoneStateDto> Milestones,
    int PublishedStrategyCount,
    int DraftStrategyCount,
    bool PopulationConfirmed,
    int ConfirmedParticipantCount,
    bool OtherActiveCycleExists)
{
    /// <summary>The Active Cycle's derived operational phase; null unless Active.</summary>
    public CyclePhase? Phase { get; init; }
}

/// <summary>Counts of objectives by the status their owners last set (D-05); never inferred.</summary>
public sealed record StatusMixDto(int OnTrack, int AtRisk, int OffTrack, int NoStatus);

// ── The year (B-405 slice 2, D-34, D-55, D-58) ──────────────────────────────────────────────────

/// <summary>Where a step sits against today.</summary>
public enum YearStepState { Done = 0, Current = 1, Ahead = 2 }

/// <summary>A person in a step of the year: their standing in it and since when.</summary>
public sealed record YearPersonDto(Guid EmployeeId, string Name, string? UnitName, string Standing, DateTime? Since)
{
    /// <summary>Core HR's key for the person's page, when Core HR answered.</summary>
    public string? EmployeeKey { get; init; }
    /// <summary>Their review in the year, once a round opened one.</summary>
    public Guid? ReviewId { get; init; }
    public string? ManagerName { get; init; }
    /// <summary>
    /// For a manager's own people while goals run: the worst state among their goals, the goal that's in it when it's
    /// at risk or off track, and how many more of theirs share that state.
    /// </summary>
    public EY.HRPlatform.Performance.Domain.Progress.ObjectiveStatus? GoalState { get; init; }
    public string? GoalTitle { get; init; }
    public int MoreGoals { get; init; }
}

/// <summary>A company goal that came along from last year as a draft, with how it's measured.</summary>
public sealed record YearCompanyGoalDto(Guid Id, string Title, string Measure, uint Version, string? OwnerName = null, Guid? OwnerEmployeeId = null)
{
    /// <summary>How many teams have published a goal under it (D-176).</summary>
    public int Teams { get; init; }
    /// <summary>Those teams by name, for the Year page's goal rows.</summary>
    public IReadOnlyList<string> TeamNames { get; init; } = [];
    /// <summary>How far it is, as a percentage, and where a straight line from its start to its end puts it today.</summary>
    public decimal? Progress { get; init; }
    public decimal Pace { get; init; }
}

/// <summary>The approved goals of the company's people by their state, for the Year page's goals bar while goals run.</summary>
public sealed record YearGoalStatesDto(int OnTrack, int AtRisk, int OffTrack, int NoUpdate);

/// <summary>A manager with at least one person they haven't had a 1:1 with in six weeks.</summary>
public sealed record YearManagerDto(Guid EmployeeId, string Name, int People);

/// <summary>What HR asks about while goals run: the goals by state, and the managers whose 1:1s have lapsed.</summary>
public sealed record YearExecutionDto(YearGoalStatesDto Goals, IReadOnlyList<YearManagerDto> ManagersWithoutOneOnOne);

/// <summary>
/// The company's goals while plans are written, for the administrator: how many are published, and last year's that
/// came along as drafts, ready to use as they are.
/// </summary>
public sealed record YearCompanyGoalsDto(int Published, string? FromYear, IReadOnlyList<YearCompanyGoalDto> Carried)
{
    /// <summary>The published goals with who owns each (D-168).</summary>
    public IReadOnlyList<YearCompanyGoalDto> Goals { get; init; } = [];
    /// <summary>The teams with people in the year and no goal yet, with their head to nudge (D-157).</summary>
    public IReadOnlyList<UnitWithoutGoalDto> TeamsWithoutGoal { get; init; } = [];
    /// <summary>When the launch asked the teams for their goal: a week after it.</summary>
    public DateOnly? TeamGoalsDueOn { get; init; }
}

/// <summary>The people of one standing inside a step: the count, and faces (all of them, or the first few for a company).</summary>
public sealed record YearGroupDto(string Standing, int Count, IReadOnlyList<YearPersonDto> People);

/// <summary>
/// One step of the year with its dates (estimated until it happens) and who is in it within the viewer's scope, by
/// standing (D-55). <see cref="Count"/> is everyone in the step.
/// </summary>
public sealed record YearStepDto(CyclePhase Phase, DateOnly Start, DateOnly End, bool Estimated, YearStepState State,
    int Count, IReadOnlyList<YearGroupDto> Groups);

/// <summary>The viewer's own place in the year, with the manager who holds it when it waits on them (D-49).</summary>
public sealed record YearMeDto(Guid EmployeeId, CyclePhase Step, string Standing, DateTime? Since, Guid? ManagerEmployeeId, string? ManagerName);

/// <summary>
/// What moving the year on would do: the step it goes to, how (closePlanning, launchRound or release), whether it can
/// happen now and why not, the planning deadline it would set, and who it changes for.
/// </summary>
public sealed record YearMoveDto(CyclePhase From, CyclePhase To, string Kind, bool CanMove, string? Blocker,
    Guid? RoundId, DateOnly? PlanningDeadline, int Affected, IReadOnlyList<YearPersonDto> People)
{
    /// <summary>The drafted round's own day to open by itself (D-74), and what opens with it.</summary>
    public DateOnly? OpensOn { get; init; }
    public YearRoundOpensDto? Opens { get; init; }
    /// <summary>Releasing results (D-72): who goes out now and how, who waits, and the reviews to release in batches.</summary>
    public YearReleaseDto? Release { get; init; }
}

/// <summary>
/// What releasing does today (D-35, D-72): ready as rated go out now; flagged ones looked at go out with their decision;
/// flagged ones still to look at and reviews still being written go out once they are ready.
/// </summary>
public sealed record YearReleaseDto(int AsRated, IReadOnlyList<YearPersonDto> AsRatedFaces, IReadOnlyList<YearDecisionDto> LookedAt,
    int ToLookAt, int StillWriting, IReadOnlyList<YearPersonDto> StillWritingFaces, IReadOnlyList<Guid> ReviewIds, uint RoundVersion)
{
    /// <summary>The final spread of what goes out: every level of the scale, lowest first, with how many go out at it.</summary>
    public IReadOnlyList<YearLevelCountDto> Spread { get; init; } = [];
    /// <summary>A person going out and their manager, to tell what each of them sees through; none when nothing is ready.</summary>
    public YearPersonDto? ExamplePerson { get; init; }
    public YearManagerExampleDto? ExampleManager { get; init; }
}

/// <summary>A manager whose reports' results go out, and how many.</summary>
public sealed record YearManagerExampleDto(Guid EmployeeId, string Name, int Reports);

/// <summary>How many people a level of the rating scale holds.</summary>
public sealed record YearLevelCountDto(int Value, string Label, int Count);

/// <summary>A flagged review looked at: the manager's level and the one it goes out with.</summary>
public sealed record YearDecisionDto(Guid EmployeeId, string Name, string From, string To, bool Kept);

/// <summary>
/// What a drafted round opens: a self-review for everyone in it, three peers asked for each, each manager's reviews drafted
/// from the person's year, and the goals graded from their measures; with a few faces of each and the due dates.
/// </summary>
public sealed record YearRoundOpensDto(int People, IReadOnlyList<string> PeopleFaces, int Peers, int Managers, IReadOnlyList<string> ManagerFaces,
    int Goals, bool SelfReview, bool PeerInput, DateOnly? SelfDue, DateOnly ManagerDue)
{
    /// <summary>The year's calibration day, when it has one.</summary>
    public DateOnly? CalibrationOn { get; init; }
}

/// <summary>
/// The running round as HR follows it from the Year page (D-74): when it opened, its due dates, how many are reviewed,
/// and each manager's reviews (written, theirs to write, waiting on a self-review), furthest behind first.
/// </summary>
public sealed record YearReviewRoundDto(Guid RoundId, DateOnly OpenedOn, DateOnly? SelfDue, DateOnly ManagerDue, int Reviewed, int Total,
    IReadOnlyList<YearReviewerDto> Reviewers)
{
    /// <summary>Flagged reviews waiting on a look in calibration (D-35), with a few faces.</summary>
    public int ToLookAt { get; init; }
    public IReadOnlyList<YearPersonDto> ToLookAtFaces { get; init; } = [];
    /// <summary>Self-reviews handed in so far.</summary>
    public int SelfIn { get; init; }
    /// <summary>Peers asked, answered and declined across the round.</summary>
    public int PeersAsked { get; init; }
    public int PeersAnswered { get; init; }
    public int PeersDeclined { get; init; }
    /// <summary>Reviews flagged for calibration so far, looked at or not.</summary>
    public int Flagged { get; init; }
    /// <summary>The year's calibration day, when it has one.</summary>
    public DateOnly? CalibrationOn { get; init; }
    /// <summary>One colleague asked as a peer, with the people they were asked about: an example of what a peer sees.</summary>
    public YearPeerDto? Peer { get; init; }
}

/// <summary>A colleague asked for input on some people's reviews.</summary>
public sealed record YearPeerDto(Guid EmployeeId, string Name, IReadOnlyList<string> People);

/// <summary>One manager's reviews in the round; <c>OnPace</c> when what they've written keeps up with the days gone.</summary>
public sealed record YearReviewerDto(Guid EmployeeId, string Name, string? UnitName, int People, int Written, int ToWrite, int WaitingOnSelf,
    bool OnPace, IReadOnlyList<YearPersonDto> WrittenPeople, IReadOnlyList<YearPersonDto> ToWritePeople, IReadOnlyList<YearPersonDto> WaitingPeople)
{
    /// <summary>Reviews the days gone say should be written by now and aren't.</summary>
    public int Late { get; init; }
}

/// <summary>The year as one object: its phase, its steps with the people in each, and HR's next move.</summary>
public sealed record YearDto(Guid CycleId, string Name, DateOnly StartDate, DateOnly EndDate, DateOnly Today,
    CycleLifecycleState State, CyclePhase? Phase, DateOnly? PlanningClosedOn, string Scope, int Total,
    IReadOnlyList<YearStepDto> Steps, YearMoveDto? NextMove, YearMeDto? Me, uint Version)
{
    /// <summary>The running review round, for administrators while the year is in Review.</summary>
    public YearReviewRoundDto? Review { get; init; }
    /// <summary>The company's goals, for administrators while the year is in Planning or Execution.</summary>
    public YearCompanyGoalsDto? CompanyGoals { get; init; }
    /// <summary>The goals bar and lapsed 1:1s, for administrators while the year is in Execution.</summary>
    public YearExecutionDto? Execution { get; init; }
    /// <summary>The people HR settles a reviewer for, for administrators while a round is drafted or running (B-760).</summary>
    public YearReviewersToSettleDto? ReviewersToSettle { get; init; }
}

/// <summary>Who has no settled reviewer in the year's round, grouped by the same question.</summary>
public sealed record YearReviewersToSettleDto(Guid RoundId, int People, IReadOnlyList<ReviewerCaseDto> Cases);
/// <summary>
/// One question for HR: <c>changedManager</c> (they report to <c>Suggested</c> today, <c>Recorded</c> had them at the start of
/// the year) or <c>noReviewer</c> (<c>Recorded</c> left, or nobody was recorded). <c>RecordedAddsView</c>: the recorded manager
/// is asked for their view when someone else reviews.
/// </summary>
public sealed record ReviewerCaseDto(string Kind, IReadOnlyList<ReviewerCasePersonDto> People, ReviewerDto? Recorded, ReviewerDto? Suggested,
    bool RecordedAddsView);
public sealed record ReviewerCasePersonDto(Guid ParticipantId, Guid EmployeeId, string Name);
public sealed record ReviewerDto(Guid EmployeeId, string Name);
public sealed record SettleReviewerRequest(IReadOnlyList<Guid> ParticipantIds, Guid ReviewerEmployeeId);
/// <summary>How many people were settled, and how many of their reviews opened at once (a running round).</summary>
public sealed record ReviewersSettledDto(int Settled, int Opened);

public sealed record MoveYearOnRequest([property: System.Text.Json.Serialization.JsonRequired] uint ExpectedVersion, CyclePhase To);

/// <summary>Who to nudge: named people, or everyone at the caller's reach in these standings (a company is more than its faces).</summary>
public sealed record NudgeRequest(IReadOnlyList<Guid>? EmployeeIds, IReadOnlyList<string>? Standings);

/// <summary>Who was nudged and who was skipped (nothing to nudge them about, or out of the caller's reach).</summary>
public sealed record NudgeResultDto(int Nudged, IReadOnlyList<Guid> Skipped);

/// <summary>What closing the Cycle would involve: whether the end is reached and who lacks an approved plan.</summary>
// ----- Strategic direction -----

public sealed record MilestoneInput(string Title, decimal Weight, DateOnly? DueDate);

/// <summary>A measure as written: a numeric one's direction is read from its baseline and target, never chosen.</summary>
public sealed record MeasurementInput(
    MeasurementMethod Method,
    decimal? Baseline,
    decimal? Target,
    string? Unit,
    IReadOnlyList<MilestoneInput>? Milestones);

// ----- Objective coach (AI) -----

/// <summary>Which composer the coach serves; it decides the authority and the allowed parents.</summary>
public enum ObjectiveCoachSurface { Plan, Team }

public enum ObjectiveCoachOutcome { Suggested, NothingToSuggest }

/// <summary>The draft as the composer holds it right now. Nothing here is saved.</summary>
public sealed record ObjectiveCoachRequest(
    ObjectiveCoachSurface Surface,
    Guid? OrgUnitId,
    string Title,
    string? Description,
    MeasurementInput? Measurement,
    Guid? ParentObjectiveId);

public sealed record CoachMilestoneDto(string Title, decimal Weight);

/// <summary>A suggested measure. A numeric baseline is present only when the draft stated one.</summary>
public sealed record CoachMeasureDto(
    MeasurementMethod Method,
    decimal? Baseline,
    decimal? Target,
    string? Unit,
    ImprovementDirection? Direction,
    IReadOnlyList<CoachMilestoneDto>? Milestones);

/// <summary>At most one suggestion of each kind; a missing one means AI abstained or the suggestion failed the composer's rules.</summary>
public sealed record ObjectiveCoachResultDto(
    ObjectiveCoachOutcome Outcome,
    string? Title,
    CoachMeasureDto? Measure,
    Guid? ParentObjectiveId);

public sealed record MilestoneDto(Guid Id, string Title, decimal Weight, DateOnly? DueDate, bool IsCompleted);

public sealed record MeasurementDto(
    MeasurementMethod Method,
    decimal? Baseline,
    decimal? Target,
    string? Unit,
    ImprovementDirection? Direction,
    IReadOnlyList<MilestoneDto> Milestones);

public sealed record StrategicObjectiveDto(
    Guid Id,
    string Title,
    string? Description,
    Guid AccountablePersonId,
    string? AccountablePersonName,
    DateOnly StartDate,
    DateOnly EndDate,
    ObjectiveLifecycleState State,
    DateTime? PublishedAt,
    MeasurementDto Measurement)
{
    public uint Version { get; init; }
}

/// <summary>A goal to start an empty plan from (D-59): its title, and the goal it would support.</summary>
/// <summary>A suggested goal: its title, the goal above it supports, and how it could be measured (B-750).</summary>
public sealed record PlanStarterDto(string Title, Guid? ParentObjectiveId, string? ParentTitle, CoachMeasureDto? Measure);

public sealed record CreateStrategicObjectiveRequest(
    string Title,
    string? Description,
    Guid AccountablePersonId,
    DateOnly? StartDate,
    DateOnly? EndDate,
    MeasurementInput Measurement,
    bool Publish = false)
{
    [System.Text.Json.Serialization.JsonRequired]
    public uint ExpectedVersion { get; init; }
}

public sealed record UpdateStrategicObjectiveRequest(
    string Title,
    string? Description,
    Guid AccountablePersonId,
    DateOnly StartDate,
    DateOnly EndDate,
    MeasurementInput Measurement,
    bool Publish = false)
{
    [System.Text.Json.Serialization.JsonRequired]
    public uint ExpectedVersion { get; init; }
}

// ----- Organizational goals (Chunk B) -----

/// <summary>A person reference resolved from the Core snapshot for display.</summary>
public sealed record PersonRefDto(Guid Id, string? Name);

/// <summary>
/// One objective in the alignment graph — the shared node shape for the Alignment Map and the
/// List. Carries only what the map needs; full context comes from the detail read model.
/// </summary>
public sealed record GoalNodeDto(
    Guid Id,
    ObjectiveOwnershipScope OwnershipScope,
    string Title,
    ObjectiveLifecycleState State,
    Guid? ParentObjectiveId,
    Guid? OrgUnitId,
    string? OrgUnitName,
    Guid AccountablePersonId,
    string? AccountablePersonName,
    DateOnly StartDate,
    DateOnly EndDate,
    string MeasurementSummary,
    bool IsAlignmentBaseline,
    int ChildCount,
    // Canonical execution truth. Missing progress remains distinct from a reported 0.
    bool HasProgress,
    decimal DerivedProgress,
    // When this objective was published as direction; null while it is still a Draft.
    DateTime? PublishedAt,
    // Creation and last-edit timestamps — used to show a Draft's "saved" date.
    DateTime CreatedAt,
    DateTime? UpdatedAt)
{
    public uint Version { get; init; }
}

// ----- Alignment map -----

public enum AlignmentMapNodeKind { Company, OrgUnit, Personal }

/// <summary>
/// Personal objectives aligned directly to one direction objective, from plans that were put
/// forward (Submitted or Approved), by owner-reported status. Counts only: no names or ids.
/// <paramref name="Readable"/> is how many of them the viewer may open, and gets as nodes.
/// </summary>
public sealed record PersonalAlignmentDto(int Total, int OnTrack, int AtRisk, int OffTrack, int NoStatus, int Readable);

/// <summary>One map node: published direction (Company, OrgUnit), or a personal objective the viewer may read.</summary>
public sealed record AlignmentMapNodeDto(
    Guid Id,
    AlignmentMapNodeKind Kind,
    Guid? ParentId,
    string Title,
    string? OrgUnitName,
    string? OwnerName,
    bool IsOwn,
    ObjectiveStatus? Status,
    DateTime? StatusSince,
    bool HasProgress,
    decimal Progress,
    PersonalAlignmentDto? Personal,
    string? Measure = null,
    Guid? OrgUnitId = null)
{
    /// <summary>
    /// Progress after each update, oldest first: the goal's year as a line. A company goal's is the mean of the goals
    /// straight under it. Empty for a personal goal whose history the viewer may not read.
    /// </summary>
    public IReadOnlyList<ProgressPointDto> Line { get; init; } = [];

    /// <summary>The accountable person, so the owner's face shows their photo (B-382).</summary>
    public Guid OwnerEmployeeId { get; init; }

    /// <summary>How a company or unit goal is measured, for its big figure (D-175). Null on a personal goal.</summary>
    public MeasurementDto? Measurement { get; init; }

    /// <summary>A unit goal's team: how many of the year's people are in its unit (D-175). Null otherwise.</summary>
    public int? People { get; init; }
}

/// <summary>A goal's progress (0–100) as it stood after an update.</summary>
public sealed record ProgressPointDto(DateTime At, decimal Progress);

/// <summary>The cycle's published direction as a tree, shaped for the alignment map (D-06, S-15).</summary>
public sealed record AlignmentMapDto(Guid CycleId, IReadOnlyList<AlignmentMapNodeDto> Nodes)
{
    /// <summary>Units with people in the year and no goal of their own, for whoever sets the company's direction (D-98).</summary>
    public IReadOnlyList<UnitWithoutGoalDto> UnitsWithoutGoal { get; init; } = [];
}

/// <summary>A unit with no goal yet: who heads it (whoever most of it reports to), and how many of the year's people are in it.</summary>
public sealed record UnitWithoutGoalDto(Guid OrgUnitId, string Name, Guid? HeadEmployeeId, string? HeadName, int People);

/// <summary>The whole cycle's objective graph plus operational counts for the Goals area.</summary>
public sealed record GoalsOverviewDto(
    Guid CycleId,
    string CycleName,
    CycleLifecycleState CycleState,
    DateOnly CycleStart,
    DateOnly CycleEnd,
    int StrategicCount,
    int OrganizationalCount,
    int PublishedCount,
    int DraftCount,
    IReadOnlyList<GoalNodeDto> Nodes);

public sealed record AlignedPlanObjectiveDto(
    Guid ObjectiveId,
    string Title,
    Guid OwnerId,
    string? OwnerName,
    PlanLifecycleState PlanState,
    decimal? Progress);

/// <summary>The full context surface for one objective — summary and alignment.</summary>
public sealed record GoalDetailDto(
    GoalNodeDto Node,
    string? Description,
    PersonRefDto Accountable,
    GoalNodeDto? Parent,
    IReadOnlyList<GoalNodeDto> Children,
    MeasurementDto? Measurement,
    // What the current caller may do on this objective, resolved server-side (hide, don't deny).
    bool CanEdit,
    bool CanPublish,
    // The Cycle this objective belongs to — an objective is addressed by (cycle, objective), never by
    // whichever Cycle happens to be current.
    Guid CycleId,
    // Set for an Employee objective: the plan it belongs to and its weight within it.
    GoalPlanFacetDto? Plan,
    bool CanDelete,
    bool CanUpdateProgress,
    // Named progress detail (history, evidence) — stricter than reading the objective itself.
    bool CanReadProgressHistory)
{
    public bool CanArchive { get; init; }
    public DateTime? ArchivedAt { get; init; }
    public IReadOnlyList<AlignedPlanObjectiveDto> AlignedPlanObjectives { get; init; } = [];
    public ObjectiveStatusDto? Status { get; init; }
    public bool CanAcknowledgeStatus { get; init; }
    /// <summary>The viewer can give the objective's owner feedback about it (they aren't the owner).</summary>
    public bool CanGiveFeedback { get; init; }
    /// <summary>The viewer owns the objective and can ask colleagues for feedback on it.</summary>
    public bool CanAskForFeedback { get; init; }
}

/// <summary>
/// The owner's latest reported status with its reason (the note of that check-in), and the responsible
/// reviewer's acknowledgement of a risky one. Present only for viewers of named progress detail.
/// </summary>
public sealed record ObjectiveStatusDto(
    ObjectiveStatus Value,
    string? Reason,
    DateTime ReportedAt,
    DateTime Since,
    DateTime? AcknowledgedAt,
    PersonRefDto? AcknowledgedBy);

/// <summary>The plan an Employee objective belongs to, as seen from the objective.</summary>
public sealed record GoalPlanFacetDto(
    Guid PlanId,
    PlanLifecycleState PlanState,
    decimal? PlanWeight,
    PersonRefDto Owner,
    // The viewer is this Approved plan's responsible reviewer in an open Cycle, so may ask for an update.
    bool CanRequestUpdate = false);

public sealed record CreateOrganizationalObjectiveRequest(
    Guid? OrgUnitId,
    string? OrgUnitName,
    string Title,
    string? Description,
    Guid AccountablePersonId,
    Guid? ParentObjectiveId,
    DateOnly? StartDate,
    DateOnly? EndDate,
    MeasurementInput? Measurement)
{
    [System.Text.Json.Serialization.JsonRequired]
    public uint ExpectedVersion { get; init; }
}

public sealed record UpdateOrganizationalObjectiveRequest(
    string Title,
    string? Description,
    Guid AccountablePersonId,
    Guid? ParentObjectiveId,
    DateOnly StartDate,
    DateOnly EndDate,
    MeasurementInput? Measurement)
{
    [System.Text.Json.Serialization.JsonRequired]
    public uint ExpectedVersion { get; init; }
}

public sealed record AlignObjectiveRequest(Guid? ParentObjectiveId)
{
    [System.Text.Json.Serialization.JsonRequired]
    public uint ExpectedVersion { get; init; }
}

public sealed record TeamObjectiveWorkspaceItemDto(
    GoalNodeDto Node,
    string? Description,
    AlignmentTargetDto? Parent);

public sealed record TeamObjectiveWorkspaceDto(
    Guid OrgUnitId,
    string OrgUnitName,
    IReadOnlyList<TeamObjectiveWorkspaceItemDto> Objectives,
    IReadOnlyList<AlignmentTargetDto> AlignmentTargets,
    IReadOnlyList<PersonRefDto> EligibleOwners,
    bool CanCreate,
    bool CanChooseTeam);

// ----- Employee plans (Chunk C) -----

/// <summary>
/// One objective in an employee plan. Carries its plan weight, its measurement, and the upstream
/// direction it aligns to (as readable labels Company › strategic › organizational), so the plan
/// makes alignment understandable without a bare parent id. Standalone role objectives carry no
/// parent and an empty direction path.
/// </summary>
public sealed record PlanObjectiveDto(
    Guid Id,
    string Title,
    string? Description,
    Guid? ParentObjectiveId,
    // Readable upstream direction, top-down (e.g. ["Grow the customer base", "Lift NPS to 60"]). Empty for standalone.
    IReadOnlyList<string> DirectionPath,
    bool IsAligned,
    DateOnly StartDate,
    DateOnly EndDate,
    string MeasurementSummary,
    MeasurementDto? Measurement,
    decimal? PlanWeight,
    // Progress (Chunk D) — meaningful once the plan is locked.
    bool HasProgress,
    decimal DerivedProgress,
    // Latest reported measurement values, straight from the domain — the raw current value read the
    // employee sees, distinct from DerivedProgress. Null until a progress event exists.
    decimal? CurrentPercentage,
    decimal? CurrentActual,
    DateTime? LastProgressAt,
    bool CanUpdateProgress)
{
    public uint Version { get; init; }

    /// <summary>The owner's latest reported status; null until the first check-in that carries one.</summary>
    public ObjectiveStatus? Status { get; init; }
    public DateTime? StatusReportedAt { get; init; }
    /// <summary>When the current status value began; repeats keep it (D-97).</summary>
    public DateTime? StatusSince { get; init; }

    /// <summary>Whether someone chose <see cref="PlanWeight"/>; otherwise it is the goal's even share (D-40).</summary>
    public bool PlanWeightIsSet { get; init; }

    /// <summary>The goal's grade from its measure, 0.0 to 1.0 (D-38).</summary>
    public decimal Grade { get; init; }

    /// <summary>Set when the goal was carried from last year's: that year and how far it got (D-83, B-444).</summary>
    public CarriedGoalDto? CarriedFrom { get; init; }
}

/// <summary>Where a carried goal came from: the year's name and its progress there, 0 to 100.</summary>
public sealed record CarriedGoalDto(string CycleName, decimal Progress);

/// <summary>Live readiness of a plan for submission — the whole-plan invariants, computed continuously.</summary>
public sealed record PlanReadinessDto(
    int ObjectiveCount,
    decimal WeightTotal,
    // Positive = still to assign, negative = over by that much, 0 = exactly 100%.
    decimal WeightRemaining,
    bool EveryObjectiveHasWeight,
    bool ConnectsToStrategicDirection,
    bool HasStandaloneObjective,
    bool StandaloneAllowed,
    bool CanSubmit,
    IReadOnlyList<string> Blockers)
{
    public PlanAlignmentPolicy AlignmentPolicy { get; init; } = PlanAlignmentPolicy.AtLeastOneConnected;
    public bool EveryObjectiveConnectsToStrategicDirection { get; init; }

    /// <summary>Change requests from the latest return still to address before resubmitting.</summary>
    public int OpenChangeRequests { get; init; }

    /// <summary>How many objectives the cycle's plans hold, and the measure a new one starts with (frozen at launch).</summary>
    public int MinObjectives { get; init; } = 1;
    public int MaxObjectives { get; init; } = 20;
    public MeasurementMethod DefaultMeasurementMethod { get; init; } = MeasurementMethod.NumericTarget;
}

public sealed record PlanDecisionDto(
    PlanDecisionKind Kind,
    Guid ActorEmployeeId,
    string? ActorName,
    string? Feedback,
    DateTime DecidedAt)
{
    /// <summary>The change requests a return carried on specific objectives (D-09); empty for other decisions.</summary>
    public IReadOnlyList<PlanChangeRequestDto> ChangeRequests { get; init; } = [];
}

/// <summary>
/// One change requested on an objective when the plan was returned, with what came of it. ObjectiveChanged says
/// whether the objective was edited after the return; null once the objective has been removed.
/// </summary>
public sealed record PlanChangeRequestDto(
    Guid Id,
    Guid ObjectiveId,
    string ObjectiveTitle,
    string Text,
    PlanChangeRequestState State,
    string? Reply,
    DateTime? AddressedAt,
    bool? ObjectiveChanged);

public sealed record ChangeRequestInput(Guid ObjectiveId, string Text);

public sealed record AddressChangeRequestRequest(string? Reply)
{
    [System.Text.Json.Serialization.JsonRequired]
    public uint ExpectedVersion { get; init; }
}

/// <summary>The full employee-plan surface — objectives, readiness, agreement history, and caller capabilities.</summary>
public sealed record PlanGoalFieldChangeDto(string Field, string? Before, string? After);

/// <summary>A goal added, removed or changed since the plan was returned; `kind` is added, removed or changed.</summary>
public sealed record PlanGoalChangeDto(Guid ObjectiveId, string Title, string Kind, IReadOnlyList<PlanGoalFieldChangeDto> Fields);

public sealed record EmployeePlanDto(
    Guid Id,
    Guid CycleId,
    string CycleName,
    CycleLifecycleState CycleState,
    PersonRefDto Employee,
    string? OrgUnitName,
    PersonRefDto? ResponsibleManager,
    PlanLifecycleState State,
    DateTime? SubmittedAt,
    DateTime LastSavedAt,
    DateTime? ApprovedAt,
    PlanApprovalKind? ApprovalKind,
    bool IsLocked,
    // Derived Plan progress over the locked objectives (Chunk D); labeled Plan progress, never a rating.
    decimal PlanProgress,
    IReadOnlyList<PlanObjectiveDto> Objectives,
    PlanReadinessDto Readiness,
    IReadOnlyList<PlanDecisionDto> History,
    // Caller capabilities, resolved server-side (hide, don't deny).
    bool CanAuthor,
    bool CanSubmit,
    bool CanDecide,
    bool CanApproveExceptionally)
{
    public uint Version { get; init; }
    public bool IsOwner { get; init; }

    /// <summary>The caller is the Approved plan's responsible reviewer in an Active Cycle, so may ask for updates.</summary>
    public bool CanRequestUpdate { get; init; }

    /// <summary>The plan's grade: its goals' grades weighted by their plan weights (D-38).</summary>
    public decimal Grade { get; init; }

    /// <summary>On a plan resubmitted after a return: the goals added, removed and changed since, for its reviewer.</summary>
    public IReadOnlyList<PlanGoalChangeDto>? ChangesSinceReturn { get; init; }

    /// <summary>Why the responsible reviewer holds that responsibility, and as of when.</summary>
    public ReviewerBasis? ResponsibleReviewerBasis { get; init; }
    public DateOnly? ResponsibleReviewerAsOf { get; init; }
}

/// <summary>Whether the caller has a plan in this Cycle yet, and the plan if so. When the caller
/// participates but has not started a plan, <see cref="Preview"/> carries the reviewer and scope
/// drawn from their participant baseline so the not-started surface can name them before authoring.</summary>
public sealed record MyPlanStateDto(
    bool ParticipatesInCycle,
    bool HasPlan,
    EmployeePlanDto? Plan,
    PlanPreviewDto? Preview = null);

/// <summary>The reviewer and scope an employee will plan against, resolved from their participant baseline before a plan exists.</summary>
public sealed record PlanPreviewDto(
    PersonRefDto? Reviewer,
    string? OrgUnitName,
    bool StandaloneAllowed)
{
    public ReviewerBasis? ReviewerBasis { get; init; }
    public DateOnly? ReviewerAsOf { get; init; }

    /// <summary>The measure the first objective starts with, from the cycle's plan rules.</summary>
    public MeasurementMethod DefaultMeasurementMethod { get; init; } = MeasurementMethod.NumericTarget;
}

/// <summary>One alignable upstream objective an employee objective may connect to (published strategic or approved organizational).</summary>
public sealed record AlignmentTargetDto(
    Guid Id,
    ObjectiveOwnershipScope OwnershipScope,
    string Title,
    string? OrgUnitName,
    Guid AccountablePersonId,
    string? AccountablePersonName,
    DateOnly StartDate,
    DateOnly EndDate,
    // Readable direction path down to and including this objective.
    IReadOnlyList<string> DirectionPath);

/// <summary>
/// The lifecycle position of a roster member's plan as the manager reads it. Combines the plan
/// aggregate's lifecycle with two presentation distinctions the roster needs: a participant with no
/// plan yet (<see cref="NotStarted"/>), and a Draft whose most recent decision was a return, which the
/// employee now owns again (<see cref="ReturnedForChanges"/>). Never a fabricated status — each is
/// derived from real plan state.
/// </summary>
public enum RosterPlanStatus
{
    NotStarted = 0,
    Draft = 1,
    ReturnedForChanges = 2,
    Submitted = 3,
    Approved = 4,
}



/// <summary>
/// Cycle-wide planning and execution standing for administration: operational counts only. There is
/// deliberately no averaged progress; plans are not comparable enough for an average to mean anything
/// but a misleading organizational score.
/// </summary>
/// <param name="ApprovedReportingCount">Approved plans with at least one progress update.</param>
/// <param name="ApprovedNotReportingCount">Approved plans still without any progress update.</param>
/// <param name="ParticipantsWithOverdueObjectives">Approved plans with at least one overdue objective (ExecutionFacts).</param>
public sealed record CyclePlanSummaryDto(
    Guid CycleId,
    int ParticipantCount,
    int NotStartedCount,
    int DraftCount,
    int ReturnedForChangesCount,
    int SubmittedCount,
    int ApprovedCount,
    int ApprovedReportingCount,
    int ApprovedNotReportingCount,
    int ParticipantsWithOverdueObjectives);

public sealed record AddPlanObjectiveRequest(
    string Title,
    string? Description,
    Guid? ParentObjectiveId,
    DateOnly? StartDate,
    DateOnly? EndDate,
    MeasurementInput Measurement,
    decimal? PlanWeight)
{
    [System.Text.Json.Serialization.JsonRequired]
    public uint ExpectedVersion { get; init; }
}

public sealed record UpdatePlanObjectiveRequest(
    string Title,
    string? Description,
    Guid? ParentObjectiveId,
    DateOnly? StartDate,
    DateOnly? EndDate,
    MeasurementInput Measurement,
    decimal? PlanWeight)
{
    [System.Text.Json.Serialization.JsonRequired]
    public uint ExpectedVersion { get; init; }
}

/// <summary>A weight someone chose, or null to hand the goal back to its even share (D-40).</summary>
public sealed record PlanWeightInput(Guid ObjectiveId, decimal? Weight);

public sealed record SetPlanWeightsRequest(IReadOnlyList<PlanWeightInput> Weights)
{
    [System.Text.Json.Serialization.JsonRequired]
    public uint ExpectedVersion { get; init; }
}

/// <summary>Returning a plan needs a general note, at least one change request on an objective, or both (D-09).</summary>
public sealed record ReturnPlanRequest(string? Feedback, IReadOnlyList<ChangeRequestInput>? ChangeRequests = null)
{
    [System.Text.Json.Serialization.JsonRequired]
    public uint ExpectedVersion { get; init; }
}

/// <summary>What Home sends when a reviewer asks for a change in place: the note that goes back with the plan.</summary>
public sealed record PlanDecisionReasonRequest(string? Reason);

public sealed record ExceptionalApprovePlanRequest(string Reason)
{
    [System.Text.Json.Serialization.JsonRequired]
    public uint ExpectedVersion { get; init; }
}

// ----- Progress (Chunk D) -----

public sealed record EvidenceDto(
    Guid Id,
    EvidenceKind Kind,
    string? FileName,
    string? ContentType,
    long? SizeBytes,
    string? Url,
    string? ReferenceText,
    // Present only for a File the caller may open; null hides the action when authorization fails.
    string? DownloadPath)
{
    public bool IsRemovedUnderRetention { get; init; }
}

/// <summary>One milestone completed or reopened in a check-in.</summary>
public sealed record ProgressMilestoneChangeDto(Guid MilestoneId, string? Title, bool Completed);

public sealed record ProgressUpdateDto(
    Guid Id,
    ProgressEventKind Kind,
    decimal? Value,
    IReadOnlyList<ProgressMilestoneChangeDto> MilestoneChanges,
    // The owner's status with this check-in; null on check-ins recorded before status existed.
    ObjectiveStatus? Status,
    string? ContextNote,
    bool IsCorrection,
    PersonRefDto Author,
    DateTime RecordedAt,
    IReadOnlyList<EvidenceDto> Evidence,
    // The objective's derived progress immediately after this update, and its signed change from the
    // previous update (the first update's delta is measured from the objective's unstarted 0).
    decimal ResultingProgress,
    decimal DeltaProgress);

/// <summary>One page of an objective's progress history, newest first, with the cursor for the next older page.</summary>
public sealed record ProgressHistoryPageDto(IReadOnlyList<ProgressUpdateDto> Items, string? NextCursor);

public sealed record ProgressMilestoneDto(Guid Id, string Title, decimal Weight, DateOnly? DueDate, bool IsCompleted);

/// <summary>The full progress surface for one objective — current state, measurement, and attributable history.</summary>
public sealed record ObjectiveProgressDto(
    Guid ObjectiveId,
    string Title,
    ObjectiveOwnershipScope OwnershipScope,
    MeasurementMethod Method,
    bool HasProgress,
    decimal DerivedProgress,
    decimal? CurrentPercentage,
    decimal? CurrentActual,
    decimal? Baseline,
    decimal? Target,
    string? Unit,
    ImprovementDirection? Direction,
    IReadOnlyList<ProgressMilestoneDto> Milestones,
    bool CanUpdate,
    IReadOnlyList<ProgressUpdateDto> History,
    // Cursor for the next older page of History; null when the first page already holds all of it.
    string? HistoryNextCursor)
{
    public uint Version { get; init; }

    /// <summary>The owner's latest status, preselected when recording the next check-in.</summary>
    public ObjectiveStatus? CurrentStatus { get; init; }
}

/// <summary>Staged file descriptor returned by the evidence upload, folded into the progress submit.</summary>
public sealed record EvidenceDescriptorDto(Guid UploadId, string FileName, string ContentType, long SizeBytes);

public sealed record EvidenceInput(
    EvidenceKind Kind,
    Guid? UploadId,
    string? FileName,
    string? ContentType,
    long? SizeBytes,
    string? Url,
    string? Label,
    string? ReferenceText);

public sealed record MilestoneChangeInput(Guid MilestoneId, bool Completed);

/// <summary>
/// One progress check-in: the status (required), at most one measurement change matching the objective's
/// method — a percentage, a numeric actual, or the milestones changed together — or none for a status-only
/// check-in, plus the note (the reason when at risk or off track) and evidence.
/// </summary>
public sealed record SubmitProgressRequest(
    decimal? Percentage,
    decimal? NumericActual,
    IReadOnlyList<MilestoneChangeInput>? Milestones,
    ObjectiveStatus? Status,
    string? ContextNote,
    bool IsCorrection,
    IReadOnlyList<EvidenceInput>? Evidence)
{
    [System.Text.Json.Serialization.JsonRequired]
    public uint ExpectedVersion { get; init; }
}

public sealed record ExpectedVersionRequest([property: System.Text.Json.Serialization.JsonRequired] uint ExpectedVersion);

// ----- Workspace context -----

/// <summary>What the caller can do in the selected Cycle, from capabilities plus recorded responsibility.</summary>
public sealed record WorkspaceCapabilitiesDto(
    bool Participates,
    bool IsResponsibleReviewer,
    bool HasReviewWork,
    bool Administers,
    bool PublishesStrategy,
    bool ManagesOrgObjectives,
    bool CanCalibrate,
    bool CanViewOrgDirection,
    bool CanChooseOrganizationScope,
    // Each Performance AI feature may run now: its switch is on and the provider is up.
    bool AiGoalSuggestions,
    bool AiGoalCoach,
    bool AiReviewDrafts);

/// <summary>Which primary destinations the workspace offers the caller in the selected Cycle.</summary>
public sealed record WorkspaceDestinationsDto(
    bool MyPlan,
    bool Team,
    bool Reviews,
    bool Settings)
{
    /// <summary>1:1s: a current Core HR manager or direct reports, or any series. Not cycle-bound.</summary>
    public bool OneOnOnes { get; init; }
    /// <summary>Feedback: everyone with Performance access. Not cycle-bound.</summary>
    public bool Feedback { get; init; }
}

/// <summary>The selected Cycle, the Cycles the caller may switch to, and the workspace composition for them.</summary>
public sealed record WorkspaceContextDto(
    IReadOnlyList<CycleSummaryDto> Cycles,
    CycleSummaryDto? Selected,
    CyclePhase? Phase,
    WorkspaceCapabilitiesDto Capabilities,
    WorkspaceDestinationsDto Destinations);
