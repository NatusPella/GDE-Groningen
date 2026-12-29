using Gde.Core;
using Gde.Vehicles;

namespace Gde.Tests;

public static class CrewBoardingTests
{
    private static VehicleSpec Car() =>
        VehicleCatalog.Parse(File.ReadAllText(Path.Combine(InteriorSupport.Root(), "data-src", "vehicles", "vehicles.json"))).All.First(s => Boarding.KindOf(s) == BoardKind.Door);

    [Test]
    public static void SomebodyBesideAStandingCarGetsOutAndInAgain()
    {
        var crew = new CrewBoarding();
        var spec = Car();
        var beside = new WorldPos(0, -1.4);
        var leaving = new List<(long, BoardPose)>();
        var done = new List<long>();
        void Round(double now, bool there)
        {
            crew.Begin();
            crew.Car(5, spec, new WorldPos(0, 0), 0, now);
            if (there) crew.Seen(9, 0, beside, now, out _);
            crew.Leaving(now, leaving, done);
        }
        Round(0, false);
        crew.Begin();
        crew.Car(5, spec, new WorldPos(0, 0), 0, 0.1);
        Check.That(crew.Seen(9, 0, beside, 0.1, out var pose) && pose.Door.Side == -1 && pose.Phase == BoardPhase.DoorOpen, "gets out by the left door");
        Check.That(pose.Seated, "stays in the seat while the door opens");
        crew.Leaving(0.1, leaving, done);
        Round(5, true);
        Round(5.1, false);
        Check.That(leaving.Count == 1 && leaving[0].Item2.Phase is BoardPhase.Approach or BoardPhase.DoorOpen, "gets in again");
        Round(9, false);
        Check.That(leaving.Count == 0 && done.Contains(9), "and is gone");
    }

    [Test]
    public static void SomebodyGetsOutOfACarThatHasOnlyJustStopped()
    {
        var crew = new CrewBoarding();
        var spec = Car();
        var leaving = new List<(long, BoardPose)>();
        var done = new List<long>();
        // a patrol car creeping to a stop: the officers appear on the very tick it stands
        const double tick = 1.0 / 60;
        for (var i = 0; i < 30; i++)
        {
            crew.Begin();
            crew.Car(5, spec, new WorldPos(i * 1.4 * tick, 0), 0, i * tick);
            crew.Leaving(i * tick, leaving, done);
        }
        crew.Begin();
        crew.Car(5, spec, new WorldPos(29 * 1.4 * tick, 0), 0, 30 * tick);
        Check.That(crew.Seen(9, 0, new WorldPos(29 * 1.4 * tick, -1.4), 30 * tick, out _), "gets out although the car drove a moment ago");
    }

    [Test]
    public static void NobodyGetsOutOfADrivingCarOrOnTheFirstLook()
    {
        var crew = new CrewBoarding();
        var leaving = new List<(long, BoardPose)>();
        var done = new List<long>();
        crew.Begin();
        crew.Car(5, Car(), new WorldPos(0, 0), 0, 0);
        Check.That(!crew.Seen(9, 0, new WorldPos(0, -1.4), 0, out _), "already there when the screen starts");
        crew.Leaving(0, leaving, done);
        crew.Begin();
        crew.Car(5, Car(), new WorldPos(3, 0), 0, 0.5);
        Check.That(!crew.Seen(10, 0, new WorldPos(3, -1.4), 0.5, out _), "not out of a car that drives");
    }
}
