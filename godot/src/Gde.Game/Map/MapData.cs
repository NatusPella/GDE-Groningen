using System.Text.Json;
using Gde.World;
using Godot;

namespace Gde.Game.Map;

public enum PlaceKind { Neighbourhood, Landmark, Garage }

public sealed record Place(PlaceKind Kind, string Name, double X, double Y);

/// <summary>
/// The 2D map of a built world: triangles per tile and layer, relative to the tile origin, plus the road graph
/// and the places. Loaded on a worker thread; business names in the world data are deliberately not read.
/// </summary>
public sealed partial class MapData
{
    private const int RailSection = 6, PoiSection = 11;

    public sealed partial class Tile
    {
        public double X, Y;
        public readonly List<Vector2>[] Vertices = Enum.GetValues<MapLayer>().Select(_ => new List<Vector2>()).ToArray();
        public readonly List<Color>[] Colors = Enum.GetValues<MapLayer>().Select(_ => new List<Color>()).ToArray();
        private (Vector2[] Vertices, Color[] Colors)[]? _packed;
        private ArrayMesh?[]? _meshes;

        /// <summary>Turns the lists into what the engine takes, on the loading thread; the lists are let go.</summary>
        public void Pack()
        {
            NameStreets();
            _packed = new (Vector2[], Color[])[Vertices.Length];
            for (var i = 0; i < Vertices.Length; i++)
            {
                _packed[i] = (Vertices[i].ToArray(), Colors[i].ToArray());
                Vertices[i].Clear();
                Vertices[i].TrimExcess();
                Colors[i].Clear();
                Colors[i].TrimExcess();
            }
        }

        /// <summary>Meshes are created on the main thread, on first use.</summary>
        public bool HasMeshes => _meshes is not null;

        public ArrayMesh? Mesh(MapLayer layer)
        {
            if (_meshes is null)
            {
                _meshes = new ArrayMesh?[Vertices.Length];
                for (var i = 0; i < _packed!.Length; i++)
                {
                    var (vertices, colors) = _packed[i];
                    if (vertices.Length == 0) continue;
                    var arrays = new Godot.Collections.Array();
                    arrays.Resize((int)Godot.Mesh.ArrayType.Max);
                    arrays[(int)Godot.Mesh.ArrayType.Vertex] = vertices;
                    arrays[(int)Godot.Mesh.ArrayType.Color] = colors;
                    _meshes[i] = new ArrayMesh();
                    _meshes[i]!.AddSurface(Godot.Mesh.PrimitiveType.Triangles, arrays);
                }
                _packed = null;
            }
            return _meshes[(int)layer];
        }
    }

    private const int MaxCountryTiles = 400, MaxReads = 3;

    private sealed record Entry(string Pack, long Offset, int Length);

    // tiles outside the city, read when the view comes near
    private readonly Dictionary<(int I, int J), Entry> _later = [];
    private readonly Dictionary<(int I, int J), (Tile? Tile, long Used)> _near = [];
    private readonly Dictionary<(int I, int J), Task<Tile>> _reading = [];
    private long _use;

    public List<Tile> Tiles { get; } = [];
    public ProvinceData Province { get; private set; } = new();
    public Signposts Signposts { get; private set; } = new();
    public List<Place> Places { get; } = [];
    public required NavGraph Graph { get; init; }
    public required Router Router { get; init; }

    /// <param name="roads">The city's road graph when somebody has read it already; it is large.</param>
    public static Task<MapData> LoadAsync(string worldDirectory, NavGraph? roads = null) => Task.Run(() => Load(worldDirectory, roads));

    public static MapData Load(string worldDirectory, NavGraph? roads = null)
    {
        var graph = roads ?? NavGraph.Load(worldDirectory);
        var data = new MapData { Graph = graph, Router = new Router(graph), Province = ProvinceData.Load(worldDirectory), Signposts = Signposts.Load(worldDirectory) };
        using var index = JsonDocument.Parse(File.ReadAllText(Path.Combine(worldDirectory, "index.json")));
        var root = index.RootElement;
        // read at once: the tiles round the middle and those that hold places; the rest when the map comes there
        var places = new HashSet<string>();
        if (root.TryGetProperty("pois", out var pois) && pois.TryGetProperty("layers", out var layers))
            foreach (var layer in layers.EnumerateObject())
                foreach (var key in layer.Value.GetProperty("tiles").EnumerateArray()) places.Add(key.GetString()!);
        foreach (var property in root.GetProperty("tiles").EnumerateObject())
        {
            var (i, j) = (property.Value.GetProperty("i").GetInt32(), property.Value.GetProperty("j").GetInt32());
            var entry = Parse(worldDirectory, root, property.Value);
            if (!WorldIndex.InCore(i, j) && !places.Contains(property.Name))
            {
                data._later[(i, j)] = entry;
                continue;
            }
            var tile = At(i, j);
            data.Add(tile, Gdt.ReadTile(Read(entry)));
            tile.Pack();
            data.Tiles.Add(tile);
        }
        return data;
    }

    private static Tile At(int i, int j) => new() { X = 330 + 1000.0 * i, Y = 75 + 1000.0 * j };

    private static Entry Parse(string directory, JsonElement root, JsonElement tile) => new(
        Path.Combine(directory, root.GetProperty("packs").GetProperty(tile.GetProperty("pack").GetString()!).GetProperty("file").GetString()!),
        tile.GetProperty("off").GetInt64(), tile.GetProperty("len").GetInt32());

    private static byte[] Read(Entry entry)
    {
        var blob = new byte[entry.Length];
        using var f = File.OpenRead(entry.Pack);
        f.Position = entry.Offset;
        f.ReadExactly(blob);
        return blob;
    }

    /// <summary>
    /// Adds the countryside tiles within reach (metres) of a point to the list, reading missing ones in the
    /// background; false while some are still on their way. Main thread only.
    /// </summary>
    public bool Countryside(double x, double y, double metres, List<Tile> into)
    {
        var complete = true;
        var (i0, i1, j0, j1) = MapCells.Around(x, y, metres);
        for (var i = i0; i <= i1; i++)
        for (var j = j0; j <= j1; j++)
        {
            var key = (i, j);
            if (!_later.TryGetValue(key, out var entry)) continue;
            if (_near.TryGetValue(key, out var near))
            {
                _near[key] = (near.Tile, ++_use);
                if (near.Tile is not null) into.Add(near.Tile);
                continue;
            }
            complete = false;
            if (_reading.TryGetValue(key, out var task))
            {
                if (!task.IsCompleted) continue;
                _reading.Remove(key);
                if (_near.Count >= MaxCountryTiles) _near.Remove(_near.MinBy(t => t.Value.Used).Key);
                // a damaged tile is remembered as empty, not read again every frame
                _near[key] = (task.IsCompletedSuccessfully ? task.Result : null, ++_use);
            }
            else if (_reading.Count < MaxReads)
            {
                var (ti, tj) = key;
                _reading[key] = Task.Run(() =>
                {
                    var tile = At(ti, tj);
                    Add(tile, Gdt.ReadTile(Read(entry)));
                    tile.Pack();
                    return tile;
                });
            }
        }
        return complete;
    }

    private void Add(Tile tile, Dictionary<int, Table> tables)
    {
        // a shape is written into every tile it touches; only the tile of its first point draws it
        bool Mine(Gde.World.Point p) => p.X >= tile.X && p.X < tile.X + 1000 && p.Y >= tile.Y && p.Y < tile.Y + 1000;
        Vector2[] Local(Gde.World.Point[] points) => points.Select(p => new Vector2((float)(p.X - tile.X), (float)(p.Y - tile.Y))).ToArray();
        // a large lake or wood reaches past the tiles round its first point, which may be out of sight: every tile it
        // touches draws it too (opaque, so twice looks the same)
        static bool Large(Gde.World.Point[] points) =>
            points.Max(p => p.X) - points.Min(p => p.X) > 500 || points.Max(p => p.Y) - points.Min(p => p.Y) > 500;
        IEnumerable<(Table, int, Vector2[])> Rows(int section, Func<Table, int, bool>? shared = null)
        {
            if (!tables.TryGetValue(section, out var t)) yield break;
            for (var r = 0; r < t.Rows; r++)
                if (t.Points("pts", r) is { Length: > 1 } points && (Mine(points[0]) || (shared?.Invoke(t, r) == true && Large(points))))
                    yield return (t, r, Local(points));
        }

        // meadows first, so parks and woods lie on top of them
        foreach (var (t, r, ring) in Rows(Gdt.Green, (t, r) => t.Text("kind", r) != "meadow").OrderBy(g => g.Item1.Text("kind", g.Item2) == "meadow" ? 0 : 1))
            Fill(tile, MapLayer.Green, ring, t.Text("kind", r) switch { "meadow" => MapStyle.Field, "forest" or "wood" => MapStyle.Wood, _ => MapStyle.Park });
        foreach (var (_, _, ring) in Rows(Gdt.Water, (_, _) => true))
        {
            Fill(tile, MapLayer.Water, ring, MapStyle.Water);
            // wide, for only the half outside the water shows: the fills lie on top (MapLayer)
            Stroke(tile, MapLayer.WaterEdge, ring[0] == ring[^1] ? ring : [.. ring, ring[0]], 3, MapStyle.WaterEdge);
        }
        foreach (var (t, r, ring) in Rows(Gdt.Buildings))
        {
            // the name is only read to recognise a church and is never shown
            var church = t.Text("type", r) == "church" || t.Text("name", r) is var called
                && (called.Contains("kerk", StringComparison.OrdinalIgnoreCase) || called.Contains("toren", StringComparison.OrdinalIgnoreCase));
            var shade = (int)Math.Abs(ring[0].X + ring[0].Y) % MapStyle.Houses.Length;
            Fill(tile, church ? MapLayer.Church : MapLayer.Building, ring, church ? MapStyle.Church : MapStyle.Houses[shade]);
        }
        foreach (var (t, r, line) in Rows(RailSection))
        {
            if (t.Get("tunnel", r) is true) continue;
            Stroke(tile, MapLayer.Rail, line, 5, MapStyle.Rail);
            Dashes(tile, MapLayer.RailDash, line, 2.2f, MapStyle.RailDash);
        }
        foreach (var (t, r, line) in Rows(Gdt.Roads))
        {
            if (t.Get("tunnel", r) is true) continue;
            var category = t.Text("cat", r);
            var path = category is "foot" or "cycle";
            var (floor, fill) = category switch
            {
                "major" => (12f, MapStyle.MainRoad),
                "foot" => (2f, MapStyle.Footpath),
                "cycle" => (2.5f, MapStyle.CyclePath),
                "minor" => (5f, MapStyle.Road),
                _ => (8f, MapStyle.Road),
            };
            var width = Math.Max((float)t.Number("width", r, 4), floor);
            if (!path) Stroke(tile, MapLayer.RoadEdge, line, width + 2.5f, category == "major" ? MapStyle.MainRoadEdge : MapStyle.RoadEdge);
            Stroke(tile, path ? MapLayer.Path : MapLayer.Road, line, width, fill);
            Street(tile, t.Text("name", r), line);
        }

        // tiles read later (on worker threads) add no places: those with places are all read at once
        if (Later(tile) || !tables.TryGetValue(PoiSection, out var pois)) return;
        for (var r = 0; r < pois.Rows; r++)
        {
            PlaceKind? kind = pois.Text("_l", r) switch
            {
                "neighbourhoodPoints" => PlaceKind.Neighbourhood,
                "landmarks" => PlaceKind.Landmark,
                "garages" => PlaceKind.Garage,
                _ => null,
            };
            if (kind is null || pois.Get("x", r) is not double x || pois.Get("y", r) is not double y) continue;
            // garage names in the data can be real businesses, so they stay unnamed
            Places.Add(new Place(kind.Value, kind == PlaceKind.Garage ? "" : pois.Text("name", r), x, y));
        }
    }

    private bool Later(Tile tile) => _later.ContainsKey(((int)Math.Round((tile.X - 330) / 1000), (int)Math.Round((tile.Y - 75) / 1000)));

    private static void Fill(Tile tile, MapLayer layer, Vector2[] ring, Color color)
    {
        if (ring.Length > 2 && ring[0] == ring[^1]) ring = ring[..^1];
        if (ring.Length < 3) return;
        var indices = Geometry2D.TriangulatePolygon(ring);
        // the engine gives nothing for a ring cut open to an island (build_corridor.mjs cutIslands): the water
        // would be left as a bare outline
        if (indices.Length == 0)
        {
            foreach (var (a, b, c) in Polygons.Triangulate([.. ring.Select(p => new System.Numerics.Vector2(p.X, p.Y))]))
            {
                tile.Vertices[(int)layer].AddRange([new(a.X, a.Y), new(b.X, b.Y), new(c.X, c.Y)]);
                tile.Colors[(int)layer].AddRange([color, color, color]);
            }
            return;
        }
        foreach (var i in indices)
        {
            tile.Vertices[(int)layer].Add(ring[i]);
            tile.Colors[(int)layer].Add(color);
        }
    }

    private static void Dashes(Tile tile, MapLayer layer, Vector2[] line, float width, Color color)
    {
        const float dash = 12, step = 24;
        var at = 0f;
        for (var i = 0; i + 1 < line.Length; i++)
        {
            var (a, b) = (line[i], line[i + 1]);
            var length = a.DistanceTo(b);
            if (length < 0.01f) continue;
            var along = (b - a) / length;
            var side = along.Orthogonal() * width / 2;
            for (var s = -at; s < length; s += step)
            {
                var (from, to) = (a + along * Math.Max(s, 0), a + along * Math.Clamp(s + dash, 0, length));
                if (s + dash <= 0) continue;
                tile.Vertices[(int)layer].AddRange([from + side, to + side, to - side, from + side, to - side, from - side]);
                for (var k = 0; k < 6; k++) tile.Colors[(int)layer].Add(color);
            }
            at = (at + length) % step;
        }
    }

    private static void Stroke(Tile tile, MapLayer layer, Vector2[] line, float width, Color color)
    {
        var vertices = tile.Vertices[(int)layer];
        for (var i = 0; i + 1 < line.Length; i++)
        {
            var (a, b) = (line[i], line[i + 1]);
            if (a == b) continue;
            var along = (b - a).Normalized() * width / 2;
            var side = along.Orthogonal();
            // segments overlap by half their width, which closes the gaps at bends
            (a, b) = (a - along * 0.6f, b + along * 0.6f);
            vertices.AddRange([a + side, b + side, b - side, a + side, b - side, a - side]);
            for (var k = 0; k < 6; k++) tile.Colors[(int)layer].Add(color);
        }
    }
}
