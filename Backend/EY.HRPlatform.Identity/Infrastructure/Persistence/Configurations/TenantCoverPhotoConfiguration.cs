using EY.HRPlatform.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EY.HRPlatform.Identity.Infrastructure.Persistence.Configurations;

public class TenantCoverPhotoConfiguration : IEntityTypeConfiguration<TenantCoverPhoto>
{
    public void Configure(EntityTypeBuilder<TenantCoverPhoto> builder)
    {
        builder.ToTable("TenantCoverPhotos");

        builder.HasKey(photo => photo.TenantId);

        builder.Property(photo => photo.Content).IsRequired();

        builder.Property(photo => photo.ContentType)
            .HasMaxLength(16)
            .IsRequired();

        builder.Property(photo => photo.Version)
            .HasMaxLength(32)
            .IsRequired();

        builder.Property(photo => photo.UpdatedAt).IsRequired();

        builder.HasOne<Tenant>()
            .WithOne()
            .HasForeignKey<TenantCoverPhoto>(photo => photo.TenantId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
