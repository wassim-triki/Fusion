namespace EY.HRPlatform.Performance.Features.Progress;

/// <summary>Where a goal should stand on a day: a straight line from its start (0) to its end (100), as a percentage.</summary>
public static class ObjectivePace
{
    public static decimal On(DateOnly start, DateOnly end, DateOnly day)
    {
        var span = Math.Max(1, end.DayNumber - start.DayNumber);
        return Math.Round(Math.Clamp((decimal)(day.DayNumber - start.DayNumber) / span, 0m, 1m) * 100m, 1);
    }
}
