using Gde.Core;
using Gde.Linked.Craft;
using Gde.Terrain;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

/// <summary>The airliner leaves its stand on the built world and flies from the ground of Eelde (#1988).</summary>
public static class AirlinerRealWorldTests
{
    private static readonly PlayerId One = new(1);
    // the berth of data-src/craft/craft.json
    private const double StandX = 650, StandY = 11221, Heading = 0.889;

    [Test]
    public static void ItRollsFromTheStandAndLiftsOff()
    {
        var terrain = TerrainWorld.Open(Check.World());
        for (var x = -200.0; x <= 1600; x += 200)
        for (var y = 10200.0; y <= 11800; y += 200) terrain.Preload(x, y);
        var runway = EeldeRunway.Strip;
        var world = new AirfieldWorld(terrain, [new Strip(EeldeRunway.Id, runway.X, runway.Y, runway.Heading, runway.Length, runway.Width)]);
        var sim = new Simulation(seed: 7);
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), world) { AirlinerStand = new(StandX, StandY, Heading) };
        sim.Add(vehicles);
        sim.Join(One, "een");
        var plane = vehicles.Spawn("lijnvliegtuig", StandX, StandY, Heading, lent: true);
        var door = Boarding.Entry(plane.Spec, plane.X, plane.Y, plane.Heading);
        sim.Find(One)!.Position = new WorldPos(door.X, door.Y, plane.Z);
        sim.Enqueue(new EnterVehicle(One, plane.Id));
        sim.Step();
        Check.Equal((PlayerId?)One, plane.Driver);
        sim.Enqueue(new DriveCommand(One, Throttle: 1));
        var trail = "";
        for (var i = 0; i < 900 && plane.OnGround; i++)
        {
            sim.Step();
            if (i % 60 == 0) trail += $" {plane.X:0},{plane.Y:0} v{plane.Speed:0};";
        }
        Check.That(!plane.OnGround && plane.Health == 100, $"stuck or hit something, health {plane.Health:0}:" + trail);
    }
}
