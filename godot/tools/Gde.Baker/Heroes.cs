using System.Collections.Concurrent;
using System.IO.Compression;
using System.Numerics;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

/// <summary>How a building that a landmark model stands on is drawn from its footprint.</summary>
internal enum Replaced : byte
{
    /// <summary>Own walls and roof.</summary>
    None,
    /// <summary>The model is the near mesh; far away the footprint still stands in.</summary>
    Near = 1,
    /// <summary>Only the footprint's collision walls remain.</summary>
    Everything = 2,
}

/// <summary>A model on the map. Model numbers index Heroes.Models, -1 is no model.</summary>
internal readonly record struct Placement(double X, double Y, float Y0, float Angle, int Near, int Far);

/// <summary>A building of the list of five thousand (top5000.js): what its typology overrides. Wall and frame -1, levels,
/// depth and ridge 0 and a null roof mean the profile decides.</summary>
internal sealed record Listed(int Wall, int Frame, int Levels, float Depth, float Ridge, bool Hall, bool NoAwning, Archetype Archetype, string? RoofShape,
    (float Width, float Bay, float Height) Rhythm);

/// <summary>A work of art of the art route (data-src/landmarks/art.json): the baker moves and turns it on the built map.</summary>
internal sealed record ArtSpot(string Id, double X, double Y, string Kind, float Width);

internal readonly record struct ModelTriangle(Vector3 A, Vector3 B, Vector3 C, uint Color);

/// <summary>
/// The landmark models, frozen from the JavaScript game (godot/data-src/landmarks, ADR 0118): triangle lists in their own
/// frame (x and z on the ground, y up), where they stand on the map, and which buildings (by first point) they replace.
/// The frozen data belongs to one set of building footprints; <see cref="Matched"/> says whether it still fits.
/// </summary>
internal sealed class Heroes
{
    public static readonly Heroes None = new();
    private const byte FlagFramed = 1, FlagTwoSided = 2;
    private readonly ConcurrentDictionary<(long, long), bool> _seen = [];

    public List<ModelTriangle[]> Models { get; } = [];
    private readonly Dictionary<(int, int), List<Placement>> _places = [];
    private readonly Dictionary<(long, long), Replaced> _replaced = [];
    private readonly Dictionary<(long, long), Listed> _listed = [];
    private readonly Dictionary<(long, long), ArtSpot> _art = [];
    public ArtSpot? ArtAt(Placement place) => _art.GetValueOrDefault(Key(new Point(place.X, place.Y)));
    public int Places { get; private set; }
    /// <summary>Models built by a C# builder; the rest come from the frozen file.</summary>
    public int FromCode { get; private set; }
    public int ListedCount => _listed.Count;

    public Listed? ListedAt(Point first)
    {
        var key = Key(first);
        if (!_listed.TryGetValue(key, out var listed)) return null;
        _seen[key] = true;
        return listed;
    }

    public static (int I, int J) Tile(double x, double y) => ((int)Math.Floor((x - 330) / 1000), (int)Math.Floor((y - 75) / 1000));

    private static (long, long) Key(Point p) => ((long)Math.Round(p.X * 100), (long)Math.Round(p.Y * 100));

    public IReadOnlyList<Placement> In(int i, int j) => _places.TryGetValue((i, j), out var list) ? list : [];

    public Replaced At(Point first)
    {
        var key = Key(first);
        if (!_replaced.TryGetValue(key, out var replaced)) return Replaced.None;
        _seen[key] = true;
        return replaced;
    }

    /// <summary>Of the frozen buildings in these tiles, how many the bake met.</summary>
    public (int Wanted, int Found) Matched(IReadOnlySet<(int, int)> tiles)
    {
        var wanted = _replaced.Keys.Union(_listed.Keys).Where(k => tiles.Contains(Tile(k.Item1 / 100.0, k.Item2 / 100.0))).ToList();
        return (wanted.Count, wanted.Count(_seen.ContainsKey));
    }

    /// <summary>The frozen models alone, as exported, before Framing: the reference of the C# builders.</summary>
    public static List<Framing.Model> FrozenModels(string path)
    {
        using var r = Open(path);
        var models = new List<Framing.Model>();
        for (var m = r.ReadInt32(); m > 0; m--) models.Add(ReadModel(r).Model);
        return models;
    }

    private static BinaryReader Open(string path)
    {
        using var file = File.OpenRead(path);
        var magic = new byte[4];
        file.ReadExactly(magic);
        if (Encoding.ASCII.GetString(magic) != "GHF1") throw new InvalidDataException($"not a landmark file: {path}");
        var body = new MemoryStream();
        using (var brotli = new BrotliStream(file, CompressionMode.Decompress)) brotli.CopyTo(body);
        body.Position = 0;
        return new BinaryReader(body);
    }

    public static Heroes Load(string path)
    {
        using var r = Open(path);
        var heroes = new Heroes();
        var art = Path.Combine(Path.GetDirectoryName(Path.GetFullPath(path))!, "art.json");
        if (File.Exists(art))
            foreach (var spot in JsonSerializer.Deserialize<ArtSpot[]>(File.ReadAllText(art), new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!)
                heroes._art[Key(new Point(spot.X, spot.Y))] = spot;
        // a model with a C# builder is built (ADR 0116); the frozen triangles stand in for the others
        var builders = Gde.Baker.Models.ModelRegistry.All;
        using var inputs = Gde.Baker.Models.ModelRegistry.Inputs(path);
        var count = r.ReadInt32();
        if (inputs is not null && inputs.RootElement.GetArrayLength() != count)
            throw new InvalidDataException($"inputs.json.gz does not belong to {path}: run tools/Gde.Baker/hero_export.mjs again");
        for (var m = 0; m < count; m++)
        {
            var (flags, model) = ReadModel(r);
            if (inputs is not null)
            {
                var input = inputs.RootElement[m];
                var key = Gde.Baker.Models.ModelRegistry.KeyOf(input);
                if (builders.Has(key))
                {
                    model = builders.Build(key, input);
                    heroes.FromCode++;
                }
            }
            heroes.Models.Add(Finish(model, flags));
        }
        for (var n = r.ReadInt32(); n > 0; n--)
        {
            var place = new Placement(r.ReadDouble(), r.ReadDouble(), r.ReadSingle(), r.ReadSingle(), r.ReadInt32(), r.ReadInt32());
            // the game draws the museum itself, round its open deck (LandmarkView): the city model of it stays out, while
            // its footprint stays replaced so that no plain block rises on the deck either
            var at = new Point(place.X, place.Y);
            if (MuseumDeck.IsModelSpot(at.X, at.Y) && !heroes._art.ContainsKey(Key(at))) continue;
            // nor the model of the home tower: it is eight storeys short of the roof one walks on, so the footprint
            // is built as walls and a deck (Buildings)
            if (HomeFootprint.InTower(at.X, at.Y)) continue;
            var tile = Tile(place.X, place.Y);
            if (!heroes._places.TryGetValue(tile, out var list)) heroes._places[tile] = list = [];
            list.Add(place);
            heroes.Places++;
        }
        for (var n = r.ReadInt32(); n > 0; n--)
        {
            var key = Key(new Point(r.ReadDouble(), r.ReadDouble()));
            heroes._replaced[key] = (Replaced)r.ReadByte();
        }
        string?[] roofs = [null, "flat", "gable", "hip", "mansard", "shed", "sawtooth"];
        for (var n = r.ReadInt32(); n > 0; n--)
        {
            var key = Key(new Point(r.ReadDouble(), r.ReadDouble()));
            var (wall, frame, levels, depth, ridge) = (r.ReadInt32(), r.ReadInt32(), r.ReadInt32(), r.ReadSingle(), r.ReadSingle());
            var (flags, archetype, roof) = (r.ReadByte(), (Archetype)r.ReadByte(), r.ReadByte());
            heroes._listed[key] = new Listed(wall, frame, levels, depth, ridge, (flags & 1) != 0, (flags & 2) != 0, archetype, roofs[roof],
                (r.ReadSingle(), r.ReadSingle(), r.ReadSingle()));
        }
        return heroes;
    }

    /// <summary>A roof with clock, benches and boards on every platform strip, the country halts too (#1740).</summary>
    public void AddPlatformSets(IEnumerable<Perron> rows)
    {
        var made = new Dictionary<(double, double), (int Near, int Far)>();
        foreach (var spot in PlatformSets.On(rows.Select(r => (r.Id, r.Line))))
        {
            if (!made.TryGetValue((spot.Len, spot.Wid), out var model))
            {
                model = made[(spot.Len, spot.Wid)] = (Models.Count, Models.Count + 1);
                foreach (var far in (ReadOnlySpan<bool>)[false, true])
                    Models.Add(Finish(Gde.Baker.Models.StationModels.PlatformSetModel(spot.Len, spot.Wid, far), 0));
            }
            var tile = Tile(spot.X, spot.Y);
            if (!_places.TryGetValue(tile, out var list)) _places[tile] = list = [];
            list.Add(new Placement(spot.X, spot.Y, (float)spot.Z, (float)spot.Angle, model.Near, model.Far));
            Places++;
        }
    }

    // vertices in columns and index deltas
    private static (byte Flags, Framing.Model Model) ReadModel(BinaryReader r)
    {
        var flags = r.ReadByte();
        var (triangles, vertices) = (r.ReadInt32(), r.ReadInt32());
        float[] Floats()
        {
            var column = new float[vertices];
            r.BaseStream.ReadExactly(MemoryMarshal.AsBytes(column.AsSpan()));
            return column;
        }
        var (x, y, z) = (Floats(), Floats(), Floats());
        var colour = new uint[vertices];
        r.BaseStream.ReadExactly(MemoryMarshal.AsBytes(colour.AsSpan()));
        var model = new Framing.Model();
        for (int i = 0, at = 0; i < 3 * triangles; i++)
        {
            at += r.ReadInt32();
            model.Pos.Add(x[at]);
            model.Pos.Add(y[at]);
            model.Pos.Add(z[at]);
            if (i % 3 == 0) model.Col.Add(colour[at]);
        }
        return (flags, model);
    }

    // what Framing still has to add, and the triangle list the bake stamps
    private static ModelTriangle[] Finish(Framing.Model model, byte flags)
    {
        if ((flags & FlagFramed) != 0)
        {
            Framing.Windows(model);
            Framing.Doors(model);
        }
        if ((flags & FlagTwoSided) != 0) Framing.TwoSided(model);
        var result = new ModelTriangle[model.Col.Count];
        var p = model.Pos;
        Vector3 Vertex(int at) => new((float)p[at], (float)p[at + 1], (float)p[at + 2]);
        for (var i = 0; i < result.Length; i++) result[i] = new(Vertex(9 * i), Vertex(9 * i + 3), Vertex(9 * i + 6), model.Col[i]);
        return result;
    }
}

internal sealed partial class TileBaker
{
    private void Landmarks(int i, int j)
    {
        foreach (var place in heroes.In(i, j))
        {
            var at = Local(new Point(place.X, place.Y));
            var angle = place.Angle;
            if (heroes.ArtAt(place) is { } art) (at, angle) = PlaceArt(art, at);
            var ground = Terrain(at) + place.Y0;
            var cell = Cell(at);
            if (place.Near >= 0) Stamp(Mesh(cell, MeshKind.BuildingNear), heroes.Models[place.Near], at, ground, angle);
            if (place.Far < 0) continue;
            Stamp(Mesh(cell, MeshKind.BuildingFar), heroes.Models[place.Far], at, ground, angle);
            Stamp(_far, heroes.Models[place.Far], at, ground, angle);
        }
    }

    private (Vector2 At, float Angle) PlaceArt(ArtSpot art, Vector2 spot)
    {
        List<ArtPlacement.Segment> near = [];
        foreach (var road in _roads)
        {
            if (road.Tunnel) continue;
            for (var i = 1; i < road.Points.Length; i++)
            {
                Vector2 a = road.Points[i - 1], b = road.Points[i];
                var reach = ArtPlacement.RoadReach + Vector2.Distance(a, b) + road.Half;
                if (Vector2.DistanceSquared(a, spot) < reach * reach) near.Add(new ArtPlacement.Segment(a, b, road.Half));
            }
        }
        var buildings = _footprints.Where(r => Vector2.DistanceSquared(r[0], spot) < 200 * 200).ToList();
        var seed = 0;
        foreach (var c in art.Id) seed = seed * 31 + c;
        return ArtPlacement.Place(spot, art.Kind == "muur", art.Width, seed, buildings, near, _water.Contains);
    }

    private static void Stamp(BakedMesh mesh, ModelTriangle[] model, Vector2 at, float ground, float angle)
    {
        var (sin, cos) = MathF.SinCos(angle);
        var origin = Geometry.At(at, ground);
        Vector3 Turn(Vector3 p) => origin + new Vector3(p.X * cos - p.Z * sin, p.Y, p.X * sin + p.Z * cos);
        foreach (var t in model)
        {
            Vector3 a = Turn(t.A), b = Turn(t.B), c = Turn(t.C);
            var normal = Vector3.Cross(b - a, c - a);
            // fronts are counter-clockwise in the game, so this cross product points outward
            if (normal.LengthSquared() > 1e-10f) Geometry.Triangle(mesh, a, b, c, Vector3.Normalize(normal), t.Color);
        }
    }
}
