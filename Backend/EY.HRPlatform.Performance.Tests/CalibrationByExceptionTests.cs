using EY.HRPlatform.Performance.Domain.Calibration;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Notifications;
using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Features.Calibration;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.Performance.Features.Cycles;
using EY.HRPlatform.Performance.Features.Reviews;
using EY.HRPlatform.Performance.Features.Security.Policies;
using EY.HRPlatform.Performance.Features.Work;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Api;
using Microsoft.EntityFrameworkCore;
using static EY.HRPlatform.Performance.Tests.TestHelpers.CalibrationWorld;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>Calibration by exception (D-35, D-70): only flagged reviews wait on a look; release sends out what is ready.</summary>
public sealed class CalibrationByExceptionTests
{
    private static readonly NineBoxBands Bands = new(2, 3); // 1–2 · 3 · 4–5

    [Fact]
    public void A_review_is_flagged_for_its_goals_a_move_since_last_year_or_a_manager_rating_far_from_everyone()
    {
        Guid omar = Guid.NewGuid(), mariam = Guid.NewGuid();
        var top = new FlagInput(Guid.NewGuid(), mariam, "Mariam", 5, 0.46m, null);
        var bottom = new FlagInput(Guid.NewGuid(), mariam, "Mariam", 1, 0.9m, null);
        var moved = new FlagInput(Guid.NewGuid(), mariam, "Mariam", 1, null, new InsightLastResult(3, 5, "FY26"));
        var steady = new FlagInput(Guid.NewGuid(), mariam, "Mariam", 3, 0.7m, new InsightLastResult(3, 5, "FY26"));
        // Omar rates far above everyone: only his top-band reviews are flagged.
        var generous = new[] { 5, 5, 4, 3 }.Select(r => new FlagInput(Guid.NewGuid(), omar, "Omar", r, null, null)).ToArray();
        var others = Enumerable.Range(0, 6).Select(_ => new FlagInput(Guid.NewGuid(), mariam, "Mariam", 2, null, null)).ToArray();

        var flags = CalibrationFlags.Compute([top, bottom, moved, steady, .. generous, .. others], Bands, 5);

        Assert.Equal(CalibrationFlagKind.Goals, flags[top.ReviewId].Kind);
        Assert.Equal(0.46m, flags[top.ReviewId].Grade);
        Assert.Equal(CalibrationFlagKind.Goals, flags[bottom.ReviewId].Kind);
        Assert.Equal((CalibrationFlagKind.Moved, 3), (flags[moved.ReviewId].Kind, flags[moved.ReviewId].LastRating!.Value));
        Assert.False(flags.ContainsKey(steady.ReviewId));
        Assert.All(generous.Take(3), g => Assert.Equal(CalibrationFlagKind.RatesHigh, flags[g.ReviewId].Kind));
        Assert.False(flags.ContainsKey(generous[3].ReviewId));
        Assert.All(others, o => Assert.False(flags.ContainsKey(o.ReviewId)));
    }

    [Fact]
    public async Task Release_sends_out_what_is_ready_and_the_rest_follows_as_each_becomes_ready()
    {
        var store = TestStore.ForNewTenant();
        await using var db = store.NewContext();
        var world = await SeedAsync(db, store, [new("Rim", "Omar"), new("Khaled", "Omar"), new("Elyes", "Mariam")], potential: false);
        var rim = world.Of("Rim");
        await PlanAsync(db, world, rim, ("Data platform move", 100m, 46m));
        await SubmitManagerAsync(db, rim, 5);
        await SubmitManagerAsync(db, world.Of("Khaled"), 3);

        // Rim is flagged against his goals; Khaled is ready as rated; Elyes is still being written.
        var read = (await ReadAsync(db, world)).Value;
        Assert.Equal((1, 1, 1), (read.ToLookAt.Count, read.Ready.Count, read.Writing.Count));
        var card = Assert.Single(read.Flagged);
        Assert.Equal(("Rim", "goals", 0.46m, 5), (card.Name, card.Flag.Kind, card.Flag.Grade!.Value, card.Rating));
        // The case carries its evidence: the goals with their grades, and each manager's ratings per level for the round's table.
        var goal = Assert.Single(card.Goals);
        Assert.Equal(("Data platform move", 0.46m), (goal.Title, goal.Grade));
        var omar = read.Managers.Single(m => m.Name == "Omar");
        Assert.Equal((1, 1), (omar.Levels[2], omar.Levels[4]));
        Assert.Equal(1, read.Goals.Single(g => g.Band == "low").Levels[4]);

        // The year's Release shows what goes out by level: only Khaled, at 3.
        var cycle = await db.Cycles.AsNoTracking().SingleAsync(c => c.Id == world.Cycle.Id);
        var move = await EY.HRPlatform.Performance.Features.Cycles.YearComposer.NextMoveAsync(db, cycle, EY.HRPlatform.Performance.Domain.Cycles.CyclePhase.Review,
            DateOnly.FromDateTime(DateTime.UtcNow), [], CancellationToken.None);
        var spread = Assert.Single(move!.Release!.Spread, l => l.Count > 0);
        Assert.Equal((3, 1), (spread.Value, spread.Count));
        Assert.Equal("Khaled", move.Release.ExamplePerson!.Name);
        Assert.Equal(("Omar", 1), (move.Release.ExampleManager!.Name, move.Release.ExampleManager.Reports));

        var released = (await ReleaseAsync(db, world)).Value;
        Assert.Equal(world.Of("Khaled").Id, Assert.Single(released.Finalized).ReviewId);
        Assert.Contains(released.Skipped, s => s.ReviewId == rim.Id && s.Reason.Contains("Flagged"));

        // Changing a rating needs a reason; once results are out, the decision goes out with it.
        Assert.True((await DecideAsync(db, world, rim, 4)).IsFailure);
        var decided = await DecideAsync(db, world, rim, 4, "Carried the move alone after two people left");
        Assert.True(decided.IsSuccess, decided.IsSuccess ? null : decided.Error.Message);
        Assert.True(decided.Value.Released);
        var rimNow = await db.PerformanceReviews.AsNoTracking().SingleAsync(r => r.Id == rim.Id);
        Assert.Equal((PerformanceReviewState.Finalized, 4, "Calibration"), (rimNow.State, rimNow.FinalRating!.Value, rimNow.FinalRatingSource));
        Assert.True(await db.OutboxMessages.AnyAsync(m => m.Kind == PerformanceNotificationKind.CalibrationDecided
            && m.RecipientEmployeeId == rim.ReviewerEmployeeId));

        // A manager review that arrives after release, with nothing to look at, goes out by itself.
        await SubmitManagerAsync(db, world.Of("Elyes"), 3);
        Assert.Equal(PerformanceReviewState.Finalized,
            (await db.PerformanceReviews.AsNoTracking().SingleAsync(r => r.Id == world.Of("Elyes").Id)).State);
    }

    [Fact]
    public async Task A_release_that_stopped_midway_is_still_the_next_move_until_every_ready_result_is_out()
    {
        var store = TestStore.ForNewTenant();
        await using var db = store.NewContext();
        var world = await SeedAsync(db, store, [new("Rim", "Omar"), new("Khaled", "Omar"), new("Sara", "Omar"), new("Elyes", "Mariam")], potential: false);
        await PlanAsync(db, world, world.Of("Rim"), ("Data platform move", 100m, 46m));
        await SubmitManagerAsync(db, world.Of("Rim"), 5); // flagged against the goals
        await SubmitManagerAsync(db, world.Of("Khaled"), 3);
        await SubmitManagerAsync(db, world.Of("Sara"), 3); // Elyes's is still being written

        // The page was left after the first batch: Khaled's result is out, and the year is at Results out.
        Assert.Equal(CyclePhase.ResultsOut, (await ReleaseOnlyAsync(db, world, world.Of("Khaled").Id)).Phase);
        var stopped = (await YearAsync(db, world, administrator: true)).NextMove;
        Assert.Equal((YearComposer.MoveRelease, true, 1), (stopped!.Kind, stopped.CanMove, stopped.Affected));
        Assert.Equal(world.Of("Sara").Id, Assert.Single(stopped.Release!.ReviewIds));
        Assert.Equal((1, 1), (stopped.Release.ToLookAt, stopped.Release.StillWriting));
        // Only whoever runs the year is offered it.
        Assert.Null((await YearAsync(db, world, administrator: false)).NextMove);

        // Once Sara's is out too, a flagged review and one still being written don't read as a stopped release.
        var done = await ReleaseOnlyAsync(db, world, stopped.Release.ReviewIds.Single());
        Assert.Equal(CyclePhase.ResultsOut, done.Phase);
        Assert.Null(done.NextMove);
    }

    [Fact]
    public async Task A_release_that_runs_to_the_end_leaves_no_next_move()
    {
        var store = TestStore.ForNewTenant();
        await using var db = store.NewContext();
        var world = await SeedAsync(db, store, [new("Khaled", "Omar"), new("Sara", "Omar")], potential: false);
        await SubmitManagerAsync(db, world.Of("Khaled"), 3);
        await SubmitManagerAsync(db, world.Of("Sara"), 3);

        var before = await YearAsync(db, world, administrator: true);
        Assert.Equal(CyclePhase.Review, before.Phase);
        Assert.Equal((YearComposer.MoveRelease, true, 2), (before.NextMove!.Kind, before.NextMove.CanMove, before.NextMove.Affected));

        Assert.Equal(2, (await ReleaseAsync(db, world)).Value.Finalized.Count);
        var after = await YearAsync(db, world, administrator: true);
        Assert.Equal(CyclePhase.ResultsOut, after.Phase);
        Assert.Null(after.NextMove);
        Assert.Equal(ReviewRoundState.Closed, (await db.ReviewRounds.AsNoTracking().SingleAsync(r => r.Id == world.Round.Id)).State);
    }

    /// <summary>The year as an administrator, or Omar, reads it.</summary>
    private static async Task<YearDto> YearAsync(PerformanceDbContext db, World world, bool administrator)
        => await YearComposer.ComposeAsync(db, await db.Cycles.AsNoTracking().SingleAsync(c => c.Id == world.Cycle.Id),
            new CycleVisibilityActor(administrator ? Guid.NewGuid() : world.Reviews[0].ReviewerEmployeeId, administrator, null), default);

    /// <summary>Releases one batch, as the Year page sends them, and reads the year after it.</summary>
    private static async Task<YearDto> ReleaseOnlyAsync(PerformanceDbContext db, World world, Guid reviewId)
    {
        var version = await db.ReviewRounds.AsNoTracking().Where(r => r.Id == world.Round.Id).Select(r => r.Version).SingleAsync();
        var released = await new FinalizeReviewRoundHandler(db, new TestPerformanceAudit(db), new PerformanceNotifications(db))
            .Handle(new(world.Round.Id, version, [reviewId]), default);
        Assert.Equal(reviewId, Assert.Single(released.Value.Finalized).ReviewId);
        return await YearAsync(db, world, administrator: true);
    }

    [Fact]
    public async Task A_manager_deciding_on_their_own_report_is_not_told_of_it()
    {
        var store = TestStore.ForNewTenant();
        await using var db = store.NewContext();
        var world = await SeedAsync(db, store, [new("Rim", "Omar")], potential: false);
        var rim = world.Of("Rim");
        await PlanAsync(db, world, rim, ("Data platform move", 100m, 46m));
        await SubmitManagerAsync(db, rim, 5);
        var omar = new CalibratorIdentity(Guid.NewGuid(), rim.ReviewerEmployeeId, "Omar");
        var version = await db.CalibrationSubjects.AsNoTracking().Where(s => s.ReviewId == rim.Id).Select(s => s.Version).SingleOrDefaultAsync();
        var kept = await new DecideCalibrationHandler(db, new TestPerformanceAudit(db), new PerformanceNotifications(db))
            .Handle(new(world.Round.Id, rim.Id, omar, null, null, version, true), default);
        Assert.True(kept.IsSuccess, kept.IsSuccess ? null : kept.Error.Message);
        Assert.False(await db.OutboxMessages.AnyAsync(m => m.Kind == PerformanceNotificationKind.CalibrationDecided));
    }

    [Fact]
    public async Task A_calibrator_hears_of_flagged_reviews_in_one_row_on_Home_and_never_of_their_own()
    {
        var store = TestStore.ForNewTenant();
        await using var db = store.NewContext();
        var me = Guid.NewGuid();
        var world = await SeedAsync(db, store, [new("Rim", "Omar"), new("Khaled", "Omar"), new("Sara", "Omar", EmployeeId: me)], potential: false);
        var rim = world.Of("Rim");
        var sara = world.Of("Sara");
        await PlanAsync(db, world, rim, ("Data platform move", 100m, 30m));
        await SubmitManagerAsync(db, rim, 5);
        await PlanAsync(db, world, sara, ("Own goal", 100m, 20m));
        await SubmitManagerAsync(db, sara, 5);
        var actor = new WorkActor(me, Guid.NewGuid(), false, false, false, true);
        async Task<List<FusionWorkItemDto>> Rows() => (await new GetWorkItemsHandler(db).Handle(new(actor), default)).Value
            .Where(item => item.Kind == "calibration").ToList();

        // One row for the round, Sara's own never counted; it opens calibration, where the looking happens.
        var row = Assert.Single(await Rows());
        Assert.Equal("1 rating to check before results go out", row.Title);
        Assert.Null(row.Decision);
        Assert.Equal(PerformanceNotificationTemplates.CalibrationPath(world.Round.Id), row.Href);
        var version = await db.CalibrationSubjects.AsNoTracking().Where(s => s.ReviewId == rim.Id).Select(s => s.Version).SingleOrDefaultAsync();

        // Once it's kept on the calibration page, the row goes.
        DecideCalibrationCommand Keep() => new(world.Round.Id, rim.Id, Hr, null, null, version, true);
        var kept = await new DecideCalibrationHandler(db, new TestPerformanceAudit(db), new PerformanceNotifications(db)).Handle(Keep(), default);
        Assert.True(kept.IsSuccess, kept.IsSuccess ? null : kept.Error.Message);
        Assert.Equal((true, 5), (kept.Value.Decision!.Kept, kept.Value.Rating));
        Assert.Empty(await Rows());
    }
}
