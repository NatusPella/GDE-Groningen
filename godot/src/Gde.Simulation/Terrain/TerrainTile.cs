using Gde.Vehicles;
using Gde.World;

namespace Gde.Terrain;

public enum GroundKind : byte { Asphalt, Paving, Unpaved, Grass, Water }

internal readonly record struct RoadSegment(double Ax, double Ay, double Bx, double By, double Half, float Za, float Zb, GroundKind Kind, bool Tunnel);

internal readonly record struct PassageSegment(double Ax, double Ay, double Bx, double By, double Half);

internal readonly record struct WaterBody(bool Shallow, bool Open, bool Sea, double Level, string Fishing);

/// <summary>Height per vertex above street level and structure per segment of one road (section HEIGHTS).</summary>
public sealed record RoadProfile(double[] Z, double[] Structure);

/// <summary>
/// Everything that is asked about the ground of one 1 km tile. Immutable after <see cref="Build"/>, which touches no shared
/// state and may run on a worker thread.
/// </summary>
public sealed class TerrainTile
{
    public const int Buildings = Gdt.Buildings, Roads = Gdt.Roads, Water = Gdt.Water, Green = Gdt.Green,
        Passages = 8, Heights = 10, Pois = 11, Furniture = Gdt.Furniture, Parcels = 16;

    // game/js/waterlevels.js: water levels relative to the street, depth by kind
    private const double CityWaterLevel = -2.3, WadeDepth = 1.2;
    private const int TunnelStructure = 4;

    public int I { get; }
    public int J { get; }
    internal readonly Obstacle[] Walls, Edges;
    internal readonly Grid EdgeGrid;
    internal readonly Grid WallGrid, RoadGrid, PassageGrid;
    internal readonly ShapeLayer Footprints, Waters, Greens;
    internal readonly WaterBody[] Bodies;
    internal readonly RoadSegment[] Segments;
    internal readonly PassageSegment[] PassageSegments;
    internal readonly Point[] Pumps;
    internal readonly TerrainRaster? Raster;

    private TerrainTile(int i, int j, Dictionary<int, Table> tables, TerrainRaster? raster, IReadOnlyDictionary<long, RoadProfile>? profiles, Func<double, double, double>? terrain)
    {
        (I, J, Raster) = (i, j, raster);
        PassageSegments = ReadPassages(tables);
        PassageGrid = Index(PassageSegments.Length, (entries, n) =>
        {
            var p = PassageSegments[n];
            Grid.Box(entries, n, p.Ax, p.Ay, p.Bx, p.By, p.Half);
        });
        (Walls, Footprints) = ReadBuildings(tables);
        WallGrid = Index(Walls.Length, (entries, n) =>
        {
            var w = Walls[n];
            Grid.Box(entries, n, w.Ax, w.Ay, w.Bx, w.By);
        });
        Segments = ReadRoads(tables, profiles, terrain ?? ((x, y) => raster?.Sample(x, y) ?? 0));
        RoadGrid = Index(Segments.Length, (entries, n) =>
        {
            var s = Segments[n];
            Grid.Box(entries, n, s.Ax, s.Ay, s.Bx, s.By, s.Half);
        });
        (Waters, Bodies) = ReadWater(tables);
        var green = Rings(tables, Green);
        green.AddRange(Rings(tables, Parcels));
        Greens = new ShapeLayer(green);
        Pumps = ReadPumps(tables);
        Edges = ReadEdges(tables);
        EdgeGrid = Index(Edges.Length, (entries, n) =>
        {
            var e = Edges[n];
            Grid.Box(entries, n, e.Ax, e.Ay, e.Bx, e.By);
        });
    }

    // the mapped hedges and fences (game/js/edgeclasses.js), with a gap wherever a road or path runs through
    private Obstacle[] ReadEdges(Dictionary<int, Table> tables)
    {
        if (!tables.TryGetValue(Furniture, out var t)) return [];
        var result = Empty(ref _walls);
        for (var r = 0; r < t.Rows; r++)
        {
            if (t.Text("k", r) is not ("hedge" or "fence")) continue;
            var points = t.Points("pts", r);
            var height = t.Number("h", r, 1.4);
            for (var i = 1; i < points.Length; i++)
            {
                Point a = points[i - 1], b = points[i];
                if (!CrossesRoad(a, b)) result.Add(new Obstacle(a.X, a.Y, b.X, b.Y, 0, (Raster?.Sample(a.X, a.Y) ?? 0) + (height > 0 ? height : 1.4)));
            }
        }
        return [.. result];
    }

    private bool CrossesRoad(Point a, Point b)
    {
        double dx = b.X - a.X, dy = b.Y - a.Y;
        // only the roads in the cells the piece runs over: a tile has thousands of both
        for (var cx = Grid.CellOf(Math.Min(a.X, b.X)); cx <= Grid.CellOf(Math.Max(a.X, b.X)); cx++)
        for (var cy = Grid.CellOf(Math.Min(a.Y, b.Y)); cy <= Grid.CellOf(Math.Max(a.Y, b.Y)); cy++)
            foreach (var n in RoadGrid.InCell(cx, cy))
            {
                ref readonly var s = ref Segments[n];
                double ex = s.Bx - s.Ax, ey = s.By - s.Ay, cross = dx * ey - dy * ex;
                if (Math.Abs(cross) < 1e-9) continue;
                var t = ((s.Ax - a.X) * ey - (s.Ay - a.Y) * ex) / cross;
                var u = ((s.Ax - a.X) * dy - (s.Ay - a.Y) * dx) / cross;
                if (t is >= 0 and <= 1 && u is >= 0 and <= 1) return true;
            }
        return false;
    }

    /// <param name="terrain">The terrain also beyond the tile, for roads that go on there; else the tile's own raster.</param>
    public static TerrainTile Build(int i, int j, Dictionary<int, Table> tables, TerrainRaster? raster = null, IReadOnlyDictionary<long, RoadProfile>? profiles = null,
        Func<double, double, double>? terrain = null) => new(i, j, tables, raster, profiles ?? ReadProfiles(tables), terrain);

    public static Dictionary<long, RoadProfile> ReadProfiles(Dictionary<int, Table> tables)
    {
        var result = new Dictionary<long, RoadProfile>();
        if (!tables.TryGetValue(Heights, out var t)) return result;
        for (var r = 0; r < t.Rows; r++)
            if (t.Get("z", r) is double[] z)
                result[(long)t.Number("gid", r, -1)] = new RoadProfile(z, t.Get("st", r) as double[] ?? []);
        return result;
    }

    // one per thread: what a build collects is copied into arrays of the right size, the lists are used again
    [ThreadStatic] private static List<(int, int, int)>? _entries;
    [ThreadStatic] private static List<Obstacle>? _walls;
    [ThreadStatic] private static List<Point[]>? _rings;
    [ThreadStatic] private static List<(double From, double To)>? _gaps;
    [ThreadStatic] private static List<RoadSegment>? _segments;

    private static List<T> Empty<T>(ref List<T>? list)
    {
        list ??= [];
        list.Clear();
        return list;
    }

    private static Grid Index(int count, Action<List<(int, int, int)>, int> add)
    {
        var entries = Empty(ref _entries);
        for (var n = 0; n < count; n++) add(entries, n);
        return Grid.Build(entries);
    }

    private static List<Point[]> Rings(Dictionary<int, Table> tables, int section)
    {
        var rings = new List<Point[]>();
        if (!tables.TryGetValue(section, out var t)) return rings;
        for (var r = 0; r < t.Rows; r++)
            if (t.Points("pts", r) is { Length: >= 3 } ring) rings.Add(ring);
        return rings;
    }

    private static PassageSegment[] ReadPassages(Dictionary<int, Table> tables)
    {
        var result = new List<PassageSegment>();
        if (tables.TryGetValue(Passages, out var t))
            for (var r = 0; r < t.Rows; r++)
            {
                var points = t.Points("pts", r);
                // no width in the data: a footway, a cycleway or a street
                var half = t.Text("hw", r) switch { "footway" or "path" or "steps" or "pedestrian" => 1.2, "cycleway" => 1.5, _ => 2.2 };
                for (var i = 1; i < points.Length; i++) result.Add(new(points[i - 1].X, points[i - 1].Y, points[i].X, points[i].Y, half));
            }
        if (tables.TryGetValue(Buildings, out var buildings))
            foreach (var way in LandmarkWays.Of(buildings))
                for (var i = 1; i < way.Points.Length; i++) result.Add(new(way.Points[i - 1].X, way.Points[i - 1].Y, way.Points[i].X, way.Points[i].Y, way.Half));
        return [.. result];
    }

    private (Obstacle[], ShapeLayer) ReadBuildings(Dictionary<int, Table> tables)
    {
        var walls = Empty(ref _walls);
        var rings = Empty(ref _rings);
        var gaps = Empty(ref _gaps);
        if (tables.TryGetValue(Buildings, out var t))
            for (var r = 0; r < t.Rows; r++)
            {
                var ring = t.Points("pts", r);
                if (ring.Length < 3) continue;
                // the home flat is its tower alone: the plinth is the garage one walks into (homefootprint.js)
                if (t.Number("h", r, 0) >= 12 && new ShapeLayer([ring]).Find(HomeGaragePlan.ProbeX, HomeGaragePlan.ProbeY) >= 0)
                    ring = [.. HomeGaragePlan.Tower.Select(p => new Point(p.X, p.Y))];
                rings.Add(ring);
                var height = t.Number("hm", r, t.Number("h", r, 3) * 3.1) + t.Number("lift", r, 0);
                var top = (Raster?.Sample(ring[0].X, ring[0].Y) ?? 0) + height;
                for (var i = 0; i < ring.Length; i++) AddWall(walls, gaps, ring[i], ring[(i + 1) % ring.Length], top);
            }
        return ([.. walls], new ShapeLayer(rings));
    }

    // a wall with the passages that run through it cut out
    private void AddWall(List<Obstacle> walls, List<(double From, double To)> gaps, Point a, Point b, double top)
    {
        double dx = b.X - a.X, dy = b.Y - a.Y, length = Math.Sqrt(dx * dx + dy * dy);
        if (length < 0.01) return;
        gaps.Clear();
        foreach (var p in PassageSegments)
        {
            double ex = p.Bx - p.Ax, ey = p.By - p.Ay, passage = Math.Sqrt(ex * ex + ey * ey), cross = dx * ey - dy * ex;
            if (passage < 0.01 || Math.Abs(cross) < 0.2 * length * passage) continue;
            var t = ((p.Ax - a.X) * ey - (p.Ay - a.Y) * ex) / cross;
            var u = ((p.Ax - a.X) * dy - (p.Ay - a.Y) * dx) / cross;
            // a passage may end on the facade it goes through
            if (u < -0.5 / passage || u > 1 + 0.5 / passage) continue;
            var half = p.Half * passage / Math.Abs(cross);
            if (t + half > 0 && t - half < 1) gaps.Add((t - half, t + half));
        }
        gaps.Sort();
        var at = 0.0;
        foreach (var (from, to) in gaps)
        {
            if (from > at) walls.Add(new Obstacle(a.X + dx * at, a.Y + dy * at, a.X + dx * from, a.Y + dy * from, 0, top));
            at = Math.Max(at, to);
        }
        if (at < 1) walls.Add(new Obstacle(a.X + dx * at, a.Y + dy * at, b.X, b.Y, 0, top));
    }

    private RoadSegment[] ReadRoads(Dictionary<int, Table> tables, IReadOnlyDictionary<long, RoadProfile>? profiles, Func<double, double, double> terrain)
    {
        var result = Empty(ref _segments);
        if (!tables.TryGetValue(Roads, out var t)) return [];
        for (var r = 0; r < t.Rows; r++)
        {
            var points = t.Points("pts", r);
            if (points.Length < 2) continue;
            var tunnel = t.Get("tunnel", r) is true;
            var gid = (long)t.Number("gid", r, -1);
            var profile = profiles?.GetValueOrDefault(gid);
            if (profile is not null && BridgeFixes.Flattens(gid, points)) profile = null;
            if (profile?.Z.Length != points.Length) profile = null;
            // a tunnel without a profile has no known depth and stays out, as in the baker
            if (tunnel && profile is null) continue;
            var half = t.Number("width", r, 4) / 2;
            var kind = Paving(t.Text("surf", r), t.Text("type", r));
            // the same heights as the baked road
            var line = RoadHeights.Drape(points, profile?.Z ?? Rampart.Profile(points, t.Text("cat", r)), profile?.Structure, tunnel || t.Get("bridge", r) is true,
                RoadHeights.Reach(half, t.Number("kom", r, 0), t.Text("cat", r), t.Number("sw", r, 0)), terrain);
            for (var i = 1; i < line.Points.Length; i++)
            {
                Point a = line.Points[i - 1], b = line.Points[i];
                result.Add(new(a.X, a.Y, b.X, b.Y, half + 0.3, line.Height[i - 1], line.Height[i], kind, line.Structure[i - 1] == TunnelStructure));
            }
        }
        return [.. result];
    }

    private static GroundKind Paving(string surface, string type) => surface switch
    {
        "paving_stones" or "sett" or "cobblestone" or "pebblestone" => GroundKind.Paving,
        "unpaved" or "dirt" or "earth" or "ground" or "grass" or "grass_paver" or "gravel" or "fine_gravel" or "compacted" or "sand" or "woodchips" => GroundKind.Unpaved,
        "" => type switch { "track" => GroundKind.Unpaved, "living_street" or "pedestrian" => GroundKind.Paving, _ => GroundKind.Asphalt },
        _ => GroundKind.Asphalt,
    };

    private static (ShapeLayer, WaterBody[]) ReadWater(Dictionary<int, Table> tables)
    {
        var rings = new List<Point[]>();
        var bodies = new List<WaterBody>();
        if (tables.TryGetValue(Water, out var t))
            for (var r = 0; r < t.Rows; r++)
            {
                var ring = t.Points("pts", r);
                if (ring.Length < 3) continue;
                var kind = t.Text("kind", r);
                var depth = t.Number("dp", r, kind == "sloot" ? 0.6 : 2.4);
                var level = t.Number("lv", r, CityWaterLevel);
                rings.Add(ring);
                bodies.Add(new(depth <= WadeDepth && level > CityWaterLevel, kind is "kanaal" or "meer" or "zee", kind == "zee", level,
                    WaterTypes.Of(kind, t.Text("name", r), ring)));
            }
        return (new ShapeLayer(rings), [.. bodies]);
    }

    private static Point[] ReadPumps(Dictionary<int, Table> tables)
    {
        var result = new List<Point>();
        if (tables.TryGetValue(Pois, out var t))
            for (var r = 0; r < t.Rows; r++)
                if (t.Text("_l", r) == "fuel") result.Add(new(t.Number("x", r, 0), t.Number("y", r, 0)));
        return [.. result];
    }
}
