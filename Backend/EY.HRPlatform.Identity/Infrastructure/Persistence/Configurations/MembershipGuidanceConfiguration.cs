using EY.HRPlatform.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EY.HRPlatform.Identity.Infrastructure.Persistence.Configurations;

public class MembershipGuidanceConfiguration : IEntityTypeConfiguration<MembershipGuidance>
{
    public void Configure(EntityTypeBuilder<MembershipGuidance> builder)
    {
        builder.ToTable("MembershipGuidance");

        builder.HasKey(guidance => guidance.MembershipId);

        builder.Property(guidance => guidance.Tours)
            .HasColumnType("jsonb")
            .IsRequired();

        builder.Property(guidance => guidance.ActiveTour)
            .HasMaxLength(MembershipGuidance.MaxTourIdLength);

        builder.Property(guidance => guidance.UpdatedAt).IsRequired();

        builder.HasIndex(guidance => guidance.TenantId);

        // Tied to the membership with its tenant, so a record can't be stored against another company's membership.
        builder.HasOne<TenantMembership>()
            .WithOne()
            .HasForeignKey<MembershipGuidance>(guidance => new { guidance.MembershipId, guidance.TenantId })
            .HasPrincipalKey<TenantMembership>(membership => new { membership.Id, membership.TenantId })
            .OnDelete(DeleteBehavior.Cascade);
    }
}
