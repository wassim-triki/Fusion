using EY.HRPlatform.TextSearch;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EY.HRPlatform.CoreHR.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddTextEmbeddings : Migration
    {
        private static readonly TextEmbeddingsTable Table = new("corehr");

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Ask Fusion's text search in Core HR (B-504): one vector per About, change note or request, per company.
            migrationBuilder.Sql(Table.CreateSql());
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(Table.DropSql());
        }
    }
}
