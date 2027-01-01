using Gde.Core;
using Gde.Vehicles;
using Gde.World;
using Surface = Gde.Vehicles.Surface;

namespace Gde.Tests;

/// <summary>The heli deck on the roof of the home tower: what comes down there stays there.</summary>
public static class TowerRoofTests
{
    // a street at 0 with the flat roof above it
    private sealed class Roofed : IVehicleWorld
    {
        public int Obstacles(double x, double y, double radius, Span<Obstacle> found) => 0;
        public Surface SurfaceAt(double x, double y) => Surface.Road;
        public double FuelPrice(double x, double y) => 0;
        public double LandingHeight(double x, double y, double z) =>
            HomeFootprint.InTower(x, y) && z >= HomeFootprint.RoofAbove - 1.5 ? HomeFootprint.RoofAbove : 0;
    }

    // nobody in it: the rotor runs down and it comes to rest on what is under it
    private static Vehicle Lowered((double X, double Y) spot, double from)
    {
        var sim = new Simulation(seed: 7);
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new Roofed());
        sim.Add(vehicles);
        var heli = vehicles.Spawn("wiekenwubbo", spot.X, spot.Y);
        (heli.Z, heli.OnGround, heli.Rotor) = (from, false, 1);
        for (var t = 0; t < 1800; t++) sim.Step();
        return heli;
    }

    [Test]
    public static void AHelicopterStaysOnTheRoofDeck()
    {
        var heli = Lowered(HomeFootprint.Deck, HomeFootprint.RoofAbove + 8);
        Check.That(heli.OnGround && Math.Abs(heli.Z - HomeFootprint.RoofAbove) < 0.01, $"on the deck, at {heli.Z}");
    }

    [Test]
    public static void BelowTheRoofTheStreetStaysTheGround()
    {
        var heli = Lowered(HomeFootprint.Deck, 10);
        Check.That(heli.OnGround && heli.Z < 0.01, $"in the street, at {heli.Z}");
    }

    [Test]
    public static void TheHatchAndTheDeckAreOnTheTower()
    {
        Check.That(HomeFootprint.InTower(HomeFootprint.Deck.X, HomeFootprint.Deck.Y), "deck");
        Check.That(HomeFootprint.InTower(HomeFootprint.HatchDoor.X, HomeFootprint.HatchDoor.Y), "in front of the hatch");
        Check.That(HomeFootprint.HatchRing.All(p => HomeFootprint.InTower(p.X, p.Y)), "hatch house");
    }
}
