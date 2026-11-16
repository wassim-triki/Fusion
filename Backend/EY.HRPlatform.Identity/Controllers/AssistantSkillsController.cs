using EY.HRPlatform.Identity.Features.Assistant;
using EY.HRPlatform.SharedKernel.Assistant;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EY.HRPlatform.Identity.Controllers;

/// <summary>Company administration's plug into Ask Fusion (B-505): only for people who may read roles or see who signs in.</summary>
[Route("api/identity/assistant")]
[Authorize]
public sealed class AssistantSkillsController(AssistantSkillHost host) : AssistantSkillsControllerBase(host)
{
    protected override bool MayAsk => AdministrationAskers.MayAsk(User);
}
