using EY.HRPlatform.Performance.Domain.Objectives;

namespace EY.HRPlatform.Performance.Features.Progress;

/// <summary>
/// The truthful progress math (product-spec §27). A goal reports its own derived progress; missing progress stays
/// distinct from a reported 0.
/// </summary>
public static class ProgressCalc
{
    public readonly record struct Reported(bool HasProgress, decimal Progress);

    /// <summary>A goal's reported progress.</summary>
    public static Reported For(Objective objective) => new(objective.HasProgress, objective.DerivedProgress);

    /// <summary>Plan progress: the weighted sum of the plan objectives' progress, each capped at 100%.</summary>
    public static decimal PlanProgress(IEnumerable<Objective> planObjectives)
    {
        decimal total = 0m;
        foreach (var objective in planObjectives)
        {
            var progress = objective.HasProgress ? Math.Min(objective.DerivedProgress, 100m) : 0m;
            total += progress * (objective.PlanWeight ?? 0m) / 100m;
        }
        return decimal.Round(total, 2);
    }
}
