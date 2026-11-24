using EY.HRPlatform.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EY.HRPlatform.Identity.Infrastructure.Persistence.Configurations;

public class TenantWeeklySignInConfiguration : IEntityTypeConfiguration<TenantWeeklySignIn>
{
    public void Configure(EntityTypeBuilder<TenantWeeklySignIn> builder)
    {
        builder.ToTable("TenantWeeklySignIns");

        // One row per person per company per week, so a week's count is its rows.
        builder.HasKey(signIn => new { signIn.TenantId, signIn.WeekStart, signIn.UserId });

        builder.HasOne<Tenant>()
            .WithMany()
            .HasForeignKey(signIn => signIn.TenantId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
