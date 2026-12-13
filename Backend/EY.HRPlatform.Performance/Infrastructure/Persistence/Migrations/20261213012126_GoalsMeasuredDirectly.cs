using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EY.HRPlatform.Performance.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class GoalsMeasuredDirectly : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ObjectiveContributionLinks",
                schema: "performance");

            migrationBuilder.DropColumn(
                name: "ContributionBaselineLockedAt",
                schema: "performance",
                table: "Objectives");

            migrationBuilder.DropColumn(
                name: "ProgressSource",
                schema: "performance",
                table: "Objectives");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "ContributionBaselineLockedAt",
                schema: "performance",
                table: "Objectives",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ProgressSource",
                schema: "performance",
                table: "Objectives",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateTable(
                name: "ObjectiveContributionLinks",
                schema: "performance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ChildObjectiveId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CreatedBy = table.Column<string>(type: "text", nullable: true),
                    ObjectiveId = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    UpdatedBy = table.Column<string>(type: "text", nullable: true),
                    Weight = table.Column<decimal>(type: "numeric(6,2)", nullable: false)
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
        }
    }
}
