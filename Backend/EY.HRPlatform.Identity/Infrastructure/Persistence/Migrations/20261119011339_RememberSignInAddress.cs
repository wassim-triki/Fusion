using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EY.HRPlatform.Identity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RememberSignInAddress : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Company",
                schema: "identity",
                table: "SsoFlows",
                type: "character varying(63)",
                maxLength: 63,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_SsoFlows_State",
                schema: "identity",
                table: "SsoFlows",
                column: "State");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_SsoFlows_State",
                schema: "identity",
                table: "SsoFlows");

            migrationBuilder.DropColumn(
                name: "Company",
                schema: "identity",
                table: "SsoFlows");
        }
    }
}
