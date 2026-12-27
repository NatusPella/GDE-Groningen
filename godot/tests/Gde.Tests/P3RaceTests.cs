using Gde.Core;
using Gde.Economy;
using Gde.Racing;
using Gde.SideJobs;
using Gde.Vehicles;

namespace Gde.Tests;

public static class P3RaceTests
{
    [Test]
    public static void TheRollingRoadFollowsTheParts()
    {
        var spec = VehicleTests.Catalog().All.First(s => s.Family == VehicleFamily.Car && s.TopSpeed > 30);
        var stock = Dyno.Measure(spec);
        var tuned = Dyno.Measure(spec, 1.1, 1.3, 1.3);
        Check.That(stock.Seconds100 is > 0 && tuned.Seconds100 < stock.Seconds100, $"pull: {stock.Seconds100} {tuned.Seconds100}");
        Check.That(tuned.TopKmh > stock.TopKmh && tuned.BrakeMetres < stock.BrakeMetres, $"{stock} {tuned}");
    }

    [Test]
    public static void StarsPayOnlyTheNewOnes()
    {
        Check.Equal(0.0, LookStars.Of(new Dictionary<string, string>()));
        Check.Equal("★★½☆☆", LookStars.Picture(2.5));
        Check.Equal(75L, LookStars.Reward(1, 3));
        Check.Equal(0L, LookStars.Reward(3, 3));
    }

    [Test]
    public static void AStopIsJudgedOnTimeAndDoor()
    {
        Check.Equal(5, TimetableRun.Verdict(2, false));
        Check.Equal(4, TimetableRun.Verdict(8, false));
        Check.Equal(5, TimetableRun.Verdict(8, true));
        Check.Equal(2, TimetableRun.Verdict(-20, false));
        Check.Equal(1, TimetableRun.Verdict(50, false));
        // heading east, the middle of the bus three metres past the pole
        Check.Equal(0.0, TimetableRun.DoorError(new WorldPos(3, 0), 0, new WorldPos(0, 0)));
        Check.That(TimetableRun.DoorError(new WorldPos(-3, 0), 0, new WorldPos(0, 0)) > TimetableRun.DoorMargin, "short of the pole");
        Check.Equal(3, TimetableRun.Medal(1, 100, 0));
        Check.Equal(0, TimetableRun.Medal(0.2, 40, 6));
    }

    [Test]
    public static void ATicketIsSoldAtOpenDoorsAndHoldsThem()
    {
        var service = TrainService.Start([new("H1", 100), new("H2", 900), new("H3", 1800)], 0, 39, 0, false)!;
        Check.That(!service.SellTicket(0), "no doors open yet");
        var time = 0.0;
        foreach (var halt in new[] { 100.0, 900.0 })
        {
            service.Step(1, halt - 50, halt, 10, time += 10);
            service.Step(1, halt, halt, 0, time += 10);
            if (service.Ticketless > 0) break;
        }
        var open = service.Ticketless;
        Check.That(open is > 0 and <= TrainService.TicketlessMost, $"ticketless: {open}");
        var fares = service.Fares;
        Check.That(service.SellTicket(time + 1), "sale");
        Check.Equal(open - 1, service.Ticketless);
        Check.That(Math.Abs(service.Fares - fares - TrainService.TicketPrice) < 1e-9, "fare");
        Check.That(!service.SellTicket(time + 100), "doors are shut");
    }
}
