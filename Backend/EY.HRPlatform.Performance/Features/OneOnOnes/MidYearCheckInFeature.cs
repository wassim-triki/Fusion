using EY.HRPlatform.Performance.Domain.Common;
using EY.HRPlatform.Performance.Domain.Conversations;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Features.Failures;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.SharedKernel.CQRS;
using EY.HRPlatform.SharedKernel.Results;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Features.OneOnOnes;

/// <summary>
/// The year's mid-year check-in (B-680): from the day the year planned for it, for two weeks, each manager is asked to
/// check in with each person they have 1:1s with, by putting it on their next 1:1's agenda (a starter the client words).
/// </summary>
public static class MidYearCheckIn
{
    public const int WindowDays = 14;
    public const string StarterKey = "midYearCheckIn";

    /// <summary>The running year's check-in window holding <paramref name="today"/>, as (opens, due); null outside it.</summary>
    public static (DateOnly Opens, DateOnly Due)? Window(PerformanceCycle cycle, DateOnly today)
        => cycle.MidYearCheckInOn is { } on && today >= on && today <= on.AddDays(WindowDays) ? (on, on.AddDays(WindowDays)) : null;

    /// <summary>Whether a meeting is the check-in: it carries the check-in starter and falls on or after the check-in day.</summary>
    public static bool Covers(OneOnOneMeeting meeting, DateOnly opens)
        => DateOnly.FromDateTime(meeting.ScheduledAt) >= opens
            && meeting.Agenda.Any(item => item.SourceKind == AgendaSourceKind.Starter && item.Text == StarterKey);
}

public sealed record PutMidYearCheckInOnAgendaCommand(Guid ReportEmployeeId, Guid ManagerEmployeeId) : ICommand<Result<bool>>;

/// <summary>Puts the check-in on the manager's next 1:1 with the person, once; only inside the running year's window.</summary>
public sealed class PutMidYearCheckInOnAgendaHandler(PerformanceDbContext db) : ICommandHandler<PutMidYearCheckInOnAgendaCommand, Result<bool>>
{
    public async Task<Result<bool>> Handle(PutMidYearCheckInOnAgendaCommand command, CancellationToken token)
    {
        var cycle = await db.Cycles.AsNoTracking().Where(c => c.State == CycleLifecycleState.Active)
            .OrderByDescending(c => c.StartDate).FirstOrDefaultAsync(token);
        if (cycle is null || MidYearCheckIn.Window(cycle, PerformanceClock.Today) is null)
            return Result.Failure<bool>(PerformanceErrors.InvalidState(PerformanceErrors.Codes.OneOnOneWrongState, "There's no mid-year check-in now."));
        var next = await (from meeting in db.OneOnOneMeetings.AsNoTracking()
                          join series in db.OneOnOneSeries.AsNoTracking() on meeting.SeriesId equals series.Id
                          where series.ManagerEmployeeId == command.ManagerEmployeeId && series.ReportEmployeeId == command.ReportEmployeeId
                                && series.EndedAt == null && meeting.State == OneOnOneMeetingState.Upcoming
                          orderby meeting.ScheduledAt
                          select (Guid?)meeting.Id).FirstOrDefaultAsync(token);
        if (next is not Guid id)
            return Result.Failure<bool>(PerformanceErrors.InvalidState(PerformanceErrors.Codes.OneOnOneWrongState, "You have no one-on-one coming up with this person."));
        var target = await db.OneOnOneMeetings.Include(m => m.Agenda).FirstAsync(m => m.Id == id, token);
        if (target.Agenda.Any(item => item.SourceKind == AgendaSourceKind.Starter && item.Text == MidYearCheckIn.StarterKey))
            return Result.Success(false);
        try
        {
            target.AddAgendaItem(Guid.NewGuid(), MidYearCheckIn.StarterKey, command.ManagerEmployeeId,
                new AgendaSource(AgendaSourceKind.Starter, Guid.Empty, cycle.Id), out _);
        }
        catch (InvalidOperationException ex)
        {
            return Result.Failure<bool>(PerformanceErrors.InvalidState(PerformanceErrors.Codes.OneOnOneWrongState, ex.Message));
        }
        await db.SaveChangesAsync(token);
        return Result.Success(true);
    }
}
