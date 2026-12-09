using EY.HRPlatform.Performance.Domain.Common;
using EY.HRPlatform.Performance.Domain.Conversations;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Population;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Features.Cycles;
using EY.HRPlatform.Performance.Features.OneOnOnes;
using EY.HRPlatform.Performance.Features.Reviews;
using EY.HRPlatform.Performance.Features.Work;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>The year's planned dates drive what happens (B-678, B-680): the review round, and the mid-year check-in.</summary>
public sealed class YearPlanDrivesTheYearTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);
    private static readonly DateOnly ReviewOpens = End.AddDays(-45);
    private static readonly DateOnly CheckIn = new(2026, 6, 15);

    private static PerformanceCycle RunningYear(Guid tenant)
    {
        var cycle = PerformanceCycle.CreateDraft(tenant, "FY2026", Start, End, Start.AddDays(30));
        cycle.PlanYear(ReviewOpens, End.AddDays(-14), CheckIn, End.AddDays(-30), End.AddDays(-25), End.AddDays(-20), true, []);
        return cycle.Activated();
    }

    [Fact]
    public void Fusion_proposes_the_years_dates_on_working_days_only()
    {
        // A Sunday start puts three of the plain offsets on a Sunday (B-687).
        var year = YearSetup.Propose(null, new DateOnly(2026, 12, 6), [1, 2, 3, 4, 5]);
        DateOnly?[] dates = [year.PlanningEndsOn, year.MidYearCheckInOn, year.ReviewOpensOn, year.SelfReviewsDueOn,
            year.ManagerReviewsDueOn, year.CalibrationOn, year.ResultsOutOn];
        Assert.All(dates, d => Assert.InRange((int)d!.Value.DayOfWeek, 1, 5));
        Assert.Equal(dates.Order(), dates);
        Assert.Equal(dates.Length, dates.Distinct().Count());
    }

    [Fact]
    public async Task The_years_review_drafts_itself_from_the_plan_two_weeks_before_its_day_once()
    {
        var store = TestStore.ForNewTenant();
        var cycle = RunningYear(store.TenantId);
        var manager = Guid.NewGuid();
        await using (var db = store.NewContext())
        {
            db.Cycles.Add(cycle);
            db.Participants.Add(Participant.Create(store.TenantId, cycle.Id, Guid.NewGuid(), "Yasmine Haddad", null, null, null,
                manager, "Karim Mansour", false, Start, ReviewerBasis.CoreManagerAtCycleStart));
            db.CycleSettings.Add(CycleSettings.CreateDefault(store.TenantId));
            await db.SaveChangesAsync();
        }

        await using (var db = store.NewContext())
        {
            Assert.Null(await ReviewRoundOpeningScanner.DraftTenantAsync(db, new TestPerformanceAudit(db), store.TenantId, ReviewOpens.AddDays(-15), default));
            var round = await ReviewRoundOpeningScanner.DraftTenantAsync(db, new TestPerformanceAudit(db), store.TenantId, ReviewOpens.AddDays(-14), default);
            Assert.NotNull(round);
            Assert.Equal(ReviewOpens, round.OpensOn);
            Assert.Equal(End.AddDays(-30), round.SelfAssessmentDueDate);
            Assert.Equal(End.AddDays(-25), round.ManagerAssessmentDueDate);
            var subject = Assert.Single(await db.ReviewRoundSubjects.Where(s => s.ReviewRoundId == round.Id).ToListAsync());
            Assert.Equal(manager, subject.ReviewerEmployeeId);
        }
        await using (var db = store.NewContext())
            Assert.Null(await ReviewRoundOpeningScanner.DraftTenantAsync(db, new TestPerformanceAudit(db), store.TenantId, ReviewOpens.AddDays(-13), default));

        // HR drafting a round by hand takes the plan's dates too.
        await using (var db = store.NewContext())
        {
            var made = await new CreateReviewRoundHandler(db, store.Tenant, new TestPerformanceAudit(db), new FakeCoreWorkforceClient())
                .Handle(new(cycle.Id, new("Second look", Start, End)), default);
            Assert.True(made.IsSuccess);
            var second = await db.ReviewRounds.AsNoTracking().SingleAsync(r => r.Id == made.Value.Id);
            Assert.Equal(ReviewOpens, second.OpensOn);
            Assert.Equal(End.AddDays(-25), second.ManagerAssessmentDueDate);
        }
    }

    [Fact]
    public async Task On_the_check_in_day_a_manager_puts_it_on_each_next_one_on_one_and_nobody_else_is_asked()
    {
        var store = TestStore.ForNewTenant();
        var cycle = RunningYear(store.TenantId);
        var karim = Guid.NewGuid();
        var yasmine = Guid.NewGuid();
        var now = CheckIn.ToDateTime(new TimeOnly(9, 0), DateTimeKind.Utc);
        await using (var db = store.NewContext())
        {
            db.Cycles.Add(cycle);
            var (series, first) = OneOnOneSeries.Start(store.TenantId, karim, yasmine, OneOnOneCadence.Weekly, karim, now.AddDays(2), now.AddDays(-30),
                "Karim Mansour", "Yasmine Haddad");
            db.OneOnOneSeries.Add(series);
            db.OneOnOneMeetings.Add(first);
            await db.SaveChangesAsync();
        }
        using var _ = PerformanceClock.Travel(now);

        var item = Assert.Single((await WorkAsync(store, karim)).Where(i => i.Kind == "mid-year-check-in"));
        Assert.Equal(yasmine, item.Subject!.EmployeeId);
        Assert.DoesNotContain(await WorkAsync(store, yasmine), i => i.Kind == "mid-year-check-in");
        Assert.DoesNotContain(await WorkAsync(TestStore.ForNewTenant(), karim), i => i.Kind == "mid-year-check-in");

        await using (var db = store.NewContext())
            Assert.True((await new PutMidYearCheckInOnAgendaHandler(db).Handle(new(karim, yasmine), default)).IsFailure);
        await using (var db = store.NewContext())
            Assert.True((await new PutMidYearCheckInOnAgendaHandler(db).Handle(new(yasmine, karim), default)).Value);
        Assert.DoesNotContain(await WorkAsync(store, karim), i => i.Kind == "mid-year-check-in");
    }

    private static async Task<IReadOnlyList<SharedKernel.Api.FusionWorkItemDto>> WorkAsync(TestStore store, Guid employee)
    {
        await using var db = store.NewContext();
        return (await new GetWorkItemsHandler(db).Handle(new GetWorkItemsQuery(new WorkActor(employee, Guid.NewGuid(), true, true, false, false)), default)).Value;
    }
}
