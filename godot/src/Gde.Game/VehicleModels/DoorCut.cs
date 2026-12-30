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
