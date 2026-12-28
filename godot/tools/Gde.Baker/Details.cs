using System.Numerics;
using System.Text;
using Gde.World;

namespace Gde.Baker;

/// <summary>On the terrain below it, at its own height, or every corner on the terrain.</summary>
internal enum DetailHeight : byte { Ground, Absolute, Follow, Anchored }

/// <summary>Triangles of one block of 100 m, relative to its centre: nine numbers and a colour per triangle.</summary>
internal sealed record DetailTriangles(double X, double Y, MeshKind Kind, DetailHeight Height, float[] Corners, uint[] Colors);
internal sealed record DetailInstance(InstanceKind Kind, double X, double Y, float Height, float Yaw, float Scale, DetailHeight Mode);
internal sealed record DetailSign(double X, double Y, float Height, float NormalX, float NormalY, float Size, float Width, uint Color, string Text);
/// <summary>The sea in one tile (seatiles.js): the map has only the coast line.</summary>
internal sealed record SeaPolygon(float Level, Point[] Ring);

/// <summary>The detail file of <see cref="DetailParts"/>, findable per tile: what no table of the tiles holds.</summary>
internal sealed class Details
{
    public static readonly Details None = new();

    public ILookup<(int, int), DetailTriangles> Triangles { get; private set; } = Empty<DetailTriangles>();
    public ILookup<(int, int), DetailInstance> Instances { get; private set; } = Empty<DetailInstance>();
    public ILookup<(int, int), DetailSign> Signs { get; private set; } = Empty<DetailSign>();
    public ILookup<(int, int), SeaPolygon> Sea { get; private set; } = Empty<SeaPolygon>();
    public string Summary { get; private set; } = "";

    private static ILookup<(int, int), T> Empty<T>() => Array.Empty<T>().ToLookup(_ => (0, 0));

    /// <summary>The records of all the files together.</summary>
    public static Details Load(params string[] paths)
    {
        var triangles = new List<DetailTriangles>();
        var instances = new List<DetailInstance>();
        var signs = new List<DetailSign>();
        var sea = new List<SeaPolygon>();
        long count = 0;
        foreach (var path in paths)
        {
            using var r = new BinaryReader(new BufferedStream(File.OpenRead(path), 1 << 20), Encoding.UTF8);
            if (Encoding.ASCII.GetString(r.ReadBytes(4)) != "GDC1") throw new InvalidDataException($"not a detail file: {path}");
            while (r.BaseStream.Position < r.BaseStream.Length)
            {
                switch (r.ReadByte())
                {
                    case 1:
                        var kind = r.ReadByte() == 0 ? MeshKind.BuildingNear : MeshKind.BuildingDetail;
                        var mode = (DetailHeight)r.ReadByte();
                        var (x, y, n) = (r.ReadDouble(), r.ReadDouble(), r.ReadInt32());
                        var corners = new float[n * 9];
                        var colors = new uint[n];
                        r.BaseStream.ReadExactly(System.Runtime.InteropServices.MemoryMarshal.AsBytes(corners.AsSpan()));
                        r.BaseStream.ReadExactly(System.Runtime.InteropServices.MemoryMarshal.AsBytes(colors.AsSpan()));
                        triangles.Add(new DetailTriangles(x, y, kind, mode, corners, colors));
                        count += n;
                        break;
                    case 2:
                        var (ix, iy, height, yaw, scale, instanceMode) = (r.ReadDouble(), r.ReadDouble(), r.ReadSingle(), r.ReadSingle(), r.ReadSingle(), (DetailHeight)r.ReadByte());
                        instances.Add(new DetailInstance(Enum.Parse<InstanceKind>(r.ReadString()), ix, iy, height, yaw, scale, instanceMode));
                        break;
                    case 3:
                        signs.Add(new DetailSign(r.ReadDouble(), r.ReadDouble(), r.ReadSingle(), r.ReadSingle(), r.ReadSingle(), r.ReadSingle(), r.ReadSingle(), r.ReadUInt32(), r.ReadString()));
                        break;
                    case 4:
                        var (level, points) = (r.ReadSingle(), r.ReadInt32());
                        var ring = new Point[points];
                        for (var i = 0; i < points; i++) ring[i] = new Point(r.ReadDouble(), r.ReadDouble());
                        sea.Add(new SeaPolygon(level, ring));
                        break;
                    case var other:
                        throw new InvalidDataException($"unknown record {other} in {path}");
                }
            }
        }
        // the middle of a sea polygon lies in the tile it was cut to
        static (int, int) TileOfRing(Point[] ring) => Heroes.Tile(ring.Average(p => p.X), ring.Average(p => p.Y));
        return new Details
        {
            Triangles = triangles.ToLookup(t => Heroes.Tile(t.X, t.Y)),
            Instances = instances.ToLookup(t => Heroes.Tile(t.X, t.Y)),
            Signs = signs.ToLookup(t => Heroes.Tile(t.X, t.Y)),
            Sea = sea.ToLookup(s => TileOfRing(s.Ring)),
            Summary = $"{count} detail triangles, {instances.Count} detail instances, {signs.Count} detail signs, {sea.Count} sea tiles",
        };
    }
}

internal sealed partial class TileBaker
{
    private void ReadSea()
    {
        foreach (var sea in details.Sea[Heroes.Tile(originX + 500, originY + 500)])
        {
            var ring = Ring(sea.Ring);
            if (ring.Count < 3) continue;
            if (Polygons.Area(ring) < 0) ring.Reverse();
            var triangles = Polygons.Triangulate(ring);
            foreach (var (a, b, c) in triangles)
            {
                _water.Add(a, b, c);
                _holes.Add(a, b, c);
            }
            _seas.Add(ring);
            _waters.Add((ring, sea.Level, false, false, triangles));
        }
    }

    private void ReadPatches()
    {
        foreach (var patch in Patches)
        {
            if (patch.Ring.Max(p => p.X) < originX || patch.Ring.Min(p => p.X) > originX + 1000
                || patch.Ring.Max(p => p.Y) < originY || patch.Ring.Min(p => p.Y) > originY + 1000) continue;
            var ring = Ring(patch.Ring);
            if (ring.Count < 3) continue;
            if (Polygons.Area(ring) < 0) ring.Reverse();
            var triangles = Polygons.Triangulate(ring);
            foreach (var (a, b, c) in triangles)
            {
                _water.Add(a, b, c);
                _holes.Add(a, b, c);
            }
            if (patch.Sea) _seas.Add(ring);
            _waters.Add((ring, (float)WaterFixes.Level, false, false, triangles));
        }
    }

    private void DrawDetails()
    {
        var tile = Heroes.Tile(originX + 500, originY + 500);
        foreach (var block in details.Triangles[tile])
        {
            var at = Local(new Point(block.X, block.Y));
            var mesh = Mesh(Cell(at), block.Kind);
            var p = block.Corners;
            // one object on one floor: on a slope its walls and roof stay together (#1855)
            var anchored = block.Height == DetailHeight.Anchored ? Terrain(at) : 0;
            for (var i = 0; i < block.Colors.Length; i++)
            {
                Vector3 Corner(int k) => new(at.X + p[9 * i + 3 * k], p[9 * i + 3 * k + 1], at.Y + p[9 * i + 3 * k + 2]);
                Vector3 a = Corner(0), b = Corner(1), c = Corner(2);
                if (block.Height == DetailHeight.Ground)
                {
                    var ground = Terrain(new((a.X + b.X + c.X) / 3, (a.Z + b.Z + c.Z) / 3));
                    (a.Y, b.Y, c.Y) = (a.Y + ground, b.Y + ground, c.Y + ground);
                }
                else if (block.Height == DetailHeight.Anchored)
                    (a.Y, b.Y, c.Y) = (a.Y + anchored, b.Y + anchored, c.Y + anchored);
                else if (block.Height == DetailHeight.Follow)
                    (a.Y, b.Y, c.Y) = (a.Y + Terrain(new(a.X, a.Z)), b.Y + Terrain(new(b.X, b.Z)), c.Y + Terrain(new(c.X, c.Z)));
                var normal = Vector3.Cross(b - a, c - a);
                if (normal.LengthSquared() > 1e-10f) Geometry.Triangle(mesh, a, b, c, Vector3.Normalize(normal), block.Colors[i]);
            }
        }
        foreach (var item in details.Instances[tile])
        {
            var at = Local(new Point(item.X, item.Y));
            Instance(item.Kind, at, item.Mode == DetailHeight.Absolute ? item.Height : Terrain(at) + item.Height, item.Scale, item.Yaw);
        }
        foreach (var sign in details.Signs[tile])
        {
            var at = Local(new Point(sign.X, sign.Y));
            Text(Cell(at), at, Terrain(at) + sign.Height, new(sign.NormalX, sign.NormalY), sign.Size, sign.Width, sign.Color, sign.Text);
        }
    }
}
