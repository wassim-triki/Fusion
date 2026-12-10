using EY.HRPlatform.Performance.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EY.HRPlatform.Performance.Infrastructure.Persistence.Migrations
{
    /// <summary>
    /// Data only (B-691): a company's first scale is Fusion's default; its levels left without a meaning take Fusion's
    /// default meanings (`RatingScaleDefaults`). Levels a company named or described itself are kept.
    /// </summary>
    [DbContext(typeof(PerformanceDbContext))]
    [Migration("20261210120000_RatingScaleDefaultMeanings")]
    public partial class RatingScaleDefaultMeanings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                UPDATE performance."RatingScaleVersions" v
                SET "Levels" = (
                    SELECT jsonb_agg(CASE WHEN l->>'Description' IS NULL AND d.meaning IS NOT NULL
                                          THEN jsonb_set(l, '{Description}', to_jsonb(d.meaning)) ELSE l END
                                     ORDER BY (l->>'Value')::int)
                    FROM jsonb_array_elements(v."Levels") l
                    LEFT JOIN (VALUES
                        (1, 'Needs improvement', 'missed most of what was agreed and will need a plan to get back on track.'),
                        (2, 'Developing', 'delivered part of what was agreed and grew into the role.'),
                        (3, 'Effective', 'delivered what was agreed, reliably.'),
                        (4, 'Strong', 'often went past what was agreed.'),
                        (5, 'Exceptional', 'went far beyond the role and set an example for others.')
                    ) AS d(value, label, meaning) ON d.value = (l->>'Value')::int AND d.label = l->>'Label')
                WHERE v."Number" = 1;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
        }
    }
}
