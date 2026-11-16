using EY.HRPlatform.SharedKernel.Assistant;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EY.HRPlatform.CoreHR.Controllers;

/// <summary>Core HR's plug into Ask Fusion (B-502): the skills it offers the asker, and running one as them.</summary>
[Route("api/corehr/assistant")]
[Authorize]
public sealed class AssistantSkillsController(AssistantSkillHost host) : AssistantSkillsControllerBase(host);
