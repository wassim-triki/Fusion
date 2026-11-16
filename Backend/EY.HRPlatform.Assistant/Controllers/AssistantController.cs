using System.Text;
using System.Text.Json;
using EY.HRPlatform.Assistant.Answers;
using EY.HRPlatform.Assistant.Skills;
using EY.HRPlatform.SharedKernel.Api;
using EY.HRPlatform.SharedKernel.Notifications;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace EY.HRPlatform.Assistant.Controllers;

/// <summary>
/// Ask Fusion (B-147). Customer traffic only, through the Gateway; the fallback policy requires a company and its Core HR.
/// </summary>
[ApiController]
[Authorize]
[Route("api/assistant")]
public sealed class AssistantController(AskService ask, ModuleSkills skills) : ControllerBase
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static readonly byte[] NewLine = Encoding.UTF8.GetBytes("\n");

    /// <summary>Whether answers are on for the asker, and whose page they are on (named by the module that owns it).</summary>
    [HttpGet("start")]
    public async Task<IActionResult> Start([FromQuery] string? page, CancellationToken cancellationToken)
    {
        if (page is { Length: > 300 }) return BadRequest(ApiResponse.Failure("That page address is too long."));
        var answers = await ask.AnswersAsync(cancellationToken);
        var catalog = await skills.LoadAsync(User, page, cancellationToken);
        return Ok(ApiResponse<StartDto>.Success(new StartDto(answers, catalog.Context)));
    }

    /// <summary>
    /// One question, streamed as newline-delimited JSON: each lookup as it runs and returns, then the answer (or why there
    /// is none). Nothing is kept: the conversation lives in the window and ends when it closes.
    /// </summary>
    [HttpPost("ask")]
    [EnableRateLimiting(AssistantRateLimits.Ask)]
    public async Task Ask([FromBody] AskRequest request, CancellationToken cancellationToken)
    {
        Response.StatusCode = StatusCodes.Status200OK;
        Response.ContentType = "application/x-ndjson; charset=utf-8";
        Response.Headers.CacheControl = "no-store";
        Response.Headers["X-Accel-Buffering"] = "no";
        await Response.StartAsync(cancellationToken);
        await ask.AskAsync(request, User, FusionRequestLanguage.Of(Request), async item =>
        {
            await JsonSerializer.SerializeAsync(Response.Body, item, Json, cancellationToken);
            await Response.Body.WriteAsync(NewLine, cancellationToken);
            await Response.Body.FlushAsync(cancellationToken);
        }, cancellationToken);
    }
}

public static class AssistantRateLimits
{
    public const string Ask = "assistant-ask";
}
