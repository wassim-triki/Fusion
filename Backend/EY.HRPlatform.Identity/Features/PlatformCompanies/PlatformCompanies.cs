using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Features.TenantAdministration;
using EY.HRPlatform.Identity.Features.TenantProvisioning;
using EY.HRPlatform.Identity.Infrastructure.Core;
using EY.HRPlatform.Identity.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Features.PlatformCompanies;

/// <summary>Where a company is in its handover, in order.</summary>
public enum CompanyStage
{
    WaitingOnAdministrator = 0,
    Activated = 1,
    PeopleBroughtIn = 2,
    Running = 3,
}

public enum CompanyStanding
{
    Active = 0,
    Paused = 1,
    Archived = 2,
}

/// <summary>Something Platform should look at. Waiting marks are holds; the others need Platform to act.</summary>
public enum CompanyMarkKind
{
    WaitingOnAdministrator = 0,
    NothingBroughtIn = 1,
    InvitationNotDelivered = 2,
    InvitationExpired = 3,
    InvitationRevoked = 4,
    NoAdministrator = 5,
    SignInsFalling = 6,
}

public enum CompanyActivityKind
{
    Handover = 0,
    Modules = 1,
    Administrators = 2,
    Standing = 3,
    Details = 4,
}

public sealed record CompanyMarkDto(string Kind, DateTime Since);

public sealed record CompanyWeekDto(DateOnly WeekStart, int SignedIn);

/// <summary>An on module and how many people opened it each of the last 12 weeks, oldest first.</summary>
public sealed record CompanyModuleUseDto(string Module, IReadOnlyList<CompanyWeekDto> Weeks);

public sealed record CompanyImportDto(DateTime At, string By, int People, int Units);

public sealed record CompanyAdministratorDto(Guid UserId, string Name, string Email, bool CanSignIn, DateTime GrantedAt, DateTime? LastSignInAt);

/// <summary>The first administrator's invitation, with the recoveries its state allows (resend, replace, revoke).</summary>
public sealed record CompanyInvitationDto(
    Guid InvitationId, string Name, string Email, string State, DateTime ExpiresAt, string? LastDeliveryOutcome,
    IReadOnlyList<string> AllowedActions);

public sealed record CompanyComingUpDto(DateTime At, string Kind, string Text);

public sealed record CompanyActivityDto(
    Guid TenantId, string TenantName, DateTime OccurredAt, string Kind, string Text, string? ActorName, bool Warn)
{
    /// <summary>What happened, for a line shorter than <see cref="Text"/>: "Paused", "ModuleOn", "PeopleBroughtIn"…</summary>
    public required string Event { get; init; }

    /// <summary>The module turned on or off.</summary>
    public string? Module { get; init; }

    /// <summary>How many people were brought in.</summary>
    public int? People { get; init; }
}

/// <summary>One company as Platform's Home draws it (B-559).</summary>
public sealed record CompanySummaryDto
{
    public Guid TenantId { get; init; }
    public string Name { get; init; } = string.Empty;
    public string Slug { get; init; } = string.Empty;
    public string? BrandColor { get; init; }
    public string? LogoVersion { get; init; }
    public string Stage { get; init; } = string.Empty;
    public string Standing { get; init; } = string.Empty;
    /// <summary>A copy Fusion's team keeps for practice or demos (B-571); Platform folds it away.</summary>
    public bool Sandbox { get; init; }
    public IReadOnlyList<CompanyMarkDto> Marks { get; init; } = [];

    public DateTime OpenedAt { get; init; }
    public DateTime? ActivatedAt { get; init; }
    public DateTime? FirstImportAt { get; init; }
    public DateTime? PausedAt { get; init; }
    public DateTime? NoAdministratorSince { get; init; }

    /// <summary>Null when Core HR couldn't be reached; the rest still holds.</summary>
    public int? People { get; init; }
    public CompanyImportDto? LastImport { get; init; }

    public IReadOnlyList<string> Modules { get; init; } = [];
    public IReadOnlyList<CompanyModuleUseDto> ModuleUse { get; init; } = [];
    public IReadOnlyList<CompanyAdministratorDto> Administrators { get; init; } = [];
    public CompanyInvitationDto? Invitation { get; init; }

    /// <summary>The last 12 weeks, oldest first, this week last.</summary>
    public IReadOnlyList<CompanyWeekDto> Weeks { get; init; } = [];

    public CompanyActivityDto? Latest { get; init; }
    public IReadOnlyList<CompanyComingUpDto> ComingUp { get; init; } = [];
}

public sealed record CompanyActivityQuery(Guid? TenantId, CompanyActivityKind? Kind, DateTime? Before, int Limit);

public interface IPlatformCompaniesReader
{
    Task<IReadOnlyList<CompanySummaryDto>> GetCompaniesAsync(CancellationToken cancellationToken);
    Task<IReadOnlyList<CompanyActivityDto>> GetActivityAsync(CompanyActivityQuery query, CancellationToken cancellationToken);
}

/// <summary>
/// Platform's picture of every company: Identity's own records plus Core HR's headcount and imports.
/// Counts and names of administrators only; nothing of the companies' people beyond how many.
/// </summary>
public sealed class PlatformCompaniesReader(AppIdentityDbContext dbContext, ICoreCompanyFacts coreFacts) : IPlatformCompaniesReader
{
    public const int Weeks = 12;
    public const int DefaultActivityLimit = 50;
    public const int MaxActivityLimit = 200;

    /// <summary>A company activated this long ago with nobody brought in is on hold.</summary>
    public static readonly TimeSpan NothingBroughtInAfter = TimeSpan.FromDays(7);

    public async Task<IReadOnlyList<CompanySummaryDto>> GetCompaniesAsync(CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;
        var data = await LoadAsync(null, cancellationToken);
        var activity = BuildActivity(data);
        var thisWeek = TenantWeeklySignIn.WeekOf(now);
        var firstWeek = thisWeek.AddDays(-7 * (Weeks - 1));

        var signIns = (await dbContext.TenantWeeklySignIns.AsNoTracking()
                .Where(row => row.WeekStart >= firstWeek)
                .GroupBy(row => new { row.TenantId, row.WeekStart })
                .Select(group => new { group.Key.TenantId, group.Key.WeekStart, Count = group.Count() })
                .ToListAsync(cancellationToken))
            .ToDictionary(row => (row.TenantId, row.WeekStart), row => row.Count);
        var moduleUse = (await dbContext.TenantWeeklyModuleUses.AsNoTracking()
                .Where(row => row.WeekStart >= firstWeek)
                .GroupBy(row => new { row.TenantId, row.Module, row.WeekStart })
                .Select(group => new { group.Key.TenantId, group.Key.Module, group.Key.WeekStart, Count = group.Count() })
                .ToListAsync(cancellationToken))
            .ToDictionary(row => (row.TenantId, row.Module.ToString(), row.WeekStart), row => row.Count);
        var weeks = Enumerable.Range(0, Weeks).Select(index => firstWeek.AddDays(7 * index)).ToList();

        return data.Tenants.Select(tenant =>
        {
            data.Facts.TryGetValue(tenant.Id, out var facts);
            var imports = facts?.Imports ?? [];
            var firstImport = imports.Count > 0 ? imports.Min(item => item.BroughtInAt) : (DateTime?)null;
            var events = data.EventsByTenant.GetValueOrDefault(tenant.Id) ?? [];
            var activatedAt = events.Where(item => item.EventType == TenantBootstrapAuditEventType.BootstrapCompleted)
                .Select(item => (DateTime?)item.OccurredAt).Min();
            var pausedAt = !tenant.IsActive && !tenant.IsArchived
                ? events.Where(item => item.EventType == TenantBootstrapAuditEventType.TenantDeactivated)
                    .Select(item => (DateTime?)item.OccurredAt).Max() ?? tenant.UpdatedAt
                : null;
            var invitation = data.InvitationByTenant.GetValueOrDefault(tenant.Id);
            var admins = data.AdminsByTenant.GetValueOrDefault(tenant.Id) ?? [];
            var activated = tenant.AdministratorActivationStatus == TenantAdministratorActivationStatus.Active;

            // People added by hand count as brought in, like an import; with no import there's no first week to wait on.
            var hasPeople = firstImport is not null || facts?.Headcount > 0;
            var stage = !activated ? CompanyStage.WaitingOnAdministrator
                : !hasPeople ? CompanyStage.Activated
                : firstImport is { } first && now - first < TimeSpan.FromDays(7) ? CompanyStage.PeopleBroughtIn
                : CompanyStage.Running;

            DateTime? noAdministratorSince = null;
            var marks = new List<CompanyMarkDto>();
            if (!tenant.IsArchived)
            {
                if (!activated && invitation is not null)
                {
                    marks.Add(new(CompanyMarkKind.WaitingOnAdministrator.ToString(), invitation.CreatedAt));
                    var attention = TenantOverviewProjection.DeriveAttention(invitation.State, invitation.LastOutcome);
                    var kind = attention switch
                    {
                        TenantAttentionReason.DeliveryFailed => CompanyMarkKind.InvitationNotDelivered,
                        TenantAttentionReason.InvitationExpired => CompanyMarkKind.InvitationExpired,
                        TenantAttentionReason.InvitationRevoked => CompanyMarkKind.InvitationRevoked,
                        _ => (CompanyMarkKind?)null,
                    };
                    if (kind is { } problem)
                        marks.Add(new(problem.ToString(), invitation.ProblemSince ?? invitation.CreatedAt));
                }

                if (activated && facts is not null && !hasPeople && activatedAt is { } at && now - at >= NothingBroughtInAfter)
                    marks.Add(new(CompanyMarkKind.NothingBroughtIn.ToString(), at));

                if (activated && tenant.IsActive && !admins.Any(admin => admin.CanSignIn))
                {
                    noAdministratorSince = data.LastAdminLossByTenant.GetValueOrDefault(tenant.Id) ?? activatedAt ?? tenant.CreatedAt;
                    marks.Add(new(CompanyMarkKind.NoAdministrator.ToString(), noAdministratorSince.Value));
                }
            }

            var signedIn = weeks.Select(week => new CompanyWeekDto(week, signIns.GetValueOrDefault((tenant.Id, week)))).ToList();
            if (tenant is { IsActive: true, IsArchived: false } && noAdministratorSince is null && facts?.Headcount > 0
                && SignInsFallingSince(signedIn) is { } falling)
                marks.Add(new(CompanyMarkKind.SignInsFalling.ToString(), falling.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc)));

            var lastImport = imports.Count > 0 ? imports.MaxBy(item => item.BroughtInAt) : null;

            return new CompanySummaryDto
            {
                TenantId = tenant.Id,
                Name = tenant.Name,
                Slug = tenant.Slug,
                BrandColor = tenant.BrandColor,
                LogoVersion = tenant.LogoVersion,
                Stage = stage.ToString(),
                Standing = (tenant.IsArchived ? CompanyStanding.Archived
                    : tenant.IsActive ? CompanyStanding.Active : CompanyStanding.Paused).ToString(),
                Sandbox = tenant.IsSandbox,
                Marks = marks,
                OpenedAt = tenant.CreatedAt,
                ActivatedAt = activatedAt,
                FirstImportAt = firstImport,
                PausedAt = pausedAt,
                NoAdministratorSince = noAdministratorSince,
                People = facts?.Headcount,
                LastImport = lastImport is null ? null
                    : new CompanyImportDto(lastImport.BroughtInAt, lastImport.BroughtInBy, lastImport.People, lastImport.Units),
                Modules = data.ModulesByTenant.GetValueOrDefault(tenant.Id) ?? [],
                ModuleUse = (data.ModulesByTenant.GetValueOrDefault(tenant.Id) ?? [])
                    .Select(module => new CompanyModuleUseDto(module, weeks
                        .Select(week => new CompanyWeekDto(week, moduleUse.GetValueOrDefault((tenant.Id, module, week))))
                        .ToList()))
                    .ToList(),
                Administrators = admins,
                Invitation = !activated && invitation is not null
                    ? new CompanyInvitationDto(
                        invitation.Id, invitation.Name, invitation.Email, invitation.State.ToString(), invitation.ExpiresAt,
                        invitation.LastOutcome?.ToString(),
                        tenant.IsArchived ? [] : TenantDetailProjection.AllowedActionsFor(invitation.State))
                    : null,
                Weeks = signedIn,
                Latest = activity.FirstOrDefault(entry => entry.TenantId == tenant.Id),
                ComingUp = ComingUp(tenant, invitation, firstImport, pausedAt, activated, now),
            };
        }).ToList();
    }

    /// <summary>
    /// The week a company's sign-ins started falling: at least three finished weeks in a row without a rise that lost a
    /// third of the people. This week isn't over, so it doesn't count.
    /// </summary>
    public static DateOnly? SignInsFallingSince(IReadOnlyList<CompanyWeekDto> weeks)
    {
        var last = weeks.Count - 2;
        if (last < 0) return null;
        var start = last;
        while (start > 0 && weeks[start - 1].SignedIn >= weeks[start].SignedIn) start--;
        // Level weeks before the first drop aren't part of the fall.
        while (start < last && weeks[start + 1].SignedIn == weeks[start].SignedIn) start++;
        var from = weeks[start].SignedIn;
        return last - start >= 3 && from >= 5 && weeks[last].SignedIn * 3 <= from * 2 ? weeks[start + 1].WeekStart : null;
    }

    public async Task<IReadOnlyList<CompanyActivityDto>> GetActivityAsync(CompanyActivityQuery query, CancellationToken cancellationToken)
    {
        var limit = Math.Clamp(query.Limit <= 0 ? DefaultActivityLimit : query.Limit, 1, MaxActivityLimit);
        var data = await LoadAsync(query.TenantId, cancellationToken);
        var kind = query.Kind?.ToString();
        // Sandboxes speak only on their own page, never in the feed across companies.
        var sandboxes = query.TenantId is null
            ? data.Tenants.Where(tenant => tenant.IsSandbox).Select(tenant => tenant.Id).ToHashSet()
            : [];

        return BuildActivity(data)
            .Where(entry => !sandboxes.Contains(entry.TenantId))
            .Where(entry => kind is null || entry.Kind == kind)
            .Where(entry => query.Before is null || entry.OccurredAt < query.Before)
            .Take(limit)
            .ToList();
    }

    private static List<CompanyComingUpDto> ComingUp(
        TenantRow tenant, InvitationRow? invitation, DateTime? firstImport, DateTime? pausedAt, bool activated, DateTime now)
    {
        var soon = now.AddDays(7);
        var items = new List<CompanyComingUpDto>();
        if (!activated && invitation is { State: InvitationState.Pending } && invitation.ExpiresAt <= soon)
            items.Add(new(invitation.ExpiresAt, "InvitationExpires", $"{invitation.Name}'s invitation link expires"));
        if (firstImport is { } imported && imported.AddDays(7) > now && imported.AddDays(7) <= soon)
            items.Add(new(imported.AddDays(7), "FirstWeekEnds", $"{tenant.Name} ends its first week"));
        if (pausedAt is { } paused && paused.AddDays(14) > now && paused.AddDays(14) <= now.AddDays(14))
            items.Add(new(paused.AddDays(14), "PausedTwoWeeks", $"{tenant.Name} will have been paused two weeks"));
        return items;
    }

    private static List<CompanyActivityDto> BuildActivity(LoadedData data)
    {
        var names = data.Tenants.ToDictionary(tenant => tenant.Id, tenant => tenant.Name);
        var activatedTenants = data.Tenants
            .Where(tenant => tenant.AdministratorActivationStatus == TenantAdministratorActivationStatus.Active)
            .Select(tenant => tenant.Id).ToHashSet();
        var entries = new List<CompanyActivityDto>();

        foreach (var item in data.Events)
        {
            if (!names.TryGetValue(item.TenantId, out var company)) continue;
            // The names of the moment when the event carries them (B-560); today's names for older events.
            var story = CompanyEventStory.Read(item.Metadata);
            var actor = story?.Actor ?? (item.ActorAccountId is { } actorId ? data.UserNames.GetValueOrDefault(actorId) : null);
            var who = actor ?? "Fusion";
            var invitee = story?.Invitee ?? (item.InvitationId is { } invitationId ? data.InviteeNames.GetValueOrDefault(invitationId) : null);
            var module = Enum.TryParse<TenantModule>(item.Reason, out var parsed) ? ModuleName(parsed) : item.Reason;
            var opened = story?.Modules is { Count: > 1 } modules ? $"{company} with {ModuleList(modules)}" : company;

            (CompanyActivityKind Kind, string Text, bool Warn, string Event)? line = item.EventType switch
            {
                TenantBootstrapAuditEventType.TenantProvisioned => (CompanyActivityKind.Handover,
                    invitee is null ? $"{who} opened {opened}"
                    : $"{who} opened {opened}{(opened == company ? "" : ",")} and invited {invitee}", false, "Opened"),
                TenantBootstrapAuditEventType.InvitationDeliveryAttempted when item.Outcome == nameof(InvitationDeliveryOutcome.Failed) => (CompanyActivityKind.Handover,
                    $"The invitation to {invitee ?? "the first administrator"} couldn't be delivered",
                    // A failure a later invitation got past is history, not an alarm.
                    !activatedTenants.Contains(item.TenantId), "InvitationFailed"),
                TenantBootstrapAuditEventType.InvitationResent => (CompanyActivityKind.Handover,
                    $"{who} resent {Possessive(invitee)} invitation", false, "InvitationResent"),
                TenantBootstrapAuditEventType.InvitationRevoked => (CompanyActivityKind.Handover,
                    $"{who} withdrew {Possessive(invitee)} invitation", false, "InvitationWithdrawn"),
                TenantBootstrapAuditEventType.InvitationReplaced or TenantBootstrapAuditEventType.InvitationReissued => (CompanyActivityKind.Handover,
                    $"{who} sent {invitee ?? "the first administrator"} a new invitation", false, "InvitationSent"),
                TenantBootstrapAuditEventType.BootstrapCompleted => (CompanyActivityKind.Handover,
                    $"{actor ?? invitee ?? "The first administrator"} activated {company}", false, "Activated"),
                TenantBootstrapAuditEventType.TenantDeactivated => (CompanyActivityKind.Standing, $"{who} paused {company}", false, "Paused"),
                TenantBootstrapAuditEventType.TenantReactivated => (CompanyActivityKind.Standing, $"{who} resumed {company}", false, "Resumed"),
                TenantBootstrapAuditEventType.TenantArchived => (CompanyActivityKind.Standing, $"{who} archived {company}", false, "Archived"),
                TenantBootstrapAuditEventType.TenantProfileChanged => (CompanyActivityKind.Details,
                    story is { From: { } from, To: { } to } && from != to ? $"{who} renamed {from} to {to}" : $"{who} changed {company}'s details", false, "DetailsChanged"),
                TenantBootstrapAuditEventType.ProductEnabled => (CompanyActivityKind.Modules, $"{who} turned on {module} for {company}", false, "ModuleOn"),
                TenantBootstrapAuditEventType.ProductDisabled => (CompanyActivityKind.Modules, $"{who} turned off {module} for {company}", false, "ModuleOff"),
                _ => null,
            };
            if (line is { } value)
                entries.Add(new(item.TenantId, company, item.OccurredAt, value.Kind.ToString(), value.Text, actor, value.Warn)
                {
                    Event = value.Event,
                    Module = value.Kind == CompanyActivityKind.Modules ? item.Reason : null,
                });
        }

        foreach (var item in data.AdminEvents)
        {
            if (!names.TryGetValue(item.TenantId, out var company)) continue;
            // The first administrator's grant is the activation, already said by "activated".
            if (item.Action == AccessAuditActions.AuthorityRecognized) continue;
            var actor = item.ActorUserId is { } actorId ? data.UserNames.GetValueOrDefault(actorId) : null;
            entries.Add(new(item.TenantId, company, item.OccurredAt, CompanyActivityKind.Administrators.ToString(),
                item.Summary, actor ?? NullIfBlank(item.ActorName), false) { Event = "Administrators" });
        }

        foreach (var (tenantId, facts) in data.Facts)
        {
            if (facts is null || !names.TryGetValue(tenantId, out var company)) continue;
            foreach (var import in facts.Imports)
            {
                var units = import.Units > 0 ? $" and {import.Units} {Plural(import.Units, "unit")}" : string.Empty;
                entries.Add(new(tenantId, company, import.BroughtInAt, CompanyActivityKind.Handover.ToString(),
                    $"{company} brought in {import.People} {Plural(import.People, "person", "people")}{units}",
                    NullIfBlank(import.BroughtInBy), false) { Event = "PeopleBroughtIn", People = import.People });
            }
        }

        return entries.OrderByDescending(entry => entry.OccurredAt).ToList();
    }

    private async Task<LoadedData> LoadAsync(Guid? onlyTenant, CancellationToken cancellationToken)
    {
        var tenants = await dbContext.Tenants.AsNoTracking().IgnoreQueryFilters()
            .Where(tenant => onlyTenant == null || tenant.Id == onlyTenant)
            .OrderBy(tenant => tenant.Name)
            .Select(tenant => new TenantRow(
                tenant.Id, tenant.Name, tenant.Slug, tenant.BrandColor, tenant.LogoVersion, tenant.IsActive, tenant.IsArchived,
                tenant.IsSandbox, tenant.AdministratorActivationStatus, tenant.CreatedAt, tenant.UpdatedAt))
            .ToListAsync(cancellationToken);
        var ids = tenants.Select(tenant => tenant.Id).ToList();

        var modulesByTenant = (await dbContext.TenantModuleEntitlements.AsNoTracking().IgnoreQueryFilters()
                .Where(entitlement => ids.Contains(entitlement.TenantId))
                .Select(entitlement => new { entitlement.TenantId, entitlement.Module })
                .ToListAsync(cancellationToken))
            .GroupBy(entitlement => entitlement.TenantId)
            .ToDictionary(group => group.Key,
                group => (IReadOnlyList<string>)group.Select(item => item.Module).Order().Select(item => item.ToString()).ToList());

        var events = await dbContext.TenantBootstrapAuditEvents.AsNoTracking().IgnoreQueryFilters()
            .Where(item => ids.Contains(item.TenantId))
            .Select(item => new EventRow(
                item.TenantId, item.EventType, item.InvitationId, item.ActorAccountId, item.OccurredAt, item.Outcome, item.Reason, item.Metadata))
            .ToListAsync(cancellationToken);

        var adminEvents = await dbContext.AccessAuditEvents.AsNoTracking().IgnoreQueryFilters()
            .Where(item => ids.Contains(item.TenantId) && item.ResourceType == AccessAuditActions.ResourceTypeAdministrator)
            .Select(item => new AdminEventRow(item.TenantId, item.ActorUserId, item.ActorName, item.OccurredAt, item.Summary, item.Action))
            .ToListAsync(cancellationToken);

        var invitations = await dbContext.InviteTokens.AsNoTracking().IgnoreQueryFilters()
            .Where(invite => ids.Contains(invite.TenantId) && invite.Purpose == InvitationPurpose.OrganizationBootstrap)
            .OrderByDescending(invite => invite.CreatedAt)
            .ToListAsync(cancellationToken);
        var invitationIds = invitations.Select(invite => invite.Id).ToList();
        var attempts = (await dbContext.InvitationDeliveryAttempts.AsNoTracking()
                .Where(attempt => invitationIds.Contains(attempt.InvitationId))
                .Select(attempt => new { attempt.InvitationId, attempt.AttemptedAt, attempt.Outcome })
                .ToListAsync(cancellationToken))
            .GroupBy(attempt => attempt.InvitationId)
            .ToDictionary(group => group.Key, group => group.MaxBy(attempt => attempt.AttemptedAt)!);
        var inviteeNames = invitations.ToDictionary(invite => invite.Id, InviteeName);
        var invitationByTenant = invitations
            .GroupBy(invite => invite.TenantId)
            .ToDictionary(group => group.Key, group =>
            {
                var invite = group.First();
                var last = attempts.GetValueOrDefault(invite.Id);
                return new InvitationRow(
                    invite.Id, InviteeName(invite), invite.Email, invite.State, invite.CreatedAt, invite.ExpiresAt,
                    last?.Outcome, last?.Outcome == InvitationDeliveryOutcome.Failed ? last.AttemptedAt : invite.RevokedAt ?? (invite.State == InvitationState.Expired ? invite.ExpiresAt : null));
            });

        var assignments = await dbContext.TenantAdministratorAssignments.AsNoTracking().IgnoreQueryFilters()
            .Where(assignment => ids.Contains(assignment.TenantId))
            .Select(assignment => new
            {
                assignment.Id,
                assignment.TenantId,
                assignment.UserId,
                assignment.GrantedAt,
                assignment.RevokedAt,
                assignment.User!.FirstName,
                assignment.User.LastName,
                assignment.User.Email,
                assignment.User.LastLoginAt,
            })
            .ToListAsync(cancellationToken);
        var usable = (await dbContext.TenantAdministratorAssignments.AsNoTracking().IgnoreQueryFilters()
                .Where(assignment => ids.Contains(assignment.TenantId))
                .Where(UsableTenantAdministrator.Predicate)
                .Select(assignment => assignment.Id)
                .ToListAsync(cancellationToken))
            .ToHashSet();
        var adminsByTenant = assignments
            .Where(assignment => assignment.RevokedAt == null)
            .GroupBy(assignment => assignment.TenantId)
            .ToDictionary(group => group.Key, group => (IReadOnlyList<CompanyAdministratorDto>)group
                // Who can't sign in comes first: that's what Platform has to look at.
                .OrderBy(assignment => usable.Contains(assignment.Id))
                .ThenBy(assignment => assignment.GrantedAt)
                .Select(assignment => new CompanyAdministratorDto(
                    assignment.UserId, $"{assignment.FirstName} {assignment.LastName}".Trim(), assignment.Email ?? string.Empty,
                    usable.Contains(assignment.Id), assignment.GrantedAt, assignment.LastLoginAt))
                .ToList());
        // When the last administrator who could sign in went: the latest revocation, or the latest administrator event.
        var lastAdminLossByTenant = assignments
            .GroupBy(assignment => assignment.TenantId)
            .ToDictionary(group => group.Key, group =>
            {
                var revoked = group.Where(item => item.RevokedAt != null).Select(item => item.RevokedAt).Max();
                var lastEvent = adminEvents.Where(item => item.TenantId == group.Key).Select(item => (DateTime?)item.OccurredAt).Max();
                return new[] { revoked, lastEvent }.Max();
            });

        var actorIds = events.Select(item => item.ActorAccountId).Concat(adminEvents.Select(item => item.ActorUserId))
            .OfType<Guid>().Distinct().ToList();
        var userNames = (await dbContext.Users.AsNoTracking().IgnoreQueryFilters()
                .Where(user => actorIds.Contains(user.Id))
                .Select(user => new { user.Id, user.FirstName, user.LastName })
                .ToListAsync(cancellationToken))
            .Select(user => new { user.Id, Name = $"{user.FirstName} {user.LastName}".Trim() })
            .Where(user => user.Name.Length > 0)
            .ToDictionary(user => user.Id, user => user.Name);

        // Core HR's facts, one signed call per company; a company Core can't answer for keeps Identity's picture.
        // Across every company the archived ones aren't asked for: they add up, and nobody works there.
        var facts = new Dictionary<Guid, CoreCompanyFact?>();
        var asked = tenants.Where(tenant => onlyTenant is not null || !tenant.IsArchived);
        var answers = await Task.WhenAll(asked.Select(async tenant => (tenant.Id, Facts: await coreFacts.GetAsync(tenant.Id, cancellationToken))));
        foreach (var (id, fact) in answers) facts[id] = fact;

        return new LoadedData(
            tenants, modulesByTenant, events, adminEvents,
            events.GroupBy(item => item.TenantId).ToDictionary(group => group.Key, group => group.ToList()),
            invitationByTenant, inviteeNames, adminsByTenant, lastAdminLossByTenant, userNames, facts);
    }

    private static string InviteeName(InviteToken invite)
        => $"{invite.FirstName} {invite.LastName}".Trim() is { Length: > 0 } name ? name : invite.Email;

    /// <summary>"Core HR and Performance", "Core HR, Performance and Ask Fusion".</summary>
    private static string ModuleList(IReadOnlyList<string> modules)
    {
        var names = modules.Select(name => Enum.TryParse<TenantModule>(name, out var module) ? ModuleName(module) : name).ToList();
        return names.Count == 1 ? names[0] : $"{string.Join(", ", names[..^1])} and {names[^1]}";
    }

    private static string Possessive(string? name) => name is null ? "the first administrator's" : $"{name}'s";

    private static string Plural(int count, string one, string? many = null) => count == 1 ? one : many ?? $"{one}s";

    private static string? NullIfBlank(string? value) => string.IsNullOrWhiteSpace(value) ? null : value;

    public static string ModuleName(TenantModule module) => module switch
    {
        TenantModule.CoreHR => "Core HR",
        TenantModule.Assistant => "Ask Fusion",
        _ => module.ToString(),
    };

    private sealed record TenantRow(
        Guid Id, string Name, string Slug, string? BrandColor, string? LogoVersion, bool IsActive, bool IsArchived,
        bool IsSandbox, TenantAdministratorActivationStatus AdministratorActivationStatus, DateTime CreatedAt, DateTime? UpdatedAt);

    private sealed record EventRow(
        Guid TenantId, TenantBootstrapAuditEventType EventType, Guid? InvitationId, Guid? ActorAccountId, DateTime OccurredAt,
        string Outcome, string? Reason, string? Metadata);

    private sealed record AdminEventRow(Guid TenantId, Guid? ActorUserId, string ActorName, DateTime OccurredAt, string Summary, string Action);

    private sealed record InvitationRow(
        Guid Id, string Name, string Email, InvitationState State, DateTime CreatedAt, DateTime ExpiresAt,
        InvitationDeliveryOutcome? LastOutcome, DateTime? ProblemSince);

    private sealed record LoadedData(
        List<TenantRow> Tenants,
        Dictionary<Guid, IReadOnlyList<string>> ModulesByTenant,
        List<EventRow> Events,
        List<AdminEventRow> AdminEvents,
        Dictionary<Guid, List<EventRow>> EventsByTenant,
        Dictionary<Guid, InvitationRow> InvitationByTenant,
        Dictionary<Guid, string> InviteeNames,
        Dictionary<Guid, IReadOnlyList<CompanyAdministratorDto>> AdminsByTenant,
        Dictionary<Guid, DateTime?> LastAdminLossByTenant,
        Dictionary<Guid, string> UserNames,
        Dictionary<Guid, CoreCompanyFact?> Facts);
}
