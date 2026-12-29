using Gde.Core;
using Gde.Economy;
using Gde.Traffic;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

public static class StreetTests
{
    private sealed class Flat : IVehicleWorld
    {
        public int Obstacles(double x, double y, double radius, Span<Obstacle> found) => 0;
    }

    private static readonly PlayerId One = new(1);

    // one residential street of a kilometre to the east
    private static NavGraph Street(double speed = 8.3)
    {
        var graph = new NavGraph();
        NavNode a = new(0, 0), b = new(1000, 0);
        graph.AddEdge(a, b, 1000, speed, Access.Car | Access.Bike | Access.Foot);
        graph.AddEdge(b, a, 1000, speed, Access.Car | Access.Bike | Access.Foot);
        return graph;
    }

    private static (Simulation, VehicleSystem, StreetSystem) New(TuningParts tuning = TuningParts.None)
    {
        var simulation = new Simulation();
        var world = new Flat();
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), world);
        var street = new StreetSystem(vehicles, world, (_, _) => tuning);
        street.Use(new ParkingBays(Street()));
        simulation.Add(vehicles);
        simulation.Add(street);
        simulation.Join(One, "one");
        return (simulation, vehicles, street);
    }

    private static void Put(Simulation simulation, double x) => simulation.Enqueue(new MoveCommand(One, new WorldPos(x, 0), 0));

    private static void Run(Simulation simulation, int ticks)
    {
        for (var i = 0; i < ticks; i++) simulation.Step();
    }

    [Test]
    public static void ParkedVehiclesStandAtTheKerbAndFollowThePlayer()
    {
        var (sim, vehicles, street) = New();
        Put(sim, 100);
        Run(sim, 30);
        Check.That(street.Count > 3, $"parked: {street.Count}");
        Check.That(vehicles.Vehicles.All(v => v.Foreign && Math.Abs(Math.Abs(v.Y) - 3.4) < 0.1), "at the kerb, somebody else's");
        var first = vehicles.Vehicles.Select(v => (v.Spec.Id, v.X, v.Y)).ToHashSet();
        Put(sim, 800);
        Run(sim, 30);
        Check.That(vehicles.Vehicles.All(v => v.X > 600), "the old ones are gone");
        Put(sim, 100);
        Run(sim, 30);
        Check.That(first.SetEquals(vehicles.Vehicles.Select(v => (v.Spec.Id, v.X, v.Y))), "the same street, the same vehicles");
    }

    [Test]
    public static void ARealBayFillsAndEmptiesOutOfSight()
    {
        var (sim, vehicles, street) = New();
        var data = new Gde.Parking.ParkingMap();
        // two bays side by side in a car park off the road, 2.5 m apart
        data.Add(new Gde.Parking.ParkingMap.Bay(100, 40, Gde.Parking.BayGroup.Other, null, (float)(Math.PI / 2), 1, 1, 1));
        data.Add(new Gde.Parking.ParkingMap.Bay(102.5, 40, Gde.Parking.BayGroup.Other, null, (float)(Math.PI / 2), 1, 1, 2));
        var (i, j) = WorldIndex.TileOf(100, 40);
        street.Use(new ParkingBays(new NavGraph(), [new TileContent(new WorldTile("t", i, j, "", 0, 0), [], [], null)], null, data));
        var taken = true;
        street.Taken = _ => taken;
        Put(sim, 100);
        Run(sim, 30);
        Check.Equal(2, vehicles.Vehicles.Count, "both, though they stand close");
        taken = false;
        Run(sim, 30);
        Check.Equal(2, vehicles.Vehicles.Count, "nothing vanishes before your eyes");
        Put(sim, 220);
        Run(sim, 30);
        Check.Equal(0, street.Count, "gone once out of sight");
    }

    private static (Simulation, VehicleSystem, StreetSystem) WithBay(double x, Func<bool> taken)
    {
        var (sim, vehicles, street) = New();
        var data = new Gde.Parking.ParkingMap();
        // across the road, nose away from it, on the south side
        data.Add(new Gde.Parking.ParkingMap.Bay(x, 6, Gde.Parking.BayGroup.Other, null, (float)(Math.PI / 2), 1, 1, 1));
        var (i, j) = WorldIndex.TileOf(x, 0);
        var bays = new ParkingBays(Street(), [new TileContent(new WorldTile("t", i, j, "", 0, 0), [], [], null)], null, data);
        street.Use(bays);
        street.Taken = bay => bay.Real && taken();
        return (sim, vehicles, street);
    }

    [Test]
    public static void ACarDrivesUpAndParksAndLeavesAgain()
    {
        var taken = false;
        var (sim, vehicles, street) = WithBay(200, () => taken);
        sim.Enqueue(new MoveCommand(One, new WorldPos(170, 30), 0));
        Run(sim, 30);
        Check.Equal(0, vehicles.Vehicles.Count, "an empty place");
        taken = true;
        Run(sim, 30);
        Check.Equal(1, vehicles.Vehicles.Count, "one on its way");
        var car = vehicles.Vehicles[0];
        Check.That(car.Rolling != 0 && car.Speed == 0, "its wheels turn, the physics leaves it alone");
        Check.That(Math.Abs(car.Y - 6) > 1 || Math.Abs(car.X - 200) > 10, "not in the place at once");
        Run(sim, 30 * 40);
        Check.That(Math.Abs(car.X - 200) < 0.5 && Math.Abs(car.Y - 6) < 0.5, $"parked: {car.X:0.0} {car.Y:0.0}");
        Check.That(car.Rolling == 0 && car.Steer == 0, "stands with its wheels straight");
        var at = car.Y;
        taken = false;
        Run(sim, 60);
        Check.That(vehicles.Find(car.Id) is not null && (Math.Abs(car.Y - at) > 0.1 || car.Indicator != 0 || Math.Abs(car.X - 200) > 0.1), "pulls out");
        Run(sim, 30 * 60);
        Check.Equal(0, street.Count, "gone down the road");
    }

    // a wall between the place and the road, or another car standing on the way out
    private sealed class Wall : IVehicleWorld
    {
        public bool Built;
        public int Obstacles(double x, double y, double radius, Span<Obstacle> found)
        {
            if (!Built) return 0;
            found[0] = new Obstacle(180, 2.5, 220, 2.5);
            return 1;
        }
    }

    [Test]
    public static void ACarDoesNotPullOutThroughAWallOrAnotherCar()
    {
        foreach (var wall in new[] { true, false })
        {
            var simulation = new Simulation();
            var world = new Wall();
            var vehicles = new VehicleSystem(VehicleTests.Catalog(), world);
            var street = new StreetSystem(vehicles, world);
            var data = new Gde.Parking.ParkingMap();
            data.Add(new Gde.Parking.ParkingMap.Bay(200, 9, Gde.Parking.BayGroup.Other, null, (float)(Math.PI / 2), 1, 1, 1));
            var (i, j) = WorldIndex.TileOf(200, 0);
            street.Use(new ParkingBays(Street(), [new TileContent(new WorldTile("t", i, j, "", 0, 0), [], [], null)], null, data));
            var taken = true;
            street.Taken = bay => bay.Real && taken;
            simulation.Add(vehicles);
            simulation.Add(street);
            simulation.Join(One, "one");
            simulation.Enqueue(new MoveCommand(One, new WorldPos(170, 30), 0));
            Run(simulation, 30);
            var car = vehicles.Vehicles.Single();
            var (x, y) = (car.X, car.Y);
            if (wall) world.Built = true;
            else
            {
                // across its way to the road, clear of the place itself
                var other = vehicles.Spawn(car.Spec.Id, 200, 3.5, 0);
                Check.That(other.Id != car.Id, "a second car");
            }
            taken = false;
            Run(simulation, 30 * 20);
            Check.That(car.X == x && car.Y == y && car.Rolling == 0, $"stays where it is ({(wall ? "wall" : "car")}): {car.X:0.0} {car.Y:0.0}");
        }
    }

    [Test]
    public static void NothingStaysParkedOnAReservedRoad()
    {
        var (sim, vehicles, street) = New();
        Put(sim, 100);
        Run(sim, 30);
        Check.That(vehicles.Vehicles.Any(v => v.Y > 0) && vehicles.Vehicles.Any(v => v.Y < 0), "both kerbs");
        street.Reserved = (_, y) => y > 0;
        Run(sim, 60);
        Check.That(vehicles.Vehicles.Count > 0 && vehicles.Vehicles.All(v => v.Y < 0), "the reserved kerb is empty and stays so");
        street.Reserved = null;
        Put(sim, 800);
        Run(sim, 30);
        Put(sim, 100);
        Run(sim, 30);
        Check.That(vehicles.Vehicles.Any(v => v.Y > 0), "the cars come back");
    }

    [Test]
    public static void ATakenVehicleStaysAndIsSaved()
    {
        var (sim, vehicles, street) = New();
        Put(sim, 100);
        Run(sim, 30);
        var car = vehicles.Vehicles[0];
        Put(sim, car.X);
        sim.Enqueue(new MoveCommand(One, car.Position, 0));
        // parked cars are locked: the first press only rattles the handle
        sim.Enqueue(new EnterVehicle(One, car.Id));
        Run(sim, 60);
        sim.Enqueue(new EnterVehicle(One, car.Id));
        Run(sim, 2);
        Check.Equal(car.Id, vehicles.VehicleOf(One)!.Id);
        Check.That(!car.Foreign, "theft is committed once");

        Run(sim, 30);
        var save = sim.Save();
        var (other, again, street2) = New();
        other.Load(System.Text.Json.Nodes.JsonNode.Parse(save.ToJsonString())!.AsObject());
        Check.Equal(street.Count, street2.Count);
        other.Join(One, "one");
        Run(other, 30);
        Check.Equal(vehicles.Vehicles.Count, again.Vehicles.Count, "nothing doubles after loading");
    }

    [Test]
    public static void ACarIsTakenOutOfTheTraffic()
    {
        var sim = new Simulation();
        var world = new Flat();
        var traffic = new TrafficSystem(new TrafficNetwork(Street(20)), new TrafficSettings { CarsPerPlayer = 0, BikesPerPlayer = 0 });
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), world);
        var street = new StreetSystem(vehicles, world);
        sim.Add(traffic);
        sim.Add(vehicles);
        sim.Add(street);
        sim.Join(One, "one");
        sim.Step();
        var fast = traffic.Place(0, 500, VehicleKind.Car, new DeterministicRandom(4));
        sim.Enqueue(new MoveCommand(One, traffic.Vehicles[0].Position, 0));
        sim.Enqueue(new TakeTrafficCar(One, fast));
        sim.Step();
        Check.Equal(0, vehicles.Vehicles.Count, "a car at speed cannot be taken");

        traffic.Use(new TrafficNetwork(Street(1.5)));
        for (var i = 0; i < 600 && traffic.Vehicles[0].Speed > TrafficSystem.TakeSpeed; i++) sim.Step();
        sim.Enqueue(new MoveCommand(One, traffic.Vehicles[0].Position, 0));
        sim.Enqueue(new TakeTrafficCar(One, fast));
        sim.Step();
        sim.Step();
        Check.Equal(0, traffic.Vehicles.Length);
        var taken = vehicles.VehicleOf(One) ?? throw new InvalidOperationException("not at the wheel");
        Check.That(street.IsStreet(taken.Id) && taken.Paint > 0 && !taken.Foreign, "a stolen car of the street");
        Check.That(sim.LastEvents.Any(e => e is CrimeCommitted { Kind: CrimeKind.Theft }), "theft");
    }

    [Test]
    public static void UpgradesAndAResprayShow()
    {
        var (sim, vehicles, _) = New(TuningParts.Exhaust);
        var own = vehicles.Spawn("mug", 2000, 0);
        sim.Enqueue(new MoveCommand(One, own.Position, 0));
        sim.Enqueue(new EnterVehicle(One, own.Id));
        Run(sim, 30);
        Check.Equal(TuningParts.Exhaust, own.Tuning);
        sim.Publish(new VehicleResprayed(One));
        sim.Step();
        var paint = own.Paint;
        Check.That(paint > 0, "painted");
        sim.Publish(new VehicleResprayed(One));
        sim.Step();
        Check.That(own.Paint != paint, "another colour");
    }

    [Test]
    public static void AQuietStreetCostsNoMemory()
    {
        var (sim, _, street) = New();
        Put(sim, 100);
        Run(sim, 60);
        var context = new SimContext(sim);
        Check.Equal(0L, Check.Allocated(() =>
        {
            for (var i = 0; i < 90; i++) street.Tick(context);
        }));
    }
}
