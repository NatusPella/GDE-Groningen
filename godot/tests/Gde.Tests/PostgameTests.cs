using Gde.Activities;
using Gde.Core;

namespace Gde.Tests;

public static class PostgameTests
{
    private static readonly PlayerId One = ActivityBed.One;

    private static ActivityBed At(string activity)
    {
        var bed = new ActivityBed();
        bed.Play(One, activity);
        return bed;
    }

    [Test]
    public static void SnackShiftPaysOrdersAndTheBonusOnceADay()
    {
        var bed = At("fjord-grotemarkt");
        var run = bed.Run<FjordRun>(One);
        for (var i = 0; i < 5000 && !run.Done; i++)
        {
            bed.Step();
            if (run.Queue.Count == 0 || !run.Queue[0].Arrived) continue;
            foreach (var item in run.Queue[0].Order) bed.Send(new ActivityPress(One, Buttons.Primary, item));
            bed.Send(new ActivityPress(One, Buttons.Secondary));
        }
        Check.That(run.Done && run.Served >= 3 && run.Wrong == 0 && run.Medal >= 1, $"served {run.Served}");
        Check.That(bed.Money.Balance(One) > run.Score, "orders and a bonus were paid");
    }

    [Test]
    public static void BusySpotsFollowTheClock()
    {
        Check.That(FjordRun.Level("euroborg", 15, false) > FjordRun.Level("euroborg", 10, false), "match");
        Check.That(FjordRun.Level("noorderplantsoen", 15, true) < 0.3, "rain");
        Check.That(FjordRun.Level("poelestraat", 23, false) > 1, "night");
    }

    [Test]
    public static void JelleBeatsAWaitingSkipper()
    {
        var bed = At("bruggenrace");
        var run = bed.Run<BridgeRun>(One);
        bed.Step((int)(BridgeRun.Limit * 61));
        Check.That(run.Done && run.Failed, "time limit");
        Check.That(run.Jelle > 1000, "Jelle sails on");
    }

    [Test]
    public static void ABorrowedBoatFloatsAtTheStartOfTheBridgeRace()
    {
        var session = new Gde.Linked.GameSession(Check.World(), Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src")), Path.GetTempPath());
        var me = new Gde.Core.PlayerId(1);
        session.Simulation.Join(me, "speler");
        session.Simulation.Enqueue(new Gde.Core.MoveCommand(me, new Gde.Core.WorldPos(-33.03, -251.81), 0));
        for (var i = 0; i < 90; i++) { session.Simulation.Step(); session.AfterStep(); }
        var near = session.Vehicles.Vehicles.Where(v => v.Spec.Family == Gde.Vehicles.VehicleFamily.Boat
            && Math.Abs(v.X + 33.03) < 60 && Math.Abs(v.Y + 251.81) < 60).ToList();
        Check.That(near.Count > 0, "no boat at the start");
    }
}
