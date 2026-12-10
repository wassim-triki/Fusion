using EY.HRPlatform.Performance.Domain.Common;

namespace EY.HRPlatform.Performance.Domain.Settings;

public enum CompetencyState { Active, Archived }

public sealed class Competency : PerformanceAggregate
{
    private Competency() { }

    public string Name { get; private set; } = string.Empty;
    public string NameKey { get; private set; } = string.Empty;
    public CompetencyState State { get; private set; }
    public DateTime? FirstUsedAt { get; private set; }

    public static Competency Create(Guid tenantId, string name)
    {
        var clean = Normalize(name);
        return new Competency { TenantId = tenantId, Name = clean, NameKey = clean.ToUpperInvariant(), State = CompetencyState.Active };
    }
    public void Update(string name)
    {
        if (State != CompetencyState.Active) throw new InvalidOperationException("Archived competencies cannot be edited.");
        Name = Normalize(name);
        NameKey = Name.ToUpperInvariant();
        MarkUpdated();
    }
    public void Archive()
    {
        if (State == CompetencyState.Archived) return;
        State = CompetencyState.Archived;
        MarkUpdated();
    }

    public void MarkUsed(DateTime at)
    {
        if (State != CompetencyState.Active) throw new InvalidOperationException("Only active competencies can be used.");
        if (FirstUsedAt is null) { FirstUsedAt = at; MarkUpdated(); }
    }

    private static string Normalize(string name)
    {
        if (string.IsNullOrWhiteSpace(name) || name.Trim().Length > 160) throw new ArgumentException("Enter a competency name of 160 characters or fewer.", nameof(name));
        return name.Trim();
    }
}
