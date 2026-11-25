using System.Text.Json;
using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Features.TenantProvisioning;

/// <summary>
/// What a bootstrap event changed, in the names of the moment (B-560), stored as the event's metadata so Platform's
/// activity reads as sentences even after people or companies are renamed: who did it, the modules, the invitee (an
/// address only when that is all Fusion knows of them), the old and new name. Never a credential or provider text.
/// </summary>
public sealed record CompanyEventStory(
    string? Actor = null,
    IReadOnlyList<string>? Modules = null,
    string? Invitee = null,
    string? From = null,
    string? To = null)
{
    public string ToMetadata()
    {
        var json = JsonSerializer.Serialize(this, Options);
        // Names are bounded, but a story never makes the event fail to save.
        return json.Length <= TenantBootstrapAuditEvent.MetadataMaxLength ? json : JsonSerializer.Serialize(this with { Modules = null }, Options);
    }

    public static CompanyEventStory? Read(string? metadata)
    {
        if (string.IsNullOrWhiteSpace(metadata)) return null;
        try { return JsonSerializer.Deserialize<CompanyEventStory>(metadata, Options); }
        catch (JsonException) { return null; }
    }

    /// <summary>The account's name as it reads now, or null for the system and unnamed accounts.</summary>
    public static async Task<string?> ActorNameAsync(AppIdentityDbContext dbContext, Guid? accountId, CancellationToken cancellationToken)
    {
        if (accountId is not { } id) return null;
        var user = await dbContext.Users.AsNoTracking().IgnoreQueryFilters()
            .Where(item => item.Id == id)
            .Select(item => new { item.FirstName, item.LastName })
            .FirstOrDefaultAsync(cancellationToken);
        return user is null ? null : NameOrNull($"{user.FirstName} {user.LastName}");
    }

    public static string? InviteeName(InviteToken invitation) => NameOrNull($"{invitation.FirstName} {invitation.LastName}");

    private static string? NameOrNull(string name) => name.Trim() is { Length: > 0 } trimmed ? trimmed : null;

    private static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull,
    };
}
