using Gde.Core;
using Gde.Pedestrians;
using Gde.Traffic;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

/// <summary>People who leave a car of the traffic become walkers of the world.</summary>
public static class BailOutTests
{
    private static readonly VehicleCatalog Catalog = VehicleTests.Catalog();

    private static NavGraph Street()
    {
        var graph = new NavGraph();
        for (var x = 0; x < 400; x += 10)
        {
            var (a, b) = (new NavNode(x, 100), new NavNode(x + 10, 100));
            graph.AddEdge(a, b, 10, 8.5, Access.Car | Access.Bike | Access.Foot);
            graph.AddEdge(b, a, 10, 8.5, Access.Car | Access.Bike | Access.Foot);
        }
        return graph;
    }

    private static int Riding(out int variant)
    {
        for (variant = 1; ; variant++)
        {
            var riding = Occupants.Passengers(variant, Catalog[TrafficRigs.Of(variant).Model]);
            if (riding >= 2) return riding;
        }
    }

    [Test]
    public static void ThoseWhoRodeAlongBecomeWalkersAfterACarjacking()
    {
        var riding = Riding(out var variant);
        var sim = new Simulation(3);
        var vehicles = new VehicleSystem(Catalog, new VehicleTests.TestWorld());
        var walkers = new PedestrianSystem(new WalkNetwork(Street()), new PedestrianEnvironment(), new PedestrianConfig { Vignettes = false, BaseCrowd = 0 });
        sim.Add(vehicles);
        sim.Add(walkers);
        sim.Add(new BailOutSystem(new TrafficSystem(new TrafficNetwork(Street()), new TrafficSettings { CarsPerPlayer = 0, BikesPerPlayer = 0 }), vehicles, walkers));
        sim.Publish(new TrafficCarTaken(new PlayerId(1), new WorldPos(100, 100), 0, variant));
        for (var i = 0; i < 2 / Simulation.TickSeconds; i++) sim.Step();
        Check.That(walkers.Count == riding, $"{walkers.Count} walkers for {riding} passengers");
    }

    [Test]
    public static void NobodyBailsOutOfATakenBike()
    {
        Riding(out var variant);
        var sim = new Simulation(3);
        var vehicles = new VehicleSystem(Catalog, new VehicleTests.TestWorld());
        var walkers = new PedestrianSystem(new WalkNetwork(Street()), new PedestrianEnvironment(), new PedestrianConfig { Vignettes = false, BaseCrowd = 0 });
        sim.Add(vehicles);
        sim.Add(walkers);
        sim.Add(new BailOutSystem(new TrafficSystem(new TrafficNetwork(Street()), new TrafficSettings { CarsPerPlayer = 0, BikesPerPlayer = 0 }), vehicles, walkers));
        sim.Publish(new TrafficCarTaken(new PlayerId(1), new WorldPos(100, 100), 0, variant, Bike: true));
        for (var i = 0; i < 2 / Simulation.TickSeconds; i++) sim.Step();
        Check.That(walkers.Count == 0, $"{walkers.Count} walkers beside a bike");
    }
}
