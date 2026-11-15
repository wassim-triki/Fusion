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
public sealed record ReportRunDto(IReadOnlyList<ReportPeriodDto> Periods, IReadOnlyList<ReportSeriesDto> Series,
    IReadOnlyList<decimal?> Totals, IReadOnlyList<ReportFieldDto> Fields, IReadOnlyList<ReportPersonDto> People, string Unit, IReadOnlyList<ReportOptionDto> ChosenPeople);
public sealed record SavedReportDto(Guid Id, string Name, ReportDefinition Definition, bool CanEdit, IReadOnlyList<Guid> RoleIds);
public sealed record ReportSummaryDto(Guid Id, string Name, bool CanEdit);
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
