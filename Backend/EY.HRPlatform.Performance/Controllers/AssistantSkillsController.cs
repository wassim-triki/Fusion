using EY.HRPlatform.Performance.Features.Security;
using EY.HRPlatform.SharedKernel.Assistant;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EY.HRPlatform.Performance.Controllers;

/// <summary>Performance's plug into Ask Fusion (B-502): only for people who may enter Performance.</summary>
[Route("api/performance/assistant")]
[Authorize]
public sealed class AssistantSkillsController(AssistantSkillHost host, IPerformanceAccessPolicyService policy) : AssistantSkillsControllerBase(host)
{
    protected override bool MayAsk => policy.CanEnterPerformance(User);
}
