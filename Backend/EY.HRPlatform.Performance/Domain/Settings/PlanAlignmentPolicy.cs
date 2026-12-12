using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Objectives;

namespace EY.HRPlatform.Performance.Domain.Settings;

public enum PlanAlignmentPolicy
{
    EveryObjectiveConnected = 0,
    AtLeastOneConnected = 1,
    Optional = 2,
}

/// <summary>
/// The plan rules a cycle froze when it launched: how objectives connect to company goals, how many a plan holds,
/// and the measure a new objective starts with. Later settings changes reach the next cycle, never this one.
/// </summary>
public sealed record PlanRules(PlanAlignmentPolicy AlignmentPolicy, int MinObjectives, int MaxObjectives, MeasurementMethod DefaultMeasurementMethod)
{
    /// <summary>A cycle launched without a snapshot.</summary>
    public static readonly PlanRules Unset = new(PlanAlignmentPolicy.AtLeastOneConnected, 1, 20, MeasurementMethod.NumericTarget);
}

public static class PlanRuleSnapshots
{
    public static PlanRules Read(string settingsJson)
    {
        using var document = JsonDocument.Parse(settingsJson);
        var root = document.RootElement;
        var unset = PlanRules.Unset;
        var min = root.TryGetProperty("SuggestedObjectiveCountMin", out var low) && low.TryGetInt32(out var lowValue) ? lowValue : unset.MinObjectives;
        var max = root.TryGetProperty("SuggestedObjectiveCountMax", out var high) && high.TryGetInt32(out var highValue) ? highValue : unset.MaxObjectives;
        var method = root.TryGetProperty("DefaultMeasurementMethod", out var measure) ? EnumOf(measure, unset.DefaultMeasurementMethod) : unset.DefaultMeasurementMethod;
        return new PlanRules(Alignment(root), min, max, method);
    }

    private static T EnumOf<T>(JsonElement value, T fallback) where T : struct, Enum
    {
        if (value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out var number) && Enum.IsDefined(typeof(T), number)) return (T)(object)number;
        if (value.ValueKind == JsonValueKind.String && Enum.TryParse<T>(value.GetString(), out var parsed) && Enum.IsDefined(parsed)) return parsed;
        return fallback;
    }

    private static PlanAlignmentPolicy Alignment(JsonElement root)
    {
        if (root.TryGetProperty("PlanAlignmentPolicy", out var policy))
        {
            if (policy.ValueKind == JsonValueKind.Number && policy.TryGetInt32(out var value)
                && Enum.IsDefined((PlanAlignmentPolicy)value)) return (PlanAlignmentPolicy)value;
            if (policy.ValueKind == JsonValueKind.String && Enum.TryParse<PlanAlignmentPolicy>(policy.GetString(), out var parsed)
                && Enum.IsDefined(parsed)) return parsed;
            throw new InvalidOperationException("The captured plan alignment policy is invalid.");
        }
        // Older activations captured the original standalone toggle. Never read live tenant settings.
        return root.TryGetProperty("AllowStandaloneObjectives", out var legacy) && legacy.ValueKind == JsonValueKind.False
            ? PlanAlignmentPolicy.EveryObjectiveConnected
            : PlanAlignmentPolicy.AtLeastOneConnected;
    }
}
