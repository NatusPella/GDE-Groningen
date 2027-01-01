using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// The door of a model (#1533): the triangles of its side inside the door opening, clipped to that rectangle. So the
/// leaf that swings open has the shape, the paint, the window and the trim of the car it belongs to, and the opening
/// behind it follows the same skin.
/// </summary>
internal static class DoorCut
{
    /// <summary>Above the panel of a car door comes its window, in metres.</summary>
    private const float CarWindow = 0.45f;
    private const float Lining = 0.05f;
    /// <summary>
    /// How far inside the outermost skin a triangle may reach at its deepest: the lean of a cab above the belt. What lies
    /// further in (a seat, a wheel, a wall of the cab) is no part of the door and stuck out of its edge in spikes.
    /// </summary>
    private const float Depth = 0.3f;
    /// <summary>How far behind another piece of the leaf something is a layer of its own, and dropped.</summary>
    private const float Layer = 0.04f;

    /// <summary>Surfaces of the leaf: paint, the rest, glass, the inside of the door.</summary>
    public sealed record Leaf(ArrayMesh Mesh, ArrayMesh Hole, int[] Parts, float Out);

    private static readonly Dictionary<(string, int, double, BoardKind), Leaf?> Made = [];

    public static Leaf? Of(VehicleSpec spec, in DoorSpec door)
    {
        var key = (spec.Id, door.Side, door.Along, door.Kind);
        if (!Made.TryGetValue(key, out var leaf)) Made[key] = leaf = Cut(Models.Geometry(spec, VehicleLod.Near), door);
        return leaf;
    }

    private static Leaf? Cut(MeshData data, DoorSpec door)
    {
        float along = (float)door.Along, half = (float)door.Width / 2, y0 = (float)door.Sill;
        var y1 = y0 + (float)door.Height + (door.Kind == BoardKind.Door ? CarWindow : 0);
        // the mesh has +X to the left, a door has side -1 there
        var side = -door.Side;
        var parts = new List<(Vector3[] Points, Color Color, int Part, Vector3 Normal)>();
        var outer = 0f;
        var deep = new List<float>();
        var polygon = new List<Vector3>(8);
        var spare = new List<Vector3>(8);
        for (var i = 0; i + 2 < data.Vertices.Count; i += 3)
        {
            Vector3 a = data.Vertices[i], b = data.Vertices[i + 1], c = data.Vertices[i + 2];
            var normal = data.Normals[i];
            // only the skin of this side: what faces out and lies well away from the middle; wheels stay where they are
            if (normal.X * side < 0.3f || (int)(data.Uv[i].X / 32) != (int)Motion.Static) continue;
            if (MathF.Max(a.X * side, MathF.Max(b.X * side, c.X * side)) < (float)door.Half * 0.55f) continue;
            polygon.Clear();
            polygon.Add(a);
            polygon.Add(b);
            polygon.Add(c);
            Clip(polygon, spare, 2, along - half, 1);
            Clip(polygon, spare, 2, along + half, -1);
            Clip(polygon, spare, 1, y0, 1);
            Clip(polygon, spare, 1, y1, -1);
            if (polygon.Count < 3) continue;
            foreach (var p in polygon) outer = MathF.Max(outer, p.X * side);
            var color = data.Colors[i];
            var surface = (Surface)((int)data.Uv[i].X % 32);
            var part = surface == Surface.Glass || color.A < 0.99f ? 2 : surface == Surface.Paint ? 0 : 1;
            parts.Add(([.. polygon], color, part, normal));
            var inmost = float.MaxValue;
            foreach (var p in polygon) inmost = MathF.Min(inmost, p.X * side);
            deep.Add(inmost);
        }
        // a car or van door only: beside a cab with steps the wheel arch is the outermost skin and would take the door with it
        if (door.Kind == BoardKind.Door)
        {
            for (var i = parts.Count - 1; i >= 0; i--)
                if (deep[i] < outer - Depth) parts.RemoveAt(i);
            // and what lies behind another layer of the leaf: seen edge-on the layers stood apart as shards
            var behind = parts.Select(part => Covered(parts, part.Points, side)).ToArray();
            for (var i = parts.Count - 1; i >= 0; i--)
                if (behind[i]) parts.RemoveAt(i);
        }
        if (parts.Count == 0) return null;
        var mesh = new ArrayMesh();
        var used = new List<int>(4);
        for (var part = 0; part < 4; part++)
            if (Add(mesh, parts, part == 3 ? -1 : part, part == 3 ? -side * Lining : side * 0.012f)) used.Add(part);
        var hole = new ArrayMesh();
        // behind the glazed door of a cockpit one looks on into it: only what is solid turns into the dark opening
        Add(hole, parts, door.Kind == BoardKind.Cabin ? -1 : -2, side * 0.006f);
        return new Leaf(mesh, hole, [.. used], outer);
    }

    // whether the middle of a piece has another piece well outward of it, seen from the side
    private static bool Covered(List<(Vector3[] Points, Color Color, int Part, Vector3 Normal)> parts, Vector3[] piece, float side)
    {
        var middle = Vector3.Zero;
        foreach (var p in piece) middle += p / piece.Length;
        var at = new Vector2(middle.Z, middle.Y);
        foreach (var (points, _, _, _) in parts)
            for (var k = 1; k + 1 < points.Length; k++)
            {
                Vector3 a = points[0], b = points[k], c = points[k + 1];
                var area = (b.Z - a.Z) * (c.Y - a.Y) - (c.Z - a.Z) * (b.Y - a.Y);
                if (MathF.Abs(area) < 1e-6f) continue;
                var u = ((at.X - a.Z) * (c.Y - a.Y) - (c.Z - a.Z) * (at.Y - a.Y)) / area;
                var v = ((b.Z - a.Z) * (at.Y - a.Y) - (at.X - a.Z) * (b.Y - a.Y)) / area;
                if (u < 0 || v < 0 || u + v > 1) continue;
                if ((a.X + (b.X - a.X) * u + (c.X - a.X) * v - middle.X) * side > Layer) return true;
            }
        return false;
    }

    // one surface of a mesh, moved sideways; -1 is the inside of the painted and solid parts, -2 is everything
    private static bool Add(ArrayMesh mesh, List<(Vector3[] Points, Color Color, int Part, Vector3 Normal)> parts, int part, float shift)
    {
        var tool = new SurfaceTool();
        tool.Begin(Mesh.PrimitiveType.Triangles);
        var any = false;
        var move = new Vector3(shift, 0, 0);
        foreach (var (points, color, kind, normal) in parts)
        {
            if (part >= 0 ? kind != part : part == -1 && kind == 2) continue;
            tool.SetNormal(part == -1 ? -normal : normal);
            tool.SetColor(part == 2 ? color with { A = 0.45f } : color);
            for (var k = 1; k + 1 < points.Length; k++)
            {
                tool.AddVertex(points[0] + move);
                tool.AddVertex(points[k] + move);
                tool.AddVertex(points[k + 1] + move);
                any = true;
            }
        }
        if (any) tool.Commit(mesh);
        return any;
    }

    // Sutherland-Hodgman against one side of the rectangle
    private static void Clip(List<Vector3> polygon, List<Vector3> spare, int axis, float at, float keep)
    {
        spare.Clear();
        for (var i = 0; i < polygon.Count; i++)
        {
            Vector3 a = polygon[i], b = polygon[(i + 1) % polygon.Count];
            float da = (a[axis] - at) * keep, db = (b[axis] - at) * keep;
            if (da >= 0) spare.Add(a);
            if (da >= 0 != db >= 0) spare.Add(a.Lerp(b, da / (da - db)));
        }
        polygon.Clear();
        polygon.AddRange(spare);
    }
}
