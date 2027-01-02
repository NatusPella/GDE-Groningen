using System.Numerics;
using Gde.Core;
using Gde.Terrain;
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

    /// <summary>What the player walks on has to be in the baked tile too, at the height the game uses.</summary>
    [Test]
    public static void TheBakedTowerReachesItsRoofAndNothingStandsOnIt()
    {
        var world = Check.World();
        var roof = (float)TerrainWorld.Open(world).HomeRoof;
        var (i, j) = ((int)Math.Floor((HomeFootprint.Deck.X - 330) / 1000), (int)Math.Floor((HomeFootprint.Deck.Y - 75) / 1000));
        var manifest = System.Text.Json.Nodes.JsonNode.Parse(File.ReadAllText(Path.Combine(world, "manifest.json")))!;
        var key = (string)manifest["Tiles"]!.AsArray().First(t => (int)t!["I"]! == i && (int)t["J"]! == j)!["Key"]!;
        var (ox, oy) = (i * 1000 + 330, j * 1000 + 75);
        var meshes = BakedTileFile.Read(Path.Combine(world, key + ".gtl")).SelectMany(c => c.Meshes)
            .Where(m => m.Kind is MeshKind.BuildingNear or MeshKind.BuildingDetail).ToList();

        foreach (var spot in new[] { HomeFootprint.Deck, HomeFootprint.HatchDoor, HomeFootprint.Centre })
        {
            var at = new Vector2((float)(spot.X - ox), (float)(spot.Y - oy));
            var floor = meshes.Any(m => Enumerable.Range(0, m.Indices.Count / 3).Any(t =>
            {
                var (a, b, c) = (m.Positions[m.Indices[t * 3]], m.Positions[m.Indices[t * 3 + 1]], m.Positions[m.Indices[t * 3 + 2]]);
                return Math.Abs(a.Y - roof) < 0.3 && Math.Abs(b.Y - roof) < 0.3 && Math.Abs(c.Y - roof) < 0.3
                    && Over(at, new(a.X, a.Z), new(b.X, b.Z), new(c.X, c.Z));
            }));
            Check.That(floor, $"a roof floor at {roof:0.0} m under {spot.X:0.0},{spot.Y:0.0}");
        }

        // where one walks nothing of the baker sticks up: the parapet, the hatch house and the deck are the game's own
        var high = meshes.SelectMany(m => m.Positions).Where(p => p.Y > roof + 0.3 && Inward(p.X + ox, p.Z + oy) > 0.35).ToList();
        Check.That(high.Count == 0, $"{high.Count} points on the roof, up to {high.Select(p => p.Y - roof).DefaultIfEmpty().Max():0.0} m above it");
    }

    // metres inside the edge of the tower, 0 outside it
    private static double Inward(double x, double y)
    {
        if (!HomeFootprint.InTower(x, y)) return 0;
        var ring = HomeFootprint.Tower;
        return Enumerable.Range(0, ring.Length).Min(i =>
        {
            var (a, b) = (ring[i], ring[(i + 1) % ring.Length]);
            double dx = b.X - a.X, dy = b.Y - a.Y;
            var t = Math.Clamp(((x - a.X) * dx + (y - a.Y) * dy) / (dx * dx + dy * dy), 0, 1);
            return Math.Sqrt(Math.Pow(x - a.X - t * dx, 2) + Math.Pow(y - a.Y - t * dy, 2));
        });
    }

    private static bool Over(Vector2 p, Vector2 a, Vector2 b, Vector2 c)
    {
        static float Side(Vector2 p, Vector2 a, Vector2 b) => (b.X - a.X) * (p.Y - a.Y) - (b.Y - a.Y) * (p.X - a.X);
        float s = Side(p, a, b), t = Side(p, b, c), u = Side(p, c, a);
        return (s >= 0 && t >= 0 && u >= 0) || (s <= 0 && t <= 0 && u <= 0);
    }

    /// <summary>Up the stairs on to the roof, down again and out of the front door: the player stands in the street.</summary>
    [Test]
    public static void AfterTheRoofTheFrontDoorLeadsToTheStreet()
    {
        var godot = Environment.GetEnvironmentVariable("GDE_GODOT") is { Length: > 0 } exe ? exe : throw new Skip("GDE_GODOT not set");
        var world = Check.World();
        var folder = Directory.CreateTempSubdirectory("gde-roof").FullName;
        var start = new System.Diagnostics.ProcessStartInfo(godot) { UseShellExecute = false, RedirectStandardOutput = true };
        // nothing of the person who runs the test
        start.Environment["APPDATA"] = folder;
        start.Environment["XDG_DATA_HOME"] = folder;
        foreach (var argument in (string[])["--headless", "--audio-driver", "Dummy", "--path", Path.Combine(RulesSource.Godot, "src", "Gde.Game"), "--",
            $"--data={world}", "--no-films", "--no-error-log", "--at=-1292,-1078",
            "--open=tower:roof@4,state@6,tower:lobby@8,state@14,quit@15", "--press=E@11"])
            start.ArgumentList.Add(argument);
        using var game = System.Diagnostics.Process.Start(start)!;
        var output = game.StandardOutput.ReadToEndAsync();
        if (!game.WaitForExit(300_000))
        {
            game.Kill(true);
            Check.That(false, "the game did not stop");
        }
        var heights = System.Text.RegularExpressions.Regex.Matches(output.Result, @"at -?\d+[.,]\d,-?\d+[.,]\d,(-?\d+)[.,]\d, driving")
            .Select(m => int.Parse(m.Groups[1].Value)).ToList();
        Check.Equal(2, heights.Count);
        Check.That(heights[0] > 60, $"first on the roof, at {heights[0]} m");
        Check.That(Math.Abs(heights[1]) < 5, $"then on the pavement, at {heights[1]} m");
    }

    [Test]
    public static void RunningWorksIndoorsToo()
    {
        Check.Equal(2.2, Gde.Economy.TowerBuilding.IndoorPace(2.2, false));
        Check.That(Gde.Economy.TowerBuilding.IndoorPace(2.2, true) > 4, "faster with the run key");
        var source = File.ReadAllText(Path.Combine(SideJobRuleTests.Root(), "src", "Gde.Game", "Street", "HomeRoomView.Hall.cs"));
        Check.That(source.Contains("IndoorPace(HallPace, Running)"), "the corridors and stairs use it");
    }

    [Test]
    public static void TheHatchAndTheDeckAreOnTheTower()
    {
        Check.That(HomeFootprint.InTower(HomeFootprint.Deck.X, HomeFootprint.Deck.Y), "deck");
        Check.That(HomeFootprint.InTower(HomeFootprint.HatchDoor.X, HomeFootprint.HatchDoor.Y), "in front of the hatch");
        Check.That(HomeFootprint.HatchRing.All(p => HomeFootprint.InTower(p.X, p.Y)), "hatch house");
    }
}
