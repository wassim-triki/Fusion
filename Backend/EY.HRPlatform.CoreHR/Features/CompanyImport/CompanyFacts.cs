using EY.HRPlatform.CoreHR.Domain.Enums;
using EY.HRPlatform.CoreHR.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.CoreHR.Features.CompanyImport;

/// <summary>One finished import: when, by whom, and how many people and units it brought in.</summary>
public sealed record CompanyImportFactDto(DateTime BroughtInAt, string BroughtInBy, int People, int Units);

/// <summary>What Platform sees of a company's Core HR (B-559): its headcount today and every import, newest first.</summary>
public sealed record CompanyFactsDto(int Headcount, IReadOnlyList<CompanyImportFactDto> Imports);

public interface ICompanyFactsService
{
    Task<CompanyFactsDto> GetAsync(DateTime asOf, CancellationToken cancellationToken);
}

/// <summary>Counts only: no names, no records. The tenant is the signed caller's, through the query filters.</summary>
public sealed class CompanyFactsService(CoreHRDbContext dbContext) : ICompanyFactsService
{
    public async Task<CompanyFactsDto> GetAsync(DateTime asOf, CancellationToken cancellationToken)
    {
        var headcount = await dbContext.Employments.AsNoTracking()
            .Where(employment => employment.Status == EmploymentStatus.Active
                && employment.EffectiveFrom <= asOf
                && (employment.EffectiveTo == null || asOf < employment.EffectiveTo))
            .Select(employment => employment.EmployeeId)
            .Distinct()
            .CountAsync(cancellationToken);

        var sessions = await dbContext.CompanyImportSessions.AsNoTracking()
            .Where(session => session.Status == CompanyImportStatus.BroughtIn && session.BroughtInAt != null)
            .OrderByDescending(session => session.BroughtInAt)
            .Select(session => new { session.BroughtInAt, session.BringInByDisplayName, session.StartedByDisplayName, session.ResultJson })
            .ToListAsync(cancellationToken);

        var imports = sessions.Select(session =>
        {
            var result = CompanyImportJson.Read<CompanyImportResult>(session.ResultJson);
            return new CompanyImportFactDto(
                session.BroughtInAt!.Value,
                session.BringInByDisplayName ?? session.StartedByDisplayName,
                result?.People ?? 0,
                result?.Units ?? 0);
        }).ToList();

        return new CompanyFactsDto(headcount, imports);
    }
}
