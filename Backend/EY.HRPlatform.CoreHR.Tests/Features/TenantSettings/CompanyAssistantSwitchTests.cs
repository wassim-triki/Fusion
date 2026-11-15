using System.Security.Claims;
using EY.HRPlatform.CoreHR.Controllers;
using EY.HRPlatform.CoreHR.Features.Security;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Commands.UpdateTenantSettings;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Dtos;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Queries.GetTenantSettings;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Services;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Api;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;

namespace EY.HRPlatform.CoreHR.Tests.Features.TenantSettings;

/// <summary>B-147: the company's one switch for Ask Fusion's answers.</summary>
public class CompanyAssistantSwitchTests
{
    [Fact]
    public async Task Answers_default_on_save_on_their_own_and_stay_in_their_company()
    {
        Assert.True(TenantSettingsMerger.Merge(null).AssistantAnswers);
        var database = Guid.NewGuid().ToString();
        var tenantA = TestTenantContext.WithTenant(Guid.NewGuid());
        var tenantB = TestTenantContext.WithTenant(Guid.NewGuid());
        await using var dbA = TestDbContextFactory.Create(tenantA, database);
        var saved = (await new UpdateTenantSettingsCommandHandler(dbA, tenantA).Handle(new(null, null, null, WorkingDays: [1, 2, 3, 4]), default)).Value;
        saved = (await new UpdateTenantSettingsCommandHandler(dbA, tenantA).Handle(new(saved.Version, null, null, AssistantAnswers: false), default)).Value;
        Assert.False(saved.AssistantAnswers);
        Assert.Equal([1, 2, 3, 4], saved.WorkingDays);

        await using var dbB = TestDbContextFactory.Create(tenantB, database);
        Assert.True((await new TenantSettingsReadService(dbB).GetCurrentAsync(default)).AssistantAnswers);
    }

    [Fact]
    public async Task Anyone_in_the_company_reads_it_and_only_company_management_turns_it_off()
    {
        var tenant = TestTenantContext.WithTenant(Guid.NewGuid());
        var policy = new Mock<ICoreAccessPolicyService>();
        var sender = new Mock<MediatR.ISender>();
        sender.Setup(s => s.Send(It.IsAny<GetTenantSettingsQuery>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(TenantSettingsMerger.Merge("{\"assistantAnswers\":false}"));
        TenantSettingsController Controller(EY.HRPlatform.SharedKernel.Multitenancy.ITenantContext context) => new(sender.Object, policy.Object, null!, null!, context)
        {
            ControllerContext = new() { HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity([], "test")) } },
        };

        var read = await Controller(tenant).GetAssistant(default);
        Assert.False(Assert.IsType<ApiResponse<CompanyAssistantDto>>(Assert.IsType<OkObjectResult>(read).Value).Data!.Answers);
        Assert.IsType<ForbidResult>(await Controller(TestTenantContext.Unresolved()).GetAssistant(default));

        // Neither door lets someone without company management flip it.
        Assert.IsType<ForbidResult>(await Controller(tenant).PatchOrganization(new(null, AssistantAnswers: true), null, default));
        policy.Setup(p => p.CanManageSettings(It.IsAny<ClaimsPrincipal>())).Returns(true);
        Assert.IsType<ForbidResult>(await Controller(tenant).Patch(new(null, null, null, null, AssistantAnswers: true), null, default));
    }
}
