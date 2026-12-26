using System.Numerics;
using Gde.World;

namespace Gde.Baker;

internal sealed class TileBaker(double originX, double originY)
{
    private static readonly uint[] Walls = [Rgb(0x9c, 0x4a, 0x35), Rgb(0xb5, 0x65, 0x45), Rgb(0x7d, 0x3f, 0x32), Rgb(0xc9, 0xa2, 0x7a), Rgb(0xd8, 0xd0, 0xc0), Rgb(0x8a, 0x6a, 0x55)];
    private static readonly uint[] Roofs = [Rgb(0xa8, 0x48, 0x32), Rgb(0x4a, 0x4e, 0x55), Rgb(0x7a, 0x3b, 0x2e), Rgb(0x5d, 0x5f, 0x62)];
    private readonly Dictionary<(int, int), BakedCell> _cells = [];

    public IReadOnlyCollection<BakedCell> Cells => _cells.Values;

    public static uint Rgb(int r, int g, int b) => (uint)(r | (g << 8) | (b << 16) | (255 << 24));

    private Vector2 Local(Point p) => new((float)(p.X - originX), (float)(p.Y - originY));

    private BakedCell Cell(Vector2 p)
    {
        var key = ((int)MathF.Floor(p.X / BakedTileFile.CellSize), (int)MathF.Floor(p.Y / BakedTileFile.CellSize));
        if (!_cells.TryGetValue(key, out var cell)) _cells[key] = cell = new BakedCell { X = key.Item1, Y = key.Item2 };
        return cell;
    }

    private static BakedMesh Mesh(BakedCell cell, MeshKind kind)
    {
        var mesh = cell.Meshes.Find(m => m.Kind == kind);
        if (mesh is null) cell.Meshes.Add(mesh = new BakedMesh { Kind = kind });
        return mesh;
    }

    private List<Vector2> Ring(Point[] points)
    {
        var ring = new List<Vector2>(points.Length);
        foreach (var p in points)
        {
            var v = Local(p);
            if (ring.Count == 0 || Vector2.DistanceSquared(ring[^1], v) > 0.01f) ring.Add(v);
        }
        if (ring.Count > 1 && Vector2.DistanceSquared(ring[0], ring[^1]) < 0.01f) ring.RemoveAt(ring.Count - 1);
        return ring;
    }

    public void Building(Table t, int row)
    {
        var ring = Ring(t.Points("pts", row));
        if (ring.Count < 3) return;
        var area = Geometry.Area(ring);
        if (area < 0)
        {
            ring.Reverse();
            area = -area;
        }
        var ridge = (float)t.Number("hm", row, 7);
        var eave = Math.Clamp((float)t.Number("eave", row, ridge), 2.2f, Math.Max(2.2f, ridge));
        var pitched = ridge - eave > 0.5f && t.Text("rk", row) != "flat";
        if (!pitched) eave = Math.Max(eave, ridge);
        var seed = (uint)t.Number("gid", row, row);
        var wall = Walls[seed % (uint)Walls.Length];
        var roof = Roofs[seed / 7 % (uint)Roofs.Length];

        var centre = ring.Aggregate(Vector2.Zero, (a, b) => a + b) / ring.Count;
        var cell = Cell(centre);
        var near = Mesh(cell, MeshKind.BuildingNear);
        var solid = Mesh(cell, MeshKind.Collision);
        var far = area >= 25 ? Mesh(cell, MeshKind.BuildingFar) : null;

        var along = 0f;
        for (var i = 0; i < ring.Count; i++)
        {
            var (a, b) = (ring[i], ring[(i + 1) % ring.Count]);
            var d = b - a;
            var length = d.Length();
            var normal = Vector3.Normalize(new Vector3(d.Y, 0, -d.X));
            Wall(near, a, b, eave, normal, wall, along, along + length);
            Wall(solid, a, b, eave, normal, wall, 0, 0);
            if (far is not null) Wall(far, a, b, pitched ? (eave + ridge) / 2 : eave, normal, wall, 0, 0);
            along += length;
        }

        if (!pitched)
        {
            Geometry.Polygon(near, ring, eave, roof);
            if (far is not null) Geometry.Polygon(far, ring, eave, roof);
            return;
        }
        PitchedRoof(near, ring, centre, eave, ridge, roof);
        if (far is not null) Geometry.Polygon(far, ring, (eave + ridge) / 2, roof);
    }

    private static void Wall(BakedMesh mesh, Vector2 a, Vector2 b, float top, Vector3 normal, uint color, float u0, float u1)
    {
        Vector3 a0 = Geometry.At(a, 0), b0 = Geometry.At(b, 0), a1 = Geometry.At(a, top), b1 = Geometry.At(b, top);
        Geometry.Triangle(mesh, a0, b0, b1, normal, color, new(u0, 0), new(u1, 0), new(u1, top));
        Geometry.Triangle(mesh, a0, b1, a1, normal, color, new(u0, 0), new(u1, top), new(u0, top));
    }

    // every footprint edge rises to the nearest part of a ridge line along the longest edge
    private static void PitchedRoof(BakedMesh mesh, List<Vector2> ring, Vector2 centre, float eave, float ridge, uint color)
    {
        var axis = Vector2.UnitX;
        var longest = 0f;
        for (var i = 0; i < ring.Count; i++)
        {
            var d = ring[(i + 1) % ring.Count] - ring[i];
            if (d.LengthSquared() <= longest) continue;
            longest = d.LengthSquared();
            axis = Vector2.Normalize(d);
        }
        var half = ring.Max(p => MathF.Abs(Vector2.Dot(p - centre, axis))) * 0.6f;
        Vector2 Ridge(Vector2 p) => centre + axis * Math.Clamp(Vector2.Dot(p - centre, axis), -half, half);

        for (var i = 0; i < ring.Count; i++)
        {
            var (a, b) = (ring[i], ring[(i + 1) % ring.Count]);
            Vector3 a0 = Geometry.At(a, eave), b0 = Geometry.At(b, eave), a1 = Geometry.At(Ridge(a), ridge), b1 = Geometry.At(Ridge(b), ridge);
            Slope(mesh, a0, b0, b1, color);
            Slope(mesh, a0, b1, a1, color);
        }
    }

    private static void Slope(BakedMesh mesh, Vector3 a, Vector3 b, Vector3 c, uint color)
    {
        var n = Vector3.Cross(b - a, c - a);
        if (n.LengthSquared() < 1e-6f) return;
        n = Vector3.Normalize(n);
        Geometry.Triangle(mesh, a, b, c, n.Y < 0 ? -n : n, color);
    }

    public void Area(Table t, int row, MeshKind kind, float height, uint color)
    {
        var ring = Ring(t.Points("pts", row));
        if (ring.Count < 3) return;
        var centre = ring.Aggregate(Vector2.Zero, (a, b) => a + b) / ring.Count;
        Geometry.Polygon(Mesh(Cell(centre), kind), ring, height, color);
    }

    public void Ground()
    {
        const float size = BakedTileFile.CellSize;
        for (var x = 0; x < 1000 / BakedTileFile.CellSize; x++)
        for (var y = 0; y < 1000 / BakedTileFile.CellSize; y++)
        {
            Vector2 o = new(x * size, y * size);
            Geometry.Polygon(Mesh(Cell(o + new Vector2(1, 1)), MeshKind.Ground), [o, o + new Vector2(size, 0), o + new Vector2(size, size), o + new Vector2(0, size)], -0.3f, Rgb(0x8d, 0x9a, 0x6a));
        }
    }

    public void Road(Table t, int row)
    {
        var points = t.Points("pts", row);
        if (points.Length < 2 || t.Get("tunnel", row) is true) return;
        var cat = t.Text("cat", row);
        var type = t.Text("type", row);
        var color = cat == "foot" ? Rgb(0xb4, 0xa8, 0x98) : cat == "cycle" ? Rgb(0xa5, 0x4b, 0x3c) : Rgb(0x55, 0x57, 0x5c);
        var height = cat switch { "foot" => 0.04f, "cycle" => 0.06f, "minor" => 0.07f, _ => 0.08f };
        if (type == "pedestrian" && points.Length > 3 && points[0] == points[^1])
        {
            Area(t, row, MeshKind.Ground, 0.02f, color);
            return;
        }
        var half = (float)t.Number("width", row, 4) / 2;
        for (var i = 1; i < points.Length; i++)
        {
            Vector2 a = Local(points[i - 1]), b = Local(points[i]);
            if (Vector2.DistanceSquared(a, b) < 0.01f) continue;
            var d = Vector2.Normalize(b - a);
            var side = new Vector2(-d.Y, d.X) * half;
            // overlap the segments a little so that bends have no gaps
            a -= d * half * 0.5f;
            b += d * half * 0.5f;
            var mesh = Mesh(Cell((a + b) / 2), MeshKind.Ground);
            Geometry.Triangle(mesh, Geometry.At(a - side, height), Geometry.At(b - side, height), Geometry.At(b + side, height), Vector3.UnitY, color);
            Geometry.Triangle(mesh, Geometry.At(a - side, height), Geometry.At(b + side, height), Geometry.At(a + side, height), Vector3.UnitY, color);
        }
    }

    public void Instance(InstanceKind kind, Point p, float scale, float yaw)
    {
        var v = Local(p);
        var cell = Cell(v);
        if (!cell.Instances.TryGetValue(kind, out var list)) cell.Instances[kind] = list = [];
        list.Add(new Instance(v.X, 0, v.Y, scale, yaw));
    }
}
