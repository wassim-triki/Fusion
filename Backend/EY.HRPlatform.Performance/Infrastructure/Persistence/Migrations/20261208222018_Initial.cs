using System;
using System.Collections.Generic;
using EY.HRPlatform.TextSearch;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EY.HRPlatform.Performance.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class Initial : Migration
    {
        // Ask Fusion's text search: one pgvector row per text, per company. The vector column isn't an EF property.
        private static readonly TextEmbeddingsTable Embeddings = new("performance");

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "performance");

            migrationBuilder.Sql(Embeddings.CreateSql());

            migrationBuilder.CreateTable(
                name: "CalendarFeeds",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    TokenHash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CalendarFeeds", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "CompanyValues",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    NameKey = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    Position = table.Column<int>(type: "integer", nullable: false),
                    RemovedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CompanyValues", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Competencies",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    NameKey = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    Description = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    Behaviors = table.Column<string>(type: "jsonb", nullable: false),
                    State = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    FirstUsedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Competencies", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "CycleSettings",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    DefaultMeasurementMethod = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    SuggestedObjectiveCountMin = table.Column<int>(type: "integer", nullable: false),
                    SuggestedObjectiveCountMax = table.Column<int>(type: "integer", nullable: false),
                    PlanningDeadlineOffsetDays = table.Column<int>(type: "integer", nullable: false),
                    PlanAlignmentPolicy = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    DefaultSelfAssessmentEnabled = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    DefaultObjectiveRatingsEnabled = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    DefaultCalibrationEnabled = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    EvidenceRetentionMonths = table.Column<int>(type: "integer", nullable: false, defaultValue: 36),
                    AiAssistanceEnabled = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    DefaultOneOnOneCadence = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "EveryTwoWeeks"),
                    SelfAssessmentDueDays = table.Column<int>(type: "integer", nullable: false, defaultValue: 14),
                    PeerInputDueDays = table.Column<int>(type: "integer", nullable: false, defaultValue: 14),
                    ManagerAssessmentDueDays = table.Column<int>(type: "integer", nullable: false, defaultValue: 7),
                    AcknowledgementReminderDays = table.Column<int>(type: "integer", nullable: false, defaultValue: 7),
                    NineBoxLowTop = table.Column<int>(type: "integer", nullable: true),
                    NineBoxMidTop = table.Column<int>(type: "integer", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CycleSettings", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "DevelopmentPlans",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CycleId = table.Column<Guid>(type: "uuid", nullable: false),
                    ParticipantId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    CarryOverDismissedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DevelopmentPlans", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "EmployeePlans",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CycleId = table.Column<Guid>(type: "uuid", nullable: false),
                    ParticipantId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeDisplayName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    OrgUnitName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    ResponsibleManagerId = table.Column<Guid>(type: "uuid", nullable: true),
                    ResponsibleManagerName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    State = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    SubmittedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ApprovedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ApprovalKind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    ApprovedByEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EmployeePlans", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "EvidenceUploads",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CycleId = table.Column<Guid>(type: "uuid", nullable: false),
                    ObjectiveId = table.Column<Guid>(type: "uuid", nullable: false),
                    UploaderEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    StorageKey = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    FileName = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    ContentType = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    SizeBytes = table.Column<long>(type: "bigint", nullable: false),
                    ClaimedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EvidenceUploads", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Feedback",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    AuthorEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    AuthorName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    ReceiverEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    ReceiverName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Visibility = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    AddressedManagerEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                    AddressedManagerName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    SubjectKind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    CycleId = table.Column<Guid>(type: "uuid", nullable: true),
                    ObjectiveId = table.Column<Guid>(type: "uuid", nullable: true),
                    ObjectiveTitle = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    CompetencyId = table.Column<Guid>(type: "uuid", nullable: true),
                    Message = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    RequestId = table.Column<Guid>(type: "uuid", nullable: true),
                    SentAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Feedback", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "FeedbackRequests",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    RequesterEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    RequesterName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Question = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    SubjectKind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    CycleId = table.Column<Guid>(type: "uuid", nullable: true),
                    ObjectiveId = table.Column<Guid>(type: "uuid", nullable: true),
                    ObjectiveTitle = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    CompetencyId = table.Column<Guid>(type: "uuid", nullable: true),
                    DueDate = table.Column<DateOnly>(type: "date", nullable: false),
                    State = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    RequestedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    ClosedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CloseReason = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FeedbackRequests", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Objectives",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CycleId = table.Column<Guid>(type: "uuid", nullable: false),
                    OwnershipScope = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Title = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    Description = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    AccountablePersonId = table.Column<Guid>(type: "uuid", nullable: false),
                    OrgUnitId = table.Column<Guid>(type: "uuid", nullable: true),
                    OrgUnitName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    EmployeePlanId = table.Column<Guid>(type: "uuid", nullable: true),
                    PlanWeight = table.Column<decimal>(type: "numeric(6,2)", nullable: true),
                    PlanWeightIsSet = table.Column<bool>(type: "boolean", nullable: false),
                    ParentObjectiveId = table.Column<Guid>(type: "uuid", nullable: true),
                    StartDate = table.Column<DateOnly>(type: "date", nullable: false),
                    EndDate = table.Column<DateOnly>(type: "date", nullable: false),
                    ProgressSource = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Measurement_Method = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    Measurement_Baseline = table.Column<decimal>(type: "numeric(18,4)", nullable: true),
                    Measurement_Target = table.Column<decimal>(type: "numeric(18,4)", nullable: true),
                    Measurement_Unit = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                    ContributionBaselineLockedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    State = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    PublishedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ArchivedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CurrentPercentage = table.Column<decimal>(type: "numeric(9,4)", nullable: true),
                    CurrentActual = table.Column<decimal>(type: "numeric(18,4)", nullable: true),
                    LastProgressAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CurrentStatus = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    StatusSince = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    StatusReportedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    StatusAcknowledgedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    StatusAcknowledgedByEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                    CarriedFromObjectiveId = table.Column<Guid>(type: "uuid", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Objectives", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "OneOnOneSeries",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ManagerEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    ManagerName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    ReportEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    ReportName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Cadence = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    StartedByEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    StartedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    EndedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    EndReason = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OneOnOneSeries", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Participants",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CycleId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    DisplayName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    JobTitle = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    OrgUnitId = table.Column<Guid>(type: "uuid", nullable: true),
                    OrgUnitName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    ManagerEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                    ManagerDisplayName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    ByExplicitInclusion = table.Column<bool>(type: "boolean", nullable: false),
                    ReviewerBasis = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    ReviewerAsOf = table.Column<DateOnly>(type: "date", nullable: false),
                    ClosureExceptionReason = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    LeftOn = table.Column<DateOnly>(type: "date", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Participants", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "PerformanceAuditEntries",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    OccurredAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    ActorEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                    ActorSubject = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    ResourceType = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    ResourceId = table.Column<Guid>(type: "uuid", nullable: false),
                    CycleId = table.Column<Guid>(type: "uuid", nullable: true),
                    Action = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Summary = table.Column<string>(type: "jsonb", nullable: false),
                    CorrelationId = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PerformanceAuditEntries", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "PerformanceCycles",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Description = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    StartDate = table.Column<DateOnly>(type: "date", nullable: false),
                    EndDate = table.Column<DateOnly>(type: "date", nullable: false),
                    PlanningDeadline = table.Column<DateOnly>(type: "date", nullable: false),
                    State = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    ActivatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ClosedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ActiveTenantSlot = table.Column<Guid>(type: "uuid", nullable: true),
                    ReviewOpensOn = table.Column<DateOnly>(type: "date", nullable: true),
                    ResultsOutOn = table.Column<DateOnly>(type: "date", nullable: true),
                    MidYearCheckInOn = table.Column<DateOnly>(type: "date", nullable: true),
                    SelfReviewsDueOn = table.Column<DateOnly>(type: "date", nullable: true),
                    CalibrationOn = table.Column<DateOnly>(type: "date", nullable: true),
                    JoinersJoin = table.Column<bool>(type: "boolean", nullable: false),
                    DroppedCompanyGoalIds = table.Column<List<Guid>>(type: "uuid[]", nullable: false),
                    PlanningClosedOn = table.Column<DateOnly>(type: "date", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PerformanceCycles", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "PerformanceNotificationDefaults",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Required = table.Column<List<string>>(type: "text[]", nullable: false),
                    Off = table.Column<List<string>>(type: "text[]", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PerformanceNotificationDefaults", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "PerformanceNotificationPreferences",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    RecipientEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                    RecipientUserId = table.Column<Guid>(type: "uuid", nullable: true),
                    EmailOff = table.Column<List<string>>(type: "text[]", nullable: false),
                    EmailOn = table.Column<List<string>>(type: "text[]", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PerformanceNotificationPreferences", x => x.Id);
                    table.CheckConstraint("CK_PerformanceNotificationPreferences_Recipient", "(\"RecipientEmployeeId\" IS NULL) <> (\"RecipientUserId\" IS NULL)");
                });

            migrationBuilder.CreateTable(
                name: "PerformanceNotifications",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    RecipientEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                    RecipientUserId = table.Column<Guid>(type: "uuid", nullable: true),
                    Kind = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    ResourceType = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    ResourceId = table.Column<Guid>(type: "uuid", nullable: false),
                    TitleKey = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    ContextKey = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    Values = table.Column<string>(type: "jsonb", nullable: false),
                    Title = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    Context = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    ActorName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    ActorEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                    Href = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    OccurredAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    ReadAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    DedupeKey = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PerformanceNotifications", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "PerformanceOutboxMessages",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Kind = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    RecipientEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    ResourceType = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    ResourceId = table.Column<Guid>(type: "uuid", nullable: false),
                    Payload = table.Column<string>(type: "jsonb", nullable: false),
                    DedupeKey = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Attempts = table.Column<int>(type: "integer", nullable: false),
                    NextAttemptAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    DispatchedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    SkippedReason = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    LastError = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PerformanceOutboxMessages", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "PopulationDefinitions",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CycleId = table.Column<Guid>(type: "uuid", nullable: false),
                    Mode = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    EligibilityDate = table.Column<DateOnly>(type: "date", nullable: false),
                    IsConfirmed = table.Column<bool>(type: "boolean", nullable: false),
                    ConfirmedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    LeaveOut = table.Column<List<string>>(type: "text[]", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PopulationDefinitions", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Praise",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    AuthorEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    AuthorName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    ValueId = table.Column<Guid>(type: "uuid", nullable: false),
                    Message = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    GivenAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    DeletedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    DeletedByEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                    DeletedByRole = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Praise", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ProgressUpdates",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ObjectiveId = table.Column<Guid>(type: "uuid", nullable: false),
                    CycleId = table.Column<Guid>(type: "uuid", nullable: false),
                    AuthorEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Kind = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    Value = table.Column<decimal>(type: "numeric(18,4)", nullable: true),
                    Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    ContextNote = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    IsCorrection = table.Column<bool>(type: "boolean", nullable: false),
                    RecordedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ProgressUpdates", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "RatingScales",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CurrentVersionId = table.Column<Guid>(type: "uuid", nullable: true),
                    CurrentVersionNumber = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RatingScales", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ReviewQuestions",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Text = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    Audience = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    State = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    FirstUsedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ReviewQuestions", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "CompetencyExpectations",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CompetencyId = table.Column<Guid>(type: "uuid", nullable: false),
                    FamilyId = table.Column<Guid>(type: "uuid", nullable: false),
                    LevelId = table.Column<Guid>(type: "uuid", nullable: false),
                    Text = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    Source = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CompetencyExpectations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CompetencyExpectations_Competencies_CompetencyId",
                        column: x => x.CompetencyId,
                        principalSchema: "performance",
                        principalTable: "Competencies",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "DevelopmentGoals",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    DevelopmentPlanId = table.Column<Guid>(type: "uuid", nullable: false),
                    Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    CompetencyId = table.Column<Guid>(type: "uuid", nullable: true),
                    ActionsJson = table.Column<string>(type: "jsonb", nullable: false),
                    TargetDate = table.Column<DateOnly>(type: "date", nullable: true),
                    Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    CreatedByEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    UpdatedByEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    CarriedFromGoalId = table.Column<Guid>(type: "uuid", nullable: true),
                    CarriedToCycleId = table.Column<Guid>(type: "uuid", nullable: true),
                    CarriedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DevelopmentGoals", x => x.Id);
                    table.ForeignKey(
                        name: "FK_DevelopmentGoals_DevelopmentPlans_DevelopmentPlanId",
                        column: x => x.DevelopmentPlanId,
                        principalSchema: "performance",
                        principalTable: "DevelopmentPlans",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "PlanDecisions",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    PlanId = table.Column<Guid>(type: "uuid", nullable: false),
                    Kind = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    ActorEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Feedback = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    DecidedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    GoalsSnapshotJson = table.Column<string>(type: "jsonb", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PlanDecisions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PlanDecisions_EmployeePlans_PlanId",
                        column: x => x.PlanId,
                        principalSchema: "performance",
                        principalTable: "EmployeePlans",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "UpdateRequests",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CycleId = table.Column<Guid>(type: "uuid", nullable: false),
                    PlanId = table.Column<Guid>(type: "uuid", nullable: false),
                    ObjectiveId = table.Column<Guid>(type: "uuid", nullable: true),
                    TargetKey = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    RequestedByEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    RequestedByName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    RequestedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    Note = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    State = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    SatisfiedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    SatisfiedByProgressUpdateId = table.Column<Guid>(type: "uuid", nullable: true),
                    ClosedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UpdateRequests", x => x.Id);
                    table.ForeignKey(
                        name: "FK_UpdateRequests_EmployeePlans_PlanId",
                        column: x => x.PlanId,
                        principalSchema: "performance",
                        principalTable: "EmployeePlans",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "FeedbackRequestInvitees",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    RequestId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    RespondedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    DeclineReason = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    FeedbackId = table.Column<Guid>(type: "uuid", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FeedbackRequestInvitees", x => x.Id);
                    table.ForeignKey(
                        name: "FK_FeedbackRequestInvitees_FeedbackRequests_RequestId",
                        column: x => x.RequestId,
                        principalSchema: "performance",
                        principalTable: "FeedbackRequests",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ObjectiveContributionLinks",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ObjectiveId = table.Column<Guid>(type: "uuid", nullable: false),
                    ChildObjectiveId = table.Column<Guid>(type: "uuid", nullable: false),
                    Weight = table.Column<decimal>(type: "numeric(6,2)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ObjectiveContributionLinks", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ObjectiveContributionLinks_Objectives_ObjectiveId",
                        column: x => x.ObjectiveId,
                        principalSchema: "performance",
                        principalTable: "Objectives",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ObjectiveMilestones",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ObjectiveId = table.Column<Guid>(type: "uuid", nullable: false),
                    Title = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    Weight = table.Column<decimal>(type: "numeric(6,2)", nullable: false),
                    DueDate = table.Column<DateOnly>(type: "date", nullable: true),
                    IsCompleted = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ObjectiveMilestones", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ObjectiveMilestones_Objectives_ObjectiveId",
                        column: x => x.ObjectiveId,
                        principalSchema: "performance",
                        principalTable: "Objectives",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "OneOnOneActionItems",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    SeriesId = table.Column<Guid>(type: "uuid", nullable: false),
                    Text = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    OwnerEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    DueDate = table.Column<DateOnly>(type: "date", nullable: true),
                    CreatedByEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedInMeetingId = table.Column<Guid>(type: "uuid", nullable: false),
                    DoneAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    DoneInMeetingId = table.Column<Guid>(type: "uuid", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OneOnOneActionItems", x => x.Id);
                    table.ForeignKey(
                        name: "FK_OneOnOneActionItems_OneOnOneSeries_SeriesId",
                        column: x => x.SeriesId,
                        principalSchema: "performance",
                        principalTable: "OneOnOneSeries",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "OneOnOneMeetings",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    SeriesId = table.Column<Guid>(type: "uuid", nullable: false),
                    ScheduledAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    State = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    CompletedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CompletedByEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                    NextMeetingId = table.Column<Guid>(type: "uuid", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OneOnOneMeetings", x => x.Id);
                    table.ForeignKey(
                        name: "FK_OneOnOneMeetings_OneOnOneSeries_SeriesId",
                        column: x => x.SeriesId,
                        principalSchema: "performance",
                        principalTable: "OneOnOneSeries",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ActivationSnapshots",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CycleId = table.Column<Guid>(type: "uuid", nullable: false),
                    CapturedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CycleName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    StartDate = table.Column<DateOnly>(type: "date", nullable: false),
                    EndDate = table.Column<DateOnly>(type: "date", nullable: false),
                    PlanningDeadline = table.Column<DateOnly>(type: "date", nullable: false),
                    EligibilityDate = table.Column<DateOnly>(type: "date", nullable: false),
                    ConfirmedParticipantCount = table.Column<int>(type: "integer", nullable: false),
                    SettingsJson = table.Column<string>(type: "jsonb", nullable: false),
                    PopulationRuleJson = table.Column<string>(type: "jsonb", nullable: false),
                    RosterJson = table.Column<string>(type: "jsonb", nullable: false),
                    StrategyJson = table.Column<string>(type: "jsonb", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ActivationSnapshots", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ActivationSnapshots_PerformanceCycles_CycleId",
                        column: x => x.CycleId,
                        principalSchema: "performance",
                        principalTable: "PerformanceCycles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "PopulationExclusions",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    PopulationDefinitionId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PopulationExclusions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PopulationExclusions_PopulationDefinitions_PopulationDefini~",
                        column: x => x.PopulationDefinitionId,
                        principalSchema: "performance",
                        principalTable: "PopulationDefinitions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "PopulationInclusions",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    PopulationDefinitionId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PopulationInclusions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PopulationInclusions_PopulationDefinitions_PopulationDefini~",
                        column: x => x.PopulationDefinitionId,
                        principalSchema: "performance",
                        principalTable: "PopulationDefinitions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "PopulationOrgUnitSelections",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    PopulationDefinitionId = table.Column<Guid>(type: "uuid", nullable: false),
                    OrgUnitId = table.Column<Guid>(type: "uuid", nullable: false),
                    IncludeDescendants = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PopulationOrgUnitSelections", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PopulationOrgUnitSelections_PopulationDefinitions_Populatio~",
                        column: x => x.PopulationDefinitionId,
                        principalSchema: "performance",
                        principalTable: "PopulationDefinitions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "PraiseReactions",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    PraiseId = table.Column<Guid>(type: "uuid", nullable: false),
                    ReactorEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PraiseReactions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PraiseReactions_Praise_PraiseId",
                        column: x => x.PraiseId,
                        principalSchema: "performance",
                        principalTable: "Praise",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "PraiseRecipients",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    PraiseId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PraiseRecipients", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PraiseRecipients_Praise_PraiseId",
                        column: x => x.PraiseId,
                        principalSchema: "performance",
                        principalTable: "Praise",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "EvidenceItems",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ProgressUpdateId = table.Column<Guid>(type: "uuid", nullable: false),
                    Kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    FileName = table.Column<string>(type: "character varying(400)", maxLength: 400, nullable: true),
                    ContentType = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    SizeBytes = table.Column<long>(type: "bigint", nullable: true),
                    StorageKey = table.Column<string>(type: "character varying(400)", maxLength: 400, nullable: true),
                    IsRemovedUnderRetention = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    Url = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    ReferenceText = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EvidenceItems", x => x.Id);
                    table.ForeignKey(
                        name: "FK_EvidenceItems_ProgressUpdates_ProgressUpdateId",
                        column: x => x.ProgressUpdateId,
                        principalSchema: "performance",
                        principalTable: "ProgressUpdates",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ProgressMilestoneChanges",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ProgressUpdateId = table.Column<Guid>(type: "uuid", nullable: false),
                    MilestoneId = table.Column<Guid>(type: "uuid", nullable: false),
                    Completed = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ProgressMilestoneChanges", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ProgressMilestoneChanges_ProgressUpdates_ProgressUpdateId",
                        column: x => x.ProgressUpdateId,
                        principalSchema: "performance",
                        principalTable: "ProgressUpdates",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "RatingScaleVersions",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    RatingScaleId = table.Column<Guid>(type: "uuid", nullable: false),
                    Number = table.Column<int>(type: "integer", nullable: false),
                    Levels = table.Column<string>(type: "jsonb", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RatingScaleVersions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_RatingScaleVersions_RatingScales_RatingScaleId",
                        column: x => x.RatingScaleId,
                        principalSchema: "performance",
                        principalTable: "RatingScales",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "PlanChangeRequests",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    DecisionId = table.Column<Guid>(type: "uuid", nullable: false),
                    ObjectiveId = table.Column<Guid>(type: "uuid", nullable: false),
                    ObjectiveTitle = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    Text = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    State = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Reply = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    AddressedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PlanChangeRequests", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PlanChangeRequests_PlanDecisions_DecisionId",
                        column: x => x.DecisionId,
                        principalSchema: "performance",
                        principalTable: "PlanDecisions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "OneOnOneAgendaItems",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    MeetingId = table.Column<Guid>(type: "uuid", nullable: false),
                    Text = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    AuthorEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Order = table.Column<int>(type: "integer", nullable: false),
                    DiscussedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    SourceKind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    SourceId = table.Column<Guid>(type: "uuid", nullable: true),
                    SourceCycleId = table.Column<Guid>(type: "uuid", nullable: true),
                    Note = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    NoteRevision = table.Column<long>(type: "bigint", nullable: false),
                    CarriedFromItemId = table.Column<Guid>(type: "uuid", nullable: true),
                    FirstAddedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OneOnOneAgendaItems", x => x.Id);
                    table.ForeignKey(
                        name: "FK_OneOnOneAgendaItems_OneOnOneMeetings_MeetingId",
                        column: x => x.MeetingId,
                        principalSchema: "performance",
                        principalTable: "OneOnOneMeetings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "OneOnOnePrivateNotes",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    MeetingId = table.Column<Guid>(type: "uuid", nullable: false),
                    AuthorEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Text = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    Revision = table.Column<long>(type: "bigint", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OneOnOnePrivateNotes", x => x.Id);
                    table.ForeignKey(
                        name: "FK_OneOnOnePrivateNotes_OneOnOneMeetings_MeetingId",
                        column: x => x.MeetingId,
                        principalSchema: "performance",
                        principalTable: "OneOnOneMeetings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ReviewRounds",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CycleId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    PeriodStart = table.Column<DateOnly>(type: "date", nullable: false),
                    PeriodEnd = table.Column<DateOnly>(type: "date", nullable: false),
                    SelfAssessmentEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    PeerInputEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    ObjectiveRatingsEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    QuestionsEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    PotentialEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    CalibrationEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    SelfAssessmentDueDate = table.Column<DateOnly>(type: "date", nullable: true),
                    PeerInputDueDate = table.Column<DateOnly>(type: "date", nullable: true),
                    ManagerAssessmentDueDate = table.Column<DateOnly>(type: "date", nullable: true),
                    SelfAssessmentDueDays = table.Column<int>(type: "integer", nullable: false, defaultValue: 14),
                    PeerInputDueDays = table.Column<int>(type: "integer", nullable: false, defaultValue: 14),
                    ManagerAssessmentDueDays = table.Column<int>(type: "integer", nullable: false, defaultValue: 7),
                    AcknowledgementReminderDays = table.Column<int>(type: "integer", nullable: false, defaultValue: 7),
                    CompetencyIdsJson = table.Column<string>(type: "jsonb", nullable: false),
                    ConfigSnapshotJson = table.Column<string>(type: "jsonb", nullable: true),
                    RatingScaleVersionId = table.Column<Guid>(type: "uuid", nullable: true),
                    LaunchedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    OpensOn = table.Column<DateOnly>(type: "date", nullable: true),
                    State = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    ActiveCycleSlot = table.Column<Guid>(type: "uuid", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ReviewRounds", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ReviewRounds_PerformanceCycles_CycleId",
                        column: x => x.CycleId,
                        principalSchema: "performance",
                        principalTable: "PerformanceCycles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ReviewRounds_RatingScaleVersions_RatingScaleVersionId",
                        column: x => x.RatingScaleVersionId,
                        principalSchema: "performance",
                        principalTable: "RatingScaleVersions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "CalibrationSessions",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ReviewRoundId = table.Column<Guid>(type: "uuid", nullable: false),
                    CycleId = table.Column<Guid>(type: "uuid", nullable: false),
                    OpenedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    BandLowTop = table.Column<int>(type: "integer", nullable: false),
                    BandMidTop = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CalibrationSessions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CalibrationSessions_ReviewRounds_ReviewRoundId",
                        column: x => x.ReviewRoundId,
                        principalSchema: "performance",
                        principalTable: "ReviewRounds",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "PerformanceReviews",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ReviewRoundId = table.Column<Guid>(type: "uuid", nullable: false),
                    CycleId = table.Column<Guid>(type: "uuid", nullable: false),
                    SubjectEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    SubjectDisplayName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    SubjectJobTitle = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    SubjectOrgUnitId = table.Column<Guid>(type: "uuid", nullable: true),
                    SubjectOrgUnitName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    ReviewerEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    ReviewerDisplayName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    ReviewerBasis = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    RatingScaleVersionId = table.Column<Guid>(type: "uuid", nullable: false),
                    RatingScaleSnapshotJson = table.Column<string>(type: "jsonb", nullable: false),
                    State = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    CurrentStageDueDate = table.Column<DateOnly>(type: "date", nullable: true),
                    OpenedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    SelfAssessmentEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    ObjectiveRatingsEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    CalibrationEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    ManagerAssessmentDueDate = table.Column<DateOnly>(type: "date", nullable: true),
                    SelfAssessmentDueDate = table.Column<DateOnly>(type: "date", nullable: true),
                    SelfDueOverridden = table.Column<bool>(type: "boolean", nullable: false),
                    ManagerDueOverridden = table.Column<bool>(type: "boolean", nullable: false),
                    PeerInputEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    QuestionsEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    PotentialEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    Potential = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    PeersNominatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    AcknowledgedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    AcknowledgementComment = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    SelfAssessmentSummary = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: false),
                    SelfAssessmentOverallRating = table.Column<int>(type: "integer", nullable: true),
                    SelfAssessmentSavedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    SelfAssessmentSubmittedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ManagerAssessmentSummary = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: false),
                    ManagerAssessmentOverallRating = table.Column<int>(type: "integer", nullable: true),
                    ManagerAssessmentSavedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ManagerAssessmentSubmittedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    FinalizedSnapshotJson = table.Column<string>(type: "jsonb", nullable: true),
                    FinalizedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    FinalRating = table.Column<int>(type: "integer", nullable: true),
                    FinalRatingSource = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    FinalPotential = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    CalibrationChangedRating = table.Column<bool>(type: "boolean", nullable: false),
                    ClosedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CloseReason = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PerformanceReviews", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PerformanceReviews_RatingScaleVersions_RatingScaleVersionId",
                        column: x => x.RatingScaleVersionId,
                        principalSchema: "performance",
                        principalTable: "RatingScaleVersions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_PerformanceReviews_ReviewRounds_ReviewRoundId",
                        column: x => x.ReviewRoundId,
                        principalSchema: "performance",
                        principalTable: "ReviewRounds",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "ReviewQuestionSnapshots",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ReviewRoundId = table.Column<Guid>(type: "uuid", nullable: false),
                    QuestionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Audience = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    Text = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ReviewQuestionSnapshots", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ReviewQuestionSnapshots_ReviewRounds_ReviewRoundId",
                        column: x => x.ReviewRoundId,
                        principalSchema: "performance",
                        principalTable: "ReviewRounds",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ReviewRoundQuestions",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ReviewRoundId = table.Column<Guid>(type: "uuid", nullable: false),
                    QuestionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Audience = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ReviewRoundQuestions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ReviewRoundQuestions_ReviewQuestions_QuestionId",
                        column: x => x.QuestionId,
                        principalSchema: "performance",
                        principalTable: "ReviewQuestions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ReviewRoundQuestions_ReviewRounds_ReviewRoundId",
                        column: x => x.ReviewRoundId,
                        principalSchema: "performance",
                        principalTable: "ReviewRounds",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ReviewRoundSubjects",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ReviewRoundId = table.Column<Guid>(type: "uuid", nullable: false),
                    ParticipantId = table.Column<Guid>(type: "uuid", nullable: false),
                    SubjectEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    SubjectDisplayName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    ReviewerEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                    ReviewerDisplayName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    ReviewerBasis = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    IsExcluded = table.Column<bool>(type: "boolean", nullable: false),
                    ExclusionReason = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ReviewRoundSubjects", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ReviewRoundSubjects_Participants_ParticipantId",
                        column: x => x.ParticipantId,
                        principalSchema: "performance",
                        principalTable: "Participants",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ReviewRoundSubjects_ReviewRounds_ReviewRoundId",
                        column: x => x.ReviewRoundId,
                        principalSchema: "performance",
                        principalTable: "ReviewRounds",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CalibrationSubjects",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    SessionId = table.Column<Guid>(type: "uuid", nullable: false),
                    ReviewId = table.Column<Guid>(type: "uuid", nullable: false),
                    OriginalRating = table.Column<int>(type: "integer", nullable: false),
                    CalibratedRating = table.Column<int>(type: "integer", nullable: true),
                    Rationale = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    DecidedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    DecidedByUserId = table.Column<Guid>(type: "uuid", nullable: true),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CalibrationSubjects", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CalibrationSubjects_CalibrationSessions_SessionId",
                        column: x => x.SessionId,
                        principalSchema: "performance",
                        principalTable: "CalibrationSessions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_CalibrationSubjects_PerformanceReviews_ReviewId",
                        column: x => x.ReviewId,
                        principalSchema: "performance",
                        principalTable: "PerformanceReviews",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "PeerNominations",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ReviewId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    DisplayName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    Source = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    NominatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PeerNominations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PeerNominations_PerformanceReviews_ReviewId",
                        column: x => x.ReviewId,
                        principalSchema: "performance",
                        principalTable: "PerformanceReviews",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "PeerRequests",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ReviewId = table.Column<Guid>(type: "uuid", nullable: false),
                    ReviewRoundId = table.Column<Guid>(type: "uuid", nullable: false),
                    CycleId = table.Column<Guid>(type: "uuid", nullable: false),
                    PeerEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    PeerDisplayName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    SubjectEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    SubjectDisplayName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    State = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    DueDate = table.Column<DateOnly>(type: "date", nullable: true),
                    RequestedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    RespondedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ClosedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    DeclineNote = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PeerRequests", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PeerRequests_PerformanceReviews_ReviewId",
                        column: x => x.ReviewId,
                        principalSchema: "performance",
                        principalTable: "PerformanceReviews",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_PeerRequests_ReviewRounds_ReviewRoundId",
                        column: x => x.ReviewRoundId,
                        principalSchema: "performance",
                        principalTable: "ReviewRounds",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "ReviewDueDateMoves",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ReviewRoundId = table.Column<Guid>(type: "uuid", nullable: false),
                    ReviewId = table.Column<Guid>(type: "uuid", nullable: true),
                    SubjectDisplayName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    Stage = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    FromDate = table.Column<DateOnly>(type: "date", nullable: true),
                    ToDate = table.Column<DateOnly>(type: "date", nullable: false),
                    Reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    ActorEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                    ActorName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    MovedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    AffectedCount = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ReviewDueDateMoves", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ReviewDueDateMoves_PerformanceReviews_ReviewId",
                        column: x => x.ReviewId,
                        principalSchema: "performance",
                        principalTable: "PerformanceReviews",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ReviewDueDateMoves_ReviewRounds_ReviewRoundId",
                        column: x => x.ReviewRoundId,
                        principalSchema: "performance",
                        principalTable: "ReviewRounds",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ReviewItemResponses",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ReviewId = table.Column<Guid>(type: "uuid", nullable: false),
                    Kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    ItemId = table.Column<Guid>(type: "uuid", nullable: false),
                    SelfReflection = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
                    SelfRating = table.Column<int>(type: "integer", nullable: true),
                    SelfComment = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    ManagerAssessment = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
                    ManagerRating = table.Column<int>(type: "integer", nullable: true),
                    SelfGrade = table.Column<decimal>(type: "numeric(3,2)", precision: 3, scale: 2, nullable: true),
                    SelfGradeReason = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    ManagerGrade = table.Column<decimal>(type: "numeric(3,2)", precision: 3, scale: 2, nullable: true),
                    ManagerGradeReason = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ReviewItemResponses", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ReviewItemResponses_PerformanceReviews_ReviewId",
                        column: x => x.ReviewId,
                        principalSchema: "performance",
                        principalTable: "PerformanceReviews",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ReviewQuestionAnswers",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ReviewId = table.Column<Guid>(type: "uuid", nullable: false),
                    QuestionSnapshotId = table.Column<Guid>(type: "uuid", nullable: false),
                    Author = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Text = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: false),
                    CitationsJson = table.Column<string>(type: "jsonb", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ReviewQuestionAnswers", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ReviewQuestionAnswers_PerformanceReviews_ReviewId",
                        column: x => x.ReviewId,
                        principalSchema: "performance",
                        principalTable: "PerformanceReviews",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ReviewQuestionAnswers_ReviewQuestionSnapshots_QuestionSnaps~",
                        column: x => x.QuestionSnapshotId,
                        principalSchema: "performance",
                        principalTable: "ReviewQuestionSnapshots",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "CalibrationAdjustments",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    SessionId = table.Column<Guid>(type: "uuid", nullable: false),
                    SubjectId = table.Column<Guid>(type: "uuid", nullable: false),
                    ReviewId = table.Column<Guid>(type: "uuid", nullable: false),
                    ActorUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    ActorDisplayName = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    At = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    PreviousRating = table.Column<int>(type: "integer", nullable: false),
                    NewRating = table.Column<int>(type: "integer", nullable: false),
                    Rationale = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CalibrationAdjustments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CalibrationAdjustments_CalibrationSubjects_SubjectId",
                        column: x => x.SubjectId,
                        principalSchema: "performance",
                        principalTable: "CalibrationSubjects",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "PeerAnswers",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    PeerRequestId = table.Column<Guid>(type: "uuid", nullable: false),
                    QuestionSnapshotId = table.Column<Guid>(type: "uuid", nullable: false),
                    Text = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PeerAnswers", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PeerAnswers_PeerRequests_PeerRequestId",
                        column: x => x.PeerRequestId,
                        principalSchema: "performance",
                        principalTable: "PeerRequests",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_PeerAnswers_ReviewQuestionSnapshots_QuestionSnapshotId",
                        column: x => x.QuestionSnapshotId,
                        principalSchema: "performance",
                        principalTable: "ReviewQuestionSnapshots",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ActivationSnapshots_CycleId",
                schema: "performance",
                table: "ActivationSnapshots",
                column: "CycleId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CalendarFeeds_TenantId_EmployeeId",
                schema: "performance",
                table: "CalendarFeeds",
                columns: new[] { "TenantId", "EmployeeId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CalendarFeeds_TokenHash",
                schema: "performance",
                table: "CalendarFeeds",
                column: "TokenHash",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CalibrationAdjustments_SubjectId_At",
                schema: "performance",
                table: "CalibrationAdjustments",
                columns: new[] { "SubjectId", "At" });

            migrationBuilder.CreateIndex(
                name: "IX_CalibrationAdjustments_TenantId",
                schema: "performance",
                table: "CalibrationAdjustments",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_CalibrationSessions_ReviewRoundId",
                schema: "performance",
                table: "CalibrationSessions",
                column: "ReviewRoundId");

            migrationBuilder.CreateIndex(
                name: "IX_CalibrationSessions_TenantId",
                schema: "performance",
                table: "CalibrationSessions",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_CalibrationSessions_TenantId_ReviewRoundId",
                schema: "performance",
                table: "CalibrationSessions",
                columns: new[] { "TenantId", "ReviewRoundId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CalibrationSubjects_ReviewId",
                schema: "performance",
                table: "CalibrationSubjects",
                column: "ReviewId");

            migrationBuilder.CreateIndex(
                name: "IX_CalibrationSubjects_SessionId_ReviewId",
                schema: "performance",
                table: "CalibrationSubjects",
                columns: new[] { "SessionId", "ReviewId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CalibrationSubjects_TenantId",
                schema: "performance",
                table: "CalibrationSubjects",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_CompanyValues_TenantId_NameKey",
                schema: "performance",
                table: "CompanyValues",
                columns: new[] { "TenantId", "NameKey" },
                unique: true,
                filter: "\"RemovedAt\" IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_Competencies_TenantId",
                schema: "performance",
                table: "Competencies",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_Competencies_TenantId_NameKey",
                schema: "performance",
                table: "Competencies",
                columns: new[] { "TenantId", "NameKey" },
                unique: true,
                filter: "\"State\" = 'Active'");

            migrationBuilder.CreateIndex(
                name: "IX_CompetencyExpectations_CompetencyId",
                schema: "performance",
                table: "CompetencyExpectations",
                column: "CompetencyId");

            migrationBuilder.CreateIndex(
                name: "IX_CompetencyExpectations_TenantId_CompetencyId_FamilyId_Level~",
                schema: "performance",
                table: "CompetencyExpectations",
                columns: new[] { "TenantId", "CompetencyId", "FamilyId", "LevelId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CompetencyExpectations_TenantId_FamilyId",
                schema: "performance",
                table: "CompetencyExpectations",
                columns: new[] { "TenantId", "FamilyId" });

            migrationBuilder.CreateIndex(
                name: "IX_CycleSettings_TenantId",
                schema: "performance",
                table: "CycleSettings",
                column: "TenantId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_DevelopmentGoals_DevelopmentPlanId",
                schema: "performance",
                table: "DevelopmentGoals",
                column: "DevelopmentPlanId");

            migrationBuilder.CreateIndex(
                name: "IX_DevelopmentPlans_TenantId",
                schema: "performance",
                table: "DevelopmentPlans",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_DevelopmentPlans_TenantId_CycleId_ParticipantId",
                schema: "performance",
                table: "DevelopmentPlans",
                columns: new[] { "TenantId", "CycleId", "ParticipantId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_DevelopmentPlans_TenantId_EmployeeId",
                schema: "performance",
                table: "DevelopmentPlans",
                columns: new[] { "TenantId", "EmployeeId" });

            migrationBuilder.CreateIndex(
                name: "IX_EmployeePlans_CycleId",
                schema: "performance",
                table: "EmployeePlans",
                column: "CycleId");

            migrationBuilder.CreateIndex(
                name: "IX_EmployeePlans_ResponsibleManagerId",
                schema: "performance",
                table: "EmployeePlans",
                column: "ResponsibleManagerId");

            migrationBuilder.CreateIndex(
                name: "IX_EmployeePlans_TenantId",
                schema: "performance",
                table: "EmployeePlans",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_EmployeePlans_TenantId_CycleId_EmployeeId",
                schema: "performance",
                table: "EmployeePlans",
                columns: new[] { "TenantId", "CycleId", "EmployeeId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_EmployeePlans_TenantId_CycleId_ParticipantId",
                schema: "performance",
                table: "EmployeePlans",
                columns: new[] { "TenantId", "CycleId", "ParticipantId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_EvidenceItems_ProgressUpdateId",
                schema: "performance",
                table: "EvidenceItems",
                column: "ProgressUpdateId");

            migrationBuilder.CreateIndex(
                name: "IX_EvidenceUploads_TenantId_CreatedAt",
                schema: "performance",
                table: "EvidenceUploads",
                columns: new[] { "TenantId", "CreatedAt" },
                filter: "\"ClaimedAt\" IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_Feedback_RequestId",
                schema: "performance",
                table: "Feedback",
                column: "RequestId");

            migrationBuilder.CreateIndex(
                name: "IX_Feedback_TenantId_AddressedManagerEmployeeId",
                schema: "performance",
                table: "Feedback",
                columns: new[] { "TenantId", "AddressedManagerEmployeeId" });

            migrationBuilder.CreateIndex(
                name: "IX_Feedback_TenantId_AuthorEmployeeId_SentAt",
                schema: "performance",
                table: "Feedback",
                columns: new[] { "TenantId", "AuthorEmployeeId", "SentAt" });

            migrationBuilder.CreateIndex(
                name: "IX_Feedback_TenantId_ObjectiveId",
                schema: "performance",
                table: "Feedback",
                columns: new[] { "TenantId", "ObjectiveId" });

            migrationBuilder.CreateIndex(
                name: "IX_Feedback_TenantId_ReceiverEmployeeId_SentAt",
                schema: "performance",
                table: "Feedback",
                columns: new[] { "TenantId", "ReceiverEmployeeId", "SentAt" });

            migrationBuilder.CreateIndex(
                name: "IX_FeedbackRequestInvitees_RequestId_EmployeeId",
                schema: "performance",
                table: "FeedbackRequestInvitees",
                columns: new[] { "RequestId", "EmployeeId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_FeedbackRequestInvitees_TenantId_EmployeeId_Status",
                schema: "performance",
                table: "FeedbackRequestInvitees",
                columns: new[] { "TenantId", "EmployeeId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_FeedbackRequests_TenantId_RequesterEmployeeId_RequestedAt",
                schema: "performance",
                table: "FeedbackRequests",
                columns: new[] { "TenantId", "RequesterEmployeeId", "RequestedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_ObjectiveContributionLinks_ObjectiveId",
                schema: "performance",
                table: "ObjectiveContributionLinks",
                column: "ObjectiveId");

            migrationBuilder.CreateIndex(
                name: "IX_ObjectiveContributionLinks_ObjectiveId_ChildObjectiveId",
                schema: "performance",
                table: "ObjectiveContributionLinks",
                columns: new[] { "ObjectiveId", "ChildObjectiveId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ObjectiveMilestones_ObjectiveId",
                schema: "performance",
                table: "ObjectiveMilestones",
                column: "ObjectiveId");

            migrationBuilder.CreateIndex(
                name: "IX_Objectives_CycleId",
                schema: "performance",
                table: "Objectives",
                column: "CycleId");

            migrationBuilder.CreateIndex(
                name: "IX_Objectives_EmployeePlanId",
                schema: "performance",
                table: "Objectives",
                column: "EmployeePlanId");

            migrationBuilder.CreateIndex(
                name: "IX_Objectives_ParentObjectiveId",
                schema: "performance",
                table: "Objectives",
                column: "ParentObjectiveId");

            migrationBuilder.CreateIndex(
                name: "IX_Objectives_TenantId",
                schema: "performance",
                table: "Objectives",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_OneOnOneActionItems_SeriesId",
                schema: "performance",
                table: "OneOnOneActionItems",
                column: "SeriesId");

            migrationBuilder.CreateIndex(
                name: "IX_OneOnOneActionItems_TenantId_OwnerEmployeeId",
                schema: "performance",
                table: "OneOnOneActionItems",
                columns: new[] { "TenantId", "OwnerEmployeeId" });

            migrationBuilder.CreateIndex(
                name: "IX_OneOnOneAgendaItems_MeetingId",
                schema: "performance",
                table: "OneOnOneAgendaItems",
                column: "MeetingId");

            migrationBuilder.CreateIndex(
                name: "IX_OneOnOneMeetings_SeriesId_ScheduledAt",
                schema: "performance",
                table: "OneOnOneMeetings",
                columns: new[] { "SeriesId", "ScheduledAt" });

            migrationBuilder.CreateIndex(
                name: "IX_OneOnOneMeetings_TenantId",
                schema: "performance",
                table: "OneOnOneMeetings",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_OneOnOnePrivateNotes_MeetingId_AuthorEmployeeId",
                schema: "performance",
                table: "OneOnOnePrivateNotes",
                columns: new[] { "MeetingId", "AuthorEmployeeId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_OneOnOneSeries_ActivePair",
                schema: "performance",
                table: "OneOnOneSeries",
                columns: new[] { "TenantId", "ManagerEmployeeId", "ReportEmployeeId" },
                unique: true,
                filter: "\"EndedAt\" IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_OneOnOneSeries_TenantId_ManagerEmployeeId",
                schema: "performance",
                table: "OneOnOneSeries",
                columns: new[] { "TenantId", "ManagerEmployeeId" });

            migrationBuilder.CreateIndex(
                name: "IX_OneOnOneSeries_TenantId_ReportEmployeeId",
                schema: "performance",
                table: "OneOnOneSeries",
                columns: new[] { "TenantId", "ReportEmployeeId" });

            migrationBuilder.CreateIndex(
                name: "IX_Participants_CycleId_EmployeeId",
                schema: "performance",
                table: "Participants",
                columns: new[] { "CycleId", "EmployeeId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Participants_TenantId",
                schema: "performance",
                table: "Participants",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_PeerAnswers_PeerRequestId",
                schema: "performance",
                table: "PeerAnswers",
                column: "PeerRequestId");

            migrationBuilder.CreateIndex(
                name: "IX_PeerAnswers_QuestionSnapshotId",
                schema: "performance",
                table: "PeerAnswers",
                column: "QuestionSnapshotId");

            migrationBuilder.CreateIndex(
                name: "IX_PeerAnswers_TenantId",
                schema: "performance",
                table: "PeerAnswers",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_PeerAnswers_TenantId_PeerRequestId_QuestionSnapshotId",
                schema: "performance",
                table: "PeerAnswers",
                columns: new[] { "TenantId", "PeerRequestId", "QuestionSnapshotId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PeerNominations_ReviewId",
                schema: "performance",
                table: "PeerNominations",
                column: "ReviewId");

            migrationBuilder.CreateIndex(
                name: "IX_PeerNominations_TenantId",
                schema: "performance",
                table: "PeerNominations",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_PeerNominations_TenantId_ReviewId_EmployeeId",
                schema: "performance",
                table: "PeerNominations",
                columns: new[] { "TenantId", "ReviewId", "EmployeeId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PeerRequests_ReviewId",
                schema: "performance",
                table: "PeerRequests",
                column: "ReviewId");

            migrationBuilder.CreateIndex(
                name: "IX_PeerRequests_ReviewRoundId",
                schema: "performance",
                table: "PeerRequests",
                column: "ReviewRoundId");

            migrationBuilder.CreateIndex(
                name: "IX_PeerRequests_TenantId",
                schema: "performance",
                table: "PeerRequests",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_PeerRequests_TenantId_PeerEmployeeId_State",
                schema: "performance",
                table: "PeerRequests",
                columns: new[] { "TenantId", "PeerEmployeeId", "State" });

            migrationBuilder.CreateIndex(
                name: "IX_PeerRequests_TenantId_ReviewId_PeerEmployeeId",
                schema: "performance",
                table: "PeerRequests",
                columns: new[] { "TenantId", "ReviewId", "PeerEmployeeId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PeerRequests_TenantId_ReviewRoundId_State",
                schema: "performance",
                table: "PeerRequests",
                columns: new[] { "TenantId", "ReviewRoundId", "State" });

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceAuditEntries_TenantId_OccurredAt",
                schema: "performance",
                table: "PerformanceAuditEntries",
                columns: new[] { "TenantId", "OccurredAt" });

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceAuditEntries_TenantId_ResourceType_ResourceId",
                schema: "performance",
                table: "PerformanceAuditEntries",
                columns: new[] { "TenantId", "ResourceType", "ResourceId" });

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceCycles_ActiveTenantSlot",
                schema: "performance",
                table: "PerformanceCycles",
                column: "ActiveTenantSlot",
                unique: true,
                filter: "\"ActiveTenantSlot\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceCycles_TenantId",
                schema: "performance",
                table: "PerformanceCycles",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceNotificationDefaults_TenantId",
                schema: "performance",
                table: "PerformanceNotificationDefaults",
                column: "TenantId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceNotificationPreferences_TenantId_RecipientEmploy~",
                schema: "performance",
                table: "PerformanceNotificationPreferences",
                columns: new[] { "TenantId", "RecipientEmployeeId" },
                unique: true,
                filter: "\"RecipientEmployeeId\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceNotificationPreferences_TenantId_RecipientUserId",
                schema: "performance",
                table: "PerformanceNotificationPreferences",
                columns: new[] { "TenantId", "RecipientUserId" },
                unique: true,
                filter: "\"RecipientUserId\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceNotifications_OccurredAt",
                schema: "performance",
                table: "PerformanceNotifications",
                column: "OccurredAt");

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceNotifications_TenantId_DedupeKey",
                schema: "performance",
                table: "PerformanceNotifications",
                columns: new[] { "TenantId", "DedupeKey" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceNotifications_TenantId_RecipientEmployeeId_Occur~",
                schema: "performance",
                table: "PerformanceNotifications",
                columns: new[] { "TenantId", "RecipientEmployeeId", "OccurredAt" },
                descending: new[] { false, false, true });

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceNotifications_TenantId_RecipientUserId_OccurredAt",
                schema: "performance",
                table: "PerformanceNotifications",
                columns: new[] { "TenantId", "RecipientUserId", "OccurredAt" },
                descending: new[] { false, false, true });

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceOutboxMessages_NextAttemptAt",
                schema: "performance",
                table: "PerformanceOutboxMessages",
                column: "NextAttemptAt",
                filter: "\"DispatchedAt\" IS NULL AND \"SkippedReason\" IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceOutboxMessages_TenantId_DedupeKey",
                schema: "performance",
                table: "PerformanceOutboxMessages",
                columns: new[] { "TenantId", "DedupeKey" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceReviews_RatingScaleVersionId",
                schema: "performance",
                table: "PerformanceReviews",
                column: "RatingScaleVersionId");

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceReviews_ReviewerEmployeeId",
                schema: "performance",
                table: "PerformanceReviews",
                column: "ReviewerEmployeeId");

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceReviews_ReviewRoundId",
                schema: "performance",
                table: "PerformanceReviews",
                column: "ReviewRoundId");

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceReviews_TenantId",
                schema: "performance",
                table: "PerformanceReviews",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceReviews_TenantId_CycleId_State",
                schema: "performance",
                table: "PerformanceReviews",
                columns: new[] { "TenantId", "CycleId", "State" });

            migrationBuilder.CreateIndex(
                name: "IX_PerformanceReviews_TenantId_ReviewRoundId_SubjectEmployeeId",
                schema: "performance",
                table: "PerformanceReviews",
                columns: new[] { "TenantId", "ReviewRoundId", "SubjectEmployeeId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PlanChangeRequests_DecisionId",
                schema: "performance",
                table: "PlanChangeRequests",
                column: "DecisionId");

            migrationBuilder.CreateIndex(
                name: "IX_PlanDecisions_PlanId",
                schema: "performance",
                table: "PlanDecisions",
                column: "PlanId");

            migrationBuilder.CreateIndex(
                name: "IX_PopulationDefinitions_CycleId",
                schema: "performance",
                table: "PopulationDefinitions",
                column: "CycleId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PopulationDefinitions_TenantId",
                schema: "performance",
                table: "PopulationDefinitions",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_PopulationExclusions_PopulationDefinitionId_EmployeeId",
                schema: "performance",
                table: "PopulationExclusions",
                columns: new[] { "PopulationDefinitionId", "EmployeeId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PopulationInclusions_PopulationDefinitionId_EmployeeId",
                schema: "performance",
                table: "PopulationInclusions",
                columns: new[] { "PopulationDefinitionId", "EmployeeId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PopulationOrgUnitSelections_PopulationDefinitionId",
                schema: "performance",
                table: "PopulationOrgUnitSelections",
                column: "PopulationDefinitionId");

            migrationBuilder.CreateIndex(
                name: "IX_PopulationOrgUnitSelections_PopulationDefinitionId_OrgUnitId",
                schema: "performance",
                table: "PopulationOrgUnitSelections",
                columns: new[] { "PopulationDefinitionId", "OrgUnitId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Praise_TenantId_AuthorEmployeeId",
                schema: "performance",
                table: "Praise",
                columns: new[] { "TenantId", "AuthorEmployeeId" });

            migrationBuilder.CreateIndex(
                name: "IX_Praise_TenantId_GivenAt",
                schema: "performance",
                table: "Praise",
                columns: new[] { "TenantId", "GivenAt" });

            migrationBuilder.CreateIndex(
                name: "IX_PraiseReactions_PraiseId_ReactorEmployeeId_Kind",
                schema: "performance",
                table: "PraiseReactions",
                columns: new[] { "PraiseId", "ReactorEmployeeId", "Kind" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PraiseRecipients_PraiseId_EmployeeId",
                schema: "performance",
                table: "PraiseRecipients",
                columns: new[] { "PraiseId", "EmployeeId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PraiseRecipients_TenantId_EmployeeId",
                schema: "performance",
                table: "PraiseRecipients",
                columns: new[] { "TenantId", "EmployeeId" });

            migrationBuilder.CreateIndex(
                name: "IX_ProgressMilestoneChanges_MilestoneId",
                schema: "performance",
                table: "ProgressMilestoneChanges",
                column: "MilestoneId");

            migrationBuilder.CreateIndex(
                name: "IX_ProgressMilestoneChanges_ProgressUpdateId",
                schema: "performance",
                table: "ProgressMilestoneChanges",
                column: "ProgressUpdateId");

            migrationBuilder.CreateIndex(
                name: "IX_ProgressUpdates_CycleId",
                schema: "performance",
                table: "ProgressUpdates",
                column: "CycleId");

            migrationBuilder.CreateIndex(
                name: "IX_ProgressUpdates_ObjectiveId",
                schema: "performance",
                table: "ProgressUpdates",
                column: "ObjectiveId");

            migrationBuilder.CreateIndex(
                name: "IX_ProgressUpdates_TenantId",
                schema: "performance",
                table: "ProgressUpdates",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_RatingScales_CurrentVersionId",
                schema: "performance",
                table: "RatingScales",
                column: "CurrentVersionId",
                unique: true,
                filter: "\"CurrentVersionId\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_RatingScales_TenantId",
                schema: "performance",
                table: "RatingScales",
                column: "TenantId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_RatingScaleVersions_RatingScaleId_Number",
                schema: "performance",
                table: "RatingScaleVersions",
                columns: new[] { "RatingScaleId", "Number" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_RatingScaleVersions_TenantId",
                schema: "performance",
                table: "RatingScaleVersions",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewDueDateMoves_ReviewId",
                schema: "performance",
                table: "ReviewDueDateMoves",
                column: "ReviewId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewDueDateMoves_ReviewRoundId",
                schema: "performance",
                table: "ReviewDueDateMoves",
                column: "ReviewRoundId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewDueDateMoves_TenantId",
                schema: "performance",
                table: "ReviewDueDateMoves",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewDueDateMoves_TenantId_ReviewRoundId_MovedAt",
                schema: "performance",
                table: "ReviewDueDateMoves",
                columns: new[] { "TenantId", "ReviewRoundId", "MovedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_ReviewItemResponses_ReviewId",
                schema: "performance",
                table: "ReviewItemResponses",
                column: "ReviewId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewItemResponses_TenantId",
                schema: "performance",
                table: "ReviewItemResponses",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewItemResponses_TenantId_ReviewId_Kind_ItemId",
                schema: "performance",
                table: "ReviewItemResponses",
                columns: new[] { "TenantId", "ReviewId", "Kind", "ItemId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ReviewQuestionAnswers_QuestionSnapshotId",
                schema: "performance",
                table: "ReviewQuestionAnswers",
                column: "QuestionSnapshotId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewQuestionAnswers_ReviewId",
                schema: "performance",
                table: "ReviewQuestionAnswers",
                column: "ReviewId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewQuestionAnswers_TenantId",
                schema: "performance",
                table: "ReviewQuestionAnswers",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewQuestionAnswers_TenantId_ReviewId_QuestionSnapshotId_~",
                schema: "performance",
                table: "ReviewQuestionAnswers",
                columns: new[] { "TenantId", "ReviewId", "QuestionSnapshotId", "Author" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ReviewQuestions_TenantId",
                schema: "performance",
                table: "ReviewQuestions",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewQuestions_TenantId_Audience_SortOrder",
                schema: "performance",
                table: "ReviewQuestions",
                columns: new[] { "TenantId", "Audience", "SortOrder" });

            migrationBuilder.CreateIndex(
                name: "IX_ReviewQuestionSnapshots_ReviewRoundId",
                schema: "performance",
                table: "ReviewQuestionSnapshots",
                column: "ReviewRoundId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewQuestionSnapshots_TenantId",
                schema: "performance",
                table: "ReviewQuestionSnapshots",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewQuestionSnapshots_TenantId_ReviewRoundId_QuestionId",
                schema: "performance",
                table: "ReviewQuestionSnapshots",
                columns: new[] { "TenantId", "ReviewRoundId", "QuestionId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ReviewRoundQuestions_QuestionId",
                schema: "performance",
                table: "ReviewRoundQuestions",
                column: "QuestionId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewRoundQuestions_ReviewRoundId",
                schema: "performance",
                table: "ReviewRoundQuestions",
                column: "ReviewRoundId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewRoundQuestions_TenantId",
                schema: "performance",
                table: "ReviewRoundQuestions",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewRoundQuestions_TenantId_ReviewRoundId_QuestionId",
                schema: "performance",
                table: "ReviewRoundQuestions",
                columns: new[] { "TenantId", "ReviewRoundId", "QuestionId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ReviewRounds_ActiveCycleSlot",
                schema: "performance",
                table: "ReviewRounds",
                column: "ActiveCycleSlot",
                unique: true,
                filter: "\"ActiveCycleSlot\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewRounds_CycleId",
                schema: "performance",
                table: "ReviewRounds",
                column: "CycleId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewRounds_RatingScaleVersionId",
                schema: "performance",
                table: "ReviewRounds",
                column: "RatingScaleVersionId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewRounds_TenantId",
                schema: "performance",
                table: "ReviewRounds",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewRounds_TenantId_CycleId",
                schema: "performance",
                table: "ReviewRounds",
                columns: new[] { "TenantId", "CycleId" });

            migrationBuilder.CreateIndex(
                name: "IX_ReviewRoundSubjects_ParticipantId",
                schema: "performance",
                table: "ReviewRoundSubjects",
                column: "ParticipantId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewRoundSubjects_ReviewRoundId",
                schema: "performance",
                table: "ReviewRoundSubjects",
                column: "ReviewRoundId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewRoundSubjects_TenantId",
                schema: "performance",
                table: "ReviewRoundSubjects",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_ReviewRoundSubjects_TenantId_ReviewRoundId_ParticipantId",
                schema: "performance",
                table: "ReviewRoundSubjects",
                columns: new[] { "TenantId", "ReviewRoundId", "ParticipantId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ReviewRoundSubjects_TenantId_ReviewRoundId_SubjectEmployeeId",
                schema: "performance",
                table: "ReviewRoundSubjects",
                columns: new[] { "TenantId", "ReviewRoundId", "SubjectEmployeeId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_UpdateRequests_PlanId",
                schema: "performance",
                table: "UpdateRequests",
                column: "PlanId");

            migrationBuilder.CreateIndex(
                name: "IX_UpdateRequests_TenantId",
                schema: "performance",
                table: "UpdateRequests",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_UpdateRequests_TenantId_CycleId_PlanId",
                schema: "performance",
                table: "UpdateRequests",
                columns: new[] { "TenantId", "CycleId", "PlanId" });

            migrationBuilder.CreateIndex(
                name: "IX_UpdateRequests_TenantId_EmployeeId_State",
                schema: "performance",
                table: "UpdateRequests",
                columns: new[] { "TenantId", "EmployeeId", "State" });

            migrationBuilder.CreateIndex(
                name: "IX_UpdateRequests_TenantId_TargetKey",
                schema: "performance",
                table: "UpdateRequests",
                columns: new[] { "TenantId", "TargetKey" },
                unique: true,
                filter: "\"State\" = 'Open'");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(Embeddings.DropSql());

            migrationBuilder.DropTable(
                name: "ActivationSnapshots",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "CalendarFeeds",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "CalibrationAdjustments",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "CompanyValues",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "CompetencyExpectations",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "CycleSettings",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "DevelopmentGoals",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "EvidenceItems",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "EvidenceUploads",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "Feedback",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "FeedbackRequestInvitees",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "ObjectiveContributionLinks",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "ObjectiveMilestones",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "OneOnOneActionItems",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "OneOnOneAgendaItems",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "OneOnOnePrivateNotes",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "PeerAnswers",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "PeerNominations",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "PerformanceAuditEntries",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "PerformanceNotificationDefaults",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "PerformanceNotificationPreferences",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "PerformanceNotifications",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "PerformanceOutboxMessages",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "PlanChangeRequests",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "PopulationExclusions",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "PopulationInclusions",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "PopulationOrgUnitSelections",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "PraiseReactions",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "PraiseRecipients",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "ProgressMilestoneChanges",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "ReviewDueDateMoves",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "ReviewItemResponses",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "ReviewQuestionAnswers",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "ReviewRoundQuestions",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "ReviewRoundSubjects",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "UpdateRequests",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "CalibrationSubjects",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "Competencies",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "DevelopmentPlans",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "FeedbackRequests",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "Objectives",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "OneOnOneMeetings",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "PeerRequests",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "PlanDecisions",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "PopulationDefinitions",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "Praise",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "ProgressUpdates",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "ReviewQuestionSnapshots",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "ReviewQuestions",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "Participants",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "CalibrationSessions",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "OneOnOneSeries",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "PerformanceReviews",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "EmployeePlans",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "ReviewRounds",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "PerformanceCycles",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "RatingScaleVersions",
                schema: "performance");

            migrationBuilder.DropTable(
                name: "RatingScales",
                schema: "performance");
        }
    }
}
