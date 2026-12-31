using System.Text.Json;

namespace Gde.World;

/// <summary>Where one built tile lives (index.json of the world).</summary>
public sealed record WorldTile(string Key, int I, int J, string File, long Offset, int Length);

/// <summary>
/// One NAV row: a short road segment between two points, with what drivers and walkers need to know. KeepRight: metres
/// from the middle of a one way main road to the middle of its right hand lane, 0 on other roads.
/// </summary>
public readonly record struct NavRow(NavNode A, NavNode B, double Length, double SpeedMps, Access Access, bool OneWay, bool Bridge, int Road, byte Rank, bool CyclePath, float KeepRight = 0);

/// <summary>What the simulation keeps of a tile.</summary>
public sealed record TileContent(WorldTile Tile, NavRow[] Roads, Point[][] Buildings, Table? Junctions, string[]? BuildingTypes = null, Point[][]? Water = null);

/// <summary>All tiles of the world, from its one index (ADR 0111). Immutable and thread safe.</summary>
public sealed class WorldIndex
{
    public const double TileM = 1000, OriginX = 330, OriginY = 75;
    private const int JunctionSection = 9, NavSection = 13;

    private readonly Dictionary<(int, int), WorldTile> _tiles = [];

    public IReadOnlyDictionary<(int I, int J), WorldTile> Tiles => _tiles;

    /// <summary>
    /// The start of a game keeps the tiles this close to the middle (the Grote Markt at 0,0) in memory: the road graph,
    /// the map and the buildings there. A distance, not a different kind of tile; the rest is read when somebody comes.
    /// </summary>
    public const double CoreM = 4500;

    public static bool InCore(int i, int j) => Distance(i, j, 0, 0) <= CoreM;

    /// <summary>The tiles of <see cref="CoreM"/>.</summary>
    public IEnumerable<WorldTile> Core => _tiles.Values.Where(t => InCore(t.I, t.J));

    public static WorldIndex Open(string worldDirectory)
    {
        var index = new WorldIndex();
        using var json = JsonDocument.Parse(System.IO.File.ReadAllBytes(Path.Combine(worldDirectory, "index.json")));
        var root = json.RootElement;
        var packs = root.GetProperty("packs").EnumerateObject()
            .ToDictionary(p => p.Name, p => Path.Combine(worldDirectory, p.Value.GetProperty("file").GetString()!));
        foreach (var t in root.GetProperty("tiles").EnumerateObject())
        {
            var (i, j) = (t.Value.GetProperty("i").GetInt32(), t.Value.GetProperty("j").GetInt32());
            index._tiles.Add((i, j), new WorldTile(t.Name, i, j, packs[t.Value.GetProperty("pack").GetString()!],
                t.Value.GetProperty("off").GetInt64(), t.Value.GetProperty("len").GetInt32()));
        }
        return index;
    }

    public static (int I, int J) TileOf(double x, double y) => ((int)Math.Floor((x - OriginX) / TileM), (int)Math.Floor((y - OriginY) / TileM));

    /// <summary>Distance from a point to the square of a tile.</summary>
    public static double Distance(int i, int j, double x, double y)
    {
        var (x0, y0) = (OriginX + i * TileM, OriginY + j * TileM);
        var dx = Math.Max(0, Math.Max(x0 - x, x - x0 - TileM));
        var dy = Math.Max(0, Math.Max(y0 - y, y - y0 - TileM));
        return Math.Sqrt(dx * dx + dy * dy);
    }

    /// <summary>Reads tiles on all cores, in the order given.</summary>
    public static TileContent[] Read(IEnumerable<WorldTile> tiles) => [.. tiles.AsParallel().AsOrdered().Select(Read)];

    private static byte[] Blob(WorldTile tile)
    {
        var blob = new byte[tile.Length];
        using var f = System.IO.File.OpenRead(tile.File);
        f.Position = tile.Offset;
        f.ReadExactly(blob);
        return blob;
    }

    /// <summary>Only the roads of a tile: for the whole province the rest was most of a gigabyte of garbage.</summary>
    public static NavRow[] ReadRoads(WorldTile tile)
    {
        var tables = Gdt.ReadTile(Blob(tile), out _, Gdt.Section(NavSection) | Gdt.Section(Gdt.Roads));
        return tables.TryGetValue(NavSection, out var nav) ? Rows(nav, tables.GetValueOrDefault(Gdt.Roads)) : [];
    }

    public static TileContent Read(WorldTile tile)
    {
        var blob = Blob(tile);
        var tables = Gdt.ReadTile(blob, out _, Gdt.Section(NavSection) | Gdt.Section(Gdt.Buildings) | Gdt.Section(Gdt.Water) | Gdt.Section(JunctionSection) | Gdt.Section(Gdt.Roads));
        var roads = tables.TryGetValue(NavSection, out var nav) ? Rows(nav, tables.GetValueOrDefault(Gdt.Roads)) : [];
        Point[][] buildings = [];
        string[] types = [];
        if (tables.TryGetValue(Gdt.Buildings, out var b))
        {
            buildings = new Point[b.Rows][];
            types = new string[b.Rows];
            for (var r = 0; r < b.Rows; r++) (buildings[r], types[r]) = (HomeFootprint.Trim(b.Points("pts", r), b.Number("h", r, 0)), b.Text("type", r));
        }
        Point[][] water = [];
        if (tables.TryGetValue(Gdt.Water, out var w))
        {
            water = new Point[w.Rows][];
            for (var r = 0; r < w.Rows; r++) water[r] = w.Points("pts", r);
        }
        return new TileContent(tile, roads, buildings, tables.GetValueOrDefault(JunctionSection), types, water);
    }

    private static Dictionary<int, float> KeepRight(Table? roads)
    {
        var keep = new Dictionary<int, float>();
        for (var r = 0; r < (roads?.Rows ?? 0); r++)
            if (roads!.Get("oneway", r) is true && roads.Text("cat", r) == "major" && roads.Number("lanesFwd", r, 0) is var lanes and >= 2)
                keep[(int)roads.Number("gid", r, -1)] = (float)((lanes - 1) / 2 * roads.Number("laneW", r, 3));
        return keep;
    }

    internal static NavRow[] Rows(Table nav, Table? roads = null)
    {
        var keep = KeepRight(roads);
        var rows = new List<NavRow>(nav.Rows);
        for (var r = 0; r < nav.Rows; r++)
        {
            var p = nav.Points("p", r);
            if (p.Length < 2 || HomeFootprint.Crosses(p[0].X, p[0].Y, p[^1].X, p[^1].Y)) continue;
            var cls = nav.Text("cls", r);
            byte rank = cls switch { "major" => 3, "normal" => 2, "minor" => 1, _ => 0 };
            rows.Add(new NavRow(new NavNode(p[0].X, p[0].Y), new NavNode(p[^1].X, p[^1].Y), nav.Number("len", r, 0), nav.Number("spd", r, 30),
                (Access)(int)nav.Number("acc", r, 0), nav.Number("ow", r, 0) != 0, nav.Number("br", r, 0) != 0, (int)nav.Number("g", r, -1), rank, cls == "cycle",
                keep.GetValueOrDefault((int)nav.Number("g", r, -1))));
        }
        return [.. rows];
    }
}

/// <summary>The tiles that are in memory for one build of the simulation's networks.</summary>
public sealed class LoadedArea
{
    /// <summary>How close to a tile that is not loaded a road has to come to count as leading out of the area.</summary>
    private const double EdgeM = 40;

    private readonly WorldIndex _index;
    private readonly HashSet<(int, int)> _loaded;

    public IReadOnlyList<TileContent> Tiles { get; }

    internal LoadedArea(WorldIndex index, IReadOnlyList<TileContent> tiles)
    {
        (_index, Tiles) = (index, tiles);
        _loaded = [.. tiles.Select(t => (t.Tile.I, t.Tile.J))];
    }

    public bool Has(int i, int j) => _loaded.Contains((i, j));

    /// <summary>True where the road network goes on into a tile that is not loaded.</summary>
    public bool LeadsOut(NavNode node)
    {
        var (i0, j0) = WorldIndex.TileOf(node.X - EdgeM, node.Y - EdgeM);
        var (i1, j1) = WorldIndex.TileOf(node.X + EdgeM, node.Y + EdgeM);
        for (var i = i0; i <= i1; i++)
        for (var j = j0; j <= j1; j++)
            if (!_loaded.Contains((i, j)) && _index.Tiles.ContainsKey((i, j))) return true;
        return false;
    }

    public NavGraph Graph()
    {
        var graph = new NavGraph();
        var seen = new HashSet<(long, long, long, long)>();
        foreach (var tile in Tiles) graph.Add(tile.Roads, seen);
        return graph;
    }
}

public sealed record StreamingSettings
{
    /// <summary>Every tile this close to a player is loaded.</summary>
    public double LoadM { get; init; } = 600;
    /// <summary>A loaded tile stays until it is this far from every player.</summary>
    public double KeepM { get; init; } = 900;
    /// <summary>How often the players' surroundings are checked.</summary>
    public int CheckTicks { get; init; } = 15;
    /// <summary>
    /// A rebuild is applied this many ticks after it was asked for, so that a run is repeatable. A build that
    /// takes longer is applied when it is ready; the game never waits for it.
    /// </summary>
    public int ApplyTicks { get; init; } = 30;
}

/// <summary>
/// Keeps the tiles around all players in memory and builds <typeparamref name="T"/> from them on a background
/// thread. The caller's thread only asks and takes over the result; a check without changes does not allocate.
/// </summary>
public sealed class WorldStreamer<T>(WorldIndex index, Func<LoadedArea, T> build, StreamingSettings? settings = null) where T : class
{
    private readonly StreamingSettings _settings = settings ?? new StreamingSettings();
    // only ever touched by the one build that runs
    private readonly Dictionary<(int, int), TileContent> _cache = [];
    private readonly List<(int, int)> _wanted = [];
    private HashSet<(int, int)> _loaded = [];
    private Task<T>? _pending;
    private long _applyAt, _nextCheck;

    public int LoadedTiles => _loaded.Count;
    public bool Busy => _pending is not null;
    public bool Loaded(int i, int j) => _loaded.Contains((i, j));

    /// <summary>Waits for a build under way (a loading screen, a test); it is still handed out by <see cref="Update"/>.</summary>
    public void Wait() => _pending?.Wait();

    /// <summary>Loads around these spots and builds at once, for the start of a game or a jump through the world.</summary>
    public T LoadNow(ReadOnlySpan<Point> spots)
    {
        _pending?.GetAwaiter().GetResult();
        _pending = null;
        Select(spots);
        return Build([.. _wanted]);
    }

    /// <summary>Call once per tick. Returns a new result when one is due, otherwise null.</summary>
    public T? Update(ReadOnlySpan<Point> spots, long tick)
    {
        if (_pending is not null)
        {
            if (tick < _applyAt || !_pending.IsCompleted) return null;
            var built = _pending.GetAwaiter().GetResult();
            _pending = null;
            return built;
        }
        if (tick < _nextCheck || spots.IsEmpty) return null;
        _nextCheck = tick + _settings.CheckTicks;
        if (!Stale(spots)) return null;
        Select(spots);
        _applyAt = tick + _settings.ApplyTicks;
        Start([.. _wanted]);
        return null;
    }

    // apart, or the closure is made on every call of Update
    private void Start((int, int)[] wanted) => _pending = Task.Run(() => Build(wanted));

    private bool Stale(ReadOnlySpan<Point> spots)
    {
        foreach (var p in spots)
        {
            var (i0, j0) = WorldIndex.TileOf(p.X - _settings.LoadM, p.Y - _settings.LoadM);
            var (i1, j1) = WorldIndex.TileOf(p.X + _settings.LoadM, p.Y + _settings.LoadM);
            for (var i = i0; i <= i1; i++)
            for (var j = j0; j <= j1; j++)
                if (!_loaded.Contains((i, j)) && index.Tiles.ContainsKey((i, j)) && WorldIndex.Distance(i, j, p.X, p.Y) <= _settings.LoadM) return true;
        }
        // a few tiles left behind are not worth a rebuild
        var far = 0;
        foreach (var (i, j) in _loaded)
            if (!Within(spots, i, j, _settings.KeepM)) far++;
        return far >= 4;
    }

    private static bool Within(ReadOnlySpan<Point> spots, int i, int j, double range)
    {
        foreach (var p in spots)
            if (WorldIndex.Distance(i, j, p.X, p.Y) <= range) return true;
        return false;
    }

    private void Select(ReadOnlySpan<Point> spots)
    {
        var wanted = new HashSet<(int, int)>();
        foreach (var p in spots)
        {
            var (i0, j0) = WorldIndex.TileOf(p.X - _settings.LoadM, p.Y - _settings.LoadM);
            var (i1, j1) = WorldIndex.TileOf(p.X + _settings.LoadM, p.Y + _settings.LoadM);
            for (var i = i0; i <= i1; i++)
            for (var j = j0; j <= j1; j++)
                if (index.Tiles.ContainsKey((i, j)) && WorldIndex.Distance(i, j, p.X, p.Y) <= _settings.LoadM) wanted.Add((i, j));
        }
        foreach (var (i, j) in _loaded)
            if (Within(spots, i, j, _settings.KeepM)) wanted.Add((i, j));
        _loaded = wanted;
        _wanted.Clear();
        _wanted.AddRange(wanted);
        _wanted.Sort();
    }

    private T Build((int, int)[] wanted)
    {
        var keep = new HashSet<(int, int)>(wanted);
        foreach (var key in _cache.Keys.Where(k => !keep.Contains(k)).ToList()) _cache.Remove(key);
        foreach (var tile in WorldIndex.Read(wanted.Where(k => !_cache.ContainsKey(k)).Select(k => index.Tiles[k])))
            _cache[(tile.Tile.I, tile.Tile.J)] = tile;
        TileContent[] tiles = [.. wanted.Select(k => _cache[k])];
        return build(new LoadedArea(index, tiles));
    }
}

/// <summary>
/// Routes over the whole province. The main roads and cycle paths of every tile are kept as one simplified
/// graph; the first and last bit use the full detail of the tiles around the start and the goal.
/// </summary>
public sealed class ProvinceRouter : IRoutePlanner
{
    /// <summary>Below this distance the whole route is planned on full detail.</summary>
    private const double LocalM = 2500, LocalMarginM = 500, LegMarginM = 400, MainSnapM = 4000;
    private const double SimplifyM = 6, LongestM = 200;

    private readonly WorldIndex _index;
    private readonly Router _main;
    private readonly Lock _gate = new();

    public NavGraph MainRoads { get; }
    private Action<NavGraph>? _correct;

    private ProvinceRouter(WorldIndex index, NavGraph main)
    {
        (_index, MainRoads) = (index, main);
        _main = new Router(main, MainSnapM);
    }

    /// <summary>Reads every tile once; meant for a background thread.</summary>
    public static ProvinceRouter Load(WorldIndex index, Action<NavGraph>? correct = null)
    {
        var rows = new List<NavRow>();
        var seen = new HashSet<(long, long, long, long)>();
        // only the main rows of a tile stay, so the whole province is never in memory
        var perTile = index.Tiles.OrderBy(t => t.Key).AsParallel().AsOrdered()
            .Select(t => WorldIndex.ReadRoads(t.Value).Where(r => r.Rank >= 2 || r.CyclePath).ToArray());
        foreach (var tile in perTile)
            foreach (var row in tile)
                if (seen.Add(NavGraph.SegmentKey(row.A, row.B)))
                    rows.Add(row);
        return new ProvinceRouter(index, Simplify(rows, SimplifyM)) { _correct = correct };
    }

    /// <summary>Joins the segments of a road between two junctions and drops the points that hardly bend it.</summary>
    public static NavGraph Simplify(IReadOnlyList<NavRow> rows, double toleranceM)
    {
        var at = new Dictionary<(long, long), List<int>>();
        var ends = new (long, long)[rows.Count * 2];
        for (var r = 0; r < rows.Count; r++)
            for (var side = 0; side < 2; side++)
            {
                var n = side == 0 ? rows[r].A : rows[r].B;
                var key = ends[r * 2 + side] = ((long)Math.Round(n.X * 10), (long)Math.Round(n.Y * 10));
                if (!at.TryGetValue(key, out var list)) at[key] = list = new List<int>(2);
                list.Add(r * 2 + side);
            }

        // the row that carries on from this end of a row, entered at end "into", or -1
        int Next(int end)
        {
            var list = at[ends[end]];
            if (list.Count != 2) return -1;
            var into = list[0] == end ? list[1] : list[0];
            var (a, b) = (rows[end / 2], rows[into / 2]);
            if (end / 2 == into / 2 || a.Access != b.Access || a.SpeedMps != b.SpeedMps || a.OneWay != b.OneWay || a.Bridge != b.Bridge) return -1;
            // a one way street must keep running the same way
            return a.OneWay && (end & 1) == (into & 1) ? -1 : into;
        }

        var graph = new NavGraph();
        var done = new bool[rows.Count];
        var points = new List<NavNode>();
        var lengths = new List<double>();
        for (var first = 0; first < rows.Count; first++)
        {
            if (done[first]) continue;
            // walk back to the start of the chain
            var start = first * 2;
            for (var guard = 0; guard < rows.Count; guard++)
            {
                var into = Next(start);
                if (into < 0 || into / 2 == first) break;
                start = into ^ 1;
            }
            points.Clear();
            lengths.Clear();
            var head = rows[start / 2];
            points.Add((start & 1) == 0 ? head.A : head.B);
            for (var from = start; ;)
            {
                var row = rows[from / 2];
                done[from / 2] = true;
                points.Add((from & 1) == 0 ? row.B : row.A);
                lengths.Add(row.Length);
                var into = Next(from ^ 1);
                if (into < 0 || done[into / 2]) break;
                from = into;
            }
            var forward = (start & 1) == 0;
            Emit(graph, head, forward, points, lengths, toleranceM);
        }
        return graph;
    }

    private static void Emit(NavGraph graph, NavRow head, bool forward, List<NavNode> points, List<double> lengths, double tolerance)
    {
        var from = 0;
        while (from < points.Count - 1)
        {
            // the furthest point reachable with a straight piece that stays close to the road
            var (to, length) = (from + 1, lengths[from]);
            var sum = length;
            for (var next = from + 2; next < points.Count; next++)
            {
                sum += lengths[next - 1];
                if (sum > LongestM || !Straight(points, from, next, tolerance)) break;
                (to, length) = (next, sum);
            }
            var (a, b) = (points[from], points[to]);
            // never an edge onto itself: a closed loop keeps its points
            graph.AddEdge(a, b, length, head.SpeedMps, head.Access, head.OneWay && !forward, head.Bridge);
            graph.AddEdge(b, a, length, head.SpeedMps, head.Access, head.OneWay && forward, head.Bridge);
            from = to;
        }
    }

    private static bool Straight(List<NavNode> points, int from, int to, double tolerance)
    {
        var (a, b) = (new Point(points[from].X, points[from].Y), new Point(points[to].X, points[to].Y));
        if (a == b) return false;
        for (var k = from + 1; k < to; k++)
        {
            var p = new Point(points[k].X, points[k].Y);
            if (Router.Distance(p, Router.Project(p, a, b).At) > tolerance) return false;
        }
        return true;
    }

    private Router Detail(Point a, Point b, double margin)
    {
        var (i0, j0) = WorldIndex.TileOf(Math.Min(a.X, b.X) - margin, Math.Min(a.Y, b.Y) - margin);
        var (i1, j1) = WorldIndex.TileOf(Math.Max(a.X, b.X) + margin, Math.Max(a.Y, b.Y) + margin);
        var graph = new NavGraph();
        var seen = new HashSet<(long, long, long, long)>();
        for (var i = i0; i <= i1; i++)
        for (var j = j0; j <= j1; j++)
            if (_index.Tiles.TryGetValue((i, j), out var tile)) graph.Add(WorldIndex.Read(tile).Roads, seen);
        _correct?.Invoke(graph);
        return new Router(graph);
    }

    public NavRoute? Find(Point from, Point to, TravelMode mode)
    {
        lock (_gate)
        {
            if (Router.Distance(from, to) <= LocalM && Detail(from, to, LocalMarginM).Find(from, to, mode) is { } near) return near;
            if (_main.Find(from, to, mode) is not { } main) return null;

            var points = new List<Point>(main.Points);
            var (length, seconds) = (main.LengthM, main.Seconds);
            var (entry, exit) = (main.Points[1], main.Points[^1]);
            if (Router.Distance(from, entry) <= LocalM && Detail(from, entry, LegMarginM).Find(from, entry, mode) is { } first)
            {
                var straight = Router.Distance(from, entry);
                points.RemoveRange(0, 2);
                points.InsertRange(0, first.Points);
                length += first.LengthM - straight;
                seconds += first.Seconds - straight / Router.FootSpeed;
            }
            if (Router.Distance(exit, to) is > 30 and <= LocalM && Detail(exit, to, LegMarginM).Find(exit, to, mode) is { } last)
            {
                points.AddRange(last.Points.Skip(2));
                length += last.LengthM;
                seconds += last.Seconds;
            }
            return new NavRoute(points, length, seconds);
        }
    }
}
