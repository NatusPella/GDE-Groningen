using System.IO.Compression;
using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The map as the placement rules of the details ask it (tileworld.js, propfilter.js, pedgeom.js): what lies on a road, in a
/// building, in water or on the track. It reads the tiles of the built world of the JavaScript game and holds those of one
/// block with a ring of one tile round it, as the script did. Buildings of the province on a carriageway or in water are left
/// out, as the game drops them.
/// </summary>
internal sealed class DetailMap
{
    private const int RailSection = 6, HeightSection = 10, PoiSection = 11, JunctionSection = 9;
    private const long OverlayGid = 20_000_000;

    private sealed record Entry(string File, long Offset, int Length, bool Streamed = false, int Rank = int.MaxValue, string Key = "");

    internal sealed record Shape(Point[] Points, double MinX, double MinY, double MaxX, double MaxY)
    {
        /// <summary>The eaves of a building as the game read them (hmax, eave or the storeys).</summary>
        public double Height;
        /// <summary>Of water: what its shore is (a province row) and the height of its surface.</summary>
        public string? Bank;
        public double? Level;
        public double Width;
        public string Kind = "", Type = "", Name = "";
        /// <summary>The bridge of the data or of a dry deck (markDryRoad).</summary>
        public bool Raised, Tunnel, Flat, BusOnly;
        public double[]? Z;
        /// <summary>The place of its tile among the pinned ones; the streamed tiles come after.</summary>
        public int Rank = int.MaxValue;
        /// <summary>The place of the row in the order the game holds its roads (Roads()).</summary>
        public long Order, Gid;
        public bool Overlay;
        /// <summary>The row of the tile this shape came from.</summary>
        public Table? Row;
        public int RowIndex;
    }

    private sealed record Building(Shape Outline, long Gid, string Type, bool Kept, bool Passages)
    {
        public bool? Dropped;
    }

    private sealed record Tile(Dictionary<int, Table> Tables, HashSet<int> Twins, int Rank, int Stub);

    /// <summary>spatialgrid.js: a question gets everything of the cells it touches, also what lies just outside it; some rules
    /// count on that (a wide road reaches further than the question).</summary>
    private sealed class Grid(double cell)
    {
        private readonly Dictionary<(int, int), List<int>> _cells = [];
        private readonly List<Shape> _shapes = [];

        public void Add(Shape s)
        {
            var at = _shapes.Count;
            _shapes.Add(s);
            for (var x = (int)Math.Floor(s.MinX / cell); x <= (int)Math.Floor(s.MaxX / cell); x++)
                for (var y = (int)Math.Floor(s.MinY / cell); y <= (int)Math.Floor(s.MaxY / cell); y++)
                {
                    if (!_cells.TryGetValue((x, y), out var list)) _cells[(x, y)] = list = [];
                    list.Add(at);
                }
        }

        // which question saw a shape last: a shape in several cells is taken once (a sorted set here was most of the
        // sign export). One thread per map.
        private int[] _seen = [];
        private int _question;
        private readonly List<int> _found = [];

        /// <summary>What the cells of the rectangle hold, each once, in the order it was added.</summary>
        public List<Shape> Near(double x0, double y0, double x1, double y1)
        {
            if (_seen.Length < _shapes.Count) Array.Resize(ref _seen, _shapes.Count * 2);
            _question++;
            _found.Clear();
            var sorted = true;
            for (var x = (int)Math.Floor(x0 / cell); x <= (int)Math.Floor(x1 / cell); x++)
                for (var y = (int)Math.Floor(y0 / cell); y <= (int)Math.Floor(y1 / cell); y++)
                    if (_cells.TryGetValue((x, y), out var list))
                        foreach (var at in list)
                            if (_seen[at] != _question)
                            {
                                _seen[at] = _question;
                                if (_found.Count > 0 && at < _found[^1]) sorted = false;
                                _found.Add(at);
                            }
            if (!sorted) _found.Sort();
            var result = new List<Shape>(_found.Count);
            foreach (var at in _found) result.Add(_shapes[at]);
            return result;
        }
    }

    private readonly Dictionary<(int, int), Entry> _entries = [];
    private readonly Dictionary<(int, int), Tile> _tiles = [];
    private Grid _roadGrid = new(80), _waterGrid = new(160), _railGrid = new(160), _buildingGrid = new(80), _greenGrid = new(64);
    private List<Point> _trees = [];
    private readonly Dictionary<Shape, Building> _buildings = new(ReferenceEqualityComparer.Instance);
    private (int I, int J, int Size) _block;
    private bool _loaded, _withPinned;
    private List<Shape> _roads = [];
    // the overlay rows of the pinned tiles come in the order of the stumps in the province index (tileworld.js loadTileWorld)
    private readonly Dictionary<string, int> _stubs = [];
    // The game keeps what it has loaded in one road grid: the cells and the roads are numbered when they are first touched,
    // over all blocks.
    private Dictionary<(int, int), int>? _cellOrder;
    private readonly Dictionary<long, int> _roadOrder = [];

    /// <summary>The bounds of the world (meta.bounds) and the station platforms (meta.perrons).</summary>
    public double[] Bounds { get; } = [0, 0, 0, 0];
    public JsonElement Perrons { get; }
    /// <summary>The train routes of the city (meta.railRoutes).</summary>
    public JsonElement RailRoutes { get; }
    /// <summary>The stations of the city (meta.stations).</summary>
    public JsonElement Stations { get; private set; }

    public DetailMap(string jsWorld)
    {
        foreach (var name in new[] { "index.json", "index-provincie.json" })
        {
            using var index = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(jsWorld, name)));
            var root = index.RootElement;
            var packs = root.GetProperty("packs");
            var pinned = root.TryGetProperty("cityTiles", out var city)
                ? city.EnumerateArray().Select((k, at) => (Key: k.ToString(), at)).ToDictionary(k => k.Key, k => k.at)
                : [];
            foreach (var t in root.GetProperty("tiles").EnumerateObject())
            {
                var v = t.Value;
                if (name != "index.json" && v.TryGetProperty("in", out var into) && into.ValueKind != JsonValueKind.Null)
                {
                    _stubs.TryAdd(into.ToString(), _stubs.Count);
                    continue;
                }
                _entries.TryAdd((v.GetProperty("i").GetInt32(), v.GetProperty("j").GetInt32()), new Entry(
                    Path.Combine(jsWorld, packs.GetProperty(v.GetProperty("pack").GetString()!).GetProperty("file").GetString()!),
                    v.GetProperty("off").GetInt64(), v.GetProperty("len").GetInt32(), name != "index.json", pinned.GetValueOrDefault(t.Name, int.MaxValue), t.Name));
            }
            if (name != "index.json") continue;
            var global = root.GetProperty("global");
            var blob = Read(new Entry(Path.Combine(jsWorld, packs.GetProperty(global.GetProperty("pack").GetString()!).GetProperty("file").GetString()!),
                global.GetProperty("off").GetInt64(), global.GetProperty("len").GetInt32()));
            foreach (var meta in Gdt.ReadMeta(blob))
            {
                if (meta.TryGetProperty("meta", out var m) && m.TryGetProperty("bounds", out var b))
                    Bounds = [.. b.EnumerateArray().Select(n => n.GetDouble())];
                if (meta.TryGetProperty("perrons", out var p)) Perrons = p.Clone();
                if (meta.TryGetProperty("meta", out var own) && own.TryGetProperty("poiRest", out var rest)) _poiRest = rest.Clone();
                if (meta.TryGetProperty("railRoutes", out var r)) RailRoutes = r.Clone();
                if (meta.TryGetProperty("stations", out var st)) Stations = st.Clone();
            }
        }
    }

    private JsonElement _poiRest;

    /// <summary>One list of places of the map's meta (poisections.js joinMeta): the rows of the pinned tiles and those that stayed
    /// in the global layer, in their order.</summary>
    public List<IReadOnlyDictionary<string, object?>> Places(string list)
    {
        var rows = new SortedDictionary<long, IReadOnlyDictionary<string, object?>>();
        foreach (var entry in _entries.Values.Where(e => e.Rank != int.MaxValue))
        {
            if (!Gdt.ReadTile(Read(entry), out _, Gdt.Section(PoiSection)).TryGetValue(PoiSection, out var t)) continue;
            for (var r = 0; r < t.Rows; r++)
                if (t.Text("_l", r) == list)
                    rows[(long)t.Number("_n", r, 0)] = t.Columns.Keys.ToDictionary(k => k, k => t.Get(k, r));
        }
        if (_poiRest.ValueKind == JsonValueKind.Array)
            foreach (var row in _poiRest.EnumerateArray())
                if (row.GetProperty("_l").GetString() == list)
                    rows[row.GetProperty("_n").GetInt64()] = row.EnumerateObject().ToDictionary(p => p.Name,
                        p => p.Value.ValueKind == JsonValueKind.Number ? (object?)p.Value.GetDouble() : p.Value);
        return [.. rows.Values];
    }

    private static byte[] Read(Entry entry)
    {
        var bytes = new byte[entry.Length];
        using var f = File.OpenRead(entry.File);
        f.Position = entry.Offset;
        f.ReadExactly(bytes);
        return bytes;
    }

    /// <summary>Every tile, in the order of the two indices.</summary>
    public IEnumerable<(int I, int J)> AllTiles() => _entries.Keys;

    /// <summary>The junction rows of the loaded tiles (section JUNCTIONS, junctions.js tileListNodes).</summary>
    public IEnumerable<(Table Table, int Row)> JunctionRows()
    {
        Load();
        foreach (var table in _loadedJunctions)
            for (var r = 0; r < table.Rows; r++) yield return (table, r);
    }

    private readonly List<Table> _loadedJunctions = [];

    /// <summary>The block the next questions are about; its tiles are read at the first one.</summary>
    public void Block(int i, int j, int size, bool withPinned = false)
    {
        _block = (i, j, size);
        _withPinned = withPinned;
        _loaded = false;
    }

    private void Load()
    {
        if (_loaded) return;
        _loaded = true;
        _ordered = false;
        var (bi, bj, size) = _block;
        if (_tiles.Count > 400) _tiles.Clear();
        _roadGrid = new(80);
        _waterGrid = new(160);
        _railGrid = new(160);
        _buildingGrid = new(80);
        _greenGrid = new(64);
        _buildings.Clear();
        _trees = [];
        var tiles = new List<Tile>();
        var wanted = new List<(int, int)>();
        for (var i = bi - 1; i <= bi + size; i++)
            for (var j = bj - 1; j <= bj + size; j++)
                wanted.Add((i, j));
        // the game keeps the whole built-up city loaded beside the block
        if (_withPinned) wanted.AddRange(PinnedTiles().Where(p => p.I < bi - 1 || p.I > bi + size || p.J < bj - 1 || p.J > bj + size));
        foreach (var (i, j) in wanted)
            {
                if (!_entries.TryGetValue((i, j), out var entry)) continue;
                if (!_tiles.TryGetValue((i, j), out var tile))
                {
                    var tables = Gdt.ReadTile(Read(entry), out _,
                        Gdt.Section(Gdt.Buildings) | Gdt.Section(Gdt.Roads) | Gdt.Section(Gdt.Water) | Gdt.Section(RailSection) | Gdt.Section(HeightSection) | Gdt.Section(Gdt.Trees) | Gdt.Section(Gdt.Green) | Gdt.Section(JunctionSection) | Gdt.Section(Gdt.Furniture));
                    // the pinned city keeps the water mapped twice, the streamed province leaves the twin out
                    _tiles[(i, j)] = tile = new Tile(tables, entry.Streamed && tables.TryGetValue(Gdt.Water, out var water) ? Twins(water) : [], entry.Rank,
                        _stubs.GetValueOrDefault(entry.Key, _stubs.Count + entry.Rank));
                }
                tiles.Add(tile);
            }

        var heights = new Dictionary<long, double[]>();
        foreach (var tile in tiles)
            if (tile.Tables.TryGetValue(HeightSection, out var t))
                for (var r = 0; r < t.Rows; r++)
                    if (t.Get("z", r) is double[] z) heights.TryAdd((long)t.Number("gid", r, -1), z);

        _loadedJunctions.Clear();
        foreach (var tile in tiles)
            if (tile.Tables.TryGetValue(JunctionSection, out var junctions)) _loadedJunctions.Add(junctions);

        _furniture.Clear();
        var furnitureSeen = new HashSet<long>();
        foreach (var tile in tiles)
            if (tile.Tables.TryGetValue(Gdt.Furniture, out var furniture))
                for (var r = 0; r < furniture.Rows; r++)
                {
                    var gid = (long)furniture.Number("gid", r, -1);
                    // the furniture of the city is always in the game, and a later row with its id never gets in
                    if (tile.Rank == int.MaxValue && gid >= 0 && CityFurniture().Contains(gid)) continue;
                    if (gid < 0 || furnitureSeen.Add(gid)) _furniture.Add((furniture, r));
                }

        var seen = new HashSet<(int, long)>();
        var roads = _roads = [];
        foreach (var tile in tiles)
        {
            foreach (var (section, grid) in new[] { (Gdt.Roads, _roadGrid), (Gdt.Water, _waterGrid), (RailSection, _railGrid), (Gdt.Buildings, _buildingGrid), (Gdt.Green, _greenGrid) })
            {
                if (!tile.Tables.TryGetValue(section, out var t)) continue;
                for (var r = 0; r < t.Rows; r++)
                {
                    if (section == Gdt.Water && tile.Twins.Contains(r)) continue;
                    var gid = (long)t.Number("gid", r, -1);
                    if (gid >= 0 && !seen.Add((section, gid))) continue;
                    var points = t.Points("pts", r);
                    if (points.Length == 0) continue;
                    // a ditch ribbon that cuts itself in a sharp bend loses that loop (the streamed tiles only)
                    if (section == Gdt.Water && gid >= OverlayGid && t.Text("kind", r) == "sloot") points = RepairRibbon(points);
                    var shape = Outline(points);
                    (shape.Row, shape.RowIndex) = (t, r);
                    if (section == Gdt.Roads)
                    {
                        shape.Width = t.Number("width", r, 0);
                        shape.Gid = gid;
                        shape.Overlay = gid >= OverlayGid;
                        shape.Order = shape.Overlay ? tile.Stub * 1_000_000L + r : gid;
                        shape.Rank = tile.Rank;
                        shape.Kind = t.Text("cat", r);
                        shape.Type = t.Text("type", r);
                        shape.Name = t.Text("name", r);
                        shape.BusOnly = Truthy(t.Get("busOnly", r));
                        shape.Raised = Truthy(t.Get("bridge", r));
                        shape.Tunnel = Truthy(t.Get("tunnel", r));
                        if (heights.TryGetValue(gid, out var z) && !BridgeFixes.Flattens(gid, points)) shape.Z = z;
                        roads.Add(shape);
                    }
                    else if (section == Gdt.Water)
                        Water(shape, t, r, gid, tile.Rank);
                    else if (section == Gdt.Buildings)
                    {
                        shape.Height = t.Number("hmax", r, 0) is > 0 and var top ? top : t.Number("eave", r, 0) is > 0 and var eave ? eave : t.Number("h", r, 0);
                        _buildings[shape] = new Building(shape, gid, t.Text("type", r), Truthy(t.Get("name", r)) || Truthy(t.Get("landmark", r)),
                            t.Get("passages", r) is JsonElement { ValueKind: JsonValueKind.Array } p && p.GetArrayLength() > 0);
                    }
                    grid.Add(shape);
                }
            }
        }
        foreach (var road in roads) MarkDry(road);
        foreach (var tile in tiles)
            if (tile.Tables.TryGetValue(Gdt.Trees, out var trees))
                for (var r = 0; r < trees.Rows; r++)
                    if (trees.Points("p", r) is [var at, ..]) _trees.Add(at);
    }

    // waterdupes.js: a row another row of the same kind and level covers for the most part, and of about its size
    private static HashSet<int> Twins(Table t, long below = long.MaxValue)
    {
        const double cover = 0.9, ratio = 0.6;
        const int grid = 9;
        var rows = new List<(int Row, Shape Outline, double Area)>();
        for (var r = 0; r < t.Rows; r++)
        {
            var points = t.Points("pts", r);
            if (points.Length <= 3 || t.Number("gid", r, -1) >= below) continue;
            double area = 0;
            for (int i = 0, j = points.Length - 1; i < points.Length; j = i++) area += (points[j].X + points[i].X) * (points[j].Y - points[i].Y);
            rows.Add((r, Outline(points), Math.Abs(area / 2)));
        }
        rows = [.. rows.OrderByDescending(q => q.Area)];
        var dropped = new HashSet<int>();
        for (var a = 0; a < rows.Count; a++)
        {
            var big = rows[a];
            if (dropped.Contains(big.Row)) continue;
            for (var b = a + 1; b < rows.Count; b++)
            {
                var small = rows[b];
                if (dropped.Contains(small.Row) || small.Area < ratio * big.Area) continue;
                Shape s = small.Outline, g = big.Outline;
                if (t.Text("kind", small.Row) != t.Text("kind", big.Row) || !Equals(t.Get("lv", small.Row), t.Get("lv", big.Row))
                    || t.Number("nav", small.Row, 0) > t.Number("nav", big.Row, 0)) continue;
                if (s.MinX > g.MaxX || s.MaxX < g.MinX || s.MinY > g.MaxY || s.MaxY < g.MinY) continue;
                int samples = 0, inside = 0;
                for (var i = 0; i < grid; i++)
                    for (var j = 0; j < grid; j++)
                    {
                        double x = s.MinX + (i + 0.5) / grid * (s.MaxX - s.MinX), y = s.MinY + (j + 0.5) / grid * (s.MaxY - s.MinY);
                        if (!Inside(x, y, s.Points)) continue;
                        samples++;
                        if (Inside(x, y, g.Points)) inside++;
                    }
                if (samples >= 8 && (double)inside / samples >= cover) dropped.Add(small.Row);
            }
        }
        return dropped;
    }

    // mapdata.js markDryRoad: a car road through water without a bridge is a dry deck
    private void MarkDry(Shape r)
    {
        if (r.Raised || r.Kind is not ("major" or "normal" or "minor" or "service")) return;
        var water = _waterGrid.Near(r.MinX - 0.5, r.MinY - 0.5, r.MaxX + 0.5, r.MaxY + 0.5);
        var near = new List<Shape>();
        for (var i = 0; i + 1 < r.Points.Length; i++)
        {
            Point a = r.Points[i], b = r.Points[i + 1];
            double x0 = Math.Min(a.X, b.X), x1 = Math.Max(a.X, b.X), y0 = Math.Min(a.Y, b.Y), y1 = Math.Max(a.Y, b.Y);
            near.Clear();
            foreach (var w in water)
                if (!w.Flat && !(x1 < w.MinX || x0 > w.MaxX || y1 < w.MinY || y0 > w.MaxY)) near.Add(w);
            if (near.Count == 0) continue;
            var steps = (int)Math.Max(1, Math.Ceiling(JsMath.Hypot(b.X - a.X, b.Y - a.Y) / 2));
            for (var k = 0; k <= steps; k++)
            {
                double x = a.X + (b.X - a.X) * k / steps, y = a.Y + (b.Y - a.Y) * k / steps;
                if (!near.Any(w => x >= w.MinX && x <= w.MaxX && y >= w.MinY && y <= w.MaxY && Inside(x, y, w.Points))) continue;
                if (r.Z is { } z)
                {
                    double za = i < z.Length ? z[i] : 0, zb = i + 1 < z.Length ? z[i + 1] : 0, height = za + (zb - za) * ((double)k / steps);
                    if (height < -1 || height > 1.5) continue;
                }
                r.Raised = true;
                return;
            }
        }
    }

    private static bool Truthy(object? value) => value switch
    {
        null => false,
        bool b => b,
        double d => d != 0,
        string s => s.Length > 0,
        _ => true,
    };

    private static Shape Outline(Point[] points)
    {
        double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
        foreach (var p in points)
        {
            if (p.X < x0) x0 = p.X;
            if (p.X > x1) x1 = p.X;
            if (p.Y < y0) y0 = p.Y;
            if (p.Y > y1) y1 = p.Y;
        }
        return new Shape(points, x0, y0, x1, y1);
    }

    // ---------------------------------------------------------------- waterlevels.js repairRibbonRing

    private static Point? Cut(Point a, Point b, Point c, Point d)
    {
        double rx = b.X - a.X, ry = b.Y - a.Y, sx = d.X - c.X, sy = d.Y - c.Y, den = rx * sy - ry * sx;
        if (Math.Abs(den) < 1e-9) return null;
        double t = ((c.X - a.X) * sy - (c.Y - a.Y) * sx) / den, u = ((c.X - a.X) * ry - (c.Y - a.Y) * rx) / den;
        return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6 ? new Point(a.X + rx * t, a.Y + ry * t) : null;
    }

    private static bool CutsItself(List<Point> p)
    {
        var n = p.Count - 1;
        if (n > 800) return false;
        for (var i = 0; i < n; i++)
            for (var j = i + 2; j < n; j++)
            {
                if (i == 0 && j == n - 1) continue;
                if (Cut(p[i], p[i + 1], p[j], p[j + 1]) is not null) return true;
            }
        return false;
    }

    private static List<Point> CutLoops(IEnumerable<Point> line)
    {
        var result = line.ToList();
        for (var guard = 0; guard < 40; guard++)
        {
            var hit = false;
            for (var i = 0; i + 1 < result.Count && !hit; i++)
                for (var j = i + 2; j + 1 < result.Count; j++)
                {
                    if (Cut(result[i], result[i + 1], result[j], result[j + 1]) is not { } x) continue;
                    result.RemoveRange(i + 1, j - i);
                    result.Insert(i + 1, new Point(JsMath.Round(x.X * 100) / 100, JsMath.Round(x.Y * 100) / 100));
                    hit = true;
                    break;
                }
            if (!hit) break;
        }
        return result;
    }

    private static Point[] RepairRibbon(Point[] p)
    {
        if (p.Length < 7 || p.Length % 2 == 0 || !CutsItself([.. p])) return p;
        var n = (p.Length - 1) / 2;
        var left = CutLoops(p[..n]);
        var right = CutLoops(p[n..(2 * n)].Reverse());
        right.Reverse();
        List<Point> ring = [.. left, .. right];
        ring.Add(ring[0]);
        if (!CutsItself(ring)) return [.. ring];
        // in a hairpin the sides cross each other: the loop out of the whole ring, when hardly any water is lost
        static double Area(IReadOnlyList<Point> q)
        {
            double sum = 0;
            for (int i = 0, j = q.Count - 1; i < q.Count; j = i++) sum += q[j].X * q[i].Y - q[i].X * q[j].Y;
            return Math.Abs(sum / 2);
        }
        var all = CutLoops(ring.Take(ring.Count - 1));
        all.Add(all[0]);
        return !CutsItself(all) && Area(all) >= 0.8 * Area(p) ? [.. all] : p;
    }

    // ---------------------------------------------------------------- geometry (util.js, polygon.js)

    public static bool Inside(double x, double y, Point[] ring)
    {
        var inside = false;
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
        {
            double xi = ring[i].X, yi = ring[i].Y, xj = ring[j].X, yj = ring[j].Y;
            if (yi > y != yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
        }
        return inside;
    }

    public static double SegmentDistance2(double x, double y, Point a, Point b)
    {
        double abx = b.X - a.X, aby = b.Y - a.Y, len2 = abx * abx + aby * aby;
        var t = len2 > 1e-9 ? ((x - a.X) * abx + (y - a.Y) * aby) / len2 : 0;
        t = t <= 0 ? 0 : t >= 1 ? 1 : t;
        double dx = x - (a.X + abx * t), dy = y - (a.Y + aby * t);
        return dx * dx + dy * dy;
    }

    private static double OutlineDistance(Point[] ring, double x, double y)
    {
        var best = double.PositiveInfinity;
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++) best = Math.Min(best, SegmentDistance2(x, y, ring[j], ring[i]));
        return Math.Sqrt(best);
    }

    // ---------------------------------------------------------------- questions

    /// <summary>All roads of the block and the ring round it, in the order gridItems gives them: cell by cell, the cells in the
    /// order they were first touched. The game holds the rows of the whole pinned city (by id, tileworld.js fromTiles), then the
    /// overlay rows of those tiles and then what streams in.</summary>
    public IReadOnlyList<Shape> Roads()
    {
        Load();
        _cellOrder ??= CityCells();
        var cells = new Dictionary<(int, int), List<Shape>>();
        // the pinned rows below the overlay ids by id, then the other pinned rows, then the streamed tiles; what an earlier
        // block loaded keeps its place
        var arriving = _roads.OrderBy(r => r.Rank == int.MaxValue ? 2 : r.Overlay ? 1 : 0).ThenBy(r => r.Rank == int.MaxValue ? 0 : r.Order);
        var roads = arriving.Select(r =>
        {
            if (!_roadOrder.TryGetValue(r.Gid, out var at)) _roadOrder[r.Gid] = at = _roadOrder.Count;
            return (Road: r, At: at);
        }).ToList();
        foreach (var (road, _) in roads.OrderBy(r => r.At))
            foreach (var cell in RoadCells(road.MinX, road.MinY, road.MaxX, road.MaxY))
            {
                _cellOrder.TryAdd(cell, _cellOrder.Count);
                if (!cells.TryGetValue(cell, out var list)) cells[cell] = list = [];
                list.Add(road);
            }
        var seen = new HashSet<Shape>(ReferenceEqualityComparer.Instance);
        return cells.OrderBy(c => _cellOrder[c.Key]).SelectMany(c => c.Value).Where(seen.Add).ToList();
    }

    private static IEnumerable<(int, int)> RoadCells(double x0, double y0, double x1, double y1)
    {
        for (var x = (int)Math.Floor(x0 / 80); x <= (int)Math.Floor(x1 / 80); x++)
            for (var y = (int)Math.Floor(y0 / 80); y <= (int)Math.Floor(y1 / 80); y++)
                yield return (x, y);
    }

    private Dictionary<(int, int), int> CityCells()
    {
        var rows = new SortedDictionary<long, Shape>();
        foreach (var entry in _entries.Values.Where(e => e.Rank != int.MaxValue))
        {
            var tables = Gdt.ReadTile(Read(entry), out _, Gdt.Section(Gdt.Roads));
            if (!tables.TryGetValue(Gdt.Roads, out var t)) continue;
            for (var r = 0; r < t.Rows; r++)
            {
                var gid = (long)t.Number("gid", r, -1);
                if (gid >= 0 && gid < OverlayGid && t.Points("pts", r) is { Length: > 0 } points) rows.TryAdd(gid, Outline(points));
            }
        }
        var cells = new Dictionary<(int, int), int>();
        foreach (var gid in rows.Keys) _roadOrder[gid] = _roadOrder.Count;
        foreach (var road in rows.Values)
            foreach (var cell in RoadCells(road.MinX, road.MinY, road.MaxX, road.MaxY)) cells.TryAdd(cell, cells.Count);
        return cells;
    }

    private readonly List<(Table Table, int Row)> _furniture = [];
    private HashSet<long>? _cityFurniture;

    private HashSet<long> CityFurniture()
    {
        if (_cityFurniture is not null) return _cityFurniture;
        _cityFurniture = [];
        foreach (var entry in _entries.Values.Where(e => e.Rank != int.MaxValue))
            if (Gdt.ReadTile(Read(entry), out _, Gdt.Section(Gdt.Furniture)).TryGetValue(Gdt.Furniture, out var t))
                for (var r = 0; r < t.Rows; r++) _cityFurniture.Add((long)t.Number("gid", r, -1));
        return _cityFurniture;
    }

    /// <summary>The mapped furniture of the loaded tiles.</summary>
    public IReadOnlyList<(Table Table, int Row)> Furniture()
    {
        Load();
        return _furniture;
    }

    /// <summary>The trees of the loaded tiles.</summary>
    public IReadOnlyList<Point> Trees()
    {
        Load();
        return _trees;
    }

    public List<Shape> RailsNear(double x, double y, double r)
    {
        Load();
        return _railGrid.Near(x - r, y - r, x + r, y + r);
    }

    private bool _ordered;

    // the numbers of the cells and roads of the block: a second run over the same block adds none, and sorting every road
    // of the block and the city again for each question was most of the bake
    private void Order()
    {
        Load();
        if (_ordered) return;
        Roads();
        _ordered = true;
    }

    /// <summary>As <see cref="RoadsInOrder"/>, but the order is worked out once per block.</summary>
    public List<Shape> RoadsSorted(double x, double y, double r)
    {
        Order();
        var found = RoadsNear(x, y, r);
        found.Sort((a, b) =>
        {
            var c = Math.Max(Math.Floor(a.MinX / 80), Math.Floor((x - r) / 80)).CompareTo(Math.Max(Math.Floor(b.MinX / 80), Math.Floor((x - r) / 80)));
            if (c == 0) c = Math.Max(Math.Floor(a.MinY / 80), Math.Floor((y - r) / 80)).CompareTo(Math.Max(Math.Floor(b.MinY / 80), Math.Floor((y - r) / 80)));
            return c != 0 ? c : _roadOrder[a.Gid].CompareTo(_roadOrder[b.Gid]);
        });
        return found;
    }

    public List<Shape> RoadsNear(double x, double y, double r)
    {
        Load();
        return _roadGrid.Near(x - r, y - r, x + r, y + r);
    }

    /// <summary>The roads round a point in the order the game's grid answers: cell by cell, per cell as they arrived.</summary>
    public List<Shape> RoadsInOrder(double x, double y, double r)
    {
        Order();
        return [.. RoadsNear(x, y, r)
            .OrderBy(s => Math.Max(Math.Floor(s.MinX / 80), Math.Floor((x - r) / 80)))
            .ThenBy(s => Math.Max(Math.Floor(s.MinY / 80), Math.Floor((y - r) / 80)))
            .ThenBy(s => _roadOrder[s.Gid])];
    }

    private static void Water(Shape shape, Table t, int r, long gid, int rank)
    {
        shape.Flat = Truthy(t.Get("flat", r)) && t.Get("nav", r) is null;
        shape.Kind = t.Text("kind", r);
        shape.Name = t.Text("name", r);
        shape.Bank = t.Get("bank", r) is null ? null : t.Text("bank", r);
        shape.Level = t.Get("lv", r) is double level ? level : null;
        shape.Gid = gid;
        // the overlay rows came in like the streamed ones, also in a built-up tile
        shape.Rank = gid >= OverlayGid ? int.MaxValue : rank;
    }

    /// <summary>The built-up tiles of the JavaScript game (cityTiles).</summary>
    public IEnumerable<(int I, int J)> PinnedTiles() =>
        _entries.Where(e => e.Value.Rank != int.MaxValue).OrderBy(e => e.Value.Rank).Select(e => e.Key);

    /// <summary>All water of those tiles; the game held it whole.</summary>
    public WaterRows PinnedWater()
    {
        var grid = new Grid(160);
        var seen = new HashSet<long>();
        var twins = new HashSet<long>();
        foreach (var entry in _entries.Values.Where(e => e.Rank != int.MaxValue).OrderBy(e => e.Rank))
        {
            if (!Gdt.ReadTile(Read(entry), out _, Gdt.Section(Gdt.Water)).TryGetValue(Gdt.Water, out var t)) continue;
            // the same water mapped twice (waterdupes.js): the second one gets nothing on its shore
            foreach (var r in Twins(t, OverlayGid)) twins.Add((long)t.Number("gid", r, -1));
            for (var r = 0; r < t.Rows; r++)
            {
                var gid = (long)t.Number("gid", r, -1);
                if (gid >= OverlayGid || (gid >= 0 && !seen.Add(gid)) || t.Points("pts", r) is not { Length: > 0 } points) continue;
                var shape = Outline(points);
                Water(shape, t, r, gid, entry.Rank);
                grid.Add(shape);
            }
        }
        return new(grid.Near, twins);
    }

    internal sealed record WaterRows(Func<double, double, double, double, List<Shape>> Near, HashSet<long> Twins);

    public List<Shape> WaterNear(double x, double y, double r)
    {
        Load();
        return _waterGrid.Near(x - r, y - r, x + r, y + r);
    }

    public bool InGreen(double x, double y)
    {
        Load();
        foreach (var g in _greenGrid.Near(x - 1, y - 1, x + 1, y + 1))
            if (x >= g.MinX && x <= g.MaxX && y >= g.MinY && y <= g.MaxY && Inside(x, y, g.Points)) return true;
        return false;
    }

    public List<Shape> BuildingShapesNear(double x, double y, double r)
    {
        Load();
        var list = _buildingGrid.Near(x - r, y - r, x + r, y + r);
        list.RemoveAll(s => Dropped(_buildings[s]));
        return list;
    }

    /// <summary>Is (x, y) inside a building (pts only)?</summary>
    public bool OnBuilding(double x, double y)
    {
        foreach (var b in BuildingShapesNear(x, y, 1))
            if (Inside(x, y, b.Points)) return true;
        return false;
    }

    /// <summary>A building whose outline holds (x, y), among those within r.</summary>
    public bool OnBuilding(double x, double y, double r)
    {
        foreach (var b in BuildingShapesNear(x, y, r))
            if (x >= b.MinX && x <= b.MaxX && y >= b.MinY && y <= b.MaxY && Inside(x, y, b.Points)) return true;
        return false;
    }

    /// <summary>util.js isInWater: in a water polygon and not on a bridge.</summary>
    public bool InWater(double x, double y)
    {
        Load();
        var wet = false;
        foreach (var w in _waterGrid.Near(x - 0.5, y - 0.5, x + 0.5, y + 0.5))
            if (x >= w.MinX && x <= w.MaxX && y >= w.MinY && y <= w.MaxY && Inside(x, y, w.Points)) { wet = true; break; }
        return wet && !OnBridge(x, y);
    }

    private bool OnBridge(double x, double y)
    {
        foreach (var road in RoadsNear(x, y, 8))
        {
            if (!road.Raised) continue;
            var reach = road.Width / 2 + 1.5;
            for (var i = 0; i + 1 < road.Points.Length; i++)
                if (SegmentDistance2(x, y, road.Points[i], road.Points[i + 1]) <= reach * reach) return true;
        }
        return false;
    }

    /// <summary>mapdata.js nearestRoadPoint for cars: the road, searched in a widening ring.</summary>
    public Shape? NearestDrivable(double x, double y, double radius)
    {
        var r = Math.Min(30, Math.Max(1, radius));
        Shape? best = null;
        var nearest = double.PositiveInfinity;
        while (best is null && r <= radius)
        {
            foreach (var road in RoadsNear(x, y, r))
            {
                if (road.Kind is "foot" or "cycle") continue;
                for (var i = 0; i + 1 < road.Points.Length; i++)
                {
                    var d = SegmentDistance2(x, y, road.Points[i], road.Points[i + 1]);
                    if (d < nearest) { nearest = d; best = road; }
                }
            }
            r *= 2;
        }
        return best;
    }

    /// <summary>railprofile.js: the height of the track of the city's solved profile, above the ground.</summary>
    public Func<double, double, double> RailHeight()
    {
        var segments = new List<(Point A, Point B, double Za, double Zb)>();
        foreach (var entry in _entries.Values.Where(e => e.Rank != int.MaxValue))
        {
            var tables = Gdt.ReadTile(Read(entry), out _, Gdt.Section(RailSection));
            if (!tables.TryGetValue(RailSection, out var t)) continue;
            for (var r = 0; r < t.Rows; r++)
            {
                var p = t.Points("pts", r);
                if (t.Get("z", r) is not double[] z || z.Length != p.Length || !z.Any(v => Math.Abs(v) > 0.005)) continue;
                for (var i = 0; i + 1 < p.Length; i++) segments.Add((p[i], p[i + 1], z[i], z[i + 1]));
            }
        }
        return (x, y) =>
        {
            double best = 3.5 * 3.5, up = 0;
            foreach (var (a, b, za, zb) in segments)
            {
                if (Math.Min(a.X, b.X) > x + 3.5 || Math.Max(a.X, b.X) < x - 3.5 || Math.Min(a.Y, b.Y) > y + 3.5 || Math.Max(a.Y, b.Y) < y - 3.5) continue;
                double dx = b.X - a.X, dy = b.Y - a.Y, l2 = dx * dx + dy * dy != 0 ? dx * dx + dy * dy : 1e-9;
                var t = Math.Max(0, Math.Min(1, ((x - a.X) * dx + (y - a.Y) * dy) / l2));
                double ex = a.X + dx * t - x, ey = a.Y + dy * t - y, d = ex * ex + ey * ey;
                if (d < best) (best, up) = (d, za + (zb - za) * t);
            }
            return up;
        };
    }

    public bool TreeWithin(double x, double y, double r)
    {
        Load();
        return _trees.Any(t => JsMath.Hypot(t.X - x, t.Y - y) <= r);
    }

    /// <summary>pedgeom.js isOnRoad for every kind of way, service roads and the like left out.</summary>
    public bool OnWay(double x, double y, double margin)
    {
        foreach (var r in RoadsNear(x, y, 2 + margin))
        {
            if (r.Kind is not ("major" or "normal" or "minor" or "cycle" or "foot")) continue;
            var half = (r.Width != 0 ? r.Width : 5) / 2 + margin;
            if (x < r.MinX - half || x > r.MaxX + half || y < r.MinY - half || y > r.MaxY + half) continue;
            for (var i = 0; i + 1 < r.Points.Length; i++)
                if (SegmentDistance2(x, y, r.Points[i], r.Points[i + 1]) < half * half) return true;
        }
        return false;
    }

    /// <summary>elevation.js offLevelAt: on or beside a road that runs above or under the street.</summary>
    public bool OffStreetLevel(double x, double y, double pad)
    {
        const double raised = 0.3, wall = 0.45, slope = 0.6;
        foreach (var r in RoadsNear(x, y, 30))
        {
            if (r.Z is not { } z || z.Length != r.Points.Length) continue;
            var half = r.Width / 2 + (r.Kind is "major" or "normal" or "minor" ? 1.8 : 0.3);
            for (var i = 0; i + 1 < r.Points.Length; i++)
            {
                Point a = r.Points[i], b = r.Points[i + 1];
                double abx = b.X - a.X, aby = b.Y - a.Y, len2 = abx * abx + aby * aby;
                var t = len2 > 1e-9 ? Math.Clamp(((x - a.X) * abx + (y - a.Y) * aby) / len2, 0, 1) : 0;
                var up = z[i] + (z[i + 1] - z[i]) * t;
                if (Math.Abs(up) <= raised) continue;
                var d = JsMath.Hypot(x - a.X - abx * t, y - a.Y - aby * t);
                if (up < 0 ? d <= half + wall + pad : d < half + up / slope + pad) return true;
            }
        }
        return false;
    }

    /// <summary>mapdata.js nearestRoadPoint: the nearest point of a road, searched in a widening ring.</summary>
    public (double X, double Y, Shape Road)? NearestRoadPoint(double x, double y, double radius, bool drivable = false, bool streetLevel = false)
    {
        var r = Math.Min(30, Math.Max(1, radius));
        (double X, double Y, Shape Road)? best = null;
        var nearest = double.PositiveInfinity;
        while (best is null && r <= radius)
        {
            foreach (var road in RoadsNear(x, y, r))
            {
                if (drivable && road.Kind is "foot" or "cycle") continue;
                if (streetLevel && road.Z is not null) continue;
                for (var i = 0; i + 1 < road.Points.Length; i++)
                {
                    Point a = road.Points[i], b = road.Points[i + 1];
                    double abx = b.X - a.X, aby = b.Y - a.Y, len2 = abx * abx + aby * aby;
                    var t = len2 > 1e-9 ? ((x - a.X) * abx + (y - a.Y) * aby) / len2 : 0;
                    t = t <= 0 ? 0 : t >= 1 ? 1 : t;
                    double cx = a.X + abx * t, cy = a.Y + aby * t, d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
                    if (d < nearest) { nearest = d; best = (cx, cy, road); }
                }
            }
            r *= 2;
        }
        return best;
    }

    /// <summary>mapdata.js escapeBuilding: out over the nearest wall, or the nearest clear spot.</summary>
    public (double X, double Y) EscapeBuilding(double x, double y, double margin)
    {
        double x0 = x, y0 = y;
        Shape? Hit(double px, double py) => BuildingShapesNear(px, py, 1)
            .Find(b => px >= b.MinX && px <= b.MaxX && py >= b.MinY && py <= b.MaxY && Inside(px, py, b.Points));
        for (var turn = 0; turn < 6; turn++)
        {
            if (Hit(x, y) is not { } hit) return (x, y);
            var nearest = double.PositiveInfinity;
            double bx = x, by = y;
            for (var i = 0; i + 1 < hit.Points.Length; i++)
            {
                Point a = hit.Points[i], b = hit.Points[i + 1];
                double abx = b.X - a.X, aby = b.Y - a.Y, len2 = abx * abx + aby * aby;
                var t = len2 > 1e-9 ? Math.Clamp(((x - a.X) * abx + (y - a.Y) * aby) / len2, 0, 1) : 0;
                double cx = a.X + abx * t, cy = a.Y + aby * t, d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
                if (d2 < nearest) (nearest, bx, by) = (d2, cx, cy);
            }
            var d = Math.Sqrt(nearest);
            if (d == 0) d = 0.01;
            x += (bx - x) / d * (d + margin);
            y += (by - y) / d * (d + margin);
        }
        if (Hit(x, y) is null) return (x, y);
        bool Clear(double px, double py) => Hit(px, py) is null && Hit(px + margin, py) is null && Hit(px - margin, py) is null
            && Hit(px, py + margin) is null && Hit(px, py - margin) is null;
        for (var r = 0.5; r <= 40; r += 0.5)
        {
            var n = (int)Math.Max(8, JsMath.Round(r * 4));
            for (var k = 0; k < n; k++)
            {
                var a = (double)k / n * Math.PI * 2;
                double px = x0 + Math.Cos(a) * r, py = y0 + Math.Sin(a) * r;
                if (Clear(px, py)) return (px, py);
            }
        }
        return (x, y);
    }

    /// <summary>countryfield.js edgeDistance: the distance past the rectangle of the city (negative inside).</summary>
    public double EdgeDistance(double x, double y)
    {
        double cx = (Bounds[0] + Bounds[2]) / 2, cy = (Bounds[1] + Bounds[3]) / 2, hx = (Bounds[2] - Bounds[0]) / 2, hy = (Bounds[3] - Bounds[1]) / 2;
        return Math.Max(Math.Abs(x - cx) - hx, Math.Abs(y - cy) - hy);
    }

    /// <summary>pedgeom.js isOnRoad.</summary>
    public bool OnRoad(double x, double y, double margin)
    {
        foreach (var r in RoadsNear(x, y, 2 + margin))
        {
            if (r.Kind == "foot") continue;
            var half = (r.Width != 0 ? r.Width : 5) / 2 + margin;
            if (x < r.MinX - half || x > r.MaxX + half || y < r.MinY - half || y > r.MaxY + half) continue;
            for (var i = 0; i + 1 < r.Points.Length; i++)
                if (SegmentDistance2(x, y, r.Points[i], r.Points[i + 1]) < half * half) return true;
        }
        return false;
    }

    /// <summary>streekplekken.js roadOnMap: a car road at street level within the verge.</summary>
    public bool OnCarRoad(double x, double y, double verge)
    {
        foreach (var r in RoadsNear(x, y, 14 + verge))
        {
            if (r.Kind is not ("major" or "normal" or "minor" or "service") || r.Raised || r.Tunnel || r.Z is not null) continue;
            var half = (r.Width != 0 ? r.Width : 6) / 2 + verge;
            for (var i = 0; i + 1 < r.Points.Length; i++)
            {
                Point a = r.Points[i], b = r.Points[i + 1];
                double dx = b.X - a.X, dy = b.Y - a.Y, l = dx * dx + dy * dy;
                var t = l != 0 ? Math.Max(0, Math.Min(1, ((x - a.X) * dx + (y - a.Y) * dy) / l)) : 0;
                if (JsMath.Hypot(x - (a.X + dx * t), y - (a.Y + dy * t)) < half) return true;
            }
        }
        return false;
    }

    // propfilter.js onRoadAmong: on a road at street level (foot paths do not count)
    private static bool OnAmong(List<Shape> roads, double x, double y, double margin)
    {
        foreach (var r in roads)
        {
            var points = r.Points;
            if (points.Length < 2 || r.Raised || r.Tunnel || r.Kind == "foot") continue;
            var room = (r.Width != 0 ? r.Width : 4) / 2 + margin;
            if (x < r.MinX - room || x > r.MaxX + room || y < r.MinY - room || y > r.MaxY + room) continue;
            var rr = room * room;
            for (var i = 0; i + 1 < points.Length; i++)
            {
                double ax = points[i].X, ay = points[i].Y, bx = points[i + 1].X, by = points[i + 1].Y;
                if ((x < ax - room && x < bx - room) || (x > ax + room && x > bx + room) || (y < ay - room && y < by - room) || (y > ay + room && y > by + room)) continue;
                double abx = bx - ax, aby = by - ay, len2 = abx * abx + aby * aby;
                var t = len2 > 1e-9 ? ((x - ax) * abx + (y - ay) * aby) / len2 : 0;
                t = t <= 0 ? 0 : t >= 1 ? 1 : t;
                double ex = x - (ax + abx * t), ey = y - (ay + aby * t);
                if (ex * ex + ey * ey > rr) continue;
                var z = r.Z is null || r.Z.Length < i + 2 ? 0 : r.Z[i] + (r.Z[i + 1] - r.Z[i]) * t;
                if (z > 0.5) continue;
                return true;
            }
        }
        return false;
    }

    public bool OnGroundRoad(double x, double y, double margin = 0.3) => OnAmong(RoadsNear(x, y, 12), x, y, margin);

    public bool InBuilding(double x, double y, double margin)
    {
        foreach (var b in BuildingShapesNear(x, y, margin + 1))
        {
            if (b.Points.Length < 3) continue;
            if (x < b.MinX - margin || x > b.MaxX + margin || y < b.MinY - margin || y > b.MaxY + margin) continue;
            if (Inside(x, y, b.Points)) return true;
            if (margin > 0 && OutlineDistance(b.Points, x, y) <= margin) return true;
        }
        return false;
    }

    public double WaterDistance(double x, double y, double reach)
    {
        Load();
        var best = double.PositiveInfinity;
        foreach (var w in _waterGrid.Near(x - reach, y - reach, x + reach, y + reach))
        {
            if (w.Points.Length < 3) continue;
            if (x < w.MinX - reach || x > w.MaxX + reach || y < w.MinY - reach || y > w.MaxY + reach) continue;
            if (Inside(x, y, w.Points)) return 0;
            best = Math.Min(best, OutlineDistance(w.Points, x, y));
        }
        return best;
    }

    public bool NearRail(double x, double y, double m = 2.1)
    {
        Load();
        var r = m + 4;
        foreach (var rail in _railGrid.Near(x - r, y - r, x + r, y + r))
            for (var i = 0; i + 1 < rail.Points.Length; i++)
                if (SegmentDistance2(x, y, rail.Points[i], rail.Points[i + 1]) < m * m) return true;
        return false;
    }

    // ---------------------------------------------------------------- propfilter.js misplacedBuilding

    private bool Dropped(Building b)
    {
        // the city's own buildings are not judged
        return b.Dropped ??= b.Gid >= OverlayGid && Misplaced(b);
    }

    private bool Misplaced(Building b)
    {
        var p = b.Outline.Points;
        if (p.Length < 3 || b.Kept || b.Type is "roof" or "houseboat" or "static_caravan" or "dock" or "train_station") return false;
        double a = 0, cx = 0, cy = 0;
        var n = p.Length - (p.Length > 1 && p[0] == p[^1] ? 1 : 0);
        for (var i = 0; i < n; i++)
        {
            cx += p[i].X;
            cy += p[i].Y;
            var j = (i + 1) % n;
            a += p[i].X * p[j].Y - p[j].X * p[i].Y;
        }
        double area = Math.Abs(a) / 2, x = cx / n, y = cy / n;
        if (WaterDistance(x, y, 0.5) == 0) return true;
        if (area <= 150 && OnGroundRoad(x, y, 0)) return true;
        if (area <= 40 && OutlineOnRoad(b.Outline) >= 0.25) return true;
        if (area <= 150 && !b.Passages && AreaOnRoad(b.Outline, 1) >= 0.2) return true;
        return area > 150 && !b.Passages && OutlineOnRoad(b.Outline) >= 0.1 && AreaOnRoad(b.Outline, area > 600 ? 2 : 1) >= 0.3;
    }

    private List<Shape> RoadsAround(Shape q)
    {
        double hx = (q.MaxX - q.MinX) / 2, hy = (q.MaxY - q.MinY) / 2;
        return RoadsNear((q.MinX + q.MaxX) / 2, (q.MinY + q.MaxY) / 2, Math.Max(hx, hy) + 12);
    }

    private double AreaOnRoad(Shape q, double step)
    {
        var roads = RoadsAround(q);
        int n = 0, hit = 0;
        for (var x = q.MinX + step / 2; x < q.MaxX; x += step)
            for (var y = q.MinY + step / 2; y < q.MaxY; y += step)
            {
                if (!Inside(x, y, q.Points)) continue;
                n++;
                if (OnAmong(roads, x, y, 0)) hit++;
            }
        return n > 0 ? (double)hit / n : 0;
    }

    private double OutlineOnRoad(Shape q)
    {
        var roads = RoadsAround(q);
        var p = q.Points;
        int n = 0, all = 0;
        for (var i = 0; i < p.Length; i++)
        {
            Point a = p[i], c = p[(i + 1) % p.Length];
            for (var k = 0; k < 4; k++)
            {
                all++;
                if (OnAmong(roads, a.X + (c.X - a.X) * k / 4, a.Y + (c.Y - a.Y) * k / 4, -0.5)) n++;
            }
        }
        return all > 0 ? (double)n / all : 0;
    }
}
