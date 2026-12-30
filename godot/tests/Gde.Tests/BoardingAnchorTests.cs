using Gde.Core;
using Gde.Traffic;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>Doors, seats and the spot beside the door, for every road vehicle.</summary>
public static class BoardingAnchorTests
{
    private static readonly VehicleCatalog Catalog = VehicleTests.Catalog();

    private static IEnumerable<VehicleSpec> Road => Catalog.All.Where(s =>
        s.Family is VehicleFamily.Car or VehicleFamily.Truck or VehicleFamily.Bus or VehicleFamily.Tractor or VehicleFamily.Motorcycle
            or VehicleFamily.Scooter or VehicleFamily.Bicycle);

    private static (double Along, double Right) Local(BoardVehicle v, WorldPos p)
    {
        double c = Math.Cos(v.Heading), s = Math.Sin(v.Heading), dx = p.X - v.Position.X, dy = p.Y - v.Position.Y;
        return (c * dx + s * dy, -s * dx + c * dy);
    }

    [Test]
    public static void TheDoorBelongsToTheSeat()
    {
        foreach (var spec in Road)
            for (var seat = 0; seat < Math.Min(2, spec.Seats); seat++)
            {
                var door = Boarding.Door(spec, seat);
                Check.That(Math.Abs(door.Approach.Right) > spec.Width / 2 && Math.Abs(door.Along) <= spec.Length / 2, $"{spec.Id} {seat}: beside the body");
                var places = Occupants.Places(spec);
                if (door.HasLeaf && door.Kind != BoardKind.Slide && seat < places.Length)
                    Check.That(Math.Abs(door.Along - places[seat].Along) <= 0.45, $"{spec.Id} {seat}: door {door.Along:0.00}, seat {places[seat].Along:0.00}");
            }
    }

    [Test]
    public static void GettingInEndsInTheSeatAndNeverWalksThroughTheBody()
    {
        foreach (var spec in Road)
        {
            var vehicle = new BoardVehicle(1, spec, new WorldPos(10, 20), 0.7, 0);
            var door = Boarding.Door(spec, 0);
            foreach (var right in (double[])[-1, 1])
            {
                var foot = vehicle.ToWorld((0.2, right * (spec.Width / 2 + 0.8)));
                var chain = new BoardChain(false, 0.8, door.HasLeaf);
                BoardPose last = default;
                for (var t = 0.0; Boarding.Pose(chain, t, vehicle, 0, foot, out var pose); t += 0.01)
                {
                    last = pose;
                    if (pose.Phase != BoardPhase.Approach || !door.HasLeaf) continue;
                    var (along, side) = Local(vehicle, pose.At);
                    Check.That(Math.Abs(along) >= spec.Length / 2 || Math.Abs(side) >= spec.Width / 2, $"{spec.Id}: through the body at {along:0.00}/{side:0.00}");
                }
                Check.That(last.At.DistanceTo(Boarding.Seat(vehicle, 0)) < 0.08, spec.Id + ": ends in the seat");
                var out1 = new BoardChain(true, 0.8, door.HasLeaf);
                Check.That(Boarding.Pose(out1, 0, vehicle, 0, foot, out var first) && first.At.DistanceTo(Boarding.Seat(vehicle, 0)) < 0.08, spec.Id + ": out from the seat");
            }
        }
    }

    [Test]
    public static void WithAWallAtTheirOwnDoorTheDriverGetsInFromTheOtherSide()
    {
        var car = new BoardVehicle(1, Catalog["escapade"], new WorldPos(0, 0, 0), 0, 0);
        var across = Boarding.Door(car.Spec, 1);
        var near = car.ToWorld(Boarding.Door(car.Spec, 0).Approach);
        var watch = new BoardingWatch { Blocked = (_, spot) => Math.Abs(spot.X - near.X) < 0.1 && Math.Abs(spot.Y - near.Y) < 0.1 };
        var foot = car.ToWorld(across.Approach);
        watch.Observe(1, null, 0, foot, 0);
        watch.Observe(1, car, 0, foot, 0.1);
        Check.That(watch.TryPose(1, 0.3, out var pose) && pose.Door.Side == across.Side, "walks to the free door");
    }

    [Test]
    public static void GettingOutPutsOneBesideTheDoorOnAFreeSpot()
    {
        foreach (var spec in Road)
        {
            var sim = new Simulation(seed: 7);
            var world = new VehicleTests.TestWorld();
            var vehicles = new VehicleSystem(Catalog, world);
            sim.Add(vehicles);
            var car = vehicles.Spawn(spec.Id, 100, 100);
            sim.Join(new PlayerId(1), "a");
            var player = sim.Find(new PlayerId(1))!;
            player.Position = new WorldPos(car.X, car.Y + 1);
            sim.Enqueue(new EnterVehicle(player.Id, car.Id, 0));
            sim.Step();
            if (vehicles.VehicleOf(player.Id) is null) continue;
            sim.Enqueue(new ExitVehicle(player.Id));
            sim.Step();
            Check.That(vehicles.VehicleOf(player.Id) is null, spec.Id + ": out");
            var (along, right) = Local(new BoardVehicle(1, spec, new WorldPos(car.X, car.Y), car.Heading, 0), player.Position);
            Check.That(right < -spec.Width / 2 && Math.Abs(along - Boarding.Door(spec, 0).Along) < 0.05, $"{spec.Id}: at the driver's door, {along:0.00}/{right:0.00}");
        }
    }
}
