using System.Security.Claims;
using EY.HRPlatform.Identity.Controllers;
using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Domain.Enums;
using EY.HRPlatform.Identity.Models.Responses;
using EY.HRPlatform.Identity.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Tests.Controllers;

/// <summary>B-512: each person's guidance is theirs alone, in the company their token names.</summary>
public class GuidanceControllerTests
{
    private sealed record Member(Guid UserId, Guid TenantId, Guid MembershipId);

    private sealed record Arranged(string Db, Member Leila, Member Hela, Member Elsewhere, Member Suspended);

    private static async Task<Arranged> SeedAsync()
    {
        var db = Guid.NewGuid().ToString();
        var carthage = Tenant.Create("Carthage Digital Group");
        var atlas = Tenant.Create("Atlas Holding");
        await using var seed = TestDbContextFactory.CreateWithoutTenant(db);
        seed.Tenants.AddRange(carthage, atlas);
        Member Add(string name, Guid tenantId, TenantMembershipStatus status = TenantMembershipStatus.Active)
        {
            var user = new ApplicationUser { Id = Guid.NewGuid(), FirstName = name, LastName = "Test", Email = $"{name}@example.test", UserName = $"{name}@example.test" };
            var membership = TenantMembership.Create(user.Id, tenantId, status);
            seed.Users.Add(user);
            seed.TenantMemberships.Add(membership);
            return new Member(user.Id, tenantId, membership.Id);
        }

        var arranged = new Arranged(db,
            Add("leila", carthage.Id), Add("hela", carthage.Id), Add("youssef", atlas.Id),
            Add("sami", carthage.Id, TenantMembershipStatus.Suspended));
        await seed.SaveChangesAsync();
        return arranged;
    }

    private static GuidanceController Controller(string db, Member member, Guid? tenantClaim = null, Guid? membershipClaim = null, bool membership = true)
    {
        var tenantId = tenantClaim ?? member.TenantId;
        Claim[] claims =
        [
            new(ClaimTypes.NameIdentifier, member.UserId.ToString()),
            new(CustomClaimTypes.TenantId, tenantId.ToString()),
            .. membership ? new[] { new Claim(CustomClaimTypes.TenantMembershipId, (membershipClaim ?? member.MembershipId).ToString()) } : [],
        ];
        return new GuidanceController(TestDbContextFactory.Create(TestTenantContext.WithTenant(tenantId), db))
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity(claims, "TestAuth")) },
            },
        };
    }

    private static SaveGuidanceRequest Request(Dictionary<string, string>? tours = null, ActiveTourDto? active = null, bool hidden = false, bool off = false)
        => new(hidden, off, tours ?? new() { ["performance.goals"] = "finished" }, active);

    private static GuidanceDto Body(ActionResult<ApiResponse<GuidanceDto>> result)
        => Assert.IsType<ApiResponse<GuidanceDto>>(Assert.IsType<OkObjectResult>(result.Result).Value).Data!;

    [Fact]
    public async Task Nothing_saved_reads_as_nothing_seen()
    {
        var arranged = await SeedAsync();

        var body = Body(await Controller(arranged.Db, arranged.Leila).Get(CancellationToken.None));

        Assert.False(body.GuideHidden);
        Assert.False(body.ToursOff);
        Assert.Empty(body.Tours);
        Assert.Null(body.Active);
    }

    [Fact]
    public async Task A_save_is_read_back_with_when_each_tour_got_there()
    {
        var arranged = await SeedAsync();

        await Controller(arranged.Db, arranged.Leila).Save(
            Request(new() { ["performance.goals"] = "seen" }, new ActiveTourDto("performance.goals", 2), hidden: true), CancellationToken.None);
        var first = Body(await Controller(arranged.Db, arranged.Leila).Get(CancellationToken.None));

        Assert.True(first.GuideHidden);
        Assert.Equal("seen", first.Tours["performance.goals"].State);
        Assert.Equal(new ActiveTourDto("performance.goals", 2), first.Active);

        // Same state keeps its time; a new state takes a new one.
        await Controller(arranged.Db, arranged.Leila).Save(
            Request(new() { ["performance.goals"] = "seen", ["core.people"] = "closed" }, hidden: true), CancellationToken.None);
        var second = Body(await Controller(arranged.Db, arranged.Leila).Get(CancellationToken.None));
        Assert.Equal(first.Tours["performance.goals"].At, second.Tours["performance.goals"].At);
        Assert.Equal("closed", second.Tours["core.people"].State);
        Assert.Null(second.Active);
    }

    [Fact]
    public async Task Turning_tours_off_ends_the_one_running()
    {
        var arranged = await SeedAsync();

        var body = Body(await Controller(arranged.Db, arranged.Leila)
            .Save(Request(active: new ActiveTourDto("performance.goals", 1), off: true), CancellationToken.None));

        Assert.True(body.ToursOff);
        Assert.Null(body.Active);
    }

    [Fact]
    public async Task One_persons_record_is_not_anothers()
    {
        var arranged = await SeedAsync();

        await Controller(arranged.Db, arranged.Leila).Save(Request(hidden: true), CancellationToken.None);
        var hela = Body(await Controller(arranged.Db, arranged.Hela).Get(CancellationToken.None));

        Assert.False(hela.GuideHidden);
        Assert.Empty(hela.Tours);
    }

    [Fact]
    public async Task Another_persons_membership_in_the_token_is_refused()
    {
        var arranged = await SeedAsync();
        await Controller(arranged.Db, arranged.Hela).Save(Request(hidden: true), CancellationToken.None);

        // Leila's account presenting Hela's membership: not hers, so neither read nor written.
        Assert.IsType<ForbidResult>((await Controller(arranged.Db, arranged.Leila, membershipClaim: arranged.Hela.MembershipId).Get(CancellationToken.None)).Result);
        Assert.IsType<ForbidResult>((await Controller(arranged.Db, arranged.Leila, membershipClaim: arranged.Hela.MembershipId).Save(Request(), CancellationToken.None)).Result);

        Assert.True(Body(await Controller(arranged.Db, arranged.Hela).Get(CancellationToken.None)).GuideHidden);
    }

    [Fact]
    public async Task A_membership_of_another_company_is_refused()
    {
        var arranged = await SeedAsync();

        // Youssef's Atlas membership presented under Carthage's tenant.
        var result = await Controller(arranged.Db, arranged.Elsewhere, tenantClaim: arranged.Leila.TenantId).Save(Request(), CancellationToken.None);

        Assert.IsType<ForbidResult>(result.Result);
        await using var read = TestDbContextFactory.CreateWithoutTenant(arranged.Db);
        Assert.Empty(await read.MembershipGuidance.ToListAsync());
    }

    [Fact]
    public async Task A_suspended_membership_or_none_is_refused()
    {
        var arranged = await SeedAsync();

        Assert.IsType<ForbidResult>((await Controller(arranged.Db, arranged.Suspended).Save(Request(), CancellationToken.None)).Result);
        Assert.IsType<ForbidResult>((await Controller(arranged.Db, arranged.Leila, membership: false).Get(CancellationToken.None)).Result);
    }

    [Theory]
    [InlineData("Performance.Goals", "seen")]
    [InlineData("performance.goals", "done")]
    [InlineData("performance..goals", "seen")]
    public async Task A_tour_Fusion_would_not_send_is_refused(string id, string state)
    {
        var arranged = await SeedAsync();

        var result = await Controller(arranged.Db, arranged.Leila).Save(Request(new() { [id] = state }), CancellationToken.None);

        Assert.IsType<BadRequestObjectResult>(result.Result);
    }

    [Fact]
    public async Task A_step_beyond_four_or_too_many_tours_is_refused()
    {
        var arranged = await SeedAsync();
        var controller = Controller(arranged.Db, arranged.Leila);

        Assert.IsType<BadRequestObjectResult>((await controller.Save(Request(active: new ActiveTourDto("performance.goals", 4)), CancellationToken.None)).Result);
        var many = Enumerable.Range(0, MembershipGuidance.MaxTours + 1).ToDictionary(index => $"tour.t{index}", _ => "seen");
        Assert.IsType<BadRequestObjectResult>((await controller.Save(Request(many), CancellationToken.None)).Result);
    }
}
