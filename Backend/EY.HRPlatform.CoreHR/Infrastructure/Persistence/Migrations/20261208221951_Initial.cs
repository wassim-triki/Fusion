using System;
using System.Collections.Generic;
using EY.HRPlatform.TextSearch;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EY.HRPlatform.CoreHR.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class Initial : Migration
    {
        // Ask Fusion's text search: one pgvector row per About, change note or request, per company. The vector column isn't an EF property.
        private static readonly TextEmbeddingsTable Embeddings = new("corehr");

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "corehr");

            migrationBuilder.Sql(Embeddings.CreateSql());

            migrationBuilder.CreateTable(
                name: "ChangeApprovalRules",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    Type = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ChangeApprovalRules", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ChecklistTemplateTasks",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    Kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Owner = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    OffsetDays = table.Column<int>(type: "integer", nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ChecklistTemplateTasks", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "CompanyImportSessions",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    CompanyName = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    StartedByUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    StartedByDisplayName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    DecisionsJson = table.Column<string>(type: "jsonb", nullable: false),
                    RequestedFingerprint = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    BringInByUserId = table.Column<Guid>(type: "uuid", nullable: true),
                    BringInByDisplayName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    BringInRequestedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    LockedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    LockedBy = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: true),
                    LastFailure = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: true),
                    BroughtInAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ResultJson = table.Column<string>(type: "jsonb", nullable: true),
                    ProvenanceJson = table.Column<string>(type: "jsonb", nullable: true),
                    PlanJson = table.Column<string>(type: "jsonb", nullable: true),
                    RunJson = table.Column<string>(type: "jsonb", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CompanyImportSessions", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "CompanyListSeeds",
                schema: "corehr",
                columns: table => new
                {
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    SeededAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CompanyListSeeds", x => x.TenantId);
                });

            migrationBuilder.CreateTable(
                name: "CompanyListValues",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    List = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    Key = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    Label = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    NormalizedLabel = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    IsRetired = table.Column<bool>(type: "boolean", nullable: false),
                    RetiredAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CompanyListValues", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "CoreNotificationDefaults",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    Required = table.Column<List<string>>(type: "text[]", nullable: false),
                    Off = table.Column<List<string>>(type: "text[]", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CoreNotificationDefaults", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "CoreNotificationPreferences",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    RecipientEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmailOff = table.Column<List<string>>(type: "text[]", nullable: false),
                    EmailOn = table.Column<List<string>>(type: "text[]", nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CoreNotificationPreferences", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "CoreNotifications",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    RecipientEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Kind = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    ChangeId = table.Column<Guid>(type: "uuid", nullable: false),
                    TitleKey = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    ContextKey = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    ValuesJson = table.Column<string>(type: "jsonb", nullable: false),
                    ActorName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    ActorEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                    Href = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    OccurredAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    ReadAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    DedupeKey = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    EmailAttempts = table.Column<int>(type: "integer", nullable: false),
                    EmailNextAttemptAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    EmailSentAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    EmailSkippedReason = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    EmailLastError = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CoreNotifications", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "EmployeeFieldCatalogs",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EmployeeFieldCatalogs", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "EmployeeNumberAllocators",
                schema: "corehr",
                columns: table => new
                {
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    NextValue = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EmployeeNumberAllocators", x => x.TenantId);
                    table.CheckConstraint("CK_EmployeeNumberAllocators_NextValue_Positive", "\"NextValue\" > 0");
                });

            migrationBuilder.CreateTable(
                name: "Employees",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false),
                    EmployeeNumber = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    StableEmployeeKey = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    FirstName = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    LastName = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    PreferredName = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    Email = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    Phone = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    Department = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    PersonalEmail = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    DateOfBirth = table.Column<DateOnly>(type: "date", nullable: true),
                    HomeStreet = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    HomeCity = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    HomePostalCode = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    HomeCountry = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    PhotoKey = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    About = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    SharesBirthday = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Employees", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "InvitationSchedules",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    Audience = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    EmployeeIdsJson = table.Column<string>(type: "jsonb", nullable: false),
                    SendAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    SentAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CanceledAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Invited = table.Column<int>(type: "integer", nullable: true),
                    NotSent = table.Column<int>(type: "integer", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_InvitationSchedules", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "OrganizationalUnitTypes",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: true),
                    IsBuiltIn = table.Column<bool>(type: "boolean", nullable: false),
                    DisplayName = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    NormalizedName = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OrganizationalUnitTypes", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "OrgUnits",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false),
                    IsRoot = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    Code = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    Name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Type = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    ParentId = table.Column<Guid>(type: "uuid", nullable: true),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OrgUnits", x => x.Id);
                    table.ForeignKey(
                        name: "FK_OrgUnits_OrgUnits_ParentId",
                        column: x => x.ParentId,
                        principalSchema: "corehr",
                        principalTable: "OrgUnits",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "Places",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    NormalizedName = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    City = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    Country = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    IsRetired = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Places", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "SavedReports",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    OwnerId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    DefinitionJson = table.Column<string>(type: "text", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SavedReports", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "SettingsAuditEvents",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    OccurredAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    ActorUserId = table.Column<Guid>(type: "uuid", nullable: true),
                    ActorName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    ActorRole = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    SectionId = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    Action = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    ResourceType = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    ResourceId = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    Summary = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    BeforeJson = table.Column<string>(type: "jsonb", nullable: true),
                    AfterJson = table.Column<string>(type: "jsonb", nullable: true),
                    CorrelationId = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SettingsAuditEvents", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "TenantSettings",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false),
                    SettingsOverrides = table.Column<string>(type: "jsonb", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TenantSettings", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "WorkforceAuditEntries",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    EntityType = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    EntityId = table.Column<Guid>(type: "uuid", nullable: false),
                    Action = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Actor = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    OccurredAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    EffectiveDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Source = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    SourceReference = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    ImportBatchId = table.Column<Guid>(type: "uuid", nullable: true),
                    ChangeDetails = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WorkforceAuditEntries", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "CompanyImportSources",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    SessionId = table.Column<Guid>(type: "uuid", nullable: false),
                    FileId = table.Column<Guid>(type: "uuid", nullable: false),
                    FileName = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                    Format = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    Sha256 = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    ByteLength = table.Column<long>(type: "bigint", nullable: false),
                    Order = table.Column<int>(type: "integer", nullable: false),
                    SheetName = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    Kind = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    RowCount = table.Column<int>(type: "integer", nullable: false),
                    ReadingsJson = table.Column<string>(type: "jsonb", nullable: false),
                    Problem = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: true),
                    CellsJson = table.Column<string>(type: "jsonb", nullable: true),
                    CellsPurgedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CompanyImportSources", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CompanyImportSources_CompanyImportSessions_SessionId",
                        column: x => x.SessionId,
                        principalSchema: "corehr",
                        principalTable: "CompanyImportSessions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Jobs",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    Title = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    NormalizedTitle = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    FamilyId = table.Column<Guid>(type: "uuid", nullable: true),
                    LevelId = table.Column<Guid>(type: "uuid", nullable: true),
                    IsRetired = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Jobs", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Jobs_CompanyListValues_FamilyId",
                        column: x => x.FamilyId,
                        principalSchema: "corehr",
                        principalTable: "CompanyListValues",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Jobs_CompanyListValues_LevelId",
                        column: x => x.LevelId,
                        principalSchema: "corehr",
                        principalTable: "CompanyListValues",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "EmployeeFieldDefinitions",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    CatalogId = table.Column<Guid>(type: "uuid", nullable: false),
                    Key = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    Label = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Area = table.Column<int>(type: "integer", nullable: false),
                    Type = table.Column<int>(type: "integer", nullable: false),
                    Editor = table.Column<int>(type: "integer", nullable: false),
                    Visible = table.Column<bool>(type: "boolean", nullable: false),
                    VisibleToEmployee = table.Column<bool>(type: "boolean", nullable: false),
                    VisibleToManager = table.Column<bool>(type: "boolean", nullable: false),
                    Required = table.Column<bool>(type: "boolean", nullable: false),
                    IsBuiltIn = table.Column<bool>(type: "boolean", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    SourceKey = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    GalleryKey = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EmployeeFieldDefinitions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_EmployeeFieldDefinitions_EmployeeFieldCatalogs_CatalogId",
                        column: x => x.CatalogId,
                        principalSchema: "corehr",
                        principalTable: "EmployeeFieldCatalogs",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Checklists",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Day = table.Column<DateOnly>(type: "date", nullable: false),
                    ManagerEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                    WorkforceChangeId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Checklists", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Checklists_Employees_EmployeeId",
                        column: x => x.EmployeeId,
                        principalSchema: "corehr",
                        principalTable: "Employees",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "EmergencyContacts",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Relationship = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                    Phone = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    Position = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EmergencyContacts", x => x.Id);
                    table.ForeignKey(
                        name: "FK_EmergencyContacts_Employees_EmployeeId",
                        column: x => x.EmployeeId,
                        principalSchema: "corehr",
                        principalTable: "Employees",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "EmployeeDocuments",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    ContentType = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    SizeBytes = table.Column<long>(type: "bigint", nullable: false),
                    StorageKey = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    AddedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    AddedByName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    AddedByEmployeeId = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EmployeeDocuments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_EmployeeDocuments_Employees_EmployeeId",
                        column: x => x.EmployeeId,
                        principalSchema: "corehr",
                        principalTable: "Employees",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Employments",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    EffectiveFrom = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    EffectiveTo = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    EmploymentTypeId = table.Column<Guid>(type: "uuid", nullable: true),
                    EmploymentType = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    Source = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    SourceReference = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    ImportBatchId = table.Column<Guid>(type: "uuid", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Employments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Employments_CompanyListValues_EmploymentTypeId",
                        column: x => x.EmploymentTypeId,
                        principalSchema: "corehr",
                        principalTable: "CompanyListValues",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Employments_Employees_EmployeeId",
                        column: x => x.EmployeeId,
                        principalSchema: "corehr",
                        principalTable: "Employees",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "InvitationAutoSends",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Reference = table.Column<Guid>(type: "uuid", nullable: false),
                    SentAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_InvitationAutoSends", x => x.Id);
                    table.ForeignKey(
                        name: "FK_InvitationAutoSends_Employees_EmployeeId",
                        column: x => x.EmployeeId,
                        principalSchema: "corehr",
                        principalTable: "Employees",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "WorkEmailOccupancies",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    NormalizedEmail = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WorkEmailOccupancies", x => x.Id);
                    table.ForeignKey(
                        name: "FK_WorkEmailOccupancies_Employees_EmployeeId",
                        column: x => x.EmployeeId,
                        principalSchema: "corehr",
                        principalTable: "Employees",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "WorkforceChangeRequests",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    SubjectEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Kind = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    EffectiveDate = table.Column<DateOnly>(type: "date", nullable: false),
                    Types = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    PayloadJson = table.Column<string>(type: "jsonb", nullable: false),
                    PreviewJson = table.Column<string>(type: "jsonb", nullable: false),
                    Basis = table.Column<string>(type: "character varying(400)", maxLength: 400, nullable: false),
                    Description = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    Note = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    ReasonId = table.Column<Guid>(type: "uuid", nullable: true),
                    Reason = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    RequestedByUserId = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    RequestedByEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                    RequestedByName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    DecidedByUserId = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    DecidedByEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                    DecidedByName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    DecidedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    DeclineReason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    AppliedChangeId = table.Column<Guid>(type: "uuid", nullable: true),
                    ThroughAssistant = table.Column<bool>(type: "boolean", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WorkforceChangeRequests", x => x.Id);
                    table.ForeignKey(
                        name: "FK_WorkforceChangeRequests_Employees_SubjectEmployeeId",
                        column: x => x.SubjectEmployeeId,
                        principalSchema: "corehr",
                        principalTable: "Employees",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "WorkforceChanges",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Kind = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    EffectiveDate = table.Column<DateOnly>(type: "date", nullable: false),
                    LastDay = table.Column<DateOnly>(type: "date", nullable: true),
                    Note = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    PayloadJson = table.Column<string>(type: "jsonb", nullable: false),
                    IsCancelled = table.Column<bool>(type: "boolean", nullable: false),
                    CancelledAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CancelledBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    ThroughAssistant = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WorkforceChanges", x => x.Id);
                    table.ForeignKey(
                        name: "FK_WorkforceChanges_Employees_EmployeeId",
                        column: x => x.EmployeeId,
                        principalSchema: "corehr",
                        principalTable: "Employees",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "OrganizationChanges",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    OrgUnitId = table.Column<Guid>(type: "uuid", nullable: false),
                    EffectiveDate = table.Column<DateOnly>(type: "date", nullable: false),
                    Kind = table.Column<int>(type: "integer", nullable: false),
                    Reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    Summary = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    PayloadJson = table.Column<string>(type: "jsonb", nullable: false),
                    IsCancelled = table.Column<bool>(type: "boolean", nullable: false),
                    CancelledAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OrganizationChanges", x => x.Id);
                    table.ForeignKey(
                        name: "FK_OrganizationChanges_OrgUnits_OrgUnitId",
                        column: x => x.OrgUnitId,
                        principalSchema: "corehr",
                        principalTable: "OrgUnits",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "OrgUnitCodeReservations",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    OrgUnitId = table.Column<Guid>(type: "uuid", nullable: false),
                    NormalizedCode = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OrgUnitCodeReservations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_OrgUnitCodeReservations_OrgUnits_OrgUnitId",
                        column: x => x.OrgUnitId,
                        principalSchema: "corehr",
                        principalTable: "OrgUnits",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "OrgUnitEffectiveStates",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    OrgUnitId = table.Column<Guid>(type: "uuid", nullable: false),
                    OrganizationalUnitTypeId = table.Column<Guid>(type: "uuid", nullable: false),
                    ParentOrgUnitId = table.Column<Guid>(type: "uuid", nullable: true),
                    Name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    LifecycleState = table.Column<int>(type: "integer", nullable: false),
                    EffectiveFrom = table.Column<DateOnly>(type: "date", nullable: false),
                    EffectiveTo = table.Column<DateOnly>(type: "date", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OrgUnitEffectiveStates", x => x.Id);
                    table.ForeignKey(
                        name: "FK_OrgUnitEffectiveStates_OrgUnits_OrgUnitId",
                        column: x => x.OrgUnitId,
                        principalSchema: "corehr",
                        principalTable: "OrgUnits",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_OrgUnitEffectiveStates_OrgUnits_ParentOrgUnitId",
                        column: x => x.ParentOrgUnitId,
                        principalSchema: "corehr",
                        principalTable: "OrgUnits",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_OrgUnitEffectiveStates_OrganizationalUnitTypes_Organization~",
                        column: x => x.OrganizationalUnitTypeId,
                        principalSchema: "corehr",
                        principalTable: "OrganizationalUnitTypes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "ReportShares",
                schema: "corehr",
                columns: table => new
                {
                    ReportId = table.Column<Guid>(type: "uuid", nullable: false),
                    RoleId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ReportShares", x => new { x.ReportId, x.RoleId });
                    table.ForeignKey(
                        name: "FK_ReportShares_SavedReports_ReportId",
                        column: x => x.ReportId,
                        principalSchema: "corehr",
                        principalTable: "SavedReports",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "OpenRoles",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    JobId = table.Column<Guid>(type: "uuid", nullable: false),
                    JobTitle = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    PlaceId = table.Column<Guid>(type: "uuid", nullable: true),
                    PlaceName = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    ManagerEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    OrgUnitId = table.Column<Guid>(type: "uuid", nullable: false),
                    TargetStartDate = table.Column<DateOnly>(type: "date", nullable: true),
                    Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    FilledByEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                    FilledOn = table.Column<DateOnly>(type: "date", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OpenRoles", x => x.Id);
                    table.ForeignKey(
                        name: "FK_OpenRoles_Employees_FilledByEmployeeId",
                        column: x => x.FilledByEmployeeId,
                        principalSchema: "corehr",
                        principalTable: "Employees",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_OpenRoles_Employees_ManagerEmployeeId",
                        column: x => x.ManagerEmployeeId,
                        principalSchema: "corehr",
                        principalTable: "Employees",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_OpenRoles_Jobs_JobId",
                        column: x => x.JobId,
                        principalSchema: "corehr",
                        principalTable: "Jobs",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_OpenRoles_OrgUnits_OrgUnitId",
                        column: x => x.OrgUnitId,
                        principalSchema: "corehr",
                        principalTable: "OrgUnits",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_OpenRoles_Places_PlaceId",
                        column: x => x.PlaceId,
                        principalSchema: "corehr",
                        principalTable: "Places",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "EmployeeFieldValues",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    FieldId = table.Column<Guid>(type: "uuid", nullable: false),
                    ValueJson = table.Column<string>(type: "jsonb", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EmployeeFieldValues", x => x.Id);
                    table.ForeignKey(
                        name: "FK_EmployeeFieldValues_EmployeeFieldDefinitions_FieldId",
                        column: x => x.FieldId,
                        principalSchema: "corehr",
                        principalTable: "EmployeeFieldDefinitions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_EmployeeFieldValues_Employees_EmployeeId",
                        column: x => x.EmployeeId,
                        principalSchema: "corehr",
                        principalTable: "Employees",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ChecklistTasks",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    ChecklistId = table.Column<Guid>(type: "uuid", nullable: false),
                    Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Owner = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    DueDate = table.Column<DateOnly>(type: "date", nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    DoneAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    DoneByName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    DoneByEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ChecklistTasks", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ChecklistTasks_Checklists_ChecklistId",
                        column: x => x.ChecklistId,
                        principalSchema: "corehr",
                        principalTable: "Checklists",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "EmploymentTypePeriods",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmploymentId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmploymentTypeId = table.Column<Guid>(type: "uuid", nullable: true),
                    EmploymentType = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    EffectiveFrom = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    EffectiveTo = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EmploymentTypePeriods", x => x.Id);
                    table.ForeignKey(
                        name: "FK_EmploymentTypePeriods_CompanyListValues_EmploymentTypeId",
                        column: x => x.EmploymentTypeId,
                        principalSchema: "corehr",
                        principalTable: "CompanyListValues",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_EmploymentTypePeriods_Employees_EmployeeId",
                        column: x => x.EmployeeId,
                        principalSchema: "corehr",
                        principalTable: "Employees",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_EmploymentTypePeriods_Employments_EmploymentId",
                        column: x => x.EmploymentId,
                        principalSchema: "corehr",
                        principalTable: "Employments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "WorkAssignments",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmploymentId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    OrgUnitId = table.Column<Guid>(type: "uuid", nullable: false),
                    JobId = table.Column<Guid>(type: "uuid", nullable: false),
                    JobTitle = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    PlaceId = table.Column<Guid>(type: "uuid", nullable: true),
                    WorkLocation = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    IsPrimary = table.Column<bool>(type: "boolean", nullable: false),
                    EffectiveFrom = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    EffectiveTo = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Source = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    SourceReference = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    ImportBatchId = table.Column<Guid>(type: "uuid", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WorkAssignments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_WorkAssignments_Employees_EmployeeId",
                        column: x => x.EmployeeId,
                        principalSchema: "corehr",
                        principalTable: "Employees",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_WorkAssignments_Employments_EmploymentId",
                        column: x => x.EmploymentId,
                        principalSchema: "corehr",
                        principalTable: "Employments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_WorkAssignments_Jobs_JobId",
                        column: x => x.JobId,
                        principalSchema: "corehr",
                        principalTable: "Jobs",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_WorkAssignments_OrgUnits_OrgUnitId",
                        column: x => x.OrgUnitId,
                        principalSchema: "corehr",
                        principalTable: "OrgUnits",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_WorkAssignments_Places_PlaceId",
                        column: x => x.PlaceId,
                        principalSchema: "corehr",
                        principalTable: "Places",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "WorkforceChangeEffects",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    ChangeId = table.Column<Guid>(type: "uuid", nullable: false),
                    SubjectEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    EntityType = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    EntityId = table.Column<Guid>(type: "uuid", nullable: false),
                    Action = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    PreviousEffectiveTo = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    AppliedEffectiveTo = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WorkforceChangeEffects", x => x.Id);
                    table.ForeignKey(
                        name: "FK_WorkforceChangeEffects_WorkforceChanges_ChangeId",
                        column: x => x.ChangeId,
                        principalSchema: "corehr",
                        principalTable: "WorkforceChanges",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ManagerRelationships",
                schema: "corehr",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    SubjectEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    ManagerEmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                    SubjectWorkAssignmentId = table.Column<Guid>(type: "uuid", nullable: false),
                    ManagerWorkAssignmentId = table.Column<Guid>(type: "uuid", nullable: false),
                    Type = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    EffectiveFrom = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    EffectiveTo = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Source = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    SourceReference = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    ImportBatchId = table.Column<Guid>(type: "uuid", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    UpdatedBy = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ManagerRelationships", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ManagerRelationships_Employees_ManagerEmployeeId",
                        column: x => x.ManagerEmployeeId,
                        principalSchema: "corehr",
                        principalTable: "Employees",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ManagerRelationships_Employees_SubjectEmployeeId",
                        column: x => x.SubjectEmployeeId,
                        principalSchema: "corehr",
                        principalTable: "Employees",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ManagerRelationships_WorkAssignments_ManagerWorkAssignmentId",
                        column: x => x.ManagerWorkAssignmentId,
                        principalSchema: "corehr",
                        principalTable: "WorkAssignments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ManagerRelationships_WorkAssignments_SubjectWorkAssignmentId",
                        column: x => x.SubjectWorkAssignmentId,
                        principalSchema: "corehr",
                        principalTable: "WorkAssignments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ChangeApprovalRules_TenantId_Type",
                schema: "corehr",
                table: "ChangeApprovalRules",
                columns: new[] { "TenantId", "Type" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Checklists_EmployeeId",
                schema: "corehr",
                table: "Checklists",
                column: "EmployeeId");

            migrationBuilder.CreateIndex(
                name: "IX_Checklists_ManagerEmployeeId",
                schema: "corehr",
                table: "Checklists",
                column: "ManagerEmployeeId");

            migrationBuilder.CreateIndex(
                name: "IX_Checklists_TenantId_EmployeeId",
                schema: "corehr",
                table: "Checklists",
                columns: new[] { "TenantId", "EmployeeId" });

            migrationBuilder.CreateIndex(
                name: "IX_Checklists_WorkforceChangeId",
                schema: "corehr",
                table: "Checklists",
                column: "WorkforceChangeId");

            migrationBuilder.CreateIndex(
                name: "IX_ChecklistTasks_ChecklistId",
                schema: "corehr",
                table: "ChecklistTasks",
                column: "ChecklistId");

            migrationBuilder.CreateIndex(
                name: "IX_ChecklistTasks_TenantId_DueDate",
                schema: "corehr",
                table: "ChecklistTasks",
                columns: new[] { "TenantId", "DueDate" });

            migrationBuilder.CreateIndex(
                name: "IX_ChecklistTemplateTasks_TenantId_Kind_SortOrder",
                schema: "corehr",
                table: "ChecklistTemplateTasks",
                columns: new[] { "TenantId", "Kind", "SortOrder" });

            migrationBuilder.CreateIndex(
                name: "IX_CompanyImportSessions_TenantId_Status",
                schema: "corehr",
                table: "CompanyImportSessions",
                columns: new[] { "TenantId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_CompanyImportSources_SessionId",
                schema: "corehr",
                table: "CompanyImportSources",
                column: "SessionId");

            migrationBuilder.CreateIndex(
                name: "IX_CompanyImportSources_TenantId_SessionId",
                schema: "corehr",
                table: "CompanyImportSources",
                columns: new[] { "TenantId", "SessionId" });

            migrationBuilder.CreateIndex(
                name: "UX_CompanyListValues_TenantId_List_Key",
                schema: "corehr",
                table: "CompanyListValues",
                columns: new[] { "TenantId", "List", "Key" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "UX_CompanyListValues_TenantId_List_NormalizedLabel",
                schema: "corehr",
                table: "CompanyListValues",
                columns: new[] { "TenantId", "List", "NormalizedLabel" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CoreNotificationDefaults_TenantId",
                schema: "corehr",
                table: "CoreNotificationDefaults",
                column: "TenantId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CoreNotificationPreferences_TenantId_Recipient",
                schema: "corehr",
                table: "CoreNotificationPreferences",
                columns: new[] { "TenantId", "RecipientEmployeeId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CoreNotifications_EmailPending",
                schema: "corehr",
                table: "CoreNotifications",
                column: "EmailNextAttemptAt",
                filter: "\"EmailSentAt\" IS NULL AND \"EmailSkippedReason\" IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_CoreNotifications_Recipient_OccurredAt",
                schema: "corehr",
                table: "CoreNotifications",
                columns: new[] { "TenantId", "RecipientEmployeeId", "OccurredAt" });

            migrationBuilder.CreateIndex(
                name: "IX_CoreNotifications_TenantId_DedupeKey",
                schema: "corehr",
                table: "CoreNotifications",
                columns: new[] { "TenantId", "DedupeKey" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyContacts_EmployeeId_Position",
                schema: "corehr",
                table: "EmergencyContacts",
                columns: new[] { "EmployeeId", "Position" });

            migrationBuilder.CreateIndex(
                name: "IX_EmployeeDocuments_EmployeeId",
                schema: "corehr",
                table: "EmployeeDocuments",
                column: "EmployeeId");

            migrationBuilder.CreateIndex(
                name: "IX_EmployeeDocuments_TenantId_EmployeeId",
                schema: "corehr",
                table: "EmployeeDocuments",
                columns: new[] { "TenantId", "EmployeeId" });

            migrationBuilder.CreateIndex(
                name: "IX_EmployeeFieldCatalogs_TenantId",
                schema: "corehr",
                table: "EmployeeFieldCatalogs",
                column: "TenantId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_EmployeeFieldDefinitions_CatalogId",
                schema: "corehr",
                table: "EmployeeFieldDefinitions",
                column: "CatalogId");

            migrationBuilder.CreateIndex(
                name: "IX_EmployeeFieldDefinitions_TenantId_Area_SortOrder",
                schema: "corehr",
                table: "EmployeeFieldDefinitions",
                columns: new[] { "TenantId", "Area", "SortOrder" });

            migrationBuilder.CreateIndex(
                name: "IX_EmployeeFieldDefinitions_TenantId_Key",
                schema: "corehr",
                table: "EmployeeFieldDefinitions",
                columns: new[] { "TenantId", "Key" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_EmployeeFieldValues_EmployeeId",
                schema: "corehr",
                table: "EmployeeFieldValues",
                column: "EmployeeId");

            migrationBuilder.CreateIndex(
                name: "IX_EmployeeFieldValues_FieldId",
                schema: "corehr",
                table: "EmployeeFieldValues",
                column: "FieldId");

            migrationBuilder.CreateIndex(
                name: "IX_EmployeeFieldValues_TenantId_EmployeeId_FieldId",
                schema: "corehr",
                table: "EmployeeFieldValues",
                columns: new[] { "TenantId", "EmployeeId", "FieldId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Employees_TenantId",
                schema: "corehr",
                table: "Employees",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_Employees_TenantId_EmployeeNumber",
                schema: "corehr",
                table: "Employees",
                columns: new[] { "TenantId", "EmployeeNumber" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Employees_TenantId_StableEmployeeKey",
                schema: "corehr",
                table: "Employees",
                columns: new[] { "TenantId", "StableEmployeeKey" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Employments_EmployeeId",
                schema: "corehr",
                table: "Employments",
                column: "EmployeeId");

            migrationBuilder.CreateIndex(
                name: "IX_Employments_EmploymentTypeId",
                schema: "corehr",
                table: "Employments",
                column: "EmploymentTypeId");

            migrationBuilder.CreateIndex(
                name: "UX_Employments_TenantId_EmployeeId_Active",
                schema: "corehr",
                table: "Employments",
                columns: new[] { "TenantId", "EmployeeId" },
                unique: true,
                filter: "\"EffectiveTo\" IS NULL AND \"Status\" = 'Active'");

            migrationBuilder.CreateIndex(
                name: "IX_EmploymentTypePeriods_EmployeeId",
                schema: "corehr",
                table: "EmploymentTypePeriods",
                column: "EmployeeId");

            migrationBuilder.CreateIndex(
                name: "IX_EmploymentTypePeriods_EmploymentId",
                schema: "corehr",
                table: "EmploymentTypePeriods",
                column: "EmploymentId");

            migrationBuilder.CreateIndex(
                name: "IX_EmploymentTypePeriods_EmploymentTypeId",
                schema: "corehr",
                table: "EmploymentTypePeriods",
                column: "EmploymentTypeId");

            migrationBuilder.CreateIndex(
                name: "IX_EmploymentTypePeriods_TenantId_EmployeeId",
                schema: "corehr",
                table: "EmploymentTypePeriods",
                columns: new[] { "TenantId", "EmployeeId" },
                unique: true,
                filter: "\"EffectiveTo\" IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_EmploymentTypePeriods_TenantId_EmployeeId_EffectiveFrom",
                schema: "corehr",
                table: "EmploymentTypePeriods",
                columns: new[] { "TenantId", "EmployeeId", "EffectiveFrom" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_InvitationAutoSends_EmployeeId",
                schema: "corehr",
                table: "InvitationAutoSends",
                column: "EmployeeId");

            migrationBuilder.CreateIndex(
                name: "IX_InvitationAutoSends_TenantId_Kind_Reference",
                schema: "corehr",
                table: "InvitationAutoSends",
                columns: new[] { "TenantId", "Kind", "Reference" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_InvitationSchedules_TenantId_SendAt",
                schema: "corehr",
                table: "InvitationSchedules",
                columns: new[] { "TenantId", "SendAt" });

            migrationBuilder.CreateIndex(
                name: "IX_Jobs_FamilyId",
                schema: "corehr",
                table: "Jobs",
                column: "FamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_Jobs_LevelId",
                schema: "corehr",
                table: "Jobs",
                column: "LevelId");

            migrationBuilder.CreateIndex(
                name: "UX_Jobs_TenantId_NormalizedTitle",
                schema: "corehr",
                table: "Jobs",
                columns: new[] { "TenantId", "NormalizedTitle" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ManagerRelationships_ManagerEmployeeId",
                schema: "corehr",
                table: "ManagerRelationships",
                column: "ManagerEmployeeId");

            migrationBuilder.CreateIndex(
                name: "IX_ManagerRelationships_ManagerWorkAssignmentId",
                schema: "corehr",
                table: "ManagerRelationships",
                column: "ManagerWorkAssignmentId");

            migrationBuilder.CreateIndex(
                name: "IX_ManagerRelationships_SubjectEmployeeId",
                schema: "corehr",
                table: "ManagerRelationships",
                column: "SubjectEmployeeId");

            migrationBuilder.CreateIndex(
                name: "IX_ManagerRelationships_SubjectWorkAssignmentId",
                schema: "corehr",
                table: "ManagerRelationships",
                column: "SubjectWorkAssignmentId");

            migrationBuilder.CreateIndex(
                name: "IX_ManagerRelationships_Tenant_Manager_Type",
                schema: "corehr",
                table: "ManagerRelationships",
                columns: new[] { "TenantId", "ManagerEmployeeId", "Type" });

            migrationBuilder.CreateIndex(
                name: "IX_ManagerRelationships_Tenant_Subject_Type_EffectiveFrom",
                schema: "corehr",
                table: "ManagerRelationships",
                columns: new[] { "TenantId", "SubjectEmployeeId", "Type", "EffectiveFrom" });

            migrationBuilder.CreateIndex(
                name: "IX_ManagerRelationships_Tenant_SubjectWorkAssignment",
                schema: "corehr",
                table: "ManagerRelationships",
                columns: new[] { "TenantId", "SubjectWorkAssignmentId" });

            migrationBuilder.CreateIndex(
                name: "IX_OpenRoles_FilledByEmployeeId",
                schema: "corehr",
                table: "OpenRoles",
                column: "FilledByEmployeeId");

            migrationBuilder.CreateIndex(
                name: "IX_OpenRoles_JobId",
                schema: "corehr",
                table: "OpenRoles",
                column: "JobId");

            migrationBuilder.CreateIndex(
                name: "IX_OpenRoles_ManagerEmployeeId",
                schema: "corehr",
                table: "OpenRoles",
                column: "ManagerEmployeeId");

            migrationBuilder.CreateIndex(
                name: "IX_OpenRoles_OrgUnitId",
                schema: "corehr",
                table: "OpenRoles",
                column: "OrgUnitId");

            migrationBuilder.CreateIndex(
                name: "IX_OpenRoles_PlaceId",
                schema: "corehr",
                table: "OpenRoles",
                column: "PlaceId");

            migrationBuilder.CreateIndex(
                name: "IX_OpenRoles_TenantId_Status",
                schema: "corehr",
                table: "OpenRoles",
                columns: new[] { "TenantId", "Status" });

            migrationBuilder.CreateIndex(
                name: "UX_OrganizationalUnitTypes_BuiltIn_NormalizedName",
                schema: "corehr",
                table: "OrganizationalUnitTypes",
                columns: new[] { "IsBuiltIn", "NormalizedName" },
                unique: true,
                filter: "\"IsBuiltIn\" = true");

            migrationBuilder.CreateIndex(
                name: "UX_OrganizationalUnitTypes_TenantId_NormalizedName",
                schema: "corehr",
                table: "OrganizationalUnitTypes",
                columns: new[] { "TenantId", "NormalizedName" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_OrganizationChanges_OrgUnitId_EffectiveDate",
                schema: "corehr",
                table: "OrganizationChanges",
                columns: new[] { "OrgUnitId", "EffectiveDate" });

            migrationBuilder.CreateIndex(
                name: "IX_OrganizationChanges_TenantId_EffectiveDate_IsCancelled",
                schema: "corehr",
                table: "OrganizationChanges",
                columns: new[] { "TenantId", "EffectiveDate", "IsCancelled" });

            migrationBuilder.CreateIndex(
                name: "IX_OrgUnitCodeReservations_OrgUnitId",
                schema: "corehr",
                table: "OrgUnitCodeReservations",
                column: "OrgUnitId");

            migrationBuilder.CreateIndex(
                name: "UX_OrgUnitCodeReservations_TenantId_NormalizedCode",
                schema: "corehr",
                table: "OrgUnitCodeReservations",
                columns: new[] { "TenantId", "NormalizedCode" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_OrgUnitEffectiveStates_OrganizationalUnitTypeId",
                schema: "corehr",
                table: "OrgUnitEffectiveStates",
                column: "OrganizationalUnitTypeId");

            migrationBuilder.CreateIndex(
                name: "IX_OrgUnitEffectiveStates_ParentOrgUnitId",
                schema: "corehr",
                table: "OrgUnitEffectiveStates",
                column: "ParentOrgUnitId");

            migrationBuilder.CreateIndex(
                name: "IX_OrgUnitEffectiveStates_TenantId_EffectiveFrom",
                schema: "corehr",
                table: "OrgUnitEffectiveStates",
                columns: new[] { "TenantId", "EffectiveFrom" });

            migrationBuilder.CreateIndex(
                name: "IX_OrgUnitEffectiveStates_TenantId_ParentOrgUnitId",
                schema: "corehr",
                table: "OrgUnitEffectiveStates",
                columns: new[] { "TenantId", "ParentOrgUnitId" });

            migrationBuilder.CreateIndex(
                name: "UX_OrgUnitEffectiveStates_OrgUnitId_EffectiveFrom",
                schema: "corehr",
                table: "OrgUnitEffectiveStates",
                columns: new[] { "OrgUnitId", "EffectiveFrom" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_OrgUnits_ParentId",
                schema: "corehr",
                table: "OrgUnits",
                column: "ParentId");

            migrationBuilder.CreateIndex(
                name: "IX_OrgUnits_TenantId",
                schema: "corehr",
                table: "OrgUnits",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_OrgUnits_TenantId_Code",
                schema: "corehr",
                table: "OrgUnits",
                columns: new[] { "TenantId", "Code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "UX_OrgUnits_TenantId_Root",
                schema: "corehr",
                table: "OrgUnits",
                columns: new[] { "TenantId", "IsRoot" },
                unique: true,
                filter: "\"IsRoot\" = true");

            migrationBuilder.CreateIndex(
                name: "UX_Places_TenantId_NormalizedName",
                schema: "corehr",
                table: "Places",
                columns: new[] { "TenantId", "NormalizedName" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SavedReports_TenantId_OwnerId",
                schema: "corehr",
                table: "SavedReports",
                columns: new[] { "TenantId", "OwnerId" });

            migrationBuilder.CreateIndex(
                name: "IX_SettingsAuditEvents_TenantId_OccurredAt",
                schema: "corehr",
                table: "SettingsAuditEvents",
                columns: new[] { "TenantId", "OccurredAt" });

            migrationBuilder.CreateIndex(
                name: "IX_SettingsAuditEvents_TenantId_SectionId_OccurredAt",
                schema: "corehr",
                table: "SettingsAuditEvents",
                columns: new[] { "TenantId", "SectionId", "OccurredAt" });

            migrationBuilder.CreateIndex(
                name: "IX_TenantSettings_TenantId",
                schema: "corehr",
                table: "TenantSettings",
                column: "TenantId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_WorkAssignments_EmployeeId",
                schema: "corehr",
                table: "WorkAssignments",
                column: "EmployeeId");

            migrationBuilder.CreateIndex(
                name: "IX_WorkAssignments_EmploymentId",
                schema: "corehr",
                table: "WorkAssignments",
                column: "EmploymentId");

            migrationBuilder.CreateIndex(
                name: "IX_WorkAssignments_JobId",
                schema: "corehr",
                table: "WorkAssignments",
                column: "JobId");

            migrationBuilder.CreateIndex(
                name: "IX_WorkAssignments_OrgUnitId",
                schema: "corehr",
                table: "WorkAssignments",
                column: "OrgUnitId");

            migrationBuilder.CreateIndex(
                name: "IX_WorkAssignments_PlaceId",
                schema: "corehr",
                table: "WorkAssignments",
                column: "PlaceId");

            migrationBuilder.CreateIndex(
                name: "IX_WorkAssignments_TenantId_EmploymentId",
                schema: "corehr",
                table: "WorkAssignments",
                columns: new[] { "TenantId", "EmploymentId" });

            migrationBuilder.CreateIndex(
                name: "IX_WorkAssignments_TenantId_OrgUnitId",
                schema: "corehr",
                table: "WorkAssignments",
                columns: new[] { "TenantId", "OrgUnitId" });

            migrationBuilder.CreateIndex(
                name: "UX_WorkAssignments_TenantId_EmployeeId_ActivePrimary",
                schema: "corehr",
                table: "WorkAssignments",
                columns: new[] { "TenantId", "EmployeeId" },
                unique: true,
                filter: "\"IsPrimary\" = TRUE AND \"EffectiveTo\" IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_WorkEmailOccupancies_EmployeeId",
                schema: "corehr",
                table: "WorkEmailOccupancies",
                column: "EmployeeId");

            migrationBuilder.CreateIndex(
                name: "UX_WorkEmailOccupancies_TenantId_EmployeeId",
                schema: "corehr",
                table: "WorkEmailOccupancies",
                columns: new[] { "TenantId", "EmployeeId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "UX_WorkEmailOccupancies_TenantId_NormalizedEmail",
                schema: "corehr",
                table: "WorkEmailOccupancies",
                columns: new[] { "TenantId", "NormalizedEmail" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_WorkforceAuditEntries_Tenant_Entity",
                schema: "corehr",
                table: "WorkforceAuditEntries",
                columns: new[] { "TenantId", "EntityType", "EntityId" });

            migrationBuilder.CreateIndex(
                name: "IX_WorkforceAuditEntries_Tenant_OccurredAt",
                schema: "corehr",
                table: "WorkforceAuditEntries",
                columns: new[] { "TenantId", "OccurredAt" });

            migrationBuilder.CreateIndex(
                name: "IX_WorkforceChangeEffects_ChangeId",
                schema: "corehr",
                table: "WorkforceChangeEffects",
                column: "ChangeId");

            migrationBuilder.CreateIndex(
                name: "IX_WorkforceChangeEffects_EntityType_EntityId",
                schema: "corehr",
                table: "WorkforceChangeEffects",
                columns: new[] { "EntityType", "EntityId" });

            migrationBuilder.CreateIndex(
                name: "IX_WorkforceChangeRequests_SubjectEmployeeId_Status",
                schema: "corehr",
                table: "WorkforceChangeRequests",
                columns: new[] { "SubjectEmployeeId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_WorkforceChangeRequests_TenantId_Status_CreatedAt",
                schema: "corehr",
                table: "WorkforceChangeRequests",
                columns: new[] { "TenantId", "Status", "CreatedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_WorkforceChanges_EmployeeId_EffectiveDate",
                schema: "corehr",
                table: "WorkforceChanges",
                columns: new[] { "EmployeeId", "EffectiveDate" });

            migrationBuilder.CreateIndex(
                name: "IX_WorkforceChanges_TenantId_EffectiveDate_IsCancelled",
                schema: "corehr",
                table: "WorkforceChanges",
                columns: new[] { "TenantId", "EffectiveDate", "IsCancelled" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(Embeddings.DropSql());

            migrationBuilder.DropTable(
                name: "ChangeApprovalRules",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "ChecklistTasks",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "ChecklistTemplateTasks",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "CompanyImportSources",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "CompanyListSeeds",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "CoreNotificationDefaults",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "CoreNotificationPreferences",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "CoreNotifications",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "EmergencyContacts",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "EmployeeDocuments",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "EmployeeFieldValues",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "EmployeeNumberAllocators",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "EmploymentTypePeriods",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "InvitationAutoSends",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "InvitationSchedules",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "ManagerRelationships",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "OpenRoles",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "OrganizationChanges",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "OrgUnitCodeReservations",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "OrgUnitEffectiveStates",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "ReportShares",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "SettingsAuditEvents",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "TenantSettings",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "WorkEmailOccupancies",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "WorkforceAuditEntries",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "WorkforceChangeEffects",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "WorkforceChangeRequests",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "Checklists",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "CompanyImportSessions",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "EmployeeFieldDefinitions",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "WorkAssignments",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "OrganizationalUnitTypes",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "SavedReports",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "WorkforceChanges",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "EmployeeFieldCatalogs",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "Employments",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "Jobs",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "OrgUnits",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "Places",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "Employees",
                schema: "corehr");

            migrationBuilder.DropTable(
                name: "CompanyListValues",
                schema: "corehr");
        }
    }
}
