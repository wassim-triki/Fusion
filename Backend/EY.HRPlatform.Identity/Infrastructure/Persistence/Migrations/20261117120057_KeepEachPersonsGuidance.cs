using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EY.HRPlatform.Identity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class KeepEachPersonsGuidance : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddUniqueConstraint(
                name: "AK_TenantMemberships_Id_TenantId",
                schema: "identity",
                table: "TenantMemberships",
                columns: new[] { "Id", "TenantId" });

            migrationBuilder.CreateTable(
                name: "MembershipGuidance",
                schema: "identity",
                columns: table => new
                {
                    MembershipId = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    GuideHidden = table.Column<bool>(type: "boolean", nullable: false),
                    ToursOff = table.Column<bool>(type: "boolean", nullable: false),
                    Tours = table.Column<string>(type: "jsonb", nullable: false),
                    ActiveTour = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    ActiveStep = table.Column<int>(type: "integer", nullable: true),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MembershipGuidance", x => x.MembershipId);
                    table.ForeignKey(
                        name: "FK_MembershipGuidance_TenantMemberships_MembershipId_TenantId",
                        columns: x => new { x.MembershipId, x.TenantId },
                        principalSchema: "identity",
                        principalTable: "TenantMemberships",
                        principalColumns: new[] { "Id", "TenantId" },
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_MembershipGuidance_MembershipId_TenantId",
                schema: "identity",
                table: "MembershipGuidance",
                columns: new[] { "MembershipId", "TenantId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MembershipGuidance_TenantId",
                schema: "identity",
                table: "MembershipGuidance",
                column: "TenantId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "MembershipGuidance",
                schema: "identity");

            migrationBuilder.DropUniqueConstraint(
                name: "AK_TenantMemberships_Id_TenantId",
                schema: "identity",
                table: "TenantMemberships");
        }
    }
}
