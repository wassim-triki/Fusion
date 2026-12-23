using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Domain.Enums;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Dtos;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Services;
using EY.HRPlatform.CoreHR.Features.Workforce.Services;
using EY.HRPlatform.CoreHR.Infrastructure.Persistence;
using EY.HRPlatform.SharedKernel.CQRS;
using EY.HRPlatform.SharedKernel.Results;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.CoreHR.Features.People;

/// <summary>Who wrote the company's welcome message: their name, and their face when they have a record here.</summary>
public sealed record WelcomeAuthorDto(string Name, string? EmployeeKey, string? PhotoUrl);

/// <summary>The one welcome message HR writes (B-516), shown on every joiner's welcome.</summary>
public sealed record WelcomeMessageDto(string Text, WelcomeAuthorDto Author, DateTimeOffset At);

/// <summary>Someone on the welcome: as any colleague sees them in the directory (name, job, photo, the key their page opens with).</summary>
/// <remarks>About is what they wrote about themselves (B-794), StartedOn when their employment began.</remarks>
public sealed record WelcomePersonDto(string EmployeeKey, string DisplayName, string? JobTitle, string? PhotoUrl, string? About = null, DateOnly? StartedOn = null);

/// <summary>
/// The joiner themselves: job, unit and the unit above it, place, when they started, and whether they have written
/// their About yet (the first week ticks it).
/// </summary>
public sealed record WelcomeSelfDto(
    string EmployeeKey, string DisplayName, string? JobTitle, string? Unit, string? ParentUnit, string? Place, DateOnly? StartedOn, string? PhotoUrl,
    bool HasAbout);

/// <summary>
/// The welcome on a joiner's Home (B-516): the company's message, the person, their manager and the manager above,
/// the people beside them, and the people who report to them. Up to thirteen faces per group, plus the count.
/// </summary>
public sealed record MyWelcomeDto(
    WelcomeMessageDto? Message,
    WelcomeSelfDto Me,
    WelcomePersonDto? Manager,
    string? ManagerUnit,
    WelcomePersonDto? ManagersManager,
    IReadOnlyList<WelcomePersonDto> Teammates,
    int TeammateCount,
    IReadOnlyList<WelcomePersonDto> Reports,
    int ReportCount);

/// <summary>Self-only: the controller passes the caller's own employee id from the token, never a request value.</summary>
public sealed record MyWelcomeQuery(Guid EmployeeId, DateTime AsOf) : IQuery<Result<MyWelcomeDto>>;

public sealed class MyWelcomeQueryHandler(CoreHRDbContext dbContext, IWorkforceCanonicalResolver resolver)
    : IQueryHandler<MyWelcomeQuery, Result<MyWelcomeDto>>
{
    private const int FacesShown = 13;

    public async Task<Result<MyWelcomeDto>> Handle(MyWelcomeQuery request, CancellationToken cancellationToken)
    {
        // Every read stays inside the tenant query filter: another company's ids are simply not found.
        var me = await dbContext.Employees.AsNoTracking().FirstOrDefaultAsync(item => item.Id == request.EmployeeId, cancellationToken);
        if (me is null) return Result.Failure<MyWelcomeDto>(new Error("Employee.NotFound", "Employee was not found."));

        var at = request.AsOf;
        var on = DateOnly.FromDateTime(at);
        var work = await resolver.GetPrimaryWorkAssignmentAsync(me.Id, at, cancellationToken);
        var unit = work is null ? null : await UnitAsync(work.OrgUnitId, on, cancellationToken);
        var parent = unit?.ParentOrgUnitId is { } parentId ? await UnitAsync(parentId, on, cancellationToken) : null;
        var employment = await resolver.GetCurrentEmploymentAsync(me.Id, at, cancellationToken);
        var self = new WelcomeSelfDto(me.StableEmployeeKey, me.DisplayName, Blank(work?.JobTitle), unit?.Name, parent?.Name,
            Blank(work?.WorkLocation), employment is null ? null : DateOnly.FromDateTime(employment.EffectiveFrom),
            EmployeePhotos.UrlFor(me.StableEmployeeKey, me.PhotoKey), !string.IsNullOrWhiteSpace(me.About));

        var overrides = await dbContext.TenantSettings.AsNoTracking().Select(item => item.SettingsOverrides).FirstOrDefaultAsync(cancellationToken);
        var settings = TenantSettingsMerger.Merge(overrides);
        var message = await MessageAsync(settings.Welcome, cancellationToken);
        var (reports, reportCount) = await LineAsync(me.Id, null, at, cancellationToken);

        var managerId = (await resolver.GetPrimaryManagerAsync(me.Id, at, cancellationToken))?.ManagerEmployeeId;
        var manager = managerId is null ? null
            : await dbContext.Employees.AsNoTracking().FirstOrDefaultAsync(item => item.Id == managerId, cancellationToken);
        if (manager is null)
            return Result.Success(new MyWelcomeDto(message, self, null, null, null, [], 0, reports, reportCount));

        var managerWork = await resolver.GetPrimaryWorkAssignmentAsync(manager.Id, at, cancellationToken);
        var managerUnit = managerWork is null ? null : (await UnitAsync(managerWork.OrgUnitId, on, cancellationToken))?.Name;
        // The line above the manager is org chart: a company that keeps the chart to managers and HR shows it only to managers.
        var showAbove = settings.OrgChart.Audience != OrgChartAudiences.ManagersAndHr || reportCount > 0;
        var aboveId = showAbove ? (await resolver.GetPrimaryManagerAsync(manager.Id, at, cancellationToken))?.ManagerEmployeeId : null;
        var above = aboveId is null ? null
            : await dbContext.Employees.AsNoTracking().FirstOrDefaultAsync(item => item.Id == aboveId, cancellationToken);
        var (teammates, teammateCount) = await LineAsync(manager.Id, me.Id, at, cancellationToken);

        return Result.Success(new MyWelcomeDto(message, self,
            await PersonAsync(manager, at, cancellationToken),
            managerUnit,
            above is null ? null : await PersonAsync(above, at, cancellationToken),
            teammates, teammateCount, reports, reportCount));
    }

    /// <summary>The company's message, with its author's face when the author has a record here.</summary>
    private async Task<WelcomeMessageDto?> MessageAsync(WelcomeMessageSettings? stored, CancellationToken cancellationToken)
    {
        if (stored is null) return null;
        var author = stored.AuthorEmployeeId is { } authorId
            ? await dbContext.Employees.AsNoTracking().FirstOrDefaultAsync(item => item.Id == authorId, cancellationToken)
            : null;
        return new WelcomeMessageDto(stored.Text,
            author is null
                ? new WelcomeAuthorDto(stored.AuthorName, null, null)
                : new WelcomeAuthorDto(author.DisplayName, author.StableEmployeeKey, EmployeePhotos.UrlFor(author.StableEmployeeKey, author.PhotoKey)),
            stored.At);
    }

    /// <summary>The people whose primary manager today is <paramref name="managerId"/> and who are employed today, without <paramref name="except"/>.</summary>
    private async Task<(IReadOnlyList<WelcomePersonDto> Shown, int Count)> LineAsync(Guid managerId, Guid? except, DateTime at, CancellationToken cancellationToken)
    {
        var ids = await dbContext.ManagerRelationships.AsNoTracking()
            .Where(item => item.Type == ReportingRelationshipType.PrimaryManager && item.ManagerEmployeeId == managerId
                && item.SubjectEmployeeId != except
                && item.EffectiveFrom <= at && (item.EffectiveTo == null || at < item.EffectiveTo))
            .Select(item => item.SubjectEmployeeId).Distinct().ToListAsync(cancellationToken);
        if (ids.Count == 0) return ([], 0);
        // Only people employed today: a line can outlive an ended employment.
        var employed = await dbContext.Employments.AsNoTracking()
            .Where(item => ids.Contains(item.EmployeeId) && item.EffectiveFrom <= at && (item.EffectiveTo == null || at < item.EffectiveTo))
            .Select(item => item.EmployeeId).Distinct().ToListAsync(cancellationToken);
        var people = await dbContext.Employees.AsNoTracking().Where(item => employed.Contains(item.Id)).ToListAsync(cancellationToken);
        var shown = new List<WelcomePersonDto>();
        foreach (var person in people.OrderBy(item => item.DisplayName).Take(FacesShown))
            shown.Add(await PersonAsync(person, at, cancellationToken));
        return (shown, people.Count);
    }

    private async Task<WelcomePersonDto> PersonAsync(Employee person, DateTime at, CancellationToken cancellationToken)
    {
        var work = await resolver.GetPrimaryWorkAssignmentAsync(person.Id, at, cancellationToken);
        var employment = await resolver.GetCurrentEmploymentAsync(person.Id, at, cancellationToken);
        return new WelcomePersonDto(person.StableEmployeeKey, person.DisplayName, Blank(work?.JobTitle),
            EmployeePhotos.UrlFor(person.StableEmployeeKey, person.PhotoKey), Blank(person.About),
            employment is null ? null : DateOnly.FromDateTime(employment.EffectiveFrom));
    }

    private Task<OrgUnitEffectiveState?> UnitAsync(Guid unitId, DateOnly on, CancellationToken cancellationToken)
        => dbContext.OrgUnitEffectiveStates.AsNoTracking()
            .Where(item => item.OrgUnitId == unitId && item.EffectiveFrom <= on && (item.EffectiveTo == null || on < item.EffectiveTo))
            .FirstOrDefaultAsync(cancellationToken);

    private static string? Blank(string? value) => string.IsNullOrWhiteSpace(value) ? null : value;
}
