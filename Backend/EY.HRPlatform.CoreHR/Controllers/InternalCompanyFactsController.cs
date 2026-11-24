using EY.HRPlatform.CoreHR.Features.CompanyImport;
using EY.HRPlatform.SharedKernel.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EY.HRPlatform.CoreHR.Controllers;

/// <summary>What Platform shows of a company's Core HR (B-559). Signed calls only; the tenant is the signed X-Tenant-Id.</summary>
[ApiController]
[AllowAnonymous]
[ApiExplorerSettings(IgnoreApi = true)]
[Route("internal/corehr/company-facts")]
public sealed class InternalCompanyFactsController(
    IInternalServiceRequestAuthorizer authorizer,
    ICompanyFactsService companyFacts) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<CompanyFactsDto>> Facts(CancellationToken cancellationToken)
    {
        if (!await authorizer.AuthorizeAsync(Request, cancellationToken))
            return Unauthorized();

        return Ok(await companyFacts.GetAsync(DateTime.UtcNow, cancellationToken));
    }
}
