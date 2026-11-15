using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EY.HRPlatform.Identity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ProveSsoDomainsByDns : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "VerificationToken",
                schema: "identity",
                table: "SsoDomains",
                type: "character varying(32)",
                maxLength: 32,
                nullable: false,
                defaultValue: "");

            // Every claim gets its own token, and proofs made by a test sign-in no longer count (B-296): those
            // domains are proved again by their DNS record.
            migrationBuilder.Sql(
                "UPDATE identity.\"SsoDomains\" SET \"VerificationToken\" = md5(random()::text || \"Id\"::text), \"ProvedAt\" = NULL, \"ProvedByUserId\" = NULL;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "VerificationToken",
                schema: "identity",
                table: "SsoDomains");
        }
    }
}
