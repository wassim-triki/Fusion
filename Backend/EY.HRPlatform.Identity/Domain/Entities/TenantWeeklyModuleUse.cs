using EY.HRPlatform.Identity.Domain.Enums;

namespace EY.HRPlatform.Identity.Domain.Entities;

/// <summary>
/// One person opened one of a company's modules in one week (B-560). Counting a company's rows for a module and week
/// gives how many people used it that week. Recorded from now on only.
/// </summary>
public class TenantWeeklyModuleUse
{
    private TenantWeeklyModuleUse() { } // EF constructor

    public Guid TenantId { get; private set; }
    public TenantModule Module { get; private set; }
    public Guid UserId { get; private set; }

    /// <summary>The Monday (UTC) the ISO week starts on.</summary>
    public DateOnly WeekStart { get; private set; }

    public static TenantWeeklyModuleUse Create(Guid tenantId, TenantModule module, Guid userId, DateOnly weekStart)
        => new() { TenantId = tenantId, Module = module, UserId = userId, WeekStart = weekStart };
}
