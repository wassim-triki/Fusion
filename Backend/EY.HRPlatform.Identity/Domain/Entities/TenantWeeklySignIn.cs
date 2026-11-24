namespace EY.HRPlatform.Identity.Domain.Entities;

/// <summary>
/// One person used a company's Fusion in one week (B-559): a session was started or renewed for them.
/// Counting a company's rows for a week gives how many people signed in that week. Recorded from now on only.
/// </summary>
public class TenantWeeklySignIn
{
    private TenantWeeklySignIn() { } // EF constructor

    public Guid TenantId { get; private set; }
    public Guid UserId { get; private set; }

    /// <summary>The Monday (UTC) the ISO week starts on.</summary>
    public DateOnly WeekStart { get; private set; }

    public static TenantWeeklySignIn Create(Guid tenantId, Guid userId, DateOnly weekStart)
        => new() { TenantId = tenantId, UserId = userId, WeekStart = weekStart };

    public static DateOnly WeekOf(DateTime utc)
    {
        var day = DateOnly.FromDateTime(utc);
        var sinceMonday = ((int)day.DayOfWeek + 6) % 7;
        return day.AddDays(-sinceMonday);
    }
}
