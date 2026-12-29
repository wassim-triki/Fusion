using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Notifications;
using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Features.Goals;
using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Results;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>
/// Chunk B — organizational objective alignment and publication.
/// <para>
/// Authority to establish/publish a team objective is resolved against the Cycle-start organization:
/// governed Performance administrators may act for any active team, while a holder of
/// `objective.org.manage @Tenant` may act only for their own team. Accountable owners remain able to
/// maintain Draft definitions and record Published progress. Exercises the handlers over the shared
/// in-memory store the way the API does.
/// </para>
/// </summary>
public sealed class OrganizationalGoalsTests
{
    private static readonly DateOnly CycleStart = new(2026, 1, 1);
    private static readonly DateOnly CycleEnd = new(2026, 12, 31);

    private sealed record Fixture(
        TestStore Store,
        FakeCoreWorkforceClient Workforce,
        Guid CycleId,
        Guid StrategicId,
        Guid CooId,
        Guid TalentPodId,
        Guid OtherUnitId,
        Guid NourId,
        Guid OtherMemberId);

    private static async Task<Fixture> ArrangeAsync(bool draftCycle = true)
    {
        var store = TestStore.ForNewTenant();
        var workforce = new FakeCoreWorkforceClient();
        var coo = workforce.Add("Coralie Ops");

        // Talent Pod is an ancestor of Delivery Pod in the Cycle-start hierarchy.
        var talentPod = Guid.NewGuid();
        var otherUnit = Guid.NewGuid();
        var nour = workforce.Add("Nour Lead", orgUnitId: talentPod, orgUnitName: "Talent Pod");
        var otherMember = workforce.Add("Delivery Owner", orgUnitId: otherUnit, orgUnitName: "Delivery Pod");
        workforce.OrgUnits[talentPod] = new WorkforceOrgUnitContext(talentPod, "Talent Pod", null, true, []);
        workforce.OrgUnits[otherUnit] = new WorkforceOrgUnitContext(otherUnit, "Delivery Pod", talentPod, true, [talentPod]);

        var cycle = PerformanceCycle.CreateDraft(store.TenantId, "FY2026", CycleStart, CycleEnd, CycleStart.AddDays(30));
        var strategic = Objective.CreateStrategic(store.TenantId, cycle.Id, "Grow the company", null, coo.EmployeeId,
            CycleStart, CycleEnd, ObjectiveMeasurement.ManualPercentage(), CycleStart, CycleEnd);
        strategic.Publish();

        await using (var db = store.NewContext())
        {
            db.Cycles.Add(cycle);
            db.Objectives.Add(strategic);
            await db.SaveChangesAsync();
            if (!draftCycle)
            {
                var tracked = await db.Cycles.FirstAsync();
                var snapshot = ActivationSnapshot.Capture(store.TenantId, cycle.Id, "FY2026", CycleStart, CycleEnd, CycleStart.AddDays(30), CycleStart, 1, "{}", "{}", "[]", "[]");
                tracked.Activate(snapshot);
                db.Entry(snapshot).State = EntityState.Added;
                await db.SaveChangesAsync();
            }
        }

        return new Fixture(store, workforce, cycle.Id, strategic.Id, coo.EmployeeId, talentPod, otherUnit, nour.EmployeeId, otherMember.EmployeeId);
    }

    // Governed Performance administration (`cycle.manage @Tenant`).
    private static GoalActorContext Admin(Guid id) => new(id, IsAdmin: true, HasOrgManageGrant: false);
    // Holds `objective.org.manage @Tenant`; the handler resolves their Cycle-start team.
    private static GoalActorContext Manager(Guid id) => new(id, IsAdmin: false, HasOrgManageGrant: true);
    // No management authority (ordinary employee / view-only holder).
    private static GoalActorContext Person(Guid id) => new(id, IsAdmin: false, HasOrgManageGrant: false);

    private static CreateOrganizationalObjectiveRequest DirectNumeric(Guid orgUnitId, Guid accountable, Guid parentId, string title = "Improve reliability")
        => new(orgUnitId, "Talent Pod", title, null, accountable, parentId, null, null,
            new MeasurementInput(MeasurementMethod.NumericTarget, 80m, 95m, "%", null));

    private static CreateOrganizationalObjectiveHandler Create(Fixture f, PerformanceDbContext db)
        => new(db, f.Workforce, f.Store.Tenant);

    private static async Task<Result<GoalDetailDto>> CreateAsync(Fixture f, CreateOrganizationalObjectiveRequest request, GoalActorContext actor)
    {
        await using var db = f.Store.NewContext();
        return await Create(f, db).Handle(new CreateOrganizationalObjectiveCommand(f.CycleId, request, actor), default);
    }

    private static async Task<Result<GoalDetailDto>> PublishAsync(Fixture f, Guid objectiveId, GoalActorContext actor)
    {
        await using var db = f.Store.NewContext();
        var result = await new PublishObjectiveHandler(db, f.Workforce, f.Store.Tenant, new TestPerformanceAudit(db), new PerformanceNotifications(db))
            .Handle(new PublishObjectiveCommand(f.CycleId, objectiveId, actor), default);
        if (result.IsSuccess) await AuditAssertions.RecordedAsync(db, "Objective.Published", objectiveId, f.CycleId);
        return result;
    }

    [Theory]
    [InlineData(false, false)]
    [InlineData(true, false)]
    public async Task Archive_requires_scope_governance_even_for_the_accountable_person(bool otherTeamManager, bool alreadyArchived)
    {
        var f = await ArrangeAsync();
        var created = await CreateAsync(f, DirectNumeric(f.TalentPodId, f.NourId, f.StrategicId), Admin(f.CooId));
        await PublishAsync(f, created.Value.Node.Id, Admin(f.CooId));
        await using var db = f.Store.NewContext();
        if (alreadyArchived) Assert.True((await new ArchiveObjectiveHandler(db, f.Workforce, f.Store.Tenant, new TestPerformanceAudit(db)).Handle(new(f.CycleId, created.Value.Node.Id, Admin(f.CooId)), default)).IsSuccess);
        var result = await new ArchiveObjectiveHandler(db, f.Workforce, f.Store.Tenant, new TestPerformanceAudit(db)).Handle(new(f.CycleId, created.Value.Node.Id, otherTeamManager ? Manager(f.OtherMemberId) : Person(f.NourId)), default);
        Assert.Equal("Objective.ArchiveForbidden", result.Error.Code);
        Assert.Equal(alreadyArchived ? ObjectiveLifecycleState.Archived : ObjectiveLifecycleState.Published, (await db.Objectives.SingleAsync(o => o.Id == created.Value.Node.Id)).State);
    }

    // ── Creation & alignment invariants ────────────────────────────────────────────────────

    // ── Organizational-objective management authority (coarse tenant MVP) ───────────────────

    [Fact]
    public async Task Manager_with_the_org_manage_grant_can_publish_an_objective()
    {
        var f = await ArrangeAsync();

        var created = await CreateAsync(f, DirectNumeric(f.TalentPodId, f.NourId, f.StrategicId), Manager(f.NourId));
        Assert.True(created.IsSuccess, created.IsFailure ? created.Error.Message : null);

        var published = await PublishAsync(f, created.Value.Node.Id, Manager(f.NourId));
        Assert.True(published.IsSuccess, published.IsFailure ? published.Error.Message : null);
        Assert.Equal(ObjectiveLifecycleState.Published, published.Value.Node.State);
        Assert.True(published.Value.Node.IsAlignmentBaseline);
    }

    [Fact]
    public async Task Manager_cannot_forge_another_org_unit()
    {
        var f = await ArrangeAsync();

        var created = await CreateAsync(f, DirectNumeric(f.OtherUnitId, f.NourId, f.StrategicId, "Cross-unit goal"), Manager(f.NourId));
        Assert.True(created.IsFailure);
        Assert.Contains("own team", created.Error.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Team_objective_detail_is_visible_only_to_its_governors_and_accountable_owner()
    {
        var f = await ArrangeAsync();
        var created = await CreateAsync(
            f,
            DirectNumeric(f.OtherUnitId, f.OtherMemberId, f.StrategicId, "Delivery objective"),
            Admin(f.CooId));
        Assert.True(created.IsSuccess);

        await using var db = f.Store.NewContext();
        var handler = new GetGoalDetailHandler(db, f.Workforce);
        var outsideManager = await handler.Handle(
            new GetGoalDetailQuery(f.CycleId, created.Value.Node.Id, Manager(f.NourId)), default);
        var accountableOwner = await handler.Handle(
            new GetGoalDetailQuery(f.CycleId, created.Value.Node.Id, Person(f.OtherMemberId)), default);
        var admin = await handler.Handle(
            new GetGoalDetailQuery(f.CycleId, created.Value.Node.Id, Admin(f.CooId)), default);

        Assert.True(outsideManager.IsFailure);
        Assert.Equal("Objective.ViewForbidden", outsideManager.Error.Code);
        Assert.True(accountableOwner.IsSuccess);
        Assert.True(admin.IsSuccess);
    }

    [Fact]
    public async Task Employee_without_the_manage_grant_cannot_create()
    {
        var f = await ArrangeAsync();
        var employee = f.Workforce.Add("Talent Employee", orgUnitId: f.TalentPodId);

        var result = await CreateAsync(f, DirectNumeric(f.TalentPodId, employee.EmployeeId, f.StrategicId), Person(employee.EmployeeId));
        Assert.True(result.IsFailure);
        Assert.Contains("Forbidden", result.Error.Code, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task View_only_holder_cannot_publish()
    {
        var f = await ArrangeAsync();
        var viewer = f.Workforce.Add("Viewer", orgUnitId: f.TalentPodId);

        var created = await CreateAsync(f, DirectNumeric(f.TalentPodId, f.NourId, f.StrategicId), Admin(f.CooId));
        Assert.True(created.IsSuccess, created.IsFailure ? created.Error.Message : null);

        var result = await PublishAsync(f, created.Value.Node.Id, Person(viewer.EmployeeId));
        Assert.True(result.IsFailure);
        Assert.Contains("Forbidden", result.Error.Code, StringComparison.OrdinalIgnoreCase);
    }
}
