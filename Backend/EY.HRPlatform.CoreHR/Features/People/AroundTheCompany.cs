using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Infrastructure.Persistence;
using EY.HRPlatform.SharedKernel.CQRS;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.CoreHR.Features.People;

public enum CompanyMomentKind
{
    Joins = 1,
    Anniversary = 2,
    /// <summary>The first working day after a leave of a week or more.</summary>
    Back = 3,
}

/// <summary>
/// One of the company's moments (D-114): who, as any colleague sees them in the directory, and the day. <paramref name="Years"/>
/// for an anniversary; <paramref name="DaysOff"/> (calendar days) for someone back from leave, never the leave's type.
/// </summary>
public sealed record CompanyMomentDto(CompanyMomentKind Kind, DateOnly Date, Guid EmployeeId, string EmployeeKey, string DisplayName,
    string? JobTitle, string? PhotoUrl, int? Years = null, int? DaysOff = null);

/// <summary>
/// Employee id comes exclusively from the authenticated caller: their own moments are left out. Home reads a week ahead;
/// Ask Fusion may read up to <see cref="AroundTheCompanyQueryHandler.MaxDaysAhead"/> days ("anniversaries this month").
/// </summary>
public sealed record AroundTheCompanyQuery(Guid ViewerId, DateOnly Today, int DaysAhead = AroundTheCompanyQueryHandler.DaysAhead)
    : IQuery<IReadOnlyList<CompanyMomentDto>>;

/// <summary>
/// Around the company on Home (D-114): the company's joiners, work anniversaries and people back from leave, from a few days
/// back to a week ahead, so a colleague can welcome or congratulate them. Everyone in the company sees the same moments,
/// as the directory would show them; the tenant filter keeps every read inside the caller's company.
/// </summary>
public sealed class AroundTheCompanyQueryHandler(CoreHRDbContext dbContext) : IQueryHandler<AroundTheCompanyQuery, IReadOnlyList<CompanyMomentDto>>
{
    public const int DaysBack = 3;
    public const int DaysAhead = 7;
    public const int MinDaysOff = 7;
    public const int MaxMoments = 8;
    public const int MaxDaysAhead = 60;
    /// <summary>A longer window keeps every moment in it, up to this many.</summary>
    public const int MaxLongMoments = 40;

    public async Task<IReadOnlyList<CompanyMomentDto>> Handle(AroundTheCompanyQuery request, CancellationToken cancellationToken)
    {
        var daysAhead = Math.Clamp(request.DaysAhead, DaysAhead, MaxDaysAhead);
        var from = request.Today.AddDays(-DaysBack);
        var to = request.Today.AddDays(daysAhead);
        var fromAt = from.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var toAt = to.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);

        // Employments that overlap the window: a joiner's start, an anniversary's years, and who is still here.
        var employments = await dbContext.Employments.AsNoTracking()
            .Where(item => item.EmployeeId != request.ViewerId && item.EffectiveFrom < toAt && (item.EffectiveTo == null || item.EffectiveTo > fromAt))
            .Select(item => new { item.EmployeeId, item.EffectiveFrom, item.EffectiveTo })
            .ToListAsync(cancellationToken);
        bool EmployedOn(Guid id, DateOnly day)
        {
            var at = day.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
            return employments.Any(item => item.EmployeeId == id && item.EffectiveFrom <= at && (item.EffectiveTo == null || item.EffectiveTo > at));
        }

        var found = new List<(CompanyMomentKind Kind, DateOnly Date, Guid Id, int? Years, int? DaysOff)>();
        foreach (var employment in employments)
        {
            var start = DateOnly.FromDateTime(employment.EffectiveFrom);
            if (start >= from && start <= to)
            {
                found.Add((CompanyMomentKind.Joins, start, employment.EmployeeId, null, null));
                continue;
            }
            foreach (var year in new[] { from.Year, to.Year }.Distinct())
            {
                var day = new DateOnly(year, start.Month, Math.Min(start.Day, DateTime.DaysInMonth(year, start.Month)));
                if (day >= from && day <= to && year > start.Year && EmployedOn(employment.EmployeeId, day))
                    found.Add((CompanyMomentKind.Anniversary, day, employment.EmployeeId, year - start.Year, null));
            }
        }

        var leaves = await dbContext.WorkforceChanges.AsNoTracking()
            .Where(item => item.Kind == WorkforceChangeKind.Leave && !item.IsCancelled && item.EmployeeId != request.ViewerId
                && item.LastDay != null && item.LastDay >= from.AddDays(-7) && item.LastDay <= to)
            .Select(item => new { item.EmployeeId, item.EffectiveDate, LastDay = item.LastDay!.Value })
            .ToListAsync(cancellationToken);
        if (leaves.Count > 0)
        {
            var week = await Changes.LeaveReader.WorkWeekAsync(dbContext, cancellationToken);
            foreach (var leave in leaves)
            {
                var daysOff = leave.LastDay.DayNumber - leave.EffectiveDate.DayNumber + 1;
                if (daysOff < MinDaysOff || Changes.LeaveReader.Back(leave.LastDay, week) is not { } back) continue;
                if (back >= from && back <= to && EmployedOn(leave.EmployeeId, back))
                    found.Add((CompanyMomentKind.Back, back, leave.EmployeeId, null, daysOff));
            }
        }
        if (found.Count == 0) return [];

        var ids = found.Select(item => item.Id).Distinct().ToList();
        var people = await dbContext.Employees.AsNoTracking().Where(item => ids.Contains(item.Id)).ToDictionaryAsync(item => item.Id, cancellationToken);
        var jobs = await dbContext.WorkAssignments.AsNoTracking()
            .Where(item => ids.Contains(item.EmployeeId) && item.IsPrimary && item.EffectiveFrom < toAt && (item.EffectiveTo == null || item.EffectiveTo > fromAt))
            .Select(item => new { item.EmployeeId, item.EffectiveFrom, item.JobTitle })
            .ToListAsync(cancellationToken);
        string? JobOn(Guid id, DateOnly day)
        {
            var at = (day > request.Today ? day : request.Today).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
            var job = jobs.Where(item => item.EmployeeId == id).OrderByDescending(item => item.EffectiveFrom <= at).ThenByDescending(item => item.EffectiveFrom)
                .FirstOrDefault()?.JobTitle;
            return string.IsNullOrWhiteSpace(job) ? null : job;
        }

        return found.Where(item => people.ContainsKey(item.Id))
            .OrderBy(item => item.Date).ThenBy(item => people[item.Id].DisplayName, StringComparer.Ordinal)
            .Take(daysAhead > DaysAhead ? MaxLongMoments : MaxMoments)
            .Select(item =>
            {
                var person = people[item.Id];
                return new CompanyMomentDto(item.Kind, item.Date, person.Id, person.StableEmployeeKey, person.DisplayName, JobOn(item.Id, item.Date),
                    EmployeePhotos.UrlFor(person.StableEmployeeKey, person.PhotoKey), item.Years, item.DaysOff);
            })
            .ToList();
    }
}
