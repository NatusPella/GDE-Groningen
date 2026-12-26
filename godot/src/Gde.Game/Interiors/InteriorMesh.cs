using Gde.Interiors;
using Godot;

namespace Gde.Game.Interiors;

/// <summary>
/// One interior as a single mesh with baked vertex colours (ADR 0078: one shared material, no lights).
/// Built in the door frame: x = u along the facade, y up, z = v into the building.
/// </summary>
public static class InteriorMesh
{
    private static readonly StandardMaterial3D Material = new()
    {
        VertexColorUseAsAlbedo = true,
        VertexColorIsSrgb = true,
        ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
        CullMode = BaseMaterial3D.CullModeEnum.Disabled,
    };

    public static ArrayMesh Room(Layout layout, PlanTable table)
    {
        var st = Begin();
        var hall = layout.Hall;
        var h = (float)layout.Height;
        var wall = new Color(layout.Palette.Wall);
        Box(st, hall, -0.05f, 0, new Color(layout.Palette.Floor));
        Box(st, hall, h, 0.05f, wall.Lightened(0.25f));
        const double t = 0.08;
        Box(st, new Rect(hall.U0 - t, hall.U0, hall.V0, hall.V1), 0, h, wall.Darkened(0.08f));
        Box(st, new Rect(hall.U1, hall.U1 + t, hall.V0, hall.V1), 0, h, wall.Darkened(0.08f));
        Box(st, new Rect(hall.U0, hall.U1, hall.V1, hall.V1 + t), 0, h, wall);
        const double door = Layout.DoorW / 2;
        Box(st, new Rect(hall.U0, -door, hall.V0 - t, hall.V0), 0, h, wall.Darkened(0.15f));
        Box(st, new Rect(door, hall.U1, hall.V0 - t, hall.V0), 0, h, wall.Darkened(0.15f));
        Box(st, new Rect(-door, door, hall.V0 - t, hall.V0), 2.3f, Math.Max(0.02f, h - 2.3f), wall.Darkened(0.15f));
        foreach (var w in layout.Walls) Box(st, w, 0, h, wall.Darkened(0.04f));
        foreach (var (u, v) in layout.Lamps) Box(st, new Rect(u - 0.2, u + 0.2, v - 0.2, v + 0.2), h - 0.08f, 0.06f, new Color(1f, 0.94f, 0.8f), 1);
        foreach (var item in layout.Items) Furniture(st, item, new Color(table.Items[item.Type].Color));
        return st.Commit();
    }

    private static void Furniture(SurfaceTool st, Item item, Color color)
    {
        var r = item.Rect;
        float h = (float)item.H, y = (float)item.Y0;
        switch (item.Type)
        {
            case "table" or "desk" or "workbench":
                Box(st, r, h - 0.06f, 0.06f, color);
                foreach (var u in (ReadOnlySpan<double>)[r.U0 + 0.05, r.U1 - 0.12])
                foreach (var v in (ReadOnlySpan<double>)[r.V0 + 0.05, r.V1 - 0.12])
                    Box(st, new Rect(u, u + 0.07, v, v + 0.07), 0, h - 0.06f, color.Darkened(0.3f));
                break;
            case "shelf" or "bookcase" or "gondola":
                Box(st, r, 0, 0.1f, color.Darkened(0.3f));
                for (var level = 0.45f; level < h; level += 0.45f)
                {
                    Box(st, r, level, 0.04f, color);
                    var goods = new Color(level * 0.6f % 1, 0.45f, 0.8f, 1);
                    Box(st, new Rect(r.U0 + 0.08, r.U1 - 0.08, r.V0 + 0.08, r.V1 - 0.08), level + 0.04f, Math.Min(0.24f, h - level), Color.FromHsv(goods.R, goods.G, goods.B));
                }
                break;
            case "counter" or "bar" or "kitchen":
                Box(st, r, 0, h - 0.06f, color);
                Box(st, new Rect(r.U0 - 0.04, r.U1 + 0.04, r.V0 - 0.04, r.V1 + 0.04), h - 0.06f, 0.06f, color.Darkened(0.35f));
                break;
            case "chair" or "stool":
                Box(st, r, 0.42f, 0.06f, color);
                Box(st, new Rect(r.U0 + 0.16, r.U1 - 0.16, r.V0 + 0.16, r.V1 - 0.16), 0, 0.42f, color.Darkened(0.3f));
                break;
            case "bed":
                Box(st, r, 0, h, color.Darkened(0.35f));
                Box(st, new Rect(r.U0 + 0.05, r.U1 - 0.05, r.V0 + 0.05, r.V1 - 0.05), h, 0.12f, color);
                break;
            case "plant":
                Box(st, new Rect(item.U - 0.15, item.U + 0.15, item.V - 0.15, item.V + 0.15), 0, 0.35f, new Color("a05a3a"));
                Box(st, r, 0.35f, h - 0.35f, color);
                break;
            default:
                Box(st, r, y, h, color);
                break;
        }
    }

    public static ArrayMesh Person(Color shirt)
    {
        var st = Begin();
        Box(st, new Rect(-0.2, 0.2, -0.12, 0.12), 0, 0.8f, new Color("2a2f3a"));
        Box(st, new Rect(-0.25, 0.25, -0.14, 0.14), 0.8f, 0.7f, shirt);
        Box(st, new Rect(-0.15, 0.15, -0.15, 0.15), 1.52f, 0.3f, new Color("d89a7a"));
        return st.Commit();
    }

    public static ArrayMesh Block(Vector3 size, Color color)
    {
        var st = Begin();
        Box(st, new Rect(-size.X / 2, size.X / 2, -size.Z / 2, size.Z / 2), 0, size.Y, color);
        return st.Commit();
    }

    private static SurfaceTool Begin()
    {
        var st = new SurfaceTool();
        st.Begin(Mesh.PrimitiveType.Triangles);
        st.SetMaterial(Material);
        return st;
    }

    private static void Box(SurfaceTool st, Rect r, float y, float height, Color color, float glow = 0)
    {
        float x0 = (float)r.U0, x1 = (float)r.U1, z0 = (float)r.V0, z1 = (float)r.V1, y1 = y + height;
        Vector3 a = new(x0, y, z0), b = new(x1, y, z0), c = new(x1, y, z1), d = new(x0, y, z1);
        Vector3 e = new(x0, y1, z0), f = new(x1, y1, z0), g = new(x1, y1, z1), k = new(x0, y1, z1);
        Color Shade(float factor) => glow > 0 ? color : new Color(color.R * factor, color.G * factor, color.B * factor);
        Quad(st, e, f, g, k, Shade(1));
        Quad(st, a, d, c, b, Shade(0.55f));
        Quad(st, a, b, f, e, Shade(0.85f));
        Quad(st, c, d, k, g, Shade(0.78f));
        Quad(st, d, a, e, k, Shade(0.7f));
        Quad(st, b, c, g, f, Shade(0.92f));
    }

    private static void Quad(SurfaceTool st, Vector3 a, Vector3 b, Vector3 c, Vector3 d, Color color)
    {
        st.SetColor(color);
        st.AddVertex(a);
        st.AddVertex(b);
        st.AddVertex(c);
        st.AddVertex(a);
        st.AddVertex(c);
        st.AddVertex(d);
    }
}
