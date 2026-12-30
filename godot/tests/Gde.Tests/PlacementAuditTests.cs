using System.Text.Json;
using Gde.Province;
using Gde.Terrain;
using Gde.Traffic;
using Gde.Transit;
using Gde.World;

namespace Gde.Tests;

/// <summary>
/// Do signs, lights, level crossings and matrix signs stand where they stand in reality? Compares the built world
/// (GDE_WORLD, default godot/data/wereld) with the measured data in game/data and the OpenStreetMap spots in
/// data-src/roads, and prints a count per type. Signs also need GDE_SCENERY, the export the world was baked with.
/// </summary>
public static class PlacementAuditTests
{
    private static string Data(string file) => Path.Combine(RulesSource.Godot, "..", "game", "data", file);

    private static double Distance(double ax, double ay, double bx, double by) => Math.Sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));

    private static Dictionary<(int, int), List<T>> Grid<T>(IEnumerable<T> items, Func<T, (double X, double Y)> at)
    {
        var grid = new Dictionary<(int, int), List<T>>();
        foreach (var item in items)
        {
            var (x, y) = at(item);
            var key = ((int)Math.Floor(x / 50), (int)Math.Floor(y / 50));
            (grid.TryGetValue(key, out var list) ? list : grid[key] = []).Add(item);
        }
        return grid;
    }

    private static IEnumerable<T> Around<T>(Dictionary<(int, int), List<T>> grid, double x, double y)
    {
        int i = (int)Math.Floor(x / 50), j = (int)Math.Floor(y / 50);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
            if (grid.TryGetValue((a, b), out var list))
                foreach (var item in list) yield return item;
    }

    [Test]
    public static void RealTrafficSignsStandOnTheirSpot()
    {
        var file = Environment.GetEnvironmentVariable("GDE_SCENERY") is { Length: > 0 } f ? f : throw new Skip("GDE_SCENERY not set");
        using var export = JsonDocument.Parse(File.ReadAllText(file));
        using var boards = JsonDocument.Parse(File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "scenery", "signs.json")));
        var root = boards.RootElement;
        var catalogue = (root.TryGetProperty("catalog", out var inner) ? inner : root).EnumerateObject().Select(p => p.Name).ToHashSet();
        var signs = export.RootElement.GetProperty("signs").EnumerateArray()
            .Select(s => (X: s[0].GetDouble(), Y: s[1].GetDouble(), A: s[2].GetDouble(), Id: s[4].GetString()!)).ToList();
        var grid = Grid(signs, s => (s.X, s.Y));
        var used = new HashSet<(double, double, string)>();
        int exact = 0, aside = 0, turned = 0, unknown = 0, missing = 0, outside = 0;
        var tiles = WorldIndex.Open(World()).Tiles;
        var real = StreetPictureData.Read(Path.Combine(RulesSource.Godot, "data-src", "scenery", "mapillary_borden.json.gz"));
        foreach (var r in real)
        {
            if (!catalogue.Contains(r.Kind))
            {
                unknown++;
                continue;
            }
            if (!tiles.ContainsKey(((int)Math.Floor((r.X - WorldIndex.OriginX) / WorldIndex.TileM), (int)Math.Floor((r.Y - WorldIndex.OriginY) / WorldIndex.TileM))))
            {
                outside++;
                continue;
            }
            var near = Around(grid, r.X, r.Y).Where(s => s.Id == r.Kind).Select(s => (Sign: s, D: Distance(s.X, s.Y, r.X, r.Y)))
                .Where(s => s.D <= 14.5).OrderBy(s => s.D).FirstOrDefault();
            if (near.Sign.Id is null)
            {
                missing++;
                continue;
            }
            used.Add((near.Sign.X, near.Sign.Y, near.Sign.Id));
            if (near.D <= 0.5) exact++;
            else aside++;
            if (r.Heading is not null)
            {
                var (fx, fy) = r.Face;
                if (Math.Cos(near.Sign.A) * fx + Math.Sin(near.Sign.A) * fy < Math.Cos(Math.PI / 4)) turned++;
            }
        }
        var rules = signs.Count(s => !used.Contains((s.X, s.Y, s.Id)));
        Console.WriteLine($"  signs: {real.Count} real (city), {exact} within 0.5 m, {aside} within 14.5 m, {missing} missing, {outside} outside the built world, {unknown} without a picture in the catalogue, "
            + $"{turned} turned more than 45 degrees; {signs.Count} in the world, {rules} of them placed by rules");
        Check.That(missing <= real.Count / 50, $"{missing} real signs missing");
    }

    [Test]
    public static void TrafficLightsStandWhereTheyAre()
    {
        var world = World();
        var network = SignalTests.Whole(world);
        var pictured = StreetPictureData.Read(Data("mapillary_meubilair.json.gz"));
        var (posts, lines) = SignalPlacement.Plan(network, pictured);
        var controllers = network.Signals.Controllers;
        var at = Grid(controllers, c => (c.X, c.Y));
        var osm = RoadFeatures.Shipped.Signals;
        var covered = osm.Count(s => Around(at, s.X, s.Y).Any(c => Distance(c.X, c.Y, s.X, s.Y) <= TrafficMap.RealSignalReach));
        var unreal = controllers.Count(c => !RoadFeatures.Shipped.SignalNear(c.X, c.Y, 100));
        Console.WriteLine($"  lights: {osm.Count} mapped in OpenStreetMap, {covered} with a controller within {TrafficMap.RealSignalReach} m; "
            + $"{controllers.Count} controllers, {unreal} without a mapped light within 100 m; {lines.Count} stop lines");
        foreach (var (kind, type) in new[] { ("verkeerslicht", SignalPostKind.Car), ("voetgangerslicht", SignalPostKind.Pedestrian) })
        {
            var all = pictured.Where(t => t.Kind == kind).ToList();
            var near = all.Count(t => Around(at, t.X, t.Y).Any(c => Distance(c.X, c.Y, t.X, t.Y) <= 40));
            var grid = Grid(posts.Where(p => p.Kind == type), p => (p.X, p.Y));
            var stood = all.Count(t => Around(grid, t.X, t.Y).Any(p => Distance(p.X, p.Y, t.X, t.Y) <= 3));
            Console.WriteLine($"  {kind}: {all.Count} pictured (city), {near} within 40 m of a controller, {stood} with a post within 3 m; "
                + $"{posts.Count(p => p.Kind == type)} posts, {posts.Count(p => p.Kind == type && !p.Real)} placed by rules");
        }
        Console.WriteLine($"  bike posts (by rule): {posts.Count(p => p.Kind == SignalPostKind.Bike)}");
        var terrain = TerrainWorld.Open(world);
        var (planned, _) = SignalPlacement.Plan(network, pictured, terrain.OnCarriageway);
        var inside = posts.Count(p => terrain.OnCarriageway(p.X, p.Y));
        Console.WriteLine($"  in a driving lane: {inside} of {posts.Count} posts as pictured or ruled, "
            + $"{planned.Count(p => terrain.OnCarriageway(p.X, p.Y))} of {planned.Count} after moving them aside");
        var cars = Grid(planned.Where(p => p.Kind == SignalPostKind.Car), p => (p.X, p.Y));
        Console.WriteLine($"  after moving aside: {pictured.Count(t => t.Kind == "verkeerslicht" && Around(cars, t.X, t.Y).Any(p => Distance(p.X, p.Y, t.X, t.Y) <= 3))} pictured car lights with a post within 3 m");
        Console.WriteLine($"  car posts on a pictured spot: {planned.Count(p => p.Kind == SignalPostKind.Car && p.Real)} of {planned.Count(p => p.Kind == SignalPostKind.Car)}");
        var (poles, pairs, clusters, largest) = Clusters(planned);
        Console.WriteLine($"  poles: {poles}, {pairs} pairs within {SignalPlacement.OnePole} m of each other, {clusters} clusters of more than 3 poles (3 m apart), largest {largest}");
        Check.Equal(0, pairs, "poles standing doubled");
        Check.Equal(0, unreal, "controllers without a real light");
        Check.That(covered >= osm.Count * 7 / 10, $"only {covered} of {osm.Count} mapped lights work");
    }

    [Test]
    public static void LevelCrossingsStandWhereTheyAre()
    {
        var sites = RailData.Load(World()).Crossings;
        var mapped = RoadFeatures.Shipped.LevelCrossings;
        var grid = Grid(sites, s => (s.X, s.Y));
        var lost = mapped.Where(m => !Around(grid, m.X, m.Y).Any(s => Distance(s.X, s.Y, m.X, m.Y) <= 30)).ToList();
        var spots = Grid(mapped, m => (m.X, m.Y));
        var extra = sites.Where(s => !Around(spots, s.X, s.Y).Any(m => Distance(s.X, s.Y, m.X, m.Y) <= 30)).ToList();
        Console.WriteLine($"  level crossings: {mapped.Count} mapped in OpenStreetMap (one per track), {mapped.Count - lost.Count} with a crossing within 30 m; "
            + $"{sites.Count} in the world, {extra.Count} without a mapped one");
        foreach (var m in lost.Take(12)) Console.WriteLine($"    missing at {m.X:F0},{m.Y:F0}");
        foreach (var s in extra.Take(12)) Console.WriteLine($"    not mapped: {s.X:F0},{s.Y:F0}");
    }

    [Test]
    public static void MatrixSignsAreAllThere()
    {
        var network = MsiNetwork.Parse(File.ReadAllText(Data("msi_groningen.json")));
        using var roads = JsonDocument.Parse(File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "roads", "osm-road-features.json")));
        var segments = roads.RootElement.GetProperty("motorways").EnumerateArray()
            .SelectMany(w => w.GetProperty("pts").EnumerateArray().Select(p => (X: p[0].GetDouble(), Y: p[1].GetDouble()))
                .ToList() is var p ? p.Zip(p.Skip(1)) : []).ToList();
        double Road(double x, double y) => segments.Min(s =>
        {
            double dx = s.Second.X - s.First.X, dy = s.Second.Y - s.First.Y;
            var t = Math.Clamp(((x - s.First.X) * dx + (y - s.First.Y) * dy) / Math.Max(1e-6, dx * dx + dy * dy), 0, 1);
            return Distance(x, y, s.First.X + dx * t, s.First.Y + dy * t);
        });
        var off = network.Portals.Select(p => Road(p.X, p.Y)).ToList();
        Console.WriteLine($"  matrix signs: {network.Portals.Count} gantries and {network.Drips.Count} text panels of NDW, all in the game; "
            + $"{off.Count(d => d <= 15)} gantries within 15 m of a fast carriageway, {off.Count(d => d <= 45)} within 45 m");
    }

    private static uint Packed(int hex) => (uint)(((hex >> 16) & 255) | (hex & 0xff00) | ((hex & 255) << 16));

    // pavement, yellow brick, island top, kerb stone and verge (Roads.cs, RoadFeatureMeshes.cs)
    private static readonly Dictionary<uint, string> NotForCars = new()
    {
        [Packed(0x999388)] = "pavement", [Packed(0x8d8a84)] = "island", [Packed(0xd9d7cf)] = "kerb", [Packed(0x5f7a3c)] = "verge",
    };

    private static bool Grassy(uint colour) => ((colour >> 8) & 255) > (colour & 255) + 15 && ((colour >> 8) & 255) > ((colour >> 16) & 255) + 15;

    private static float? At((System.Numerics.Vector3 A, System.Numerics.Vector3 B, System.Numerics.Vector3 C, uint Colour) t, float x, float y)
    {
        var d = (t.B.Z - t.C.Z) * (t.A.X - t.C.X) + (t.C.X - t.B.X) * (t.A.Z - t.C.Z);
        if (Math.Abs(d) < 1e-6) return null;
        var u = ((t.B.Z - t.C.Z) * (x - t.C.X) + (t.C.X - t.B.X) * (y - t.C.Z)) / d;
        var v = ((t.C.Z - t.A.Z) * (x - t.C.X) + (t.A.X - t.C.X) * (y - t.C.Z)) / d;
        return u < 0 || v < 0 || u + v > 1 ? null : u * t.A.Y + v * t.B.Y + (1 - u - v) * t.C.Y;
    }

    /// <summary>Nothing for people on foot and no verge or island lies over a lane of a main road.</summary>
    [Test]
    public static void NothingCoversTheLanesOfTheMainRoads()
    {
        var world = World();
        var index = WorldIndex.Open(world);
        var baked = index.Tiles.Values.Where(t => File.Exists(Path.Combine(world, t.Key + ".gtl"))).ToList();
        if (baked.Count == 0) throw new Skip("no baked tiles");
        var samples = 0;
        var hits = new List<(double X, double Y, string What)>();
        foreach (var content in WorldIndex.Read(baked.OrderBy(t => (t.I, t.J))))
        {
            double x0 = WorldIndex.OriginX + content.Tile.I * WorldIndex.TileM, y0 = WorldIndex.OriginY + content.Tile.J * WorldIndex.TileM;
            // the triangles of the ground meshes on a grid of 4 m
            var grid = new Dictionary<(int, int), List<(System.Numerics.Vector3 A, System.Numerics.Vector3 B, System.Numerics.Vector3 C, uint Colour)>>();
            foreach (var cell in BakedTileFile.Read(Path.Combine(world, content.Tile.Key + ".gtl")))
            foreach (var mesh in cell.Meshes.Where(m => m.Kind == MeshKind.Ground))
                for (var k = 0; k + 2 < mesh.Indices.Count; k += 3)
                {
                    var (a, b, c) = (mesh.Positions[mesh.Indices[k]], mesh.Positions[mesh.Indices[k + 1]], mesh.Positions[mesh.Indices[k + 2]]);
                    var triangle = (a, b, c, mesh.Colors[mesh.Indices[k]] & 0xffffff);
                    for (var i = (int)Math.Floor(Math.Min(a.X, Math.Min(b.X, c.X)) / 4); i <= (int)Math.Floor(Math.Max(a.X, Math.Max(b.X, c.X)) / 4); i++)
                    for (var j = (int)Math.Floor(Math.Min(a.Z, Math.Min(b.Z, c.Z)) / 4); j <= (int)Math.Floor(Math.Max(a.Z, Math.Max(b.Z, c.Z)) / 4); j++)
                        (grid.TryGetValue((i, j), out var list) ? list : grid[(i, j)] = []).Add(triangle);
                }
            foreach (var row in content.Roads.Where(r => r.Rank >= 3 && !r.Bridge && (r.Access & Access.Car) != 0))
            {
                double dx = row.B.X - row.A.X, dy = row.B.Y - row.A.Y, length = Math.Sqrt(dx * dx + dy * dy);
                if (length < 0.5) continue;
                for (var along = 2.0; along < length; along += 4)
                    foreach (var side in row.OneWay ? new[] { -1.2, 0, 1.2 } : [-1.6, 1.6])
                    {
                        double x = row.A.X + dx * along / length - dy / length * side - x0, y = row.A.Y + dy * along / length + dx / length * side - y0;
                        if (!grid.TryGetValue(((int)Math.Floor(x / 4), (int)Math.Floor(y / 4)), out var list)) continue;
                        float top = float.MinValue;
                        uint colour = 0;
                        foreach (var t in list)
                        {
                            var d = (t.B.Z - t.C.Z) * (t.A.X - t.C.X) + (t.C.X - t.B.X) * (t.A.Z - t.C.Z);
                            if (Math.Abs(d) < 1e-6) continue;
                            var u = ((t.B.Z - t.C.Z) * ((float)x - t.C.X) + (t.C.X - t.B.X) * ((float)y - t.C.Z)) / d;
                            var v = ((t.C.Z - t.A.Z) * ((float)x - t.C.X) + (t.A.X - t.C.X) * ((float)y - t.C.Z)) / d;
                            if (u < 0 || v < 0 || u + v > 1) continue;
                            var height = u * t.A.Y + v * t.B.Y + (1 - u - v) * t.C.Y;
                            if (height > top) (top, colour) = (height, t.Colour);
                        }
                        if (top == float.MinValue) continue;
                        // on a lane: there is paving under it, not grass, and it is not a viaduct passing overhead
                        var below = list.Where(t => !NotForCars.ContainsKey(t.Colour) && At(t, (float)x, (float)y) is not null)
                            .Select(t => (H: At(t, (float)x, (float)y)!.Value, t.Colour)).OrderByDescending(v => v.H).FirstOrDefault();
                        if (below.Colour == 0 || Grassy(below.Colour) || top - below.H > 2.5f) continue;
                        samples++;
                        if (NotForCars.TryGetValue(colour, out var what))
                        {
                            hits.Add((x + x0, y + y0, what));
                        }
                    }
            }
        }
        Console.WriteLine($"  lanes of main roads: {samples} samples in {baked.Count} baked tiles, {hits.Count} covered "
            + string.Join(", ", hits.GroupBy(h => h.What).Select(g => $"{g.Key} {g.Count()}")));
        foreach (var h in hits.Take(6)) Console.WriteLine($"    {h.What} at {h.X:F0},{h.Y:F0}");
        Check.That(hits.Count <= samples / 500, $"{hits.Count} of {samples} samples on a lane are covered");
    }

    // every gantry of the province, exit boards and matrix signs: legs beside the road, an arrow or board above a lane
    // of the road for each lane, as wide as the number of lanes asks. "Before" is the old rule: centred on the spot
    [Test]
    public static void GantriesStandOverTheirLanes()
    {
        var terrain = TerrainWorld.Open(World());
        var spots = RoadFeatures.Shipped.Exits.Where(e => e.Gantry is not null)
            .Select(e => (Kind: "exit", X: e.Gantry!.Value.X, Y: e.Gantry!.Value.Y, e.Gantry!.Value.Ux, e.Gantry!.Value.Uy, Lanes: e.ThroughLanes + e.ExitLanes, To: e.Split))
            .Concat(MsiNetwork.Parse(File.ReadAllText(Data("msi_groningen.json"))).Portals
                .Select(p => (Kind: "matrix", p.X, p.Y, p.Ux, p.Uy, p.Lanes, To: new RoadSpot(p.X, p.Y, p.Ux, p.Uy))))
            .ToList();
        var (before, after, narrow, outside) = (0, 0, 0, 0);
        var worst = new List<string>();
        foreach (var spot in spots)
        {
            terrain.Preload(spot.X, spot.Y);
            bool Good(double x, double y, double left, double right, double[] lanes, double width)
            {
                var (rx, ry) = (-spot.Uy, spot.Ux);
                return !terrain.OnRoad(x + rx * left, y + ry * left) && !terrain.OnRoad(x + rx * right, y + ry * right)
                    && lanes.All(l => terrain.OnRoad(x + rx * l, y + ry * l)) && width >= GantryFit.LeastLane * lanes.Length;
            }
            var half = spot.Lanes * 3.5 / 2;
            var old = Enumerable.Range(0, spot.Lanes).Select(i => (i - (spot.Lanes - 1) / 2.0) * 3.5).ToArray();
            if (!Good(spot.X, spot.Y, -half - 1.6, half + 1.6, old, half * 2)) before++;
            // the exit gantry may move on towards the split until the road holds its lanes
            var reach = Distance(spot.X, spot.Y, spot.To.X, spot.To.Y);
            GantrySpan? best = null;
            var (bx, by) = (spot.X, spot.Y);
            for (var forward = 0.0; forward == 0 || forward < reach - 20; forward += 10)
            {
                double x = spot.X + spot.Ux * forward, y = spot.Y + spot.Uy * forward;
                if (GantryFit.Fit(terrain.OnRoad, terrain.OnRoad, x, y, spot.Ux, spot.Uy, spot.Lanes) is not { } fit) continue;
                if (best is null || fit.Width > best.Width + 0.5) (best, bx, by) = (fit, x, y);
                if (fit.Width >= spot.Lanes * 3) break;
            }
            if (best is null) outside++;
            else if (best.LaneWidth < GantryFit.LeastLane) narrow++;
            else if (!Good(bx, by, best.LeftLeg, best.RightLeg, best.Lanes, best.Width))
            {
                after++;
                var (ax, ay) = (-spot.Uy, spot.Ux);
                worst.Add($"{spot.Kind} {bx:F0},{by:F0}: legs {best.LeftLeg:F1} {(terrain.OnRoad(bx + ax * best.LeftLeg, by + ay * best.LeftLeg) ? "on road" : "free")} "
                    + $"{best.RightLeg:F1} {(terrain.OnRoad(bx + ax * best.RightLeg, by + ay * best.RightLeg) ? "on road" : "free")}, "
                    + $"{best.Lanes.Count(l => !terrain.OnRoad(bx + ax * l, by + ay * l))} of {best.Lanes.Length} lanes off the road, width {best.Width:F1}");
            }
        }
        Console.WriteLine($"  gantries: {spots.Count} ({spots.Count(s => s.Kind == "exit")} exit, {spots.Count(s => s.Kind == "matrix")} matrix); failing before {before}, after {after}; "
            + $"{narrow} on a road too narrow for their lanes, {outside} without a road");
        foreach (var line in worst.Take(10)) Console.WriteLine($"    {line}");
        Check.That(after <= spots.Count / 20, $"{after} gantries fail");
    }

    // poles are distinct spots; a cluster is a chain of poles each within 3 m of another
    private static (int Poles, int Pairs, int Clusters, int Largest) Clusters(IEnumerable<SignalPost> posts)
    {
        var poles = posts.Select(p => (p.X, p.Y)).Distinct().ToList();
        var grid = Grid(poles, p => (p.X, p.Y));
        var pairs = poles.Sum(p => Around(grid, p.X, p.Y).Count(q => q != p && Distance(p.X, p.Y, q.X, q.Y) < SignalPlacement.OnePole)) / 2;
        var seen = new HashSet<(double, double)>();
        var (clusters, largest) = (0, 0);
        foreach (var start in poles)
        {
            if (!seen.Add(start)) continue;
            var (size, open) = (0, new Stack<(double X, double Y)>([start]));
            while (open.TryPop(out var p))
            {
                size++;
                foreach (var q in Around(grid, p.X, p.Y))
                    if (Distance(p.X, p.Y, q.X, q.Y) < 3 && seen.Add(q)) open.Push(q);
            }
            if (size > 3) clusters++;
            largest = Math.Max(largest, size);
        }
        return (poles.Count, pairs, clusters, largest);
    }

    private static string World()
    {
        var built = Path.Combine(RulesSource.Godot, "data", "wereld");
        if (Environment.GetEnvironmentVariable("GDE_WORLD") is { Length: > 0 } dir) return dir;
        return File.Exists(Path.Combine(built, "index.json")) ? built : throw new Skip("no built world");
    }
}
