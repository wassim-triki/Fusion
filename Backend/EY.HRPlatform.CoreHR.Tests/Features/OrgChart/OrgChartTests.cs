using EY.HRPlatform.CoreHR.Tests.TestSupport;
using System.Security.Claims;
using System.Text.Json;
using EY.HRPlatform.CoreHR.Controllers;
using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Domain.Enums;
using EY.HRPlatform.CoreHR.Features.OrgChart;
using EY.HRPlatform.CoreHR.Features.Security;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Commands.UpdateTenantSettings;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Dtos;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Services;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Api;
using EY.HRPlatform.SharedKernel.Auth;
using EY.HRPlatform.SharedKernel.Results;
using MediatR;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;

namespace EY.HRPlatform.CoreHR.Tests.Features.OrgChart;

/// <summary>
/// B-094: the people org chart read model. Everyone with Tenant scope sees the whole tenant; DirectReports scope
/// sees its own chain and branch with the rest folded into counts; another date than today is HR only; the
/// tenant's field audiences apply; nothing crosses tenants.
/// </summary>
public sealed class OrgChartTests
{
    private static readonly Guid TenantA = Guid.NewGuid();
    private static readonly Guid TenantB = Guid.NewGuid();
    private static readonly DateOnly Today = DateOnly.FromDateTime(DateTime.UtcNow);
    private static readonly DateTime TodayAt = Today.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);

    private sealed record World(string Db, Dictionary<string, Guid> Ids, Dictionary<string, string> Keys, Guid Outsider);

    /// <summary>
    /// Tenant A: Sami (CEO, in the organization root) → Amira → Mariam → Aicha (hired 30 days ago);
    /// Amira → Omar → Leila (dotted line to Mariam); Sami → Nour → Mehdi. Everyone but Sami works in Product A,
    /// a team under the Product &amp; Engineering business unit, whose Fusion timeline starts 90 days ago. Coming up:
    /// Leila moves from Omar to Nour in 10 days, Skander joins Mariam in 20, Omar's last day is in 39.
    /// Tenant B holds one person.
    /// </summary>
    private static async Task<World> SeedAsync()
    {
        var db = Guid.NewGuid().ToString();
        await using var seed = TestDbContextFactory.CreateWithoutTenant(db);
        var since = Today.AddDays(-90);

        OrgUnit Unit(Guid tenant, string name, OrgUnit? parent)
        {
            var unit = OrgUnit.Create(tenant, $"U-{Guid.NewGuid():N}"[..10], name, "Department", parent?.Id);
            seed.OrgUnits.Add(unit);
            seed.OrgUnitEffectiveStates.Add(OrgUnitEffectiveState.Create(tenant, unit.Id, OrganizationalUnitTypeCatalog.DepartmentId,
                parent?.Id, name, OrgUnitLifecycleState.Active, since));
            return unit;
        }

        var root = Unit(TenantA, "Carthage", null);
        var bu = Unit(TenantA, "Product & Engineering", root);
        var team = Unit(TenantA, "Product A", bu);
        var rootB = Unit(TenantB, "Borealis", null);

        var ids = new Dictionary<string, Guid>();
        var keys = new Dictionary<string, string>();
        var assignments = new Dictionary<Guid, Guid>();
        var employments = new Dictionary<Guid, Employment>();
        Guid Person(Guid tenant, string first, string last, string title, OrgUnit unit, DateTime start)
        {
            var employee = Employee.Create(tenant, first, last, $"{first.ToLowerInvariant()}@example.com", employeeNumber: $"E-{Guid.NewGuid():N}");
            var employment = Employment.Start(tenant, employee.Id, start, null, WorkforceSourceType.Manual);
            var assignment = WorkAssignment.Create(tenant, employment.Id, employee.Id, unit.Id, TestCatalog.Job(tenant, title), TestCatalog.Place(tenant, "Tunis"), true, start, null, WorkforceSourceType.Manual);
            seed.Employees.Add(employee);
            seed.Employments.Add(employment);
            seed.WorkAssignments.Add(assignment);
            assignments[employee.Id] = assignment.Id;
            employments[employee.Id] = employment;
            ids[first] = employee.Id;
            keys[first] = employee.StableEmployeeKey;
            return employee.Id;
        }

        ManagerRelationship Reports(string subject, string manager, ReportingRelationshipType type = ReportingRelationshipType.PrimaryManager, int fromDay = -30)
        {
            var relationship = ManagerRelationship.Create(TenantA, ids[subject], ids[manager],
                assignments[ids[subject]], assignments[ids[manager]], type, TodayAt.AddDays(fromDay), WorkforceSourceType.Manual);
            seed.ManagerRelationships.Add(relationship);
            return relationship;
        }

        var long_ago = TodayAt.AddYears(-3);
        Person(TenantA, "Sami", "Ben Youssef", "Chief Executive Officer", root, long_ago);
        foreach (var (first, last, title) in new[]
                 {
                     ("Amira", "Khelifi", "CTO"), ("Mariam", "Gharbi", "VP, Product"), ("Omar", "Mansour", "VP, Engineering"),
                     ("Leila", "Baccouche", "Project Manager"), ("Nour", "Ben Ali", "CPO"), ("Mehdi", "Kacem", "VP, People"),
                 })
            Person(TenantA, first, last, title, team, long_ago);
        Person(TenantA, "Aicha", "Bouazizi", "QA Engineer", team, TodayAt.AddDays(-30));
        var outsider = Person(TenantB, "Zed", "Outsider", "Advisor", rootB, long_ago);

        Reports("Amira", "Sami");
        Reports("Nour", "Sami");
        Reports("Mariam", "Amira");
        Reports("Omar", "Amira");
        Reports("Aicha", "Mariam");
        Reports("Leila", "Omar").End(TodayAt.AddDays(10));
        Reports("Leila", "Nour", fromDay: 10);
        Reports("Leila", "Mariam", ReportingRelationshipType.SecondaryManager);
        Reports("Mehdi", "Nour");
        Person(TenantA, "Skander", "Mejri", "Product Designer", team, TodayAt.AddDays(20));
        Reports("Skander", "Mariam", fromDay: 20);
        employments[ids["Omar"]].End(TodayAt.AddDays(40));
        await seed.SaveChangesAsync();
        return new World(db, ids, keys, outsider);
    }

    private static async Task<OrgChartDto> ReadAsync(
        World world, string scope, Guid? viewer, bool hr = false, DateOnly? asOf = null, Guid? tenant = null, TenantSettingsDto? settings = null)
    {
        var context = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenant ?? TenantA), world.Db);
        var tenantSettings = new Mock<ITenantSettingsReadService>();
        tenantSettings.Setup(s => s.GetCurrentAsync(It.IsAny<CancellationToken>())).ReturnsAsync(settings ?? new TenantSettingsDto());
        var result = await new OrgChartQueryHandler(context, tenantSettings.Object)
            .Handle(new OrgChartQuery(asOf ?? Today, scope, viewer, hr), default);
        Assert.True(result.IsSuccess);
        return result.Value;
    }

    private static OrgChartPersonDto Get(OrgChartDto chart, World world, string first)
        => Assert.Single(chart.People, p => p.EmployeeKey == world.Keys[first]);

    [Fact]
    public async Task Tenant_scope_sees_everyone_in_the_tenant_with_counts_divisions_and_dotted_lines()
    {
        var world = await SeedAsync();
        var chart = await ReadAsync(world, OrgChartScopes.Tenant, world.Ids["Aicha"]);

        Assert.Equal(8, chart.People.Count);
        Assert.Empty(chart.Folded);
        Assert.Equal(world.Keys["Aicha"], chart.ViewerKey);

        var sami = Get(chart, world, "Sami");
        Assert.Equal((2, 7, null), (sami.DirectCount, sami.TotalCount, sami.ManagerKey));
        Assert.Null(sami.Unit!.DivisionId); // the organization root has no division

        var aicha = Get(chart, world, "Aicha");
        Assert.Equal(("AB", "QA Engineer", "Tunis", "aicha@example.com"), (aicha.Initials, aicha.JobTitle, aicha.WorkLocation, aicha.WorkEmail));
        Assert.Equal(("Product A", "Product & Engineering"), (aicha.Unit!.Name, aicha.Unit.DivisionName));
        Assert.Equal(world.Keys["Mariam"], aicha.ManagerKey);
        Assert.True(aicha.IsNew);
        Assert.False(Get(chart, world, "Mariam").IsNew);

        Assert.Equal([world.Keys["Mariam"]], Get(chart, world, "Leila").DottedLineManagerKeys);
    }

    [Fact]
    public async Task Direct_reports_scope_sees_its_chain_and_branch_and_only_counts_the_rest()
    {
        var world = await SeedAsync();
        var chart = await ReadAsync(world, OrgChartScopes.DirectReports, world.Ids["Mariam"]);

        Assert.Equal(["Aicha", "Amira", "Mariam", "Sami"], chart.People.Select(p => p.DisplayName.Split(' ')[0]).Order());
        // Omar's branch (2) folds under Amira, Nour's (2) under Sami; nobody's name or key leaks.
        Assert.Equal(
            [(world.Keys["Amira"], 2), (world.Keys["Sami"], 2)],
            chart.Folded.Select(f => (f.ParentKey, f.Count)).OrderBy(f => f.ParentKey == world.Keys["Sami"]));
        // Counts stay whole-tenant; the dotted line to a hidden person is not drawn.
        Assert.Equal((2, 4), (Get(chart, world, "Amira").DirectCount, Get(chart, world, "Amira").TotalCount));
        Assert.DoesNotContain(chart.People, p => p.EmployeeKey == world.Keys["Leila"]);
    }

    [Fact]
    public async Task Direct_reports_scope_without_an_employee_record_sees_nobody()
    {
        var world = await SeedAsync();
        var chart = await ReadAsync(world, OrgChartScopes.DirectReports, viewer: null);
        Assert.Empty(chart.People);
        Assert.Empty(chart.Folded);
    }

    [Fact]
    public async Task Nothing_crosses_tenants()
    {
        var world = await SeedAsync();
        var inB = await ReadAsync(world, OrgChartScopes.Tenant, world.Outsider, tenant: TenantB);
        Assert.Equal(["Zed Outsider"], inB.People.Select(p => p.DisplayName));

        // Tenant B's employee presented in tenant A is nobody there.
        var foreign = await ReadAsync(world, OrgChartScopes.DirectReports, world.Outsider);
        Assert.Empty(foreign.People);
        Assert.Null(foreign.ViewerKey);
        Assert.DoesNotContain((await ReadAsync(world, OrgChartScopes.Tenant, world.Ids["Aicha"])).People, p => p.DisplayName == "Zed Outsider");
    }

    [Fact]
    public async Task Only_HR_gets_the_full_start_date()
    {
        var world = await SeedAsync();
        Assert.All((await ReadAsync(world, OrgChartScopes.Tenant, world.Ids["Aicha"])).People, p => Assert.Null(p.StartDate));
        Assert.Equal(Today.AddDays(-30), Get(await ReadAsync(world, OrgChartScopes.Tenant, world.Ids["Nour"], hr: true), world, "Aicha").StartDate);
    }

    // ── Changes over a window ───────────────────────────────────────────────

    private static async Task<IReadOnlyList<OrgChartChangeDto>> ChangesAsync(World world, DateOnly from, DateOnly to, Guid? tenant = null)
    {
        var context = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenant ?? TenantA), world.Db);
        var tenantSettings = new Mock<ITenantSettingsReadService>();
        tenantSettings.Setup(s => s.GetCurrentAsync(It.IsAny<CancellationToken>())).ReturnsAsync(new TenantSettingsDto());
        var result = await new OrgChartChangesQueryHandler(context, tenantSettings.Object).Handle(new OrgChartChangesQuery(from, to), default);
        Assert.True(result.IsSuccess);
        return result.Value;
    }

    [Fact]
    public async Task Changes_list_joins_moves_and_leavers_in_the_window()
    {
        var world = await SeedAsync();
        var changes = await ChangesAsync(world, Today.AddDays(1), Today.AddDays(60));

        Assert.Equal(
            [
                (OrgChartChangeKinds.Move, Today.AddDays(10), world.Keys["Leila"], (string?)world.Keys["Nour"]),
                (OrgChartChangeKinds.Join, Today.AddDays(20), world.Keys["Skander"], world.Keys["Mariam"]),
                (OrgChartChangeKinds.Leave, Today.AddDays(39), world.Keys["Omar"], null),
            ],
            changes.Select(c => (c.Kind, c.Date, c.EmployeeKey, c.ManagerKey)));
        var joiner = changes[1].Person!;
        Assert.Equal(("Skander Mejri", "Product Designer", "Product A"), (joiner.DisplayName, joiner.JobTitle, joiner.Unit!.Name));
        Assert.Null(changes[0].Person);

        // Both ends count; a first manager on the first day belongs to the join.
        var past = await ChangesAsync(world, Today.AddDays(-30), Today.AddDays(-30));
        Assert.Equal([(OrgChartChangeKinds.Join, world.Keys["Aicha"])], past.Select(c => (c.Kind, c.EmployeeKey)));
        Assert.Empty(await ChangesAsync(world, Today.AddDays(40), Today.AddDays(60)));
        Assert.Empty(await ChangesAsync(world, Today.AddDays(1), Today.AddDays(60), tenant: TenantB));
    }

    [Fact]
    public async Task A_field_hidden_from_employees_is_hidden_from_them_and_shown_to_HR()
    {
        var world = await SeedAsync();
        var fields = TenantSettingsDto.DefaultEmployeeFieldConfig;
        fields["jobTitle"] = new FieldConfig(Visible: true, Required: false, VisibleToEmployee: false, VisibleToManager: true);
        fields["hireDate"] = new FieldConfig(Visible: true, Required: true, VisibleToEmployee: false, VisibleToManager: false);
        var settings = new TenantSettingsDto { EmployeeFieldConfig = fields };

        var asEmployee = await ReadAsync(world, OrgChartScopes.Tenant, world.Ids["Aicha"], settings: settings);
        Assert.All(asEmployee.People, p => Assert.Equal((null, null, false), (p.JobTitle, p.StartYear, p.IsNew)));

        // A manager reads their own branch as a manager: titles yes, hire dates no.
        var asManager = await ReadAsync(world, OrgChartScopes.DirectReports, world.Ids["Mariam"], settings: settings);
        Assert.Equal(("QA Engineer", (int?)null), (Get(asManager, world, "Aicha").JobTitle, Get(asManager, world, "Aicha").StartYear));
        Assert.Null(Get(asManager, world, "Amira").JobTitle);

        var asHr = await ReadAsync(world, OrgChartScopes.Tenant, world.Ids["Nour"], hr: true, settings: settings);
        Assert.Equal(("QA Engineer", Today.AddDays(-30).Year, true), (Get(asHr, world, "Aicha").JobTitle, Get(asHr, world, "Aicha").StartYear, Get(asHr, world, "Aicha").IsNew));
    }

    // ── Windows (B-132) ─────────────────────────────────────────────────────

    private static async Task<Result<OrgChartDto>> WindowAsync(World world, string scope, Guid? viewer, string? root, int depth = OrgChartQuery.DefaultDepth,
        bool hr = false, Guid? tenant = null)
    {
        var context = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenant ?? TenantA), world.Db);
        var tenantSettings = new Mock<ITenantSettingsReadService>();
        tenantSettings.Setup(s => s.GetCurrentAsync(It.IsAny<CancellationToken>())).ReturnsAsync(new TenantSettingsDto());
        return await new OrgChartQueryHandler(context, tenantSettings.Object).Handle(new OrgChartQuery(Today, scope, viewer, hr, root, depth), default);
    }

    [Fact]
    public async Task A_root_outside_what_the_viewer_may_see_is_not_found()
    {
        var world = await SeedAsync();
        Assert.Equal(OrgChartErrors.RootNotFoundCode, (await WindowAsync(world, OrgChartScopes.Tenant, null, "no-such-key")).Error.Code);
        // Another tenant's person, and a branch outside a DirectReports viewer's slice.
        var zed = (await ReadAsync(world, OrgChartScopes.Tenant, world.Outsider, tenant: TenantB)).People.Single().EmployeeKey;
        Assert.True((await WindowAsync(world, OrgChartScopes.Tenant, null, zed)).IsFailure);
        Assert.True((await WindowAsync(world, OrgChartScopes.DirectReports, world.Ids["Mariam"], world.Keys["Nour"])).IsFailure);
    }

    // ── Search (B-132) ──────────────────────────────────────────────────────

    private static async Task<IReadOnlyList<string>> SearchAsync(World world, string text, string scope = OrgChartScopes.Tenant, Guid? viewer = null,
        Guid? tenant = null, TenantSettingsDto? settings = null)
    {
        var context = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenant ?? TenantA), world.Db);
        var tenantSettings = new Mock<ITenantSettingsReadService>();
        tenantSettings.Setup(s => s.GetCurrentAsync(It.IsAny<CancellationToken>())).ReturnsAsync(settings ?? new TenantSettingsDto());
        var result = await new OrgChartSearchQueryHandler(context, tenantSettings.Object)
            .Handle(new OrgChartSearchQuery(Today, scope, viewer, false, text), default);
        return result.Value.Select(p => p.DisplayName).ToList();
    }

    [Fact]
    public async Task Search_finds_people_by_name_title_or_unit_among_those_the_viewer_may_see()
    {
        var world = await SeedAsync();
        Assert.Equal(["Mariam Gharbi", "Mehdi Kacem", "Amira Khelifi", "Leila Baccouche", "Omar Mansour", "Sami Ben Youssef"], await SearchAsync(world, "m"));
        Assert.Equal(["Mariam Gharbi", "Mehdi Kacem", "Omar Mansour"], await SearchAsync(world, " vp, "));
        Assert.Equal(8, (await SearchAsync(world, "a")).Count);
        Assert.Empty(await SearchAsync(world, "  "));

        // A title hidden from employees finds nobody; nor does someone outside the viewer's slice or tenant.
        var fields = TenantSettingsDto.DefaultEmployeeFieldConfig;
        fields["jobTitle"] = new FieldConfig(Visible: true, Required: false, VisibleToEmployee: false, VisibleToManager: true);
        Assert.Empty(await SearchAsync(world, "VP", viewer: world.Ids["Aicha"], settings: new TenantSettingsDto { EmployeeFieldConfig = fields }));
        Assert.Empty(await SearchAsync(world, "Nour", OrgChartScopes.DirectReports, world.Ids["Mariam"]));
        Assert.Equal(["Aicha Bouazizi"], await SearchAsync(world, "Aicha", OrgChartScopes.DirectReports, world.Ids["Mariam"]));
        Assert.Empty(await SearchAsync(world, "Zed"));
        Assert.Equal(["Zed Outsider"], await SearchAsync(world, "Zed", tenant: TenantB));
    }

    // ── History over a window (B-419) ───────────────────────────────────────

    private static async Task<OrgChartHistoryDto> HistoryAsync(World world, DateOnly from, DateOnly to, Guid? tenant = null)
    {
        var context = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenant ?? TenantA), world.Db);
        var tenantSettings = new Mock<ITenantSettingsReadService>();
        tenantSettings.Setup(s => s.GetCurrentAsync(It.IsAny<CancellationToken>())).ReturnsAsync(new TenantSettingsDto());
        var result = await new OrgChartHistoryQueryHandler(context, tenantSettings.Object).Handle(new OrgChartHistoryQuery(from, to), default);
        Assert.True(result.IsSuccess);
        return result.Value;
    }

    /// <summary>A person's card on a day, read from their stretches as the page reads it.</summary>
    private static OrgChartStretchDto? On(OrgChartHistoryPersonDto person, DateOnly day)
        => person.Stretches.SingleOrDefault(s => s.From <= day && (s.Until is null || day < s.Until));

    [Fact]
    public async Task The_history_holds_the_chart_of_every_day_in_its_window()
    {
        var world = await SeedAsync();
        var history = await HistoryAsync(world, Today.AddDays(-400), Today.AddDays(60));
        // The structure's days open on the window's first and stay inside it, in order (B-420).
        Assert.Equal(history.From, history.UnitDays[0]);
        Assert.Equal(history.UnitDays.Order().Distinct(), history.UnitDays);
        Assert.All(history.UnitDays, day => Assert.InRange(day, history.From, history.To));

        foreach (var offset in new[] { -400, -365, -91, -90, -60, -31, -30, -1, 0, 9, 10, 19, 20, 39, 40, 60 })
        {
            var day = Today.AddDays(offset);
            var chart = await ReadAsync(world, OrgChartScopes.Tenant, null, hr: true, asOf: day);
            var expected = chart.People
                .Select(p => (p.EmployeeKey, p.JobTitle, p.Unit, p.WorkLocation, p.StartDate, p.ManagerKey, string.Join(",", p.DottedLineManagerKeys.Order(StringComparer.Ordinal))))
                .OrderBy(p => p.EmployeeKey, StringComparer.Ordinal);
            var rebuilt = history.People
                .Select(p => (p.EmployeeKey, Card: On(p, day)))
                .Where(p => p.Card is not null)
                .Select(p => (p.EmployeeKey, p.Card!.JobTitle, p.Card.Unit, p.Card.WorkLocation, p.Card.StartDate, p.Card.ManagerKey, string.Join(",", p.Card.DottedLineManagerKeys)))
                .OrderBy(p => p.EmployeeKey, StringComparer.Ordinal);
            Assert.Equal(expected, rebuilt);
        }
    }

    [Fact]
    public async Task The_history_stays_in_its_tenant()
    {
        var world = await SeedAsync();
        var inB = await HistoryAsync(world, Today.AddDays(-400), Today.AddDays(60), TenantB);
        Assert.Equal(["Zed Outsider"], inB.People.Select(p => p.DisplayName));
        Assert.DoesNotContain((await HistoryAsync(world, Today.AddDays(-400), Today.AddDays(60))).People, p => p.DisplayName == "Zed Outsider");
    }

    // ── Controller: who may ask for what ────────────────────────────────────

    private static ClaimsPrincipal Caller(Guid? employeeId, params (string Key, string Scope)[] grants)
    {
        var claims = new List<Claim> { new(CustomClaimTypes.TenantId, TenantA.ToString()) };
        if (employeeId is { } employee) claims.Add(new(CustomClaimTypes.EmployeeId, employee.ToString()));
        claims.AddRange(grants.Select(grant => new Claim(CustomClaimTypes.CorePermission, CorePermissionClaimValue.Encode(grant.Key, grant.Scope))));
        return new ClaimsPrincipal(new ClaimsIdentity(claims, "Test"));
    }

    private static (OrgChartController Controller, Mock<ISender> Sender) Controller(
        ClaimsPrincipal caller, ITenantSettingsReadService? settings = null)
    {
        var sender = new Mock<ISender>();
        sender.Setup(s => s.Send(It.IsAny<OrgChartQuery>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((OrgChartQuery q, CancellationToken _) => Result.Success(new OrgChartDto(q.AsOf, q.Scope, null, [], [], [], null, "Unit")));
        sender.Setup(s => s.Send(It.IsAny<OrgChartChangesQuery>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(Result.Success<IReadOnlyList<OrgChartChangeDto>>([]));
        sender.Setup(s => s.Send(It.IsAny<OrgChartSearchQuery>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(Result.Success<IReadOnlyList<OrgChartPersonDto>>([]));
        sender.Setup(s => s.Send(It.IsAny<OrgChartHistoryQuery>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((OrgChartHistoryQuery q, CancellationToken _) => Result.Success(new OrgChartHistoryDto(q.From, q.To, [], [], [q.From])));
        return (new OrgChartController(sender.Object, new CoreAccessPolicyService(), settings ?? Audience(OrgChartAudiences.Everyone))
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = caller } },
        }, sender);
    }

    private static readonly (string, string) Everyone = (CorePermissions.OrgChartView, PermissionScopes.Tenant);
    private static readonly (string, string) Branch = (CorePermissions.OrgChartView, PermissionScopes.DirectReports);
    private static readonly (string, string) Hr = (CorePermissions.EmployeeView, PermissionScopes.Tenant);
    private static readonly (string, string) OwnRecord = (CorePermissions.EmployeeView, PermissionScopes.Self);
    private static readonly (string, string)[] ManagerGrants =
        [Everyone, (CorePermissions.EmployeeView, PermissionScopes.DirectReports), (CorePermissions.TeamView, PermissionScopes.DirectReports)];

    private static ITenantSettingsReadService Audience(string audience)
    {
        var settings = new Mock<ITenantSettingsReadService>();
        settings.Setup(s => s.GetCurrentAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(new TenantSettingsDto { OrgChart = new OrgChartSettings(audience) });
        return settings.Object;
    }

    /// <summary>The scope the chart and search are read with, or null when both are forbidden and nothing is read.</summary>
    private static async Task<string?> ScopeAsync(ITenantSettingsReadService settings, params (string, string)[] grants)
    {
        var (controller, sender) = Controller(Caller(Guid.NewGuid(), grants), settings);
        var chart = await controller.Get(null, null, null, default);
        var search = await controller.Search("a", null, default);
        if (chart is ForbidResult)
        {
            Assert.IsType<ForbidResult>(search);
            sender.VerifyNoOtherCalls();
            return null;
        }
        Assert.IsType<OkObjectResult>(search);
        return Assert.IsType<ApiResponse<OrgChartDto>>(Assert.IsType<OkObjectResult>(chart).Value).Data!.Scope;
    }

    [Theory]
    [InlineData(OrgChartAudiences.Everyone, OrgChartScopes.Tenant, OrgChartScopes.Tenant, OrgChartScopes.Tenant)]
    public async Task The_tenants_audience_decides_who_sees_the_chart_and_how_much(
        string audience, string hrScope, string managerScope, string? employeeScope)
    {
        var settings = Audience(audience);
        Assert.Equal(hrScope, await ScopeAsync(settings, Everyone, Hr));
        Assert.Equal(managerScope, await ScopeAsync(settings, ManagerGrants));
        Assert.Equal(employeeScope, await ScopeAsync(settings, Everyone, OwnRecord));
    }

    [Fact]
    public async Task Managers_and_HR_only_never_widens_a_grant_or_a_date()
    {
        var settings = Audience(OrgChartAudiences.ManagersAndHr);
        Assert.Null(await ScopeAsync(settings, (CorePermissions.TeamView, PermissionScopes.DirectReports)));
        Assert.Null(await ScopeAsync(settings, Hr));
        var (hrOnly, hrOnlySender) = Controller(Caller(Guid.NewGuid(), Hr), settings);
        Assert.IsType<ForbidResult>(await hrOnly.Get(Today.AddDays(5), null, null, default));
        hrOnlySender.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task A_manager_moves_time_over_their_own_branch_only()
    {
        // D-132: another date reads the manager's chain and branch, whatever the tenant shows them today.
        foreach (var audience in new[] { OrgChartAudiences.Everyone, OrgChartAudiences.ManagersAndHr })
        {
            var me = Guid.NewGuid();
            var (manager, sender) = Controller(Caller(me, ManagerGrants), Audience(audience));
            var ok = Assert.IsType<OkObjectResult>(await manager.Get(Today.AddDays(-120), null, null, default));
            Assert.Equal(OrgChartScopes.DirectReports, Assert.IsType<ApiResponse<OrgChartDto>>(ok.Value).Data!.Scope);
            Assert.IsType<OkObjectResult>(await manager.Search("a", Today.AddDays(30), default));
            sender.Verify(s => s.Send(
                It.Is<OrgChartQuery>(q => q.Scope == OrgChartScopes.DirectReports && q.ViewerEmployeeId == me && !q.HrAudience && q.AsOf == Today.AddDays(-120)),
                It.IsAny<CancellationToken>()), Times.Once);
            sender.Verify(s => s.Send(It.Is<OrgChartSearchQuery>(q => q.Scope == OrgChartScopes.DirectReports), It.IsAny<CancellationToken>()), Times.Once);
            // The history and the changes stay HR's.
            Assert.IsType<ForbidResult>(await manager.GetHistory(Today.AddYears(-1), Today, default));
            Assert.IsType<ForbidResult>(await manager.GetChanges(Today, Today.AddDays(30), default));
        }

        // Without a team, or without an employee record, another date stays closed.
        var (noTeam, noTeamSender) = Controller(Caller(Guid.NewGuid(), Everyone, OwnRecord));
        Assert.IsType<ForbidResult>(await noTeam.Get(Today.AddDays(-120), null, null, default));
        var (nobody, nobodySender) = Controller(Caller(null, ManagerGrants));
        Assert.IsType<ForbidResult>(await nobody.Get(Today.AddDays(-120), null, null, default));
        noTeamSender.VerifyNoOtherCalls();
        nobodySender.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task One_tenants_audience_never_applies_to_another()
    {
        var database = Guid.NewGuid().ToString();
        await using (var seed = TestDbContextFactory.Create(TestTenantContext.WithTenant(TenantA), database))
        {
            await new UpdateTenantSettingsCommandHandler(seed, TestTenantContext.WithTenant(TenantA)).Handle(new UpdateTenantSettingsCommand(
                null, null, null, OrgChart: new OrgChartSettingsInput(OrgChartAudiences.ManagersAndHr)), default);
        }

        await using var inA = TestDbContextFactory.Create(TestTenantContext.WithTenant(TenantA), database);
        Assert.Null(await ScopeAsync(new TenantSettingsReadService(inA), Everyone, OwnRecord));
        await using var inB = TestDbContextFactory.Create(TestTenantContext.WithTenant(TenantB), database);
        Assert.Equal(OrgChartScopes.Tenant, await ScopeAsync(new TenantSettingsReadService(inB), Everyone, OwnRecord));
    }

    [Fact]
    public async Task Without_the_permission_the_chart_is_forbidden()
    {
        var (controller, sender) = Controller(Caller(Guid.NewGuid(), (CorePermissions.EmployeeView, PermissionScopes.Self)));
        Assert.IsType<ForbidResult>(await controller.Get(null, null, null, default));
        sender.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task Another_date_than_today_is_for_HR_only()
    {
        var (employee, employeeSender) = Controller(Caller(Guid.NewGuid(), Everyone));
        Assert.IsType<ForbidResult>(await employee.Get(Today.AddDays(30), null, null, default));
        Assert.IsType<OkObjectResult>(await employee.Get(Today, null, null, default));
        employeeSender.Verify(s => s.Send(It.IsAny<OrgChartQuery>(), It.IsAny<CancellationToken>()), Times.Once);

        var (hr, hrSender) = Controller(Caller(Guid.NewGuid(), Everyone, Hr));
        var ok = Assert.IsType<OkObjectResult>(await hr.Get(Today.AddDays(-90), null, null, default));
        Assert.Equal(Today.AddDays(-90), Assert.IsType<ApiResponse<OrgChartDto>>(ok.Value).Data!.AsOf);
        hrSender.Verify(s => s.Send(It.Is<OrgChartQuery>(q => q.HrAudience), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task The_scope_and_viewer_come_from_the_token()
    {
        var me = Guid.NewGuid();
        var (controller, sender) = Controller(Caller(me, Branch));
        await controller.Get(null, null, null, default);
        sender.Verify(s => s.Send(
            It.Is<OrgChartQuery>(q => q.Scope == OrgChartScopes.DirectReports && q.ViewerEmployeeId == me && !q.HrAudience && q.AsOf == Today),
            It.IsAny<CancellationToken>()), Times.Once);

        var (wide, wideSender) = Controller(Caller(me, Branch, Everyone));
        await wide.Get(null, null, null, default);
        wideSender.Verify(s => s.Send(It.Is<OrgChartQuery>(q => q.Scope == OrgChartScopes.Tenant), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Changes_are_for_HR_only_over_a_bounded_window()
    {
        var (employee, employeeSender) = Controller(Caller(Guid.NewGuid(), Everyone));
        Assert.IsType<ForbidResult>(await employee.GetChanges(Today, Today.AddDays(30), default));
        employeeSender.VerifyNoOtherCalls();
        var (manager, _) = Controller(Caller(Guid.NewGuid(), Branch, (CorePermissions.EmployeeView, PermissionScopes.DirectReports)));
        Assert.IsType<ForbidResult>(await manager.GetChanges(Today, Today.AddDays(30), default));
        var (hrWithoutChart, _) = Controller(Caller(Guid.NewGuid(), Hr));
        Assert.IsType<ForbidResult>(await hrWithoutChart.GetChanges(Today, Today.AddDays(30), default));

        var (hr, hrSender) = Controller(Caller(Guid.NewGuid(), Everyone, Hr));
        Assert.IsType<BadRequestObjectResult>(await hr.GetChanges(Today, Today.AddDays(-1), default));
        Assert.IsType<BadRequestObjectResult>(await hr.GetChanges(Today, Today.AddDays(732), default));
        Assert.IsType<BadRequestObjectResult>(await hr.GetChanges(null, Today, default));
        Assert.IsType<OkObjectResult>(await hr.GetChanges(Today, Today.AddDays(731), default));
        hrSender.Verify(s => s.Send(It.Is<OrgChartChangesQuery>(q => q.From == Today && q.To == Today.AddDays(731)), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task The_history_is_for_HR_who_see_the_whole_chart_over_a_bounded_window()
    {
        var (employee, employeeSender) = Controller(Caller(Guid.NewGuid(), Everyone));
        Assert.IsType<ForbidResult>(await employee.GetHistory(Today.AddYears(-1), Today, default));
        employeeSender.VerifyNoOtherCalls();
        var (manager, managerSender) = Controller(Caller(Guid.NewGuid(), ManagerGrants));
        Assert.IsType<ForbidResult>(await manager.GetHistory(Today.AddYears(-1), Today, default));
        managerSender.VerifyNoOtherCalls();
        var (hrOnABranch, _) = Controller(Caller(Guid.NewGuid(), Branch, Hr));
        Assert.IsType<ForbidResult>(await hrOnABranch.GetHistory(Today.AddYears(-1), Today, default));
        var (hrWithoutChart, _) = Controller(Caller(Guid.NewGuid(), Hr));
        Assert.IsType<ForbidResult>(await hrWithoutChart.GetHistory(Today.AddYears(-1), Today, default));

        var (hr, hrSender) = Controller(Caller(Guid.NewGuid(), Everyone, Hr));
        Assert.IsType<BadRequestObjectResult>(await hr.GetHistory(Today, Today.AddDays(-1), default));
        Assert.IsType<BadRequestObjectResult>(await hr.GetHistory(null, Today, default));
        Assert.IsType<BadRequestObjectResult>(await hr.GetHistory(Today, Today.AddYears(101), default));
        Assert.IsType<BadRequestObjectResult>(await hr.GetHistory(DateOnly.MaxValue.AddDays(-1), DateOnly.MaxValue, default));
        Assert.IsType<OkObjectResult>(await hr.GetHistory(Today.AddYears(-10), Today.AddDays(730), default));
        hrSender.Verify(s => s.Send(It.Is<OrgChartHistoryQuery>(q => q.From == Today.AddYears(-10) && q.To == Today.AddDays(730)), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Search_follows_the_chart_rules()
    {
        var (outsider, outsiderSender) = Controller(Caller(Guid.NewGuid(), (CorePermissions.EmployeeView, PermissionScopes.Self)));
        Assert.IsType<ForbidResult>(await outsider.Search("a", null, default));
        outsiderSender.VerifyNoOtherCalls();

        var me = Guid.NewGuid();
        var (manager, managerSender) = Controller(Caller(me, Branch));
        Assert.IsType<ForbidResult>(await manager.Search("a", Today.AddDays(5), default));
        Assert.IsType<OkObjectResult>(await manager.Search("a", null, default));
        managerSender.Verify(s => s.Send(
            It.Is<OrgChartSearchQuery>(q => q.Scope == OrgChartScopes.DirectReports && q.ViewerEmployeeId == me && q.Text == "a" && q.AsOf == Today),
            It.IsAny<CancellationToken>()), Times.Once);
    }
}
