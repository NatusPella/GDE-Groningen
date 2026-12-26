using System.Text.Json;
using Gde.World;
using Godot;

namespace Gde.Game.Map;

/// <summary>Drawing order, bottom to top.</summary>
public enum MapLayer { Green, Water, PathEdge, Path, RoadEdge, Road, Building }

public enum PlaceKind { Neighbourhood, Landmark, Garage }

public sealed record Place(PlaceKind Kind, string Name, double X, double Y);

/// <summary>
/// The 2D map of a built world: triangles per tile and layer, relative to the tile origin, plus the road graph
/// and the places. Loaded on a worker thread; business names in the world data are deliberately not read.
/// </summary>
public sealed class MapData
{
    private const int PoiSection = 11;

    public sealed class Tile
    {
        public double X, Y;
        public readonly List<Vector2>[] Vertices = Enum.GetValues<MapLayer>().Select(_ => new List<Vector2>()).ToArray();
        public readonly List<Color>[] Colors = Enum.GetValues<MapLayer>().Select(_ => new List<Color>()).ToArray();
        private ArrayMesh?[]? _meshes;

        /// <summary>Meshes are created on the main thread, on first use.</summary>
        public bool HasMeshes => _meshes is not null;

        public ArrayMesh? Mesh(MapLayer layer)
        {
            if (_meshes is null)
            {
                _meshes = new ArrayMesh?[Vertices.Length];
                for (var i = 0; i < Vertices.Length; i++)
                {
                    if (Vertices[i].Count == 0) continue;
                    var arrays = new Godot.Collections.Array();
                    arrays.Resize((int)Godot.Mesh.ArrayType.Max);
                    arrays[(int)Godot.Mesh.ArrayType.Vertex] = Vertices[i].ToArray();
                    arrays[(int)Godot.Mesh.ArrayType.Color] = Colors[i].ToArray();
                    _meshes[i] = new ArrayMesh();
                    _meshes[i]!.AddSurfaceFromArrays(Godot.Mesh.PrimitiveType.Triangles, arrays);
                    Vertices[i].Clear();
                    Vertices[i].TrimExcess();
                    Colors[i].Clear();
                    Colors[i].TrimExcess();
                }
            }
            return _meshes[(int)layer];
        }
    }

    public List<Tile> Tiles { get; } = [];
    public List<Place> Places { get; } = [];
    public required NavGraph Graph { get; init; }
    public required Router Router { get; init; }

    public static Task<MapData> LoadAsync(string worldDirectory) => Task.Run(() => Load(worldDirectory));

    public static MapData Load(string worldDirectory)
    {
        var graph = NavGraph.Load(worldDirectory);
        var data = new MapData { Graph = graph, Router = new Router(graph) };
        using var index = JsonDocument.Parse(File.ReadAllText(Path.Combine(worldDirectory, "index.json")));
        var root = index.RootElement;
        foreach (var element in root.GetProperty("cityTiles").EnumerateArray())
        {
            var entry = root.GetProperty("tiles").GetProperty(element.GetString()!);
            var pack = root.GetProperty("packs").GetProperty(entry.GetProperty("pack").GetString()!).GetProperty("file").GetString()!;
            var blob = new byte[entry.GetProperty("len").GetInt32()];
            using (var f = File.OpenRead(Path.Combine(worldDirectory, pack)))
            {
                f.Position = entry.GetProperty("off").GetInt64();
                f.ReadExactly(blob);
            }
            var tile = new Tile { X = 330 + 1000.0 * entry.GetProperty("i").GetInt32(), Y = 75 + 1000.0 * entry.GetProperty("j").GetInt32() };
            data.Add(tile, Gdt.ReadTile(blob));
            data.Tiles.Add(tile);
        }
        return data;
    }

    private void Add(Tile tile, Dictionary<int, Table> tables)
    {
        // a shape is written into every tile it touches; only the tile of its first point draws it
        bool Mine(Gde.World.Point p) => p.X >= tile.X && p.X < tile.X + 1000 && p.Y >= tile.Y && p.Y < tile.Y + 1000;
        Vector2[] Local(Gde.World.Point[] points) => points.Select(p => new Vector2((float)(p.X - tile.X), (float)(p.Y - tile.Y))).ToArray();
        IEnumerable<(Table, int, Vector2[])> Rows(int section)
        {
            if (!tables.TryGetValue(section, out var t)) yield break;
            for (var r = 0; r < t.Rows; r++)
                if (t.Points("pts", r) is { Length: > 1 } points && Mine(points[0])) yield return (t, r, Local(points));
        }

        foreach (var (_, _, ring) in Rows(Gdt.Green)) Fill(tile, MapLayer.Green, ring, MapStyle.Park);
        foreach (var (_, _, ring) in Rows(Gdt.Water)) Fill(tile, MapLayer.Water, ring, MapStyle.Water);
        foreach (var (_, _, ring) in Rows(Gdt.Buildings)) Fill(tile, MapLayer.Building, ring, MapStyle.Building);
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
            if (!path) Stroke(tile, MapLayer.RoadEdge, line, width + 3, category == "major" ? MapStyle.MainRoadEdge : MapStyle.RoadEdge);
            Stroke(tile, path ? MapLayer.Path : MapLayer.Road, line, width, fill);
        }

        if (!tables.TryGetValue(PoiSection, out var pois)) return;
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

    private static void Fill(Tile tile, MapLayer layer, Vector2[] ring, Color color)
    {
        if (ring.Length > 2 && ring[0] == ring[^1]) ring = ring[..^1];
        if (ring.Length < 3) return;
        var indices = Geometry2D.TriangulatePolygon(ring);
        foreach (var i in indices)
        {
            tile.Vertices[(int)layer].Add(ring[i]);
            tile.Colors[(int)layer].Add(color);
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
