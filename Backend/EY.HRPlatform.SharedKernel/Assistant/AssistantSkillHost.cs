using System.Security.Claims;
using System.Text.Json;
using System.Text.Json.Nodes;
using EY.HRPlatform.SharedKernel.Api;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;

namespace EY.HRPlatform.SharedKernel.Assistant;

/// <summary>Lists a module's skills for one asker and runs one of them as that asker.</summary>
public sealed class AssistantSkillHost(IEnumerable<AssistantSkill> skills, IAssistantModule module, ILogger<AssistantSkillHost> logger)
{
    public async Task<AssistantManifestDto> ManifestAsync(ClaimsPrincipal asker, string? page, CancellationToken cancellationToken)
        => new(skills.Where(skill => skill.IsOfferedTo(asker)).Select(skill => skill.Describe()).ToList(), module.Pages, module.Guidance,
            await module.PageContextAsync(page, cancellationToken));

    /// <summary>Null when the module offers this asker no skill by that name.</summary>
    public async Task<SkillResultDto?> RunAsync(ClaimsPrincipal asker, string name, JsonObject arguments, CancellationToken cancellationToken)
    {
        var skill = skills.FirstOrDefault(item => item.Name == name && item.IsOfferedTo(asker));
        if (skill is null) return null;
        try
        {
            return await skill.RunAsync(arguments, cancellationToken);
        }
        catch (Exception exception) when (exception is InvalidOperationException or FormatException or KeyNotFoundException or JsonException)
        {
            // A module answered in a shape this skill can't read: report it as failed, never guess.
            logger.LogWarning(exception, "Ask Fusion's skill {Skill} could not read its answer", name);
            return SkillResultDto.Ended(SkillStates.Failed);
        }
    }
}

/// <summary>
/// The two endpoints a module serves to plug into Ask Fusion, under its own route: <c>GET skills</c> and
/// <c>POST skills/{name}</c>. The asker comes from the token; only in a company that has Ask Fusion (B-503), so the
/// product switch holds even when the endpoints are called directly. <see cref="MayAsk"/> is the module's own entry rule.
/// </summary>
[ApiController]
public abstract class AssistantSkillsControllerBase(AssistantSkillHost host) : ControllerBase
{
    protected virtual bool MayAsk => true;

    [HttpGet("skills")]
    public async Task<IActionResult> Skills([FromQuery] string? page, CancellationToken cancellationToken)
    {
        if (!User.HasModuleEntitlement(ModuleEntitlements.Assistant) || !MayAsk) return Forbid();
        if (page is { Length: > 300 }) page = null;
        return Ok(ApiResponse<AssistantManifestDto>.Success(await host.ManifestAsync(User, page, cancellationToken)));
    }

    [HttpPost("skills/{name}")]
    public async Task<IActionResult> Run(string name, [FromBody] SkillRunRequest? request, CancellationToken cancellationToken)
    {
        if (!User.HasModuleEntitlement(ModuleEntitlements.Assistant) || !MayAsk) return Forbid();
        return await host.RunAsync(User, name, request?.Arguments ?? [], cancellationToken) is { } result
            ? Ok(ApiResponse<SkillResultDto>.Success(result))
            : NotFound(ApiResponse.Failure("No such skill."));
    }
}

public static class AssistantSkillsServiceCollectionExtensions
{
    /// <summary>
    /// Plugs a module into Ask Fusion: its skills read through the Gateway (<c>ServiceUrls:GatewayBaseUrl</c>) with the
    /// asker's own sign-in. Add each skill with <see cref="AddAssistantSkill{TSkill}"/>.
    /// </summary>
    public static IServiceCollection AddAssistantSkills<TModule>(this IServiceCollection services, IConfiguration configuration)
        where TModule : class, IAssistantModule
    {
        var gateway = configuration["ServiceUrls:GatewayBaseUrl"];
        if (string.IsNullOrWhiteSpace(gateway) || !Uri.TryCreate(gateway, UriKind.Absolute, out var gatewayUri))
            throw new InvalidOperationException("ServiceUrls:GatewayBaseUrl is not configured: Ask Fusion's skills read through the Gateway.");
        services.AddHttpContextAccessor();
        services.TryAddSingleton(TimeProvider.System);
        services.AddHttpClient<FusionGateway>(client =>
        {
            client.BaseAddress = new Uri(gatewayUri.ToString().TrimEnd('/') + "/");
            client.Timeout = TimeSpan.FromSeconds(10);
        });
        services.AddScoped<IAssistantModule, TModule>();
        services.AddScoped<AssistantSkillHost>();
        return services;
    }

    public static IServiceCollection AddAssistantSkill<TSkill>(this IServiceCollection services) where TSkill : AssistantSkill
        => services.AddScoped<AssistantSkill, TSkill>();
}
