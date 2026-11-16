using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EY.HRPlatform.CoreHR.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddChangesThroughAssistant : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "ThroughAssistant",
                schema: "corehr",
                table: "WorkforceChanges",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "ThroughAssistant",
                schema: "corehr",
                table: "WorkforceChangeRequests",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ThroughAssistant",
                schema: "corehr",
                table: "WorkforceChanges");

            migrationBuilder.DropColumn(
                name: "ThroughAssistant",
                schema: "corehr",
                table: "WorkforceChangeRequests");
        }
    }
}
