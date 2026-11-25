using EY.HRPlatform.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EY.HRPlatform.Identity.Infrastructure.Persistence.Configurations;

public class TenantWeeklyModuleUseConfiguration : IEntityTypeConfiguration<TenantWeeklyModuleUse>
{
    public void Configure(EntityTypeBuilder<TenantWeeklyModuleUse> builder)
    {
        builder.ToTable("TenantWeeklyModuleUses");

        // One row per person per module per company per week, so a module's week is its rows.
        builder.HasKey(use => new { use.TenantId, use.WeekStart, use.Module, use.UserId });

        builder.Property(use => use.Module).HasConversion<string>().HasMaxLength(64);

        builder.HasOne<Tenant>()
            .WithMany()
            .HasForeignKey(use => use.TenantId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
