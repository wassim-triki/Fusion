using System.Security.Claims;
using EY.HRPlatform.SharedKernel.Auth;

namespace EY.HRPlatform.CoreHR.Features.Reports;

public sealed record ReportDefinition(string Measure, string GroupBy, string Mode, DateOnly From, DateOnly To,
    string Interval, IReadOnlyList<ReportFilter> Filters, IReadOnlyList<string> Fields);
public sealed record ReportFilter(string Field, IReadOnlyList<string> Values, string? From = null, string? To = null);
public sealed record SaveReportRequest(string Name, ReportDefinition Definition);
public sealed record ShareReportRequest(IReadOnlyList<Guid> RoleIds);
public sealed record ReportFieldDto(string Key, string Label, string Kind = "choice");
public sealed record ReportPeriodDto(DateOnly From, DateOnly To);
public sealed record ReportSeriesDto(string Key, string Label, IReadOnlyList<decimal?> Values, decimal? Change);
public sealed record ReportPersonDto(string EmployeeKey, IReadOnlyDictionary<string, string?> Values);
/// <summary>A filter choice. For people, Value is the employee key, Label the name and Detail the job when the viewer may see it.</summary>
public sealed record ReportOptionDto(string Value, string Label, string? Detail = null);
/// <summary>A field's choices matching Search, in the definition's dates and the viewer's reach (B-255).</summary>
public sealed record ReportOptionsRequest(ReportDefinition Definition, string Field, string? Search);
public sealed record ReportOptionsDto(IReadOnlyList<ReportOptionDto> Options, int Total);
/// <summary>ChosenPeople names the people a name filter already picked, so their chips read as names.</summary>
/// <summary>
/// People are the focused period's (the last unless asked): who was here, or for flows who joined or left in it.
/// Bands: for time here, how many people in each of <see cref="ReportEngine.TenureBands"/> in the focused period.
/// Roles: the open roles, for that measure. Small: groups left out of averages for having under three people.
/// </summary>
public sealed record ReportRunDto(IReadOnlyList<ReportPeriodDto> Periods, IReadOnlyList<ReportSeriesDto> Series,
    IReadOnlyList<decimal?> Totals, IReadOnlyList<ReportFieldDto> Fields, IReadOnlyList<ReportPersonDto> People, string Unit, IReadOnlyList<ReportOptionDto> ChosenPeople,
    int Focus = 0, IReadOnlyList<int>? Bands = null, IReadOnlyList<ReportOpenRoleDto>? Roles = null, IReadOnlyList<string>? Small = null);
/// <summary>An open role: Job and Place only where the viewer may see them; From is the hoped-for first day.</summary>
public sealed record ReportOpenRoleDto(Guid Id, string? Job, string? Department, string? Place, string? ManagerKey, string? ManagerName, DateOnly? From);
public sealed record SavedReportDto(Guid Id, string Name, ReportDefinition Definition, bool CanEdit, IReadOnlyList<Guid> RoleIds);
/// <summary>Shared: the roles' names it's shared with (the owner's view only). Total: today's figure, when the viewer can run it.</summary>
public sealed record ReportSummaryDto(Guid Id, string Name, bool CanEdit, string Measure = "headcount", string GroupBy = "division",
    IReadOnlyList<string>? Shared = null, bool Mine = false, decimal? Total = null);
/// <summary>The Reports front page: the five questions, each answered from the same engine and reach as a report.</summary>
public sealed record ReportAnswersDto(ReportRunDto Headcount, ReportRunDto Flows, ReportRunDto Turnover, ReportRunDto? Tenure, ReportRunDto OpenRoles);
public sealed record ReportRoleDto(Guid Id, string Name, bool Held);

// Constructed only from authenticated claims. A saved definition never carries authority.
public sealed record ReportViewer(Guid UserId, Guid? EmployeeId, string? Scope, bool Build, bool Hr, bool JobHr = false)
{
    /// <summary>Reads only their team or their unit (B-212), never the whole company.</summary>
    public bool Partial => Scope is PermissionScopes.DirectReports or PermissionScopes.OrgUnit;
    public bool CanSee => Scope == PermissionScopes.Tenant || Partial && EmployeeId.HasValue;
    public static ReportViewer From(ClaimsPrincipal user) => new(user.GetUserId(), user.GetEmployeeId(),
        user.GetCorePermissionScope(CorePermissions.OverviewView), user.HasCorePermission(CorePermissions.ReportsBuild),
        user.HasCorePermission(CorePermissions.PersonalManage, PermissionScopes.Tenant),
        user.HasCorePermission(CorePermissions.EmployeeManage, PermissionScopes.Tenant));
}
