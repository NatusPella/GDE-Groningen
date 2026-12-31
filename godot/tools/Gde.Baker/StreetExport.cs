using System.IO.Compression;
using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.World;
using Fd = Gde.WorldBuilder.FdLibm;
using Jm = Gde.Baker.JsMath;

namespace Gde.Baker;

/// <summary>
/// The street furniture, street detail and street clutter of the whole province (was scenery_export.mjs with
/// street_export.mjs): writes the street records beside the scenery file (format: Scenery.cs) and the road works into it.
/// </summary>
internal sealed class StreetExport : IStreetMap
{
    private const int Tile = 1000, GridX0 = 330, GridY0 = 75, Block = 6;
    // within this many metres a thing of the same kind is the same thing
    private const double Same = 5;

    // real furniture seen in street pictures: class -> (instance kind, scale, the kind of the mapped furniture of the same thing)
    private static readonly Dictionary<string, (string Kind, float Scale, string? Own)> Real = new()
    {
        ["bank"] = ("Bench", 1, "bench"),
        ["afvalbak"] = ("Bin", 1, "bin"),
        ["brievenbus"] = ("PostBox", 1, "postbox"),
        ["verdeelkast"] = ("Cabinet", 1, null),
        ["fietsenrek"] = ("BikeRack", 1.4f, "bikerack"),
        ["parkeerautomaat"] = ("ParkMeter", 1, null),
    };

    // streetdetail.js kind -> instance kind and colour variant (-1: one look)
    private static readonly Dictionary<string, (string Kind, int Variant)> Detail = new()
    {
        ["hedge"] = ("GardenHedge", -1), ["tuinhaag"] = ("GardenHedge", -1), ["lattenhek"] = ("PicketFence", -1),
        ["schutting"] = ("PlankFence", -1), ["tuinpad"] = ("GardenPath", -1), ["fence"] = ("IndustrialFence", -1),
        ["bouwhek"] = ("SiteFence", -1), ["klikogrijs"] = ("Kliko", 0), ["klikogroen"] = ("Kliko", 1), ["klikoblauw"] = ("Kliko", 2),
        ["fietszwart"] = ("BikeBasket", 0), ["fietsrood"] = ("Bike", 8), ["fietsblauw"] = ("Bike", 1),
        ["plantenbak"] = ("PlanterFlowers", -1), ["kabelkast"] = ("Cabinet", 0), ["afvalzuil"] = ("LitterPillar", -1),
        ["bord30"] = ("Zone30Sign", -1), ["voorrangsbord"] = ("PrioritySign", -1), ["bermpaal"] = ("VergePost", -1),
        ["rietpol"] = ("Reed", -1), ["hooibaal"] = ("HayBale", -1), ["boomspiegel"] = ("TreeBed", -1), ["brievenbus"] = ("MailBox", -1),
        ["carport"] = ("Carport", -1), ["pallets"] = ("Pallets", -1), ["speeltoestel"] = ("Playground", -1),
        ["huisnummer"] = ("HouseNumber", -1), ["laadpaal"] = ("ChargePost", -1), ["parkeerautomaat"] = ("ParkMeter", -1),
        ["wegwijzer"] = ("Signpost", -1), ["gevelplant"] = ("FacadePlant", -1), ["deurbankje"] = ("DoorBench", -1),
        ["afvalcontainer"] = ("Skip", -1),
    };

    private readonly DetailMap _map;
    private readonly Dictionary<DetailMap.Shape, StreetRoad> _roads = new(ReferenceEqualityComparer.Instance);
    private readonly Dictionary<DetailMap.Shape, StreetShape> _shapes = new(ReferenceEqualityComparer.Instance);
    private readonly Dictionary<(int, int), List<double[]>> _trees = [];
    private readonly Dictionary<(int, int), List<MappedFurniture>> _mapped = [];
    private readonly HashSet<(int, int)> _cellsOfBlock = [];

    // the output
    private readonly List<string> _kinds = [];
    private readonly Dictionary<string, int> _counts = [];
    private readonly MemoryStream _data = new();
    private readonly BinaryWriter _writer;
    private readonly JsonArray _works = [];
    // what this tile already holds of the kinds that street pictures also show
    private readonly Dictionary<string, List<Point>> _taken = Real.Values.ToDictionary(r => r.Kind, _ => new List<Point>());

    private readonly List<SignPlace> _places;
    private readonly List<Point> _meters;
    private readonly bool _realMeters;
    private readonly ILookup<(int, int), (double X, double Y, string Id)>? _pictures;

    public IReadOnlyList<Point> Horeca { get; }
    public IReadOnlyList<(string Name, double X, double Y)> Neighbourhoods { get; }

    private StreetExport(string jsWorld, string world, string game)
    {
        _map = new DetailMap(jsWorld);
        _writer = new BinaryWriter(_data);
        static double N(IReadOnlyDictionary<string, object?> row, string key) =>
            row.GetValueOrDefault(key) is JsonElement e ? e.GetDouble() : Convert.ToDouble(row.GetValueOrDefault(key), System.Globalization.CultureInfo.InvariantCulture);
        static string S(IReadOnlyDictionary<string, object?> row, string key) => row.GetValueOrDefault(key)?.ToString() ?? "";
        Horeca = [.. _map.Places("horeca").Select(h => new Point(N(h, "x"), N(h, "y")))];
        Neighbourhoods = [.. _map.Places("neighbourhoodPoints").Select(h => (S(h, "name"), N(h, "x"), N(h, "y")))];
        _places = SignPlaces(world);

        var data = DataSrc.Shared(game, "data");
        var parking = Path.Combine(data, "parkeren_groningen.json.gz");
        _meters = [];
        if (File.Exists(parking))
        {
            using var json = ReadGzip(parking);
            if (json.RootElement.TryGetProperty("automaten", out var automaten))
                _meters = [.. automaten.EnumerateArray().Select(a => new Point(a[0].GetDouble() / 10, a[1].GetDouble() / 10))];
        }
        _realMeters = _meters.Count > 0;

        var furniture = Path.Combine(data, "mapillary_meubilair.json.gz");
        if (File.Exists(furniture))
        {
            var items = Mapillary.Load(furniture)!.Items;
            // the order of the file's places, so the result does not depend on the search
            _pictures = items.OrderBy(i => i.X).ThenBy(i => i.Y).ThenBy(i => i.Index).Select(i => (i.X, i.Y, i.Id))
                .ToLookup(i => ((int)Math.Floor((i.X - GridX0) / Tile), (int)Math.Floor((i.Y - GridY0) / Tile)));
        }
    }

    private static JsonDocument ReadGzip(string path)
    {
        using var stream = new GZipStream(File.OpenRead(path), CompressionMode.Decompress);
        return JsonDocument.Parse(stream);
    }

    // worldplaces.js setWorldPlaces: the cities and towns a gantry signs to
    private static List<SignPlace> SignPlaces(string world)
    {
        var result = new List<SignPlace>();
        using var index = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(world, "index.json")));
        if (!index.RootElement.GetProperty("global").TryGetProperty("places", out var places)) return result;
        foreach (var p in places.EnumerateArray())
        {
            var kind = p.TryGetProperty("kind", out var k) ? k.GetString() ?? "" : "";
            var name = p.TryGetProperty("name", out var n) ? n.GetString() ?? "" : "";
            if (kind is not ("city" or "town") || name.Length == 0) continue;
            double x = p.GetProperty("x").GetDouble(), y = p.GetProperty("y").GetDouble();
            var district = p.TryGetProperty("of", out var of) && of.ValueKind == JsonValueKind.String && of.GetString()!.Length > 0;
            // ankerpunten.js
            if (name == "Delfzijl" && !district) (x, y) = (23852, -13004);
            result.Add(new SignPlace(name, x, y, kind == "city" ? 0.12 : 0, 40000, 45000));
        }
        return result;
    }

    /// <summary>Writes <paramref name="file"/> (the road works) and <paramref name="file"/>.street.</summary>
    public static void Write(string file, string jsWorld, string world, string game)
    {
        var export = new StreetExport(jsWorld, world, game);
        var tiles = export._map.AllTiles().ToHashSet();
        var blocks = export._map.AllTiles().Select(t => (I: (int)Math.Floor(t.I / (double)Block), J: (int)Math.Floor(t.J / (double)Block))).Distinct().ToList();
        var done = 0;
        foreach (var (bi, bj) in blocks)
        {
            export.LoadBlock(bi, bj);
            for (var i = bi * Block; i < (bi + 1) * Block; i++)
                for (var j = bj * Block; j < (bj + 1) * Block; j++)
                    if (tiles.Contains((i, j))) export.Lay(i, j);
            if (++done % 20 == 0) Console.Error.WriteLine($"street export: {done}/{blocks.Count} blocks");
        }
        export._writer.Flush();
        File.WriteAllBytes(file + ".street", export._data.ToArray());
        var scenery = new JsonObject
        {
            ["streetKinds"] = new JsonArray([.. export._kinds.Select(k => (JsonNode)k)]),
            ["works"] = export._works,
        };
        File.WriteAllText(file, scenery.ToJsonString());
        Console.WriteLine("street: " + string.Join(", ", export._counts.Select(c => $"{c.Value} {c.Key}")));
    }

    // ---------------------------------------------------------------- the map

    private void LoadBlock(int bi, int bj)
    {
        _map.Block(bi * Block, bj * Block, Block, withPinned: true);
        _roads.Clear();
        _shapes.Clear();
        _trees.Clear();
        _mapped.Clear();

        // the mapped trees beside the roads and out of houses and water (tilegreenery.js retrimTree)
        foreach (var tree in _map.Trees())
            if (Besides(tree) is { } at)
            {
                var key = ((int)Math.Floor(at.X / 160), (int)Math.Floor(at.Y / 160));
                if (!_trees.TryGetValue(key, out var list)) _trees[key] = list = [];
                list.Add([at.X, at.Y]);
            }

        foreach (var (t, r) in _map.Furniture())
        {
            var kind = t.Text("k", r);
            var pts = t.Points("pts", r);
            if (pts.Length == 0) pts = [new Point(t.Number("x", r, 0), t.Number("y", r, 0))];
            Point[][]? lines = null;
            // a mapped hedge that runs over a way stops at its edge (#508)
            if (kind == "hedge" && pts.Length > 1)
            {
                var pieces = Hedges.Trim(this, pts);
                if (pieces.Count == 0) continue;
                (pts, lines) = (pieces[0], pieces.Count > 1 ? [.. pieces] : null);
            }
            var m = new MappedFurniture(kind, pts, t.Number("h", r, 0), lines);
            var gem = StreetCompare.Truthy(t.Get("gem", r));
            var box = StreetQueries.BoxOf(lines is null ? pts : [.. lines.SelectMany(l => l)]);
            for (var x = (int)Math.Floor(box.Item1 / 256); x <= (int)Math.Floor(box.Item3 / 256); x++)
                for (var y = (int)Math.Floor(box.Item2 / 256); y <= (int)Math.Floor(box.Item4 / 256); y++)
                {
                    if (!_mapped.TryGetValue((x, y), out var list)) _mapped[(x, y)] = list = [];
                    list.Add(m);
                }
            if (gem) _gem.Add(m);
        }
    }

    private readonly HashSet<MappedFurniture> _gem = new(ReferenceEqualityComparer.Instance);

    // treeclear.js treeBesideRoad with the checks of retrimTree: null when the tree goes
    private Point? Besides(Point t)
    {
        double x = t.X, y = t.Y;
        if (InBuildingAt(x, y) || InWaterAt(x, y) || Bourtange(x, y)) return null;
        const double kerb = 0.7;
        if (NearestEdge(x, y) is not { } e || e.M >= kerb) return t;
        if (e.D < 0.4) return null;
        var outward = e.Half + kerb + 0.05;
        double nx = x + (x - e.Cx) / e.D * (outward - e.D), ny = y + (y - e.Cy) / e.D * (outward - e.D);
        Point? stay = e.M >= 0.15 ? t : null;
        if (NearestEdge(nx, ny) is { } again && again.M < kerb - 0.15) return stay;
        foreach (var b in BuildingsNear(nx, ny, 1))
            if (DetailMap.Inside(nx, ny, b.Points)) return stay;
        if (this.InWater(nx, ny)) return stay;
        return new Point(nx, ny);
    }

    private (double M, double Cx, double Cy, double D, double Half)? NearestEdge(double x, double y)
    {
        (double M, double Cx, double Cy, double D, double Half)? best = null;
        const double search = 9;
        foreach (var r in RoadsNear(x, y, search))
        {
            if (r.Cat is not ("major" or "normal" or "minor" or "service") || r.Tunnel || r.Points.Length < 2) continue;
            var half = (r.Width != 0 ? r.Width : 5) / 2;
            var (x0, y0, x1, y1) = r.Box;
            if (x < x0 - half - search || x > x1 + half + search || y < y0 - half - search || y > y1 + half + search) continue;
            var p = r.Points;
            for (var i = 0; i < p.Length - 1; i++)
            {
                Point a = p[i], b = p[i + 1];
                double abx = b.X - a.X, aby = b.Y - a.Y, len2 = abx * abx + aby * aby;
                var t = len2 > 1e-9 ? ((x - a.X) * abx + (y - a.Y) * aby) / len2 : 0;
                t = t <= 0 ? 0 : t >= 1 ? 1 : t;
                if (r.Z is { } z && z.Length >= i + 2 && z[i] + (z[i + 1] - z[i]) * t > 0.5) continue; // a deck over the tree
                double cx = a.X + abx * t, cy = a.Y + aby * t;
                var d = Math.Sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
                if (best is null || d - half < best.Value.M) best = (d - half, cx, cy, d, half);
            }
        }
        return best;
    }

    private bool InBuildingAt(double x, double y)
    {
        foreach (var b in BuildingsNear(x, y, 1))
        {
            if (b.Points.Length < 3) continue;
            var (x0, y0, x1, y1) = b.Box;
            if (x < x0 || x > x1 || y < y0 || y > y1) continue;
            if (DetailMap.Inside(x, y, b.Points)) return true;
        }
        return false;
    }

    private bool InWaterAt(double x, double y)
    {
        foreach (var s in _map.WaterNear(x, y, 0.5))
        {
            if (s.Points.Length < 3 || x < s.MinX || x > s.MaxX || y < s.MinY || y > s.MaxY) continue;
            if (DetailMap.Inside(x, y, s.Points)) return true;
        }
        return false;
    }

    // heritagearea.js: the market square of Bourtange and the open rounds on its bastions take no mapped trees
    private static bool Bourtange(double x, double y) => Jm.Hypot(x - 42470, y - 22806) <= 21
        || Jm.Hypot(x - 42574, y - 22729) <= 10 || Jm.Hypot(x - 42580, y - 22889) <= 10 || Jm.Hypot(x - 42375, y - 22792) <= 10;

    private StreetRoad Road(DetailMap.Shape s)
    {
        if (_roads.TryGetValue(s, out var road)) return road;
        var (t, r) = (s.Row!, s.RowIndex);
        return _roads[s] = new StreetRoad
        {
            Points = s.Points, Cat = s.Kind, Type = s.Type, Width = s.Width, Bridge = s.Raised, Tunnel = s.Tunnel, Z = s.Z,
            Movable = StreetCompare.Truthy(t.Get("movable", r)),
            Bus = s.BusOnly || StreetCompare.Truthy(t.Get("busLane", r)),
        };
    }

    private StreetShape Shape(DetailMap.Shape s) =>
        _shapes.TryGetValue(s, out var shape) ? shape : _shapes[s] = new StreetShape { Points = s.Points, Kind = s.Kind };

    public IReadOnlyList<StreetRoad> RoadsNear(double x, double y, double r) => _map.RoadsSorted(x, y, r).ConvertAll(Road);
    public IReadOnlyList<StreetShape> WaterNear(double x, double y, double r) => [.. Water(x, y, r).Where(w => !w.Flat).Select(Shape)];
    public IReadOnlyList<StreetShape> BuildingsNear(double x, double y, double r) => [.. Buildings(x, y, r).Select(Shape)];

    // the order in which the game's grids answered: cell by cell, per cell as the rows arrived
    private static IEnumerable<DetailMap.Shape> CellOrder(List<DetailMap.Shape> found, double x, double y, double r, double cell)
    {
        double x0 = Math.Floor((x - r) / cell), y0 = Math.Floor((y - r) / cell);
        return found.OrderBy(s => Math.Max(Math.Floor(s.MinX / cell), x0)).ThenBy(s => Math.Max(Math.Floor(s.MinY / cell), y0));
    }

    private IEnumerable<DetailMap.Shape> Water(double x, double y, double r) => CellOrder(_map.WaterNear(x, y, r), x, y, r, 160);
    private IEnumerable<DetailMap.Shape> Buildings(double x, double y, double r) => CellOrder(_map.BuildingShapesNear(x, y, r), x, y, r, 80);
    private IEnumerable<DetailMap.Shape> Rails(double x, double y, double r) => CellOrder(_map.RailsNear(x, y, r), x, y, r, 160);
    public bool OffStreetLevel(double x, double y) => _map.OffStreetLevel(x, y, 0);

    private List<double[]> Within(double x0, double y0, double x1, double y1)
    {
        var found = new List<double[]>();
        for (var x = (int)Math.Floor(x0 / 160); x <= (int)Math.Floor(x1 / 160); x++)
            for (var y = (int)Math.Floor(y0 / 160); y <= (int)Math.Floor(y1 / 160); y++)
                if (_trees.TryGetValue((x, y), out var list)) found.AddRange(list);
        return found;
    }

    public IReadOnlyList<Point> TreesNear(double x, double y, double r) =>
        [.. Within(x - r, y - r, x + r, y + r).Select(t => new Point(t[0], t[1]))];

    private List<MappedFurniture> Mapped(double x0, double y0, double x1, double y1)
    {
        var found = new List<MappedFurniture>();
        var seen = new HashSet<MappedFurniture>(ReferenceEqualityComparer.Instance);
        for (var x = (int)Math.Floor(x0 / 256); x <= (int)Math.Floor(x1 / 256); x++)
            for (var y = (int)Math.Floor(y0 / 256); y <= (int)Math.Floor(y1 / 256); y++)
                if (_mapped.TryGetValue((x, y), out var list))
                    foreach (var m in list)
                        if (seen.Add(m) && m.Points.Any(q => q.X >= x0 && q.X < x1 && q.Y >= y0 && q.Y < y1))
                            found.Add(m);
        return found;
    }

    // ---------------------------------------------------------------- one tile

    private void Record(string kind, double x, double y, float h, float yaw, float scale)
    {
        if (_taken.TryGetValue(kind, out var taken)) taken.Add(new Point(x, y));
        var id = _kinds.IndexOf(kind);
        if (id < 0)
        {
            id = _kinds.Count;
            _kinds.Add(kind);
        }
        Count(kind);
        _writer.Write((byte)id);
        _writer.Write(x);
        _writer.Write(y);
        _writer.Write(h);
        _writer.Write(yaw);
        _writer.Write(scale);
    }

    private void Count(string kind) => _counts[kind] = _counts.GetValueOrDefault(kind) + 1;

    // walking direction a -> yaw of a mesh with its front (or length) along +X
    private void Facing(string kind, double x, double y, double a, float scale) =>
        Record(kind, x, y, 0, (float)(kind is "Bench" or "Bin" or "Shelter" or "ChargePost" or "Playground" ? Math.PI / 2 - a : -a), scale);

    private void Work(string kind, double x, double y, double a, double? s, double height, string[]? text)
    {
        Count(kind);
        static double Two(double v) => Jm.Round(v * 100) / 100;
        var row = new JsonArray(kind, Two(x), Two(y), Jm.Round(a * 1000) / 1000, s is { } v ? Two(v) : null, Two(height));
        if (text is not null) row.Add((JsonNode)new JsonArray([.. text.Select(t => (JsonNode)t)]));
        _works.Add((JsonNode)row);
    }

    private static DetailRoad DetailOf(StreetRoad r) => new(r.Points, r.Cat, r.Type, r.Width, r.Tunnel);

    private void Lay(int i, int j)
    {
        double x0 = GridX0 + i * (double)Tile, y0 = GridY0 + j * (double)Tile, wx = x0 + Tile / 2, wy = y0 + Tile / 2;
        foreach (var list in _taken.Values) list.Clear();
        var shapes = _map.RoadsSorted(wx, wy, Tile * 0.71 + 220);
        var wr = Tile * 0.71 + 60;
        Point[][] water = [.. Water(wx, wy, wr).OrderBy(w => w.Flat).Select(w => w.Points)];
        Point[][] rails = [.. Rails(wx, wy, wr).Select(w => w.Points)];
        var buildings = Buildings(wx, wy, wr).ToList();
        var trees = TreesNear(wx, wy, wr);
        var mapped = Mapped(x0 - 50, y0 - 50, x0 + Tile + 50, y0 + Tile + 50);

        var furnitureRoads = shapes.ConvertAll(s => new FurnitureRoad(s.Points, s.Z, s.Kind, s.Type, s.Width, s.Row!.Text("ref", s.RowIndex),
            StreetCompare.Truthy(s.Row!.Get("oneway", s.RowIndex)), s.Raised, s.Tunnel));
        var items = StreetFurniture.ForTile(x0, y0, Tile, furnitureRoads, mapped, water, rails, [.. buildings.Select(b => b.Points)], _places);
        foreach (var it in items)
        {
            if (it.Kind == "guardrail" && it.Rule) Work("guardrail", it.X, it.Y, it.A, it.S, it.Z ?? 0, null);
            else if (it.Kind == "noise") Work("noise", it.X, it.Y, it.A, it.S, it.H is { } h && h != 0 ? h : 4, null);
            else if (it.Kind == "speedbump") Work("speedbump", it.X, it.Y, it.A, it.S, 0, null);
            else if (it.Kind == "gantry") Work("gantry", it.X, it.Y, it.A, it.S, it.H ?? 0, it.Text);
            else if (it.Kind == "hectometer" && SpotFree(it.X, it.Y)) Work("hectometer", it.X, it.Y, it.A, 0, 0, it.Text);
        }

        var detailBuildings = buildings.Select(b => new DetailBuilding(b.Points, b.Row!.Number("h", b.RowIndex, 0), b.Row!.Text("kind", b.RowIndex), b.Row!.Text("type", b.RowIndex)));
        var meters = new List<Point>();
        for (var cx = (int)Math.Floor(x0 / 256); cx <= (int)Math.Floor((x0 + Tile - 1e-6) / 256); cx++)
            for (var cy = (int)Math.Floor(y0 / 256); cy <= (int)Math.Floor((y0 + Tile - 1e-6) / 256); cy++)
                meters.AddRange(_meters.Where(m => (int)Math.Floor(m.X / 256) == cx && (int)Math.Floor(m.Y / 256) == cy
                    && m.X >= x0 && m.X < x0 + Tile && m.Y >= y0 && m.Y < y0 + Tile));
        var detail = StreetDetail.ForTile(x0, y0, Tile, shapes.Select(s => DetailOf(Road(s))), detailBuildings, water, rails, trees, meters, _realMeters);
        var linear = items.Where(it => it.Kind is "hedge" or "fence").ToList();
        var own = mapped.Where(m => _gem.Contains(m) && m.Kind is "speeltoestel" or "laadpaal").ToList();
        foreach (var it in detail)
        {
            if (it.Kind is "tuinhaag" or "fence" or "lattenhek" or "bouwhek" && linear.Any(o => Math.Abs(o.X - it.X) < 3 && Math.Abs(o.Y - it.Y) < 3)) continue;
            if (own.Any(m => m.Kind == it.Kind && Math.Abs(m.Points[0].X - it.X) < 2 && Math.Abs(m.Points[0].Y - it.Y) < 2)) continue;
            if (!Detail.TryGetValue(it.Kind, out var to)) continue;
            var span = it.S is { } s && s != 0 ? s : 1;
            var scale = to.Variant < 0 ? 1 : 1 + to.Variant;
            double sized = to.Kind == "GardenHedge" ? span * (it.Kind == "tuinhaag" ? 2 : 1)
                : to.Kind is "PicketFence" or "SiteFence" or "IndustrialFence" ? span : scale;
            Facing(to.Kind, it.X, it.Y, it.A, (float)sized);
        }

        // street clutter, in cells of 60 m: the cells whose centre lies in this tile
        foreach (var (cx, cy) in StreetClutter.CellsOf(x0, y0, Tile))
            foreach (var r in StreetClutter.Cell(this, cx, cy)) Record(r.Kind, r.X, r.Y, r.H, r.Yaw, r.Scale);

        if (_pictures is not null) Pictures(i, j, shapes, mapped);
    }

    // towards the nearest road, so that a bench looks at the street
    private static double TowardsRoad(List<DetailMap.Shape> roads, double x, double y)
    {
        double best = double.PositiveInfinity, angle = 0;
        foreach (var r in roads)
            for (var k = 1; k < r.Points.Length; k++)
            {
                Point a = r.Points[k - 1], b = r.Points[k];
                double dx = b.X - a.X, dy = b.Y - a.Y, l = dx * dx + dy * dy;
                var t = Math.Max(0, Math.Min(1, ((x - a.X) * dx + (y - a.Y) * dy) / (l != 0 ? l : 1)));
                double qx = a.X + dx * t - x, qy = a.Y + dy * t - y, d = qx * qx + qy * qy;
                if (d < best) (best, angle) = (d, Fd.Atan2(qy, qx));
            }
        return angle;
    }

    private void Pictures(int i, int j, List<DetailMap.Shape> roads, List<MappedFurniture> mapped)
    {
        static bool Near(IEnumerable<Point> list, double x, double y) => list.Any(p => Jm.Hypot(p.X - x, p.Y - y) <= Same);
        foreach (var (x, y, id) in _pictures![(i, j)])
        {
            if (id == "markering-zebra")
            {
                Work("zebra", x, y, 0, 0, 0, null);
                continue;
            }
            if (!Real.TryGetValue(id, out var to)) continue;
            if (Near(_taken[to.Kind], x, y) || !SpotFree(x, y)) continue;
            if (to.Own is not null && mapped.Any(m => m.Kind == to.Own && Near(m.Points, x, y))) continue;
            Facing(to.Kind, x, y, TowardsRoad(roads, x, y), to.Scale);
        }
    }

    // streetfurniture.js spotFreeOnMap: off every carriageway, out of the houses, the water and the track
    private bool SpotFree(double x, double y)
    {
        const double house = 0.35, road = 0.25;
        foreach (var b in BuildingsNear(x, y, house + 1))
        {
            var (x0, y0, x1, y1) = b.Box;
            if (x < x0 - house || x > x1 + house || y < y0 - house || y > y1 + house) continue;
            if (DetailMap.Inside(x, y, b.Points) || Outline(b.Points, x, y) <= house) return false;
        }
        foreach (var w in WaterNear(x, y, 6))
            if (DetailMap.Inside(x, y, w.Points)) return false;
        foreach (var r in _map.RailsNear(x, y, 6))
            if (r.Points.Length > 1 && Line(r.Points, x, y) < 1.9) return false;
        foreach (var r in RoadsNear(x, y, 8))
        {
            if (r.Cat is "foot" or "cycle" || r.Points.Length < 2) continue;
            if (Line(r.Points, x, y) < (r.Width != 0 ? r.Width : 5) / 2 + road) return false;
        }
        return true;
    }

    private static double Line(Point[] p, double x, double y)
    {
        var best = double.PositiveInfinity;
        for (var i = 0; i + 1 < p.Length; i++) best = Math.Min(best, DetailMap.SegmentDistance2(x, y, p[i], p[i + 1]));
        return Math.Sqrt(best);
    }

    private static double Outline(Point[] p, double x, double y)
    {
        var best = double.PositiveInfinity;
        for (int i = 0, j = p.Length - 1; i < p.Length; j = i++) best = Math.Min(best, DetailMap.SegmentDistance2(x, y, p[j], p[i]));
        return Math.Sqrt(best);
    }
}
