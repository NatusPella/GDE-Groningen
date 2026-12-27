using System.Numerics;
using System.Text;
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

internal readonly record struct ModelTriangle(Vector3 A, Vector3 B, Vector3 C, uint Color);

/// <summary>
/// The landmark models of the JavaScript game, as hero_export.mjs writes them: triangle lists in their own frame (x and z on the
/// ground, y up), where they stand on the map, and which buildings (by first point) they replace.
/// </summary>
internal sealed class Heroes
{
    public static readonly Heroes None = new();

    public List<ModelTriangle[]> Models { get; } = [];
    private readonly Dictionary<(int, int), List<Placement>> _places = [];
    private readonly Dictionary<(long, long), Replaced> _replaced = [];
    private readonly Dictionary<(long, long), Listed> _listed = [];
    public int Places { get; private set; }
    public int ListedCount => _listed.Count;

    public Listed? ListedAt(Point first) => _listed.GetValueOrDefault(Key(first));

    public static (int I, int J) Tile(double x, double y) => ((int)Math.Floor((x - 330) / 1000), (int)Math.Floor((y - 75) / 1000));

    private static (long, long) Key(Point p) => ((long)Math.Round(p.X * 100), (long)Math.Round(p.Y * 100));

    public IReadOnlyList<Placement> In(int i, int j) => _places.TryGetValue((i, j), out var list) ? list : [];

    public Replaced At(Point first) => _replaced.GetValueOrDefault(Key(first));

    public static Heroes Load(string path)
    {
        using var r = new BinaryReader(File.OpenRead(path));
        if (Encoding.ASCII.GetString(r.ReadBytes(4)) != "GHR2") throw new InvalidDataException($"not a landmark file: {path}");
        var heroes = new Heroes();
        for (var m = r.ReadInt32(); m > 0; m--)
        {
            var count = r.ReadInt32();
            var bytes = r.ReadBytes(count * 36);
            var triangles = new ModelTriangle[count];
            Vector3 Vertex(int at) => new(BitConverter.ToSingle(bytes, at), BitConverter.ToSingle(bytes, at + 4), BitConverter.ToSingle(bytes, at + 8));
            for (var i = 0; i < count; i++) triangles[i] = new(Vertex(36 * i), Vertex(36 * i + 12), Vertex(36 * i + 24), 0);
            for (var i = 0; i < count; i++) triangles[i] = triangles[i] with { Color = r.ReadUInt32() };
            heroes.Models.Add(triangles);
        }
        for (var n = r.ReadInt32(); n > 0; n--)
        {
            var place = new Placement(r.ReadDouble(), r.ReadDouble(), r.ReadSingle(), r.ReadSingle(), r.ReadInt32(), r.ReadInt32());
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
}

internal sealed partial class TileBaker
{
    private void Landmarks(int i, int j)
    {
        foreach (var place in heroes.In(i, j))
        {
            var at = Local(new Point(place.X, place.Y));
            var ground = Terrain(at) + place.Y0;
            var cell = Cell(at);
            // far -2: the small parts of a listed building, drawn only close by
            if (place.Near >= 0) Stamp(Mesh(cell, place.Far == -2 ? MeshKind.BuildingDetail : MeshKind.BuildingNear), heroes.Models[place.Near], at, ground, place.Angle);
            if (place.Far < 0) continue;
            Stamp(Mesh(cell, MeshKind.BuildingFar), heroes.Models[place.Far], at, ground, place.Angle);
            Stamp(_far, heroes.Models[place.Far], at, ground, place.Angle);
        }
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
