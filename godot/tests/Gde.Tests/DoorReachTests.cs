using Gde.Breakables;
using Gde.Core;
using Gde.Interiors;
using Gde.Linked.Interiors;
using Gde.Moves;
using Gde.Terrain;
using Gde.World;

namespace Gde.Tests;

/// <summary>Over the built world of GDE_BAKED: a walker on foot can get to every front door that leads into rooms.</summary>
public static class DoorReachTests
{
    // metres either side of the middle of the door in which the rooms take over (InteriorController)
    private const double DoorHalf = 0.6;

    private static string Baked() =>
        Environment.GetEnvironmentVariable("GDE_BAKED") is { Length: > 0 } dir ? dir : throw new Skip("GDE_BAKED not set");

    /// <summary>The doors within 300 m of the middle of the city; GDE_DOORS=all walks to every door of the province, all/20 of every twentieth tile.</summary>
    [Test]
    public static void EveryDoorByTheStartCanBeReachedOnFoot()
    {
        var directory = Baked();
        var asked = Environment.GetEnvironmentVariable("GDE_DOORS") ?? "";
        var all = asked.StartsWith("all");
        // all/20 looks at every twentieth tile
        var every = asked.Split('/') is [_, var n] ? int.Parse(n) : 1;
        var tiles = WorldIndex.Open(directory);
        var streets = NavGraph.Load(directory);
        var centres = all
            ? tiles.Tiles.Keys.OrderBy(k => k.I).ThenBy(k => k.J).Where((_, n) => n % every == 0).Select(k => (Key: (k.I, k.J), At: Middle(k.I, k.J))).ToList()
            : [(Key: (0, 0), At: new WorldPos(0, 0))];
        BuildingIndex? index = null;
        TerrainWorld? world = null;
        BreakableSystem? props = null;
        var found = new List<long>();
        var closed = new List<string>();
        var (doors, shut, since) = (0, 0, 0);
        var done = 0;
        foreach (var (key, at) in centres)
        {
            if (all && ++done % 25 == 0) Console.WriteLine($"  tile {done}/{centres.Count}: {doors} doors, {shut} out of reach");
            // fresh now and then: the whole province at once does not fit
            if (index is null || ++since > 40)
            {
                since = 0;
                index = BuildingIndex.Load(directory, InteriorSupport.Content, streets, tiles, Path.Combine(directory, "interiors"));
                world = TerrainWorld.Open(directory);
                props = new BreakableSystem(new Gde.Vehicles.VehicleSystem(VehicleTests.Catalog(), new VehicleTests.TestWorld()), new PropField());
                props.Field.Open(directory);
            }
            index.Around(at.X, at.Y, all ? 500 : 300, found);
            foreach (var id in found)
            {
                var info = index.Info(id)!;
                var centre = new WorldPos(info.Ring.Average(p => p.X), info.Ring.Average(p => p.Y));
                if (all ? WorldIndex.TileOf(centre.X, centre.Y) != key : centre.DistanceTo(at) > 300) continue;
                if (index.Plan(id) is not { } plan) continue;
                doors++;
                while (!props!.Field.Loaded(plan.Door.X, plan.Door.Y, 10)) Thread.Sleep(1);
                var why = !Reaches(world!, props, plan) ? "outside" : !Enters(plan.Layout) ? "inside" : null;
                if (why is null) continue;
                shut++;
                closed.Add(FormattableString.Invariant($"{why} {plan.Key} {plan.Door.X:0.0},{plan.Door.Y:0.0} n={plan.Frame.Nx:0.00},{plan.Frame.Ny:0.00}"));
            }
        }
        Console.WriteLine($"  {doors} doors, {shut} out of reach");
        if (Environment.GetEnvironmentVariable("GDE_DOORS_LIST") is { Length: > 0 } file) File.WriteAllLines(file, closed);
        Check.That(doors > 0, "no doors here");
        // what is left faces a walled yard, or stands under something the list of buildings does not have
        Check.That(shut <= (all ? doors / 200 : 9), $"{shut} of {doors} doors out of reach: {string.Join("; ", closed.Take(20))}");
    }

    private static WorldPos Middle(int i, int j)
    {
        // the tile grid of the world, turned back into metres
        var (i0, j0) = WorldIndex.TileOf(0, 0);
        double x = (i - i0) * 1000.0, y = (j - j0) * 1000.0;
        while (WorldIndex.TileOf(x, y).I > i) x -= 100;
        while (WorldIndex.TileOf(x, y).I < i) x += 100;
        while (WorldIndex.TileOf(x, y).J > j) y -= 100;
        while (WorldIndex.TileOf(x, y).J < j) y += 100;
        var (left, bottom) = (x, y);
        while (WorldIndex.TileOf(left - 10, y).I == i) left -= 10;
        while (WorldIndex.TileOf(x, bottom - 10).J == j) bottom -= 10;
        return new WorldPos(left + 500, bottom + 500);
    }

    private const double Grid = 0.2, Away = 8;

    // whether the doorway connects to the open a few metres off, on foot and by any way round: what somebody
    // stopped by another building, a fence or street furniture could not walk
    private static bool Reaches(TerrainWorld world, BreakableSystem props, InteriorPlan plan)
    {
        var seeds = new List<(int, int)>();
        for (var u = -2; u <= 2; u++)
        for (var v = -5; v <= -2; v++)
            seeds.Add((u, v));
        // the rooms start behind the facade
        return Flood(world, props, (u, v) => plan.Frame.ToWorld(u * Grid, v * Grid), seeds, (_, v) => v < 0);
    }

    // from the doorway outwards with the steps of the walker, over a grid turned the way the door is
    private static bool Flood(TerrainWorld world, BreakableSystem props, Func<double, double, WorldPos> place,
        IEnumerable<(int U, int V)> seeds, Func<int, int, bool> within)
    {
        const double Body = 0.4;
        var seen = new HashSet<(int, int)>();
        var open = new Queue<(int U, int V)>();
        foreach (var (u, v) in seeds)
        {
            var at = place(u, v);
            if (!world.InBuilding(at.X, at.Y) && seen.Add((u, v))) open.Enqueue((u, v));
        }
        while (open.TryDequeue(out var cell))
        {
            if (Math.Sqrt(cell.U * cell.U + cell.V * cell.V) * Grid >= Away) return true;
            var a = place(cell.U, cell.V);
            var height = world.GroundHeight(a.X, a.Y);
            foreach (var (du, dv) in ((int, int)[])[(1, 0), (-1, 0), (0, 1), (0, -1)])
            {
                var next = (U: cell.U + du, V: cell.V + dv);
                if (!within(next.U, next.V) || seen.Contains(next)) continue;
                var b = place(next.U, next.V);
                var reach = place(cell.U + du * (1 + Body / Grid), cell.V + dv * (1 + Body / Grid));
                if (world.InBuilding(b.X, b.Y) || !world.Clear(a.X, a.Y, reach.X, reach.Y, height) || world.IsDeepWater(b.X, b.Y)) continue;
                double x = b.X, y = b.Y;
                props.Push(ref x, ref y, height, OnFoot.Radius, 2.4, false);
                if (Math.Abs(x - b.X) + Math.Abs(y - b.Y) > 0.1) continue;
                seen.Add(next);
                open.Enqueue(next);
            }
        }
        return false;
    }

    // past the doorway there is floor to go on to
    private static bool Enters(Layout layout)
    {
        for (var u = -DoorHalf; u <= DoorHalf + 1e-9; u += 0.1)
            if (layout.Free(u, layout.Hall.V0 + Layout.Radius + 0.05)) return true;
        return false;
    }

    /// <summary>The hand made halls too: at least one of their doors is reached from the street.</summary>
    [Test]
    public static void EveryHallCanBeReachedOnFoot()
    {
        var directory = Baked();
        // the game draws the Forum and walks it itself
        var halls = HallSet.Load(Path.Combine(directory, "interiors", "halls.bin")).Without("forum");
        var world = TerrainWorld.Open(directory);
        var props = new BreakableSystem(new Gde.Vehicles.VehicleSystem(VehicleTests.Catalog(), new VehicleTests.TestWorld()), new PropField());
        props.Field.Open(directory);
        var shut = new List<string>();
        // a home of the story without a door to the street is entered by a press, not on foot
        foreach (var hall in halls.All.Where(h => h.Rooms.Any(r => r.Door)))
        {
            var reached = false;
            foreach (var room in hall.Rooms.Where(r => r.Door))
            {
                while (!props.Field.Loaded(room.X, room.Y, 10)) Thread.Sleep(1);
                WorldPos Place(double u, double v) =>
                    new(room.X + (u * room.Ux - v * room.Uy) * Grid, room.Y + (u * room.Uy + v * room.Ux) * Grid);
                var seeds = new List<(int, int)>();
                int along = (int)(room.HalfLength / Grid), across = (int)(room.HalfWidth / Grid);
                for (var u = -along; u <= along; u++)
                for (var v = -across; v <= across; v++)
                    seeds.Add((u, v));
                reached |= Flood(world, props, Place, seeds, (_, _) => true);
            }
            if (!reached) shut.Add(FormattableString.Invariant($"{hall.Id} {hall.X:0},{hall.Y:0}"));
        }
        Console.WriteLine($"  {halls.All.Count} halls ({string.Join(' ', halls.All.Select(h => h.Id + ":" + h.Rooms.Count(r => r.Door)))}), out of reach: {string.Join("; ", shut)}");
        Check.That(halls.All.Count > 0, "no halls");
        Check.That(shut.Count == 0, $"halls out of reach: {string.Join("; ", shut)}");
    }
}
