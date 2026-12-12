using EY.HRPlatform.Performance.Domain.Common;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Features.Security;
using EY.HRPlatform.Performance.Features.Security.Policies;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Domain.Plans;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Features.Goals;
using EY.HRPlatform.Performance.Features.Progress;
using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.Performance.Models;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Features.Plans;

/// <summary>
/// The caller's contextual authorization inputs for plan actions, resolved once by the controller
/// from the token. Self-identity gates authoring; the responsible-manager relationship gates review
/// and approval; tenant administration gates the governed exceptional approval (design Decision 2).
/// </summary>
/// <summary>One participant's plan standing; see <see cref="PlansComposer.Classify"/>.</summary>
public sealed record PlanStanding(RosterPlanStatus Status, bool HasProgress, int OverdueObjectiveCount);

public sealed record PlanActorContext(Guid CallerEmployeeId, bool IsAdmin, bool CanReviewReports)
{
    /// <summary>The same caller as objective and plan visibility decisions see them.</summary>
    public GoalActorContext ToGoalActor() => new(CallerEmployeeId, IsAdmin, HasOrgManageGrant: false, CanReviewReports);
}

/// <summary>
/// Builds the employee-plan surfaces from the cycle's objective graph and the plan aggregate, and
/// holds the plan authorization + submission-fact helpers. The objective graph is loaded once so the
/// plan objectives, their upstream direction paths, and the alignable targets read from consistent
/// in-memory state. Alignment (a support relationship up to strategic direction) is resolved from the
/// objective graph; the plan aggregate owns only lifecycle, weights invariant, and the agreement trail.
/// </summary>
public static class PlansComposer
{
    public static async Task<EmployeePlanDto> BuildPlanAsync(
        PerformanceDbContext db,
        ICoreWorkforceClient workforce,
        PerformanceCycle cycle,
        EmployeePlan plan,
        PlanRules rules,
        PlanActorContext actor,
        CancellationToken cancellationToken)
    {
        var graph = await GoalsComposer.LoadGraphAsync(db, workforce, cycle, cancellationToken, new CycleViewer(actor.ToGoalActor(), null));
        var dto = BuildPlan(cycle, plan, graph, rules, actor);
        dto = await WithCarriedAsync(db, dto, graph, plan.Id, cancellationToken);
        if (plan.ResponsibleManagerId is null) return dto;

        var reviewer = await db.Participants.AsNoTracking()
            .Where(p => p.Id == plan.ParticipantId)
            .Select(p => new { p.ReviewerBasis, p.ReviewerAsOf })
            .FirstOrDefaultAsync(cancellationToken);
        return reviewer is null
            ? dto
            : dto with { ResponsibleReviewerBasis = reviewer.ReviewerBasis, ResponsibleReviewerAsOf = reviewer.ReviewerAsOf };
    }

    /// <summary>
    /// Each goal carried from last year says where it came from and how far it got there (D-83, B-444), read from the
    /// goal it was carried from: same tenant, same owner's earlier plan.
    /// </summary>
    private static async Task<EmployeePlanDto> WithCarriedAsync(PerformanceDbContext db, EmployeePlanDto dto, GoalsComposer.Graph graph,
        Guid planId, CancellationToken cancellationToken)
    {
        var sources = graph.All.Where(o => o.EmployeePlanId == planId && o.CarriedFromObjectiveId != null)
            .ToDictionary(o => o.Id, o => o.CarriedFromObjectiveId!.Value);
        if (sources.Count == 0) return dto;
        var ids = sources.Values.Distinct().ToList();
        var from = await (from objective in db.Objectives.AsNoTracking()
                          join year in db.Cycles.AsNoTracking() on objective.CycleId equals year.Id
                          where ids.Contains(objective.Id)
                          select new { objective.Id, year.Name, objective.DerivedProgress }).ToDictionaryAsync(o => o.Id, cancellationToken);
        return dto with
        {
            Objectives = dto.Objectives.Select(goal => sources.TryGetValue(goal.Id, out var source) && from.TryGetValue(source, out var earlier)
                ? goal with { CarriedFrom = new CarriedGoalDto(earlier.Name, decimal.Round(earlier.DerivedProgress, 0)) }
                : goal).ToList(),
        };
    }

    public static EmployeePlanDto BuildPlan(
        PerformanceCycle cycle,
        EmployeePlan plan,
        GoalsComposer.Graph graph,
        PlanRules rules,
        PlanActorContext actor)
    {
        var planObjectiveEntities = graph.All.Where(o => o.EmployeePlanId == plan.Id).ToList();
        var isSelf0 = plan.EmployeeId == actor.CallerEmployeeId;
        var canUpdateProgress = plan.State == PlanLifecycleState.Approved && isSelf0 && cycle.IsActive;

        var objectives = planObjectiveEntities
            .OrderBy(o => o.IsAligned ? 0 : 1)
            .ThenBy(o => o.Title)
            .Select(o => ToPlanObjective(o, graph, canUpdateProgress))
            .ToList();

        var planProgress = ProgressCalc.PlanProgress(planObjectiveEntities);

        var readiness = BuildReadiness(plan, graph, rules);

        var history = plan.Decisions
            .OrderBy(d => d.DecidedAt)
            .Select(d => new PlanDecisionDto(d.Kind, d.ActorEmployeeId, ActorName(plan, graph, d.ActorEmployeeId), d.Feedback, d.DecidedAt)
            {
                ChangeRequests = d.ChangeRequests.OrderBy(r => r.ObjectiveTitle).Select(r =>
                {
                    var objective = planObjectiveEntities.FirstOrDefault(o => o.Id == r.ObjectiveId);
                    return new PlanChangeRequestDto(r.Id, r.ObjectiveId, objective?.Title ?? r.ObjectiveTitle, r.Text, r.State, r.Reply,
                        r.AddressedAt, objective is null ? null : objective.UpdatedAt > d.DecidedAt);
                }).ToList(),
            })
            .ToList();

        var isSelf = plan.EmployeeId == actor.CallerEmployeeId;
        var cycleOpen = cycle.IsActive;
        var canAuthor = PlanPolicy.CanAuthor(plan, actor) && cycleOpen;
        var canDecide = plan.State == PlanLifecycleState.Submitted && cycleOpen && PlanPolicy.CanDecide(plan, actor);
        var canApproveExceptionally = plan.State == PlanLifecycleState.Submitted && cycleOpen && PlanPolicy.CanApproveExceptionally(actor);

        return new EmployeePlanDto(
            plan.Id,
            cycle.Id,
            cycle.Name,
            cycle.State,
            new PersonRefDto(plan.EmployeeId, plan.EmployeeDisplayName),
            plan.OrgUnitName,
            plan.ResponsibleManagerId is null ? null : new PersonRefDto(plan.ResponsibleManagerId.Value, plan.ResponsibleManagerName),
            plan.State,
            plan.SubmittedAt,
            plan.UpdatedAt ?? plan.CreatedAt,
            plan.ApprovedAt,
            plan.ApprovalKind,
            plan.IsLocked,
            planProgress,
            objectives,
            readiness,
            history,
            CanAuthor: canAuthor,
            CanSubmit: canAuthor && readiness.CanSubmit,
            CanDecide: canDecide,
            CanApproveExceptionally: canApproveExceptionally)
{ Version = plan.Version, IsOwner = isSelf, CanRequestUpdate = PlanPolicy.CanRequestUpdate(actor.ToGoalActor(), plan, cycle),
    Grade = GoalGrades.Plan(planObjectiveEntities),
    ChangesSinceReturn = plan.AnsweredReturn is { } answered
        ? PlanChanges.Since(answered.GoalsSnapshot, planObjectiveEntities.Select(Snapshot).ToList())
            .Select(change => new PlanGoalChangeDto(change.ObjectiveId, change.Title, change.Kind,
                change.Fields.Select(field => new PlanGoalFieldChangeDto(field.Field, field.Before, field.After)).ToList()))
            .ToList()
        : null };
    }

    /// <summary>A goal as a returned plan's snapshot keeps it: what its reviewer reads to see what changed since.</summary>
    public static PlanGoalSnapshot Snapshot(Objective objective)
        => new(objective.Id, objective.Title, PerformanceMappers.MeasurementSummary(objective), objective.PlanWeight);

    /// <summary>Who acted on the plan: from the cycle's names, else the plan's own recorded reviewer and employee.</summary>
    private static string? ActorName(EmployeePlan plan, GoalsComposer.Graph graph, Guid actorId)
        => graph.Names.GetValueOrDefault(actorId)
           ?? (actorId == plan.ResponsibleManagerId ? plan.ResponsibleManagerName
               : actorId == plan.EmployeeId ? plan.EmployeeDisplayName : null);

    public static PlanReadinessDto BuildReadiness(EmployeePlan plan, GoalsComposer.Graph graph, PlanRules rules)
    {
        var alignmentPolicy = rules.AlignmentPolicy;
        var facts = FactsFor(plan, graph, rules);
        var remaining = 100m - facts.WeightTotal;

        var blockers = new List<string>();
        if (facts.ObjectiveCount < Math.Max(1, facts.MinObjectives))
            blockers.Add(facts.MinObjectives <= 1 ? "Add at least one objective." : $"Add at least {facts.MinObjectives} objectives.");
        if (facts.ObjectiveCount > facts.MaxObjectives) blockers.Add($"Keep to {facts.MaxObjectives} objectives or fewer.");
        if (facts.ObjectiveCount > 0 && !facts.EveryObjectiveHasWeight) blockers.Add("Give every objective a weight.");
        if (facts.ObjectiveCount > 0 && facts.WeightTotal != 100m)
            blockers.Add(remaining > 0 ? $"Assign {Trim(remaining)}% more." : $"Reduce weights by {Trim(-remaining)}%.");
        var openRequests = plan.OpenChangeRequests.Count;
        if (openRequests > 0)
            blockers.Add(openRequests == 1 ? "Address 1 change request." : $"Address {openRequests} change requests.");
        if (facts.ObjectiveCount > 0 && !facts.AlignmentSatisfied)
            blockers.Add(alignmentPolicy == PlanAlignmentPolicy.EveryObjectiveConnected
                ? "Connect every objective to strategic direction."
                : "Connect at least one objective to strategic direction.");

        return new PlanReadinessDto(
            facts.ObjectiveCount,
            facts.WeightTotal,
            remaining,
            facts.EveryObjectiveHasWeight,
            facts.ConnectsToStrategicDirection,
            facts.HasStandaloneObjective,
            facts.StandaloneAllowed,
            CanSubmit: blockers.Count == 0 && facts.ObjectiveCount > 0,
            blockers)
        {
            AlignmentPolicy = alignmentPolicy,
            EveryObjectiveConnectsToStrategicDirection = facts.EveryObjectiveConnectsToStrategicDirection,
            OpenChangeRequests = openRequests,
            MinObjectives = rules.MinObjectives,
            MaxObjectives = rules.MaxObjectives,
            DefaultMeasurementMethod = rules.DefaultMeasurementMethod,
        };
    }

    /// <summary>The whole-plan submission facts drawn from the plan's objective rows in the graph.</summary>
    public static PlanSubmissionFacts FactsFor(EmployeePlan plan, GoalsComposer.Graph graph, PlanRules rules)
    {
        var objectives = graph.All.Where(o => o.EmployeePlanId == plan.Id).ToList();
        var weightTotal = objectives.Sum(o => o.PlanWeight ?? 0m);
        return new PlanSubmissionFacts(
            ObjectiveCount: objectives.Count,
            EveryObjectiveHasWeight: objectives.Count > 0 && objectives.All(o => o.PlanWeight is > 0m),
            WeightTotal: weightTotal,
            ConnectsToStrategicDirection: objectives.Any(o => ConnectsToStrategic(o, graph)),
            HasStandaloneObjective: objectives.Any(o => !o.IsAligned),
            AlignmentPolicy: rules.AlignmentPolicy,
            EveryObjectiveConnectsToStrategicDirection: objectives.Count > 0 && objectives.All(o => ConnectsToStrategic(o, graph)),
            MinObjectives: rules.MinObjectives,
            MaxObjectives: rules.MaxObjectives);
    }

    /// <summary>Published strategic and published organizational objectives an employee objective may align to.</summary>
    public static IReadOnlyList<AlignmentTargetDto> AlignmentTargets(GoalsComposer.Graph graph)
        => graph.All
            .Where(o => (o.OwnershipScope == ObjectiveOwnershipScope.Company || o.OwnershipScope == ObjectiveOwnershipScope.OrgUnit)
                && o.State == ObjectiveLifecycleState.Published)
            .OrderBy(o => o.OwnershipScope)
            .ThenBy(o => o.Title)
            .Select(o => new AlignmentTargetDto(
                o.Id,
                o.OwnershipScope,
                o.Title,
                o.OrgUnitName,
                o.AccountablePersonId,
                graph.Names.GetValueOrDefault(o.AccountablePersonId),
                o.StartDate,
                o.EndDate,
                DirectionPathTo(o, graph)))
            .ToList();

    /// <summary>
    /// Where one participant's plan stands: the single classification the manager roster and the cycle-wide
    /// summary share, so a plan never counts differently on two surfaces. No plan is Not started (never a
    /// fabricated Draft); a returned Draft is told apart by its most recent decision; overdue is only
    /// meaningful once the plan is being executed, and is counted per objective (<see cref="ExecutionFacts"/>).
    /// </summary>
    public static PlanStanding Classify(EmployeePlan? plan, IReadOnlyList<Objective> objectives, DateOnly today)
    {
        if (plan is null)
            return new PlanStanding(RosterPlanStatus.NotStarted, HasProgress: false, OverdueObjectiveCount: 0);

        var isReturnedDraft = plan.State == PlanLifecycleState.Draft
            && plan.Decisions.OrderBy(d => d.DecidedAt).LastOrDefault()?.Kind == PlanDecisionKind.Returned;
        var status = plan.State switch
        {
            PlanLifecycleState.Approved => RosterPlanStatus.Approved,
            PlanLifecycleState.Submitted => RosterPlanStatus.Submitted,
            _ => isReturnedDraft ? RosterPlanStatus.ReturnedForChanges : RosterPlanStatus.Draft,
        };
        var overdue = status == RosterPlanStatus.Approved ? ExecutionFacts.OverdueObjectiveCount(objectives, today) : 0;
        return new PlanStanding(status, objectives.Any(o => o.HasProgress), overdue);
    }

    // ── Authorization helpers ────────────────────────────────────────────────

    /// <summary>Authoring is the plan's own employee while the plan is Draft.</summary>
    public static bool CanAuthor(EmployeePlan plan, PlanActorContext actor) => PlanPolicy.CanAuthor(plan, actor);
    public static bool CanDecide(EmployeePlan plan, PlanActorContext actor) => PlanPolicy.CanDecide(plan, actor);

    private static PlanObjectiveDto ToPlanObjective(Objective objective, GoalsComposer.Graph graph, bool canUpdateProgress)
        => new(
            objective.Id,
            objective.Title,
            objective.Description,
            objective.ParentObjectiveId is Guid parent && graph.ById.ContainsKey(parent) ? parent : null,
            DirectionPathTo(objective, graph, includeSelf: false),
            objective.IsAligned,
            objective.StartDate,
            objective.EndDate,
            objective.ProgressSource,
            PerformanceMappers.MeasurementSummary(objective),
            PerformanceMappers.ToDtoOrNull(objective.Measurement),
            objective.PlanWeight,
            objective.HasProgress,
            decimal.Round(objective.DerivedProgress, 2),
            objective.CurrentPercentage,
            objective.CurrentActual,
            objective.LastProgressAt,
            canUpdateProgress)
        {
            Version = objective.Version,
            Status = objective.CurrentStatus,
            StatusReportedAt = objective.StatusReportedAt,
            StatusSince = objective.StatusSince,
            PlanWeightIsSet = objective.PlanWeightIsSet,
            Grade = GoalGrades.Of(objective),
        };

    private static bool ConnectsToStrategic(Objective objective, GoalsComposer.Graph graph)
    {
        var current = objective.ParentObjectiveId;
        var guard = 0;
        while (current is not null && guard++ < 100)
        {
            if (!graph.ById.TryGetValue(current.Value, out var ancestor)) return false;
            if (ancestor.OwnershipScope == ObjectiveOwnershipScope.Company) return true;
            current = ancestor.ParentObjectiveId;
        }
        return false;
    }

    /// <summary>Readable direction labels from the top strategic objective down to the objective's parent (or itself).</summary>
    private static IReadOnlyList<string> DirectionPathTo(Objective objective, GoalsComposer.Graph graph, bool includeSelf = true)
    {
        var chain = new List<string>();
        var current = includeSelf ? (Guid?)objective.Id : objective.ParentObjectiveId;
        var guard = 0;
        while (current is not null && guard++ < 100)
        {
            if (!graph.ById.TryGetValue(current.Value, out var node)) break;
            chain.Add(node.Title);
            current = node.ParentObjectiveId;
        }
        chain.Reverse();
        return chain;
    }

    private static string Trim(decimal value)
        => value.ToString("0.####", System.Globalization.CultureInfo.InvariantCulture);
}
