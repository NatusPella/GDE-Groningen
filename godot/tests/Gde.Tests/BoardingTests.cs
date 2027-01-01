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
        Check.That(watch.TryPose(1, 5 + Boarding.PushSeconds + 0.1, out var walking) && walking.Phase == BoardPhase.GetOut, "then out");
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
    public static void ADriveOffTakesNoDoorOfWhoeverGotOut()
    {
        var place = new WorldPos(100, 100);
        var watch = new BoardingWatch { Where = _ => place };
        watch.Observe(1, Car(), 1, default, 0);
        var beside = new WorldPos(100, 102);
        watch.Observe(1, null, 1, beside, 1);
        Check.That(watch.TryPose(1, 1.3, out var half) && half.Swing > 0.5, "the door is open while they get out");
        place = new WorldPos(103, 100);
        Check.That(!watch.TryPose(1, 1.35, out _), "half in: the seat went with the car");
        // on foot already: they walk on, without a door in the street, also when the car stops again
        place = new WorldPos(100, 100);
        watch.Observe(1, Car(), 1, default, 5);
        watch.Observe(1, null, 1, new WorldPos(100, 104), 10);
        var walking = 10 + Boarding.PushSeconds + Boarding.SitSeconds + Boarding.ShutSeconds + 0.05;
        Check.That(watch.TryPose(1, walking, out var on) && on.Phase == BoardPhase.Away, "walking away");
        place = new WorldPos(103, 100);
        Check.That(watch.TryPose(1, walking, out var gone) && gone.Swing == 0, "no door left behind");
        place = new WorldPos(100, 100);
        Check.That(watch.TryPose(1, walking, out var back) && back.Swing == 0, "nor back again");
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

    [Test]
    public static void OutOfWhatMovesOrFliesIsALeapThatEndsOnTheSpot()
    {
        foreach (var id in (string[])["escapade", "brommer", "roeiboot", "kist", "wiekenwubbo"])
        {
            var vehicle = new BoardVehicle(1, Catalog[id], new WorldPos(0, 0, 0), 0, 6);
            var foot = vehicle.ToWorld(Boarding.Door(vehicle.Spec, 0).Approach);
            var watch = new BoardingWatch();
            watch.Observe(1, vehicle, 0, foot, 0);
            watch.Observe(1, null, 0, foot, 1);
            Check.That(watch.TryPose(1, 1, out var first) && first.Phase == BoardPhase.Leap && first.Swing == 0, id + ": leaps, no door");
            Check.That(first.At.DistanceTo(Boarding.Seat(vehicle, 0)) < 0.08, id + ": from the seat");
            var chain = new BoardChain(true, 0, false) { Jump = true };
            Check.That(watch.TryPose(1, 1 + chain.Duration - 0.01, out var last) && last.Phase == BoardPhase.Land && last.At.DistanceTo(foot) < 0.01, id + ": lands where one stands");
            Check.That(!watch.TryPose(1, 1 + chain.Duration + 0.01, out _), id + ": done");
        }
    }

    [Test]
    public static void AKickScooterIsStoodOn()
    {
        foreach (var id in (string[])["brommer", "deelstep"])
        {
            var vehicle = new BoardVehicle(1, Catalog[id], new WorldPos(0, 0, 0), 0, 0);
            var door = Boarding.Door(vehicle.Spec, 0);
            var chain = new BoardChain(false, 0.5, door.HasLeaf);
            for (var t = 0.0; Boarding.Pose(chain, t, vehicle, 0, vehicle.ToWorld(door.Approach), out var pose); t += 0.02)
                Check.That(!pose.Astride && pose.At.Height <= Boarding.BoardHeight + 0.01, $"{id} at {t:0.00}: {pose.At.Height:0.00}");
        }
    }

    [Test]
    public static void AFallTakesAsLongAsTheDrop()
    {
        var plane = new BoardVehicle(1, Catalog["kist"], new WorldPos(0, 0, 30), 0, 0);
        var ground = plane.ToWorld(Boarding.Door(plane.Spec, 0).Approach) with { Height = 0 };
        var watch = new BoardingWatch();
        watch.Observe(1, plane, 0, ground, 0);
        watch.Observe(1, null, 0, ground, 1);
        Check.That(watch.TryPose(1, 3, out var falling) && falling.Phase == BoardPhase.Leap && falling.At.Height is > 1 and < 30, "still in the air");
        Check.That(watch.TryPose(1, 1 + Math.Sqrt(60 / 9.81) + Boarding.LeapOutSeconds + 0.1, out var down) && down.At.Height == 0, "on the ground");
    }

    [Test]
    public static void PlaneAndHelicopterHaveADoorAndTwoSeatsInside()
    {
        foreach (var id in (string[])["kist", "wiekenwubbo"])
        {
            var door = Boarding.Door(Catalog[id], 0);
            Check.That(door.HasLeaf && door.Width > 0.5 && door.Height > 0.5, id + ": a leaf");
            var places = Gde.Traffic.Occupants.Places(Catalog[id]);
            Check.That(places.Length == 2 && Math.Abs(places[0].Along - door.Along) <= 0.45, id + ": two seats, the pilot at the door");
        }
    }
}
