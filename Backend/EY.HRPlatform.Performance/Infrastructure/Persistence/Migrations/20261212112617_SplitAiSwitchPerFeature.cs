using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EY.HRPlatform.Performance.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SplitAiSwitchPerFeature : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "AiAssistanceEnabled",
                schema: "performance",
                table: "CycleSettings",
                newName: "AiReviewDraftsEnabled");

            migrationBuilder.AddColumn<bool>(
                name: "AiCompetencyDraftsEnabled",
                schema: "performance",
                table: "CycleSettings",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "AiGoalCoachEnabled",
                schema: "performance",
                table: "CycleSettings",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "AiGoalSuggestionsEnabled",
                schema: "performance",
                table: "CycleSettings",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            // A company that had switched Performance AI off keeps every feature off.
            migrationBuilder.Sql(
                "UPDATE performance.\"CycleSettings\" SET \"AiGoalSuggestionsEnabled\" = \"AiReviewDraftsEnabled\", \"AiGoalCoachEnabled\" = \"AiReviewDraftsEnabled\", \"AiCompetencyDraftsEnabled\" = \"AiReviewDraftsEnabled\";");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AiCompetencyDraftsEnabled",
                schema: "performance",
                table: "CycleSettings");

            migrationBuilder.DropColumn(
                name: "AiGoalCoachEnabled",
                schema: "performance",
                table: "CycleSettings");

            migrationBuilder.DropColumn(
                name: "AiGoalSuggestionsEnabled",
                schema: "performance",
                table: "CycleSettings");

            migrationBuilder.RenameColumn(
                name: "AiReviewDraftsEnabled",
                schema: "performance",
                table: "CycleSettings",
                newName: "AiAssistanceEnabled");
        }
    }
}
