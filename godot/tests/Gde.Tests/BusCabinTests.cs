using Gde.Core;
using Gde.Traffic;
using Gde.Transit;
using Gde.Vehicles;
using Boarding = Gde.Vehicles.Boarding;

namespace Gde.Tests;

/// <summary>Inside the buses: the chairs, walking the aisle, sitting and standing, and getting on one after another.</summary>
public static class BusCabinTests
{
    private static readonly VehicleCatalog Catalog = VehicleTests.Catalog();
    private static readonly string[] Buses = ["stadsbus", "streekbus", "midibus"];

    [Test]
    public static void ABusHasManyChairsAndEveryOneIsAPlaceOfTheVehicle()
    {
        foreach (var id in Buses)
        {
            var bus = BusInterior.Of(id);
            var places = Occupants.Places(Catalog[id]);
            Check.That(bus.Chairs.Count > 16, $"{id}: {bus.Chairs.Count} chairs");
            Check.Equal(bus.Chairs.Count, places.Length, id + ": no chair without a place");
            Check.Equal(bus.Chairs.Count, Boarding.SeatsOf(Catalog[id]), id + ": and no more seats than chairs");
            for (var i = 0; i < places.Length; i++)
                Check.That(places[i].Along == bus.Chairs[i].X && places[i].Right == bus.Chairs[i].Z, id + ": on its chair");
        }
    }

    [Test]
    public static void EveryChairIsReachedFromTheAisleAndNoneStandsInADoorway()
    {
        foreach (var id in Buses)
        {
            var bus = BusInterior.Of(id);
            for (var i = 1; i < bus.Chairs.Count; i++)
            {
                var (x, z) = BusInterior.Beside(bus, i);
                Check.That(BusInterior.CanStand(bus, x, z), $"{id}: beside chair {i}");
                foreach (var door in bus.Doors)
                    Check.That(bus.Chairs[i].Z < 0 || bus.Chairs[i].X < door.From - 0.2 || bus.Chairs[i].X > door.To + 0.2, $"{id}: chair {i} clear of the door");
            }
            // the aisle runs from the back to the driver
            var at = (X: BusInterior.Beside(bus, bus.Chairs.Count - 1).X, Z: 0.0);
            for (var i = 0; i < 400; i++) at = BusInterior.Walk(bus, at.X, at.Z, 0.05, 0);
            Check.That(at.X > bus.Chairs[0].X - 0.7, $"{id}: walked up to the front, {at.X:0.00}");
            Check.That(!BusInterior.CanStand(bus, 0, bus.HalfWidth), id + ": not through the wall");
        }
    }

    private static (Simulation Sim, VehicleSystem Vehicles, CabinSystem Cabin, Vehicle Bus) Table(int players)
    {
        var sim = new Simulation(seed: 3);
        var vehicles = new VehicleSystem(Catalog, new VehicleTests.TestWorld());
        var cabin = new CabinSystem(null, vehicles, () => 0.5);
        sim.Add(vehicles);
        sim.Add(cabin);
        var bus = vehicles.Spawn("stadsbus", 100, 100);
        for (var i = 1; i <= players; i++)
        {
            sim.Join(new PlayerId(i), "p" + i);
            sim.Find(new PlayerId(i))!.Position = bus.Position;
            sim.Enqueue(new EnterVehicle(new PlayerId(i), bus.Id, i - 1));
        }
        sim.Step();
        return (sim, vehicles, cabin, bus);
    }

    [Test]
    public static void APassengerStandsUpWalksAndSitsDownElsewhereWhileTheBusKeepsThem()
    {
        var (sim, _, cabin, bus) = Table(3);
        var two = new PlayerId(2);
        sim.Enqueue(new BusStandCommand(new PlayerId(1)));
        sim.Enqueue(new BusStandCommand(two));
        sim.Step();
        Check.That(!cabin.Standing(new PlayerId(1)), "the driver stays at the wheel");
        Check.That(cabin.Standing(two), "the passenger stands");
        var layout = BusInterior.Of("stadsbus");
        var free = layout.Chairs.Count - 1;
        sim.Enqueue(new BusWalkCommand(two, BusInterior.Beside(layout, free).X, 0, 1));
        sim.Enqueue(new BusWalkCommand(two, 99, 0, 1));
        sim.Step();
        Check.That(Math.Abs(cabin.Of(two)!.Value.X - BusInterior.Beside(layout, free).X) < 0.01, "walked, and not out of the bus");
        sim.Enqueue(new BusSitCommand(two, free));
        sim.Step();
        Check.Equal(free, bus.SeatOf(two), "on that chair");
        Check.That(!cabin.Standing(two), "sitting");
    }

    [Test]
    public static void ATakenChairStaysTakenButTheChairOfSomebodyWhoStandsCanBeHad()
    {
        var (sim, _, cabin, bus) = Table(3);
        PlayerId two = new(2), three = new(3);
        var layout = BusInterior.Of("stadsbus");
        sim.Enqueue(new BusStandCommand(two));
        sim.Step();
        sim.Enqueue(new BusWalkCommand(two, BusInterior.Beside(layout, 2).X, 0, 0));
        sim.Enqueue(new BusSitCommand(two, 2));
        sim.Step();
        Check.Equal(1, bus.SeatOf(two), "three sits there: refused");
        Check.That(cabin.Standing(two), "still standing");
        sim.Enqueue(new BusStandCommand(three));
        sim.Step();
        sim.Enqueue(new BusSitCommand(two, 2));
        sim.Step();
        Check.Equal(2, bus.SeatOf(two), "the chair of somebody who stands");
        Check.Equal(1, bus.SeatOf(three), "who gets the other one");
        Check.That(cabin.Standing(three) && cabin.Of(three)!.Value.Chair == 1, "and goes on standing");
    }

    [Test]
    public static void GettingOutForgetsWhereOneStoodAndTheSpotSurvivesASave()
    {
        var (sim, vehicles, cabin, _) = Table(2);
        var two = new PlayerId(2);
        sim.Enqueue(new BusStandCommand(two));
        sim.Step();
        var copy = new CabinSystem(null, vehicles, () => 0.5);
        copy.Load(System.Text.Json.Nodes.JsonNode.Parse(cabin.Save().ToJsonString())!);
        Check.Equal(cabin.Of(two), copy.Of(two), "the same spot after a save");
        sim.Enqueue(new ExitVehicle(two));
        for (var i = 0; i < 5; i++) sim.Step();
        Check.That(cabin.Of(two) is null, "out of the bus");
    }

    [Test]
    public static void PassengersGetInOneAfterAnotherAndWalkDownTheAisle()
    {
        var spec = Catalog["stadsbus"];
        var bus = new BoardVehicle(1, spec, new WorldPos(0, 0, 0), 0, 0);
        var watch = new BoardingWatch();
        var (seatA, seatB) = (Boarding.SeatsOf(spec) - 1, Boarding.SeatsOf(spec) - 2);
        var door = Boarding.Door(spec, seatA);
        var foot = bus.ToWorld((door.Along, door.Approach.Right + 1.5));
        watch.Observe(1, null, 0, foot, 0);
        watch.Observe(2, null, 0, foot, 0);
        watch.Observe(1, bus, seatA, default, 0.1);
        watch.Observe(2, bus, seatB, default, 0.1);
        double first = -1, second = -1;
        var aisle = new List<double>();
        for (var t = 0.1; t < 25; t += 0.05)
        {
            watch.Observe(1, bus, seatA, default, t);
            watch.Observe(2, bus, seatB, default, t);
            if (watch.TryPose(1, t, out var a) && a.Phase == BoardPhase.GetIn)
            {
                if (first < 0) first = t;
                var right = a.At.Y;
                if (Math.Abs(right) < 0.05) aisle.Add(a.At.X);
            }
            if (watch.TryPose(2, t, out var b) && b.Phase == BoardPhase.GetIn && second < 0) second = t;
        }
        Check.That(first > 0 && second > first + 0.9, $"one after another: {first:0.0} and {second:0.0}");
        Check.That(aisle.Count > 10 && aisle.Max() - aisle.Min() > 2, $"along the aisle: {aisle.Count}");
    }
}
