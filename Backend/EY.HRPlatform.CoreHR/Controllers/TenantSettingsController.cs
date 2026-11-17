using EY.HRPlatform.CoreHR.Features.Notifications;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Commands.UpdateTenantSettings;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Dtos;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Queries.GetTenantSettings;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Services;
using EY.HRPlatform.CoreHR.Features.Security;
using EY.HRPlatform.CoreHR.Features.EmployeeFields;
using EY.HRPlatform.SharedKernel.Api;
using EY.HRPlatform.SharedKernel.Auth;
using EY.HRPlatform.SharedKernel.Multitenancy;
using EY.HRPlatform.SharedKernel.Notifications;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EY.HRPlatform.CoreHR.Controllers;

[ApiController]
[Route("api/corehr/settings")]
[Authorize]
public class TenantSettingsController(
    ISender sender,
    ICoreAccessPolicyService accessPolicy,
    ISettingsSectionRegistry sectionRegistry,
    ISettingsAuditService auditService,
    ITenantContext tenantContext,
    EmployeeFieldService? employeeFields = null) : ControllerBase
{
    /// <summary>The caller's Core HR settings sections (B-071 D1): empty when they can view none.</summary>
    [HttpGet("sections")]
    [ProducesResponseType(typeof(ApiResponse<IReadOnlyList<FusionSettingsSectionDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<FusionSettingsSectionDto>>>> GetSections(CancellationToken cancellationToken)
    {
        var sections = await sectionRegistry.GetSectionsAsync(User, cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<FusionSettingsSectionDto>>.Success(sections));
    }

    /// <summary>
    /// The field policy every profile applies (B-071 D9): who sees each employee field and what employees edit
    /// themselves. Any signed-in member of the tenant may read it; nothing else from settings is included.
    /// </summary>
    [HttpGet("field-visibility")]
    [ProducesResponseType(typeof(ApiResponse<FieldVisibilityDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetFieldVisibility(CancellationToken cancellationToken)
    {
        if (!tenantContext.IsResolved || tenantContext.TenantId == Guid.Empty)
        {
            return Forbid();
        }

        var settings = await GetSettingsAsync(cancellationToken);
        var fields = settings.EmployeeFieldConfig.ToDictionary(
            field => field.Key,
            field => new FieldVisibilityRuleDto(field.Value.Required, field.Value.VisibleToEmployee, field.Value.VisibleToManager));
        return Ok(ApiResponse<FieldVisibilityDto>.Success(new FieldVisibilityDto(fields, settings.SelfService, settings.OrgChart)));
    }

    /// <summary>
    /// Get tenant settings for the current tenant.
    /// Returns merged platform defaults with tenant-specific overrides.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<TenantSettingsDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Get(CancellationToken cancellationToken)
    {
        if (!accessPolicy.CanViewSettings(User))
        {
            return Forbid();
        }

        var settings = await sender.Send(new GetTenantSettingsQuery(), cancellationToken);

        if (settings.Version.HasValue)
            Response.Headers.ETag = $"\"{settings.Version}\"";

        return Ok(ApiResponse<TenantSettingsDto>.Success(settings));
    }

    /// <summary>Home’s company card: no other settings or tenant selector are exposed.</summary>
    [HttpGet("work-week")]
    public async Task<IActionResult> GetWorkWeek(CancellationToken cancellationToken)
    {
        if (!tenantContext.IsResolved || tenantContext.TenantId == Guid.Empty) return Forbid();
        var settings = await GetSettingsAsync(cancellationToken);
        return Ok(ApiResponse<CompanyWorkWeekDto>.Success(new(settings.WorkingDays, settings.Country)));
    }

    /// <summary>Whether Ask Fusion answers here (B-147): the window and the Assistant service read it as the asker.</summary>
    [HttpGet("assistant")]
    public async Task<IActionResult> GetAssistant(CancellationToken cancellationToken)
    {
        if (!tenantContext.IsResolved || tenantContext.TenantId == Guid.Empty) return Forbid();
        var settings = await GetSettingsAsync(cancellationToken);
        return Ok(ApiResponse<CompanyAssistantDto>.Success(new(settings.AssistantAnswers)));
    }

    /// <summary>The company's welcome message for Settings › Brand › Welcome (B-516); null until one is written.</summary>
    [HttpGet("welcome")]
    [ProducesResponseType(typeof(ApiResponse<WelcomeMessageSettingsDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetWelcome(CancellationToken cancellationToken)
    {
        if (!tenantContext.IsResolved || tenantContext.TenantId == Guid.Empty || !accessPolicy.CanViewOrganizationSettings(User))
            return Forbid();
        var settings = await GetSettingsAsync(cancellationToken);
        return Ok(ApiResponse<WelcomeMessageSettingsDto>.Success(MapWelcome(settings)));
    }

    /// <summary>
    /// Saves the welcome message (B-516) as written by the caller, who becomes its author; empty text removes it.
    /// The same manage permission as the rest of Brand.
    /// </summary>
    [HttpPut("welcome")]
    [ProducesResponseType(typeof(ApiResponse<WelcomeMessageSettingsDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> PutWelcome([FromBody] SaveWelcomeMessageRequest request, CancellationToken cancellationToken)
    {
        if (!tenantContext.IsResolved || tenantContext.TenantId == Guid.Empty || !accessPolicy.CanManageOrganizationSettings(User))
            return Forbid();
        var text = request.Text?.Trim() ?? string.Empty;
        if (text.Length > WelcomeMessageSettings.MaxLength)
            return BadRequest(ApiResponse.Failure($"Write the welcome message in {WelcomeMessageSettings.MaxLength} characters or fewer."));

        var before = await GetSettingsAsync(cancellationToken);
        var welcome = text.Length == 0 ? null
            : new WelcomeMessageSettings(text, User.GetEmployeeId(), User.GetFullName(), DateTimeOffset.UtcNow);
        var updated = (await sender.Send(new UpdateTenantSettingsCommand(before.Version, null, null,
            Welcome: welcome, ClearWelcome: welcome is null), cancellationToken)).Value;

        await auditService.RecordAsync(
            SettingsSectionIds.Organization,
            "settings.welcome.updated",
            "TenantSettings",
            null,
            welcome is null ? "Welcome message removed." : "Welcome message updated.",
            MapWelcome(before),
            MapWelcome(updated),
            User,
            cancellationToken);
        return Ok(ApiResponse<WelcomeMessageSettingsDto>.Success(MapWelcome(updated)));
    }

    [HttpGet("organization")]
    [ProducesResponseType(typeof(ApiResponse<OrganizationSettingsDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetOrganization(CancellationToken cancellationToken)
    {
        if (!accessPolicy.CanViewOrganizationSettings(User))
        {
            return Forbid();
        }

        var settings = await GetSettingsAsync(cancellationToken);
        SetEtag(settings.Version);
        return Ok(ApiResponse<OrganizationSettingsDto>.Success(MapOrganization(settings)));
    }

    [HttpPatch("organization")]
    [ProducesResponseType(typeof(ApiResponse<OrganizationSettingsDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> PatchOrganization(
        [FromBody] UpdateOrganizationSettingsRequest request,
        [FromHeader(Name = "If-Match")] string? ifMatch,
        CancellationToken cancellationToken)
    {
        if (!tenantContext.IsResolved || tenantContext.TenantId == Guid.Empty || !accessPolicy.CanManageOrganizationSettings(User))
        {
            return Forbid();
        }

        var before = await GetSettingsAsync(cancellationToken);
        var updated = await UpdateSettingsAsync(
            ifMatch,
            new UpdateTenantSettingsRequest(null, request.Branding, null, null, WorkingDays: request.WorkingDays, Country: request.Country,
                AssistantAnswers: request.AssistantAnswers),
            cancellationToken);

        await auditService.RecordAsync(
            SettingsSectionIds.Organization,
            "settings.organization.updated",
            "TenantSettings",
            null,
            "Organization settings updated.",
            MapOrganization(before),
            MapOrganization(updated),
            User,
            cancellationToken);

        SetEtag(updated.Version);
        return Ok(ApiResponse<OrganizationSettingsDto>.Success(MapOrganization(updated)));
    }

    /// <summary>The company's email mode per Core HR notification group (B-002 N7).</summary>
    [HttpGet("notifications")]
    [ProducesResponseType(typeof(ApiResponse<NotificationDefaultsDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetNotificationDefaults(
        [FromServices] CoreNotificationDefaultsService notificationDefaults, CancellationToken cancellationToken)
    {
        if (!accessPolicy.CanViewOrganizationSettings(User))
        {
            return Forbid();
        }

        return Ok(ApiResponse<NotificationDefaultsDto>.Success(await notificationDefaults.GetAsync(cancellationToken)));
    }

    [HttpPut("notifications")]
    [ProducesResponseType(typeof(ApiResponse<NotificationDefaultsDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateNotificationDefaults(
        [FromBody] UpdateNotificationDefaultsRequest request,
        [FromServices] CoreNotificationDefaultsService notificationDefaults,
        CancellationToken cancellationToken)
    {
        if (!accessPolicy.CanManageOrganizationSettings(User))
        {
            return Forbid();
        }

        var (value, refusal) = await notificationDefaults.UpdateAsync(request, User, cancellationToken);
        return refusal switch
        {
            PreferencesRefusal.Changed => Conflict(ApiResponse<NotificationDefaultsDto>.Failure(
                "Someone else changed notification settings. Reload and try again.")),
            PreferencesRefusal.Invalid => BadRequest(ApiResponse<NotificationDefaultsDto>.Failure(
                "Each Core HR notification group is required, on or off.")),
            _ => Ok(ApiResponse<NotificationDefaultsDto>.Success(value!)),
        };
    }

    [HttpGet("people-data")]
    [ProducesResponseType(typeof(ApiResponse<PeopleDataSettingsDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPeopleData(CancellationToken cancellationToken)
    {
        if (!accessPolicy.CanViewPeopleDataSettings(User))
        {
            return Forbid();
        }

        var settings = await GetSettingsAsync(cancellationToken);
        SetEtag(settings.Version);
        return Ok(ApiResponse<PeopleDataSettingsDto>.Success(MapPeopleData(settings)));
    }

    /// <summary>The company's person-page field catalogue, gallery and required records to complete.</summary>
    [HttpGet("fields")]
    [ProducesResponseType(typeof(ApiResponse<EmployeeFieldSettingsDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetEmployeeFields(CancellationToken cancellationToken)
    {
        if (!accessPolicy.CanViewPeopleDataSettings(User)) return Forbid();
        var result = await employeeFields!.SettingsAsync(cancellationToken);
        if (result.Version.HasValue) Response.Headers.ETag = $"\"{result.Version}\"";
        return Ok(ApiResponse<EmployeeFieldSettingsDto>.Success(result));
    }

    [HttpPut("fields")]
    [ProducesResponseType(typeof(ApiResponse<EmployeeFieldSettingsDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> PutEmployeeFields(
        [FromBody] UpdateEmployeeFieldsRequest request,
        [FromHeader(Name = "If-Match")] string? ifMatch,
        CancellationToken cancellationToken)
    {
        if (!accessPolicy.CanManagePeopleDataSettings(User)) return Forbid();
        if (request.Fields is null) return BadRequest(ApiResponse.Failure("Fields are required."));

        var before = await employeeFields!.SettingsAsync(cancellationToken);
        var expected = TryParseVersion(ifMatch, out var version) ? version : (uint?)null;
        var saved = await employeeFields!.SaveAsync(request.Fields, expected, User.Identity?.Name, cancellationToken);
        await auditService.RecordAsync(
            SettingsSectionIds.PeopleData,
            "settings.peopleData.fields.updated",
            "EmployeeFieldCatalog",
            null,
            "Employee fields updated.",
            before,
            saved,
            User,
            cancellationToken);
        if (saved.Version.HasValue) Response.Headers.ETag = $"\"{saved.Version}\"";
        return Ok(ApiResponse<EmployeeFieldSettingsDto>.Success(saved));
    }

    [HttpPatch("people-data")]
    [ProducesResponseType(typeof(ApiResponse<PeopleDataSettingsDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> PatchPeopleData(
        [FromBody] UpdatePeopleDataSettingsRequest request,
        [FromHeader(Name = "If-Match")] string? ifMatch,
        CancellationToken cancellationToken)
    {
        if (!accessPolicy.CanManagePeopleDataSettings(User))
        {
            return Forbid();
        }

        if (request.EmployeeFieldConfig is not null) return BadRequest(ApiResponse.Failure(FieldsMovedMessage));

        var before = await GetSettingsAsync(cancellationToken);
        var updated = await UpdateSettingsAsync(
            ifMatch,
            new UpdateTenantSettingsRequest(request.EmployeeFieldConfig, null, request.SelfService, null, request.OrgChart),
            cancellationToken);

        await auditService.RecordAsync(
            SettingsSectionIds.PeopleData,
            "settings.peopleData.updated",
            "TenantSettings",
            null,
            "People data settings updated.",
            MapPeopleData(before),
            MapPeopleData(updated),
            User,
            cancellationToken);

        SetEtag(updated.Version);
        return Ok(ApiResponse<PeopleDataSettingsDto>.Success(MapPeopleData(updated)));
    }

    [HttpGet("provisioning")]
    [ProducesResponseType(typeof(ApiResponse<ProvisioningSettingsDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetProvisioning(CancellationToken cancellationToken)
    {
        if (!accessPolicy.CanViewProvisioningSettings(User))
        {
            return Forbid();
        }

        var settings = await GetSettingsAsync(cancellationToken);
        SetEtag(settings.Version);
        return Ok(ApiResponse<ProvisioningSettingsDto>.Success(MapProvisioning(settings)));
    }

    [HttpPatch("provisioning")]
    [ProducesResponseType(typeof(ApiResponse<ProvisioningSettingsDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> PatchProvisioning(
        [FromBody] UpdateProvisioningSettingsRequest request,
        [FromHeader(Name = "If-Match")] string? ifMatch,
        CancellationToken cancellationToken)
    {
        if (!accessPolicy.CanManageProvisioningSettings(User))
        {
            return Forbid();
        }

        var before = await GetSettingsAsync(cancellationToken);
        var updated = await UpdateSettingsAsync(
            ifMatch,
            new UpdateTenantSettingsRequest(null, null, null, request.Provisioning),
            cancellationToken);

        await auditService.RecordAsync(
            SettingsSectionIds.Provisioning,
            "settings.provisioning.updated",
            "TenantSettings",
            null,
            "Provisioning settings updated.",
            MapProvisioning(before),
            MapProvisioning(updated),
            User,
            cancellationToken);

        SetEtag(updated.Version);
        return Ok(ApiResponse<ProvisioningSettingsDto>.Success(MapProvisioning(updated)));
    }

    [HttpGet("governance/audit")]
    [ProducesResponseType(typeof(ApiResponse<IReadOnlyList<SettingsAuditEventDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAudit([FromQuery] int take = 50, CancellationToken cancellationToken = default)
    {
        if (!accessPolicy.CanViewGovernanceSettings(User))
        {
            return Forbid();
        }

        var auditEvents = await auditService.GetRecentAsync(take, cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<SettingsAuditEventDto>>.Success(auditEvents));
    }

    /// <summary>
    /// Partial update of tenant settings.
    /// Creates settings if none exist (If-Match optional for creation).
    /// Updates existing settings (If-Match required, returns 409 if missing or mismatched).
    /// </summary>
    [HttpPatch]
    [ProducesResponseType(typeof(ApiResponse<TenantSettingsDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Patch(
        [FromBody] UpdateTenantSettingsRequest request,
        [FromHeader(Name = "If-Match")] string? ifMatch,
        CancellationToken cancellationToken)
    {
        if (!accessPolicy.CanManageSettings(User))
        {
            return Forbid();
        }

        if ((request.WorkingDays is not null || request.Country is not null || request.AssistantAnswers is not null)
            && (!tenantContext.IsResolved || tenantContext.TenantId == Guid.Empty
            || !accessPolicy.CanManageOrganizationSettings(User))) return Forbid();
        if (request.EmployeeFieldConfig is not null) return BadRequest(ApiResponse.Failure(FieldsMovedMessage));

        // Parse If-Match header (optional for creation, required for updates)
        uint? expectedVersion = TryParseVersion(ifMatch, out var version) ? version : null;

        var command = new UpdateTenantSettingsCommand(
            expectedVersion,
            request.EmployeeFieldConfig,
            request.Branding,
            request.SelfService,
            request.Provisioning,
            request.OrgChart, request.WorkingDays, request.Country, request.AssistantAnswers);

        var before = await sender.Send(new GetTenantSettingsQuery(), cancellationToken);
        var result = await sender.Send(command, cancellationToken);

        if (result.Value.Version.HasValue)
            Response.Headers.ETag = $"\"{result.Value.Version}\"";

        foreach (var sectionId in ResolveMutatedSections(request))
        {
            await auditService.RecordAsync(
                sectionId,
                $"settings.{sectionId}.updated",
                "TenantSettings",
                null,
                $"{sectionId} settings updated.",
                before,
                result.Value,
                User,
                cancellationToken);
        }

        return Ok(ApiResponse<TenantSettingsDto>.Success(result.Value));
    }

    // B-181: the field policy lives in the company's field catalogue; the JSON copy is no longer read.
    private const string FieldsMovedMessage = "Fields are changed in Settings › Fields.";

    private async Task<TenantSettingsDto> GetSettingsAsync(CancellationToken cancellationToken)
        => await sender.Send(new GetTenantSettingsQuery(), cancellationToken);

    private async Task<TenantSettingsDto> UpdateSettingsAsync(
        string? ifMatch,
        UpdateTenantSettingsRequest request,
        CancellationToken cancellationToken)
    {
        uint? expectedVersion = TryParseVersion(ifMatch, out var version) ? version : null;
        var result = await sender.Send(new UpdateTenantSettingsCommand(
            expectedVersion,
            request.EmployeeFieldConfig,
            request.Branding,
            request.SelfService,
            request.Provisioning,
            request.OrgChart, request.WorkingDays, request.Country, request.AssistantAnswers), cancellationToken);

        return result.Value;
    }

    private static OrganizationSettingsDto MapOrganization(TenantSettingsDto settings)
        => new(
            settings.Version,
            "Current organization",
            "en-US",
            "UTC",
            settings.Branding,
            settings.Branding.LogoUrl is null,
            settings.WorkingDays,
            settings.Country,
            settings.AssistantAnswers);

    private static WelcomeMessageSettingsDto MapWelcome(TenantSettingsDto settings)
        => new(settings.Welcome?.Text, settings.Welcome?.AuthorName, settings.Welcome?.At);

    private static PeopleDataSettingsDto MapPeopleData(TenantSettingsDto settings)
        => new(
            settings.Version,
            settings.EmployeeFieldConfig,
            settings.SelfService,
            ["Employee profiles", "Employee import validation", "Self-service profile forms", "Org chart"],
            settings.OrgChart);

    private static ProvisioningSettingsDto MapProvisioning(TenantSettingsDto settings)
        => new(
            settings.Version,
            settings.Provisioning,
            ["Access bulk invitations", "Pending invite refresh", "Default profile selection"]);

    private static IEnumerable<string> ResolveMutatedSections(UpdateTenantSettingsRequest request)
    {
        if (request.Branding is not null || request.WorkingDays is not null || request.Country is not null || request.AssistantAnswers is not null)
            yield return SettingsSectionIds.Organization;
        if (request.EmployeeFieldConfig is not null || request.SelfService is not null || request.OrgChart is not null)
            yield return SettingsSectionIds.PeopleData;
        if (request.Provisioning is not null)
            yield return SettingsSectionIds.Provisioning;
    }

    private void SetEtag(uint? version)
    {
        if (version.HasValue)
            Response.Headers.ETag = $"\"{version}\"";
    }

    private static bool TryParseVersion(string? ifMatch, out uint version)
    {
        version = 0;

        if (string.IsNullOrWhiteSpace(ifMatch))
            return false;

        // Remove surrounding quotes if present: "123" -> 123
        var trimmed = ifMatch.Trim().Trim('"');

        return uint.TryParse(trimmed, out version);
    }
}

/// <summary>The welcome message as written; empty removes it.</summary>
public sealed record SaveWelcomeMessageRequest(string? Text);

/// <summary>The welcome message in Settings: its text, who last saved it and when (null fields until one is written).</summary>
public sealed record WelcomeMessageSettingsDto(string? Text, string? AuthorName, DateTimeOffset? At);

public sealed record UpdateOrganizationSettingsRequest(BrandingSettingsInput? Branding, int[]? WorkingDays = null, string? Country = null,
    bool? AssistantAnswers = null);

public sealed record UpdatePeopleDataSettingsRequest(
    Dictionary<string, FieldConfigInput>? EmployeeFieldConfig,
    SelfServiceSettingsInput? SelfService,
    OrgChartSettingsInput? OrgChart = null);


public sealed record UpdateProvisioningSettingsRequest(ProvisioningSettingsInput? Provisioning);
