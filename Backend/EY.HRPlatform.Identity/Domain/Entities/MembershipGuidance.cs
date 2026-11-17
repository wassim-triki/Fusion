using System.Text.Json;
using System.Text.RegularExpressions;
using EY.HRPlatform.SharedKernel.Multitenancy;

namespace EY.HRPlatform.Identity.Domain.Entities;

/// <summary>
/// What Fusion's guidance (B-090) has shown one person in one company: each tour seen, finished or closed, the tour in
/// progress so it resumes after a full page load into another app, the setup guide hidden, tours turned off. Kept on
/// the membership, not the employee, because the administrator who sets a company up may not be one; kept in its own
/// row so a tour's step never touches the membership's concurrency version.
/// </summary>
public partial class MembershipGuidance : ITenantEntity
{
    public const int MaxTours = 200;
    public const int MaxTourIdLength = 64;
    public const int MaxSteps = 4;

    public static readonly IReadOnlySet<string> States = new HashSet<string>(StringComparer.Ordinal) { "seen", "finished", "closed" };

    private MembershipGuidance() { } // EF constructor

    public Guid MembershipId { get; private set; }
    public Guid TenantId { get; private set; }
    public bool GuideHidden { get; private set; }
    public bool ToursOff { get; private set; }

    /// <summary>Tour id → its state and when it got there, as JSON; read through <see cref="ReadTours"/>.</summary>
    public string Tours { get; private set; } = "{}";

    public string? ActiveTour { get; private set; }
    public int? ActiveStep { get; private set; }
    public DateTime UpdatedAt { get; private set; }

    public static MembershipGuidance Create(Guid membershipId, Guid tenantId)
        => new() { MembershipId = membershipId, TenantId = tenantId, UpdatedAt = DateTime.UtcNow };

    public IReadOnlyDictionary<string, TourMark> ReadTours()
        => JsonSerializer.Deserialize<Dictionary<string, TourMark>>(Tours, JsonSerializerOptions.Web) ?? [];

    /// <summary>
    /// Replaces the whole record. A tour keeps the time it reached its state unless the state changes. Throws
    /// <see cref="ArgumentException"/> with a readable message when the request isn't one Fusion would send.
    /// </summary>
    public void Replace(bool guideHidden, bool toursOff, IReadOnlyDictionary<string, string>? tours, string? activeTour, int? activeStep, DateTime now)
    {
        tours ??= new Dictionary<string, string>();
        if (tours.Count > MaxTours)
            throw new ArgumentException($"At most {MaxTours} tours.");
        foreach (var (id, state) in tours)
        {
            if (!IsTourId(id)) throw new ArgumentException("A tour's name isn't valid.");
            if (!States.Contains(state)) throw new ArgumentException("A tour is seen, finished or closed.");
        }

        if (activeTour is null != activeStep is null)
            throw new ArgumentException("A tour in progress needs its step.");
        if (activeTour is not null && (!IsTourId(activeTour) || activeStep is < 0 or >= MaxSteps))
            throw new ArgumentException("The tour in progress isn't valid.");

        var before = ReadTours();
        var after = tours.ToDictionary(
            pair => pair.Key,
            pair => before.TryGetValue(pair.Key, out var mark) && mark.State == pair.Value ? mark : new TourMark(pair.Value, now),
            StringComparer.Ordinal);

        GuideHidden = guideHidden;
        ToursOff = toursOff;
        Tours = JsonSerializer.Serialize(after, JsonSerializerOptions.Web);
        // Turning tours off ends the one running.
        ActiveTour = toursOff ? null : activeTour;
        ActiveStep = toursOff ? null : activeStep;
        UpdatedAt = now;
    }

    public static bool IsTourId(string? id) => id is { Length: > 0 and <= MaxTourIdLength } && TourIdPattern().IsMatch(id);

    [GeneratedRegex("^[a-z][a-z0-9-]*(\\.[a-z0-9-]+)*$")]
    private static partial Regex TourIdPattern();
}

/// <summary>A tour's state (seen, finished, closed) and when it reached it.</summary>
public sealed record TourMark(string State, DateTime At);
