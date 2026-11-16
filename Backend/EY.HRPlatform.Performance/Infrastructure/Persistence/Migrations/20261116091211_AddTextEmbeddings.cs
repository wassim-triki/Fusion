using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EY.HRPlatform.Performance.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddTextEmbeddings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Ask Fusion's text search (B-147): one vector per text, per tenant; the model has 384 dimensions.
            migrationBuilder.Sql("CREATE EXTENSION IF NOT EXISTS vector;");
            migrationBuilder.Sql("""
                CREATE TABLE performance."TextEmbeddings" (
                    "TenantId" uuid NOT NULL,
                    "SourceId" uuid NOT NULL,
                    "Kind" character varying(16) NOT NULL,
                    "Hash" character varying(32) NOT NULL,
                    "Embedding" vector(384) NOT NULL,
                    "IndexedAt" timestamp with time zone NOT NULL,
                    CONSTRAINT "PK_TextEmbeddings" PRIMARY KEY ("TenantId", "SourceId"));
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""DROP TABLE performance."TextEmbeddings";""");
        }
    }
}
