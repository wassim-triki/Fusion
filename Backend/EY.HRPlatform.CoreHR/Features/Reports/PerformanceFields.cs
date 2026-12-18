using System.Text.Json;
using EY.HRPlatform.SharedKernel.Assistant;

namespace EY.HRPlatform.CoreHR.Features.Reports;

/// <summary>Rating and review stage per person, as Performance answers the viewer; Year names the year each comes from.</summary>
public sealed record PerformanceFieldValues(string? RatingYear, string? ReviewYear, IReadOnlyDictionary<Guid, (string? Rating, string? Review)> People)
{
    public static readonly PerformanceFieldValues None = new(null, null, new Dictionary<Guid, (string?, string?)>());
}

/// <summary>Performance's columns in Reports (B-775), asked of Performance with the viewer's own sign-in so it trims them to what they may see.</summary>
public interface IPerformanceFields
{
    Task<PerformanceFieldValues> ForAsync(IReadOnlyCollection<Guid> employeeIds, CancellationToken ct);
}

public sealed class PerformanceFields(FusionGateway gateway) : IPerformanceFields
{
    private readonly Dictionary<string, PerformanceFieldValues> asked = [];

    public async Task<PerformanceFieldValues> ForAsync(IReadOnlyCollection<Guid> employeeIds, CancellationToken ct)
    {
        var key = string.Join(',', employeeIds.Order());
        if (asked.TryGetValue(key, out var known)) return known;
        var response = await gateway.PostAsync("api/performance/insights/report-fields", new { employeeIds }, ct);
        // Performance down, or the viewer outside it: no Performance columns, the rest of the report stands.
        if (response.Status != GatewayStatus.Ok || response.Data is null) return asked[key] = PerformanceFieldValues.None;
        var data = response.Data.Deserialize<Dto>(new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
        return asked[key] = new(data.RatingYear, data.ReviewYear, data.People.ToDictionary(p => p.EmployeeId, p => (p.Rating, p.Review)));
    }

    private sealed record Dto(string? RatingYear, string? ReviewYear, List<PersonDto> People);
    private sealed record PersonDto(Guid EmployeeId, string? Rating, string? Review);
}
