using Gde.Core;
using Gde.Vehicles;

namespace Gde.Tests;

public static class BoardingTests
{
    private static readonly VehicleCatalog Catalog =
        VehicleCatalog.Parse(File.ReadAllText(Path.Combine(InteriorSupport.Root(), "data-src", "vehicles", "vehicles.json")));

    private static BoardVehicle Car(double speed = 0, string id = "mug") => new(1, Catalog[id], new WorldPos(100, 100), 0, speed);

    [Test]
    public static void TheChainOpensTheDoorBeforeAnyoneClimbsIn()
    {
        var chain = new BoardChain(false, 0.5, true);
        var seen = new List<BoardPhase>();
        for (var t = 0.0; chain.At(t, out var phase, out _); t += 0.01)
            if (seen.Count == 0 || seen[^1] != phase) seen.Add(phase);
        Check.That(seen.SequenceEqual([BoardPhase.Approach, BoardPhase.DoorOpen, BoardPhase.GetIn, BoardPhase.DoorShut]), "in: " + string.Join(",", seen));
        Check.Equal(0.0, chain.Swing(0.1));
        Check.That(chain.Swing(0.5 + Boarding.OpenSeconds + 0.2) > 0.9, "open while getting in");
        Check.Equal(0.0, chain.Swing(chain.Duration + 0.3));
        var bare = new BoardChain(true, 0.5, false);
        Check.That(bare.At(0, out var first, out _) && first == BoardPhase.GetOut, "a bike has no door");
    }

    [Test]
    public static void EveryVehicleHasItsOwnWayIn()
    {
        Check.That(Boarding.KindOf(Catalog["mug"]) == BoardKind.Door && Boarding.KindOf(Catalog["stadsbus"]) == BoardKind.Slide
            && Boarding.KindOf(Catalog["trekker"]) == BoardKind.Climb && Boarding.KindOf(Catalog["omafiets"]) == BoardKind.Step
            && Boarding.KindOf(Catalog["kano"]) == BoardKind.Edge && Boarding.KindOf(Catalog["wiekenwubbo"]) == BoardKind.Cabin
            && Boarding.KindOf(Catalog["quad"]) == BoardKind.Step, "kinds");
        Check.Equal(-1, Boarding.Door(Catalog["mug"], 0).Side);
        Check.Equal(1, Boarding.Door(Catalog["mug"], 1).Side);
        Check.Equal(1, Boarding.Door(Catalog["stadsbus"], 0).Side);
        foreach (var spec in Catalog.All.Where(s => Boarding.KindOf(s) != BoardKind.None))
        {
            var door = Boarding.Door(spec, 0);
            Check.That(Math.Abs(door.Approach.Right) > door.Half && Math.Abs(door.Along) <= spec.Length / 2, spec.Id + " beside the body");
        }
    }

    [Test]
    public static void WhoeverGetsInWalksToTheDoorFirst()
    {
        var watch = new BoardingWatch();
        var car = Car();
        var foot = new WorldPos(100, 97);
        watch.Observe(1, null, 0, foot, 0);
        watch.Observe(1, car, 0, default, 1);
        Check.That(watch.TryPose(1, 1, out var start) && start.Phase == BoardPhase.Approach, "walks");
        Check.That(start.At.DistanceTo(foot) < 0.1, "from where they stood");
        watch.Observe(1, car, 0, default, 1.6);
        Check.That(watch.TryPose(1, 1.6, out var later) && later.At.Y > start.At.Y && later.At.Y < car.Position.Y, "towards the left door");
        watch.Observe(1, car, 0, default, 4);
        Check.That(!watch.TryPose(1, 4, out _), "over");

        var out1 = new WorldPos(100, 98.5);
        watch.Observe(1, null, 0, out1, 5);
        Check.That(watch.TryPose(1, 5, out var leaving) && leaving.Phase == BoardPhase.DoorOpen, "the door first");
        Check.That(watch.TryPose(1, 5 + Boarding.OpenSeconds + Boarding.SitSeconds, out var walking) && walking.Phase == BoardPhase.GetOut, "then out");
    }

    [Test]
    public static void NoChainForSomeonePutElsewhereAndNoneHalfwayADrivingCar()
    {
        var watch = new BoardingWatch();
        watch.Observe(1, Car(), 0, default, 0);
        Check.That(!watch.TryPose(1, 0, out _), "already seated when first seen");
        watch.Observe(1, null, 0, new WorldPos(900, 900), 1);
        Check.That(!watch.TryPose(1, 1, out _), "moved to the hospital");
        watch.Observe(1, Car(), 0, default, 2);
        Check.That(!watch.TryPose(1, 2, out _), "nor from there");
        watch.Observe(2, null, 0, new WorldPos(100, 98), 0);
        watch.Observe(2, Car(), 1, default, 1);
        watch.Observe(2, Car(3), 1, default, 1.1);
        Check.That(!watch.TryPose(2, 1.1, out _), "grabbed hold and sat");
    }

    [Test]
    public static void TheDriverWaitsForTheDoorToShut()
    {
        var watch = new BoardingWatch();
        watch.Observe(1, null, 0, new WorldPos(100, 98), 0);
        watch.Observe(1, Car(), 0, default, 1);
        Check.That(watch.Holds(1, 1.2) && !watch.Holds(2, 1.2), "this car waits");
        Check.That(!watch.Holds(1, 4), "shut");
        var bike = new BoardingWatch();
        bike.Observe(2, null, 0, new WorldPos(100, 98), 0);
        bike.Observe(2, Car(0, "omafiets"), 0, default, 1);
        Check.That(!bike.Holds(1, 1), "a bike has no door to wait for");
    }
}
