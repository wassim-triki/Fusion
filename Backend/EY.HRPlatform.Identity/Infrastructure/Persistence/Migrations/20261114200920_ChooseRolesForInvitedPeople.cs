using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EY.HRPlatform.Identity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ChooseRolesForInvitedPeople : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "ChosenByUserId",
                schema: "identity",
                table: "InviteAccessProfiles",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsChosen",
                schema: "identity",
                table: "InviteAccessProfiles",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ChosenByUserId",
                schema: "identity",
                table: "InviteAccessProfiles");

            migrationBuilder.DropColumn(
                name: "IsChosen",
                schema: "identity",
                table: "InviteAccessProfiles");
        }
    }
}
