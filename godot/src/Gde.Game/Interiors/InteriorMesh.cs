using Gde.Interiors;
using Godot;

namespace Gde.Game.Interiors;

/// <summary>
/// One interior as a single mesh with baked vertex colours (ADR 0078: one shared material, no lights).
/// Built in the door frame: x = u along the facade, y up, z = v into the building.
/// </summary>
public static partial class InteriorMesh
{
    private static readonly StandardMaterial3D Material = new()
    {
        VertexColorUseAsAlbedo = true,
        VertexColorIsSrgb = true,
        ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
        CullMode = BaseMaterial3D.CullModeEnum.Disabled,
    };

    private static Dictionary<string, Gde.Ui.FurnitureModel>? _models;

    private static Dictionary<string, Gde.Ui.FurnitureModel> Models =>
        _models ??= Gde.Ui.FurnitureModel.Read(File.ReadAllText(Path.Combine(GamePaths.DataSource("interiors"), "meubels.json")));

    private static void Furniture(SurfaceTool st, Item item, Gde.Ui.FurnitureModel model)
    {
        foreach (var i in model.Indices)
        {
            var (a, y, c, colour) = model.Corner(i, item.W, item.H, item.D);
            var (u, v) = item.Face switch
            {
                Face.Door => (item.U + a, item.V - c),
                Face.East => (item.U + c, item.V + a),
                Face.Back => (item.U - a, item.V + c),
                _ => (item.U - c, item.V - a),
            };
            // lit a little from above, like the boxes
            st.SetColor(Hex(colour).Darkened(y > item.H * 0.6 ? 0 : 0.12f));
            st.AddVertex(new Vector3((float)u, (float)(item.Y0 + y), (float)v));
        }
    }

    public static bool Modelled(Item item) => Models.ContainsKey(item.Type);

    /// <summary>Adds the models of the furniture of a baked floor to its mesh.</summary>
    public static ArrayMesh WithModels(ArrayMesh mesh, IEnumerable<Item> items)
    {
        SurfaceTool? st = null;
        foreach (var item in items)
            if (Models.GetValueOrDefault(item.Type) is { } model) Furniture(st ??= Begin(), item, model);
        if (st is null) return mesh;
        st.Commit(mesh);
        mesh.SurfaceSetMaterial(mesh.GetSurfaceCount() - 1, Material);
        return mesh;
    }

    public static ArrayMesh Room(Layout layout, PlanTable table, ulong seed, bool dressing = true)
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
        foreach (var item in layout.Items)
            if (Models.GetValueOrDefault(item.Type) is { } model) Furniture(st, item, model);
        foreach (var box in InteriorFurnishing.Build(layout, table, seed, dressing, item => Models.ContainsKey(item.Type)))
            Box(st, box.Rect, box.Y0, box.Y1 - box.Y0, Hex(box.Color), box.Glow ? 1 : 0);
        return st.Commit();
    }

    private static Color Hex(int color) => new((uint)color << 8 | 0xff);

    private static readonly StandardMaterial3D Panes = new()
    {
        VertexColorUseAsAlbedo = true,
        VertexColorIsSrgb = true,
        ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
        CullMode = BaseMaterial3D.CullModeEnum.Disabled,
        Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
    };

    /// <summary>A baked floor: one surface for everything solid and one for the glass, built as arrays.</summary>
    public static ArrayMesh Boxes(IReadOnlyList<DressBox> boxes)
    {
        var mesh = new ArrayMesh();
        foreach (var glass in (ReadOnlySpan<bool>)[false, true])
        {
            var count = 0;
            foreach (var b in boxes)
                if (b.Material == BakedBoxes.Pane == glass) count++;
            if (count == 0) continue;
            var points = new Vector3[count * 36];
            var colours = new Color[count * 36];
            var at = 0;
            foreach (var b in boxes)
            {
                if (b.Material == BakedBoxes.Pane != glass) continue;
                float x0 = (float)b.Rect.U0, x1 = (float)b.Rect.U1, z0 = (float)b.Rect.V0, z1 = (float)b.Rect.V1;
                var color = Hex(b.Color);
                if (glass) color.A = 0.3f;
                Vector3 a = new(x0, b.Y0, z0), c = new(x1, b.Y0, z1), e = new(x0, b.Y1, z0), g = new(x1, b.Y1, z1);
                Vector3 q = new(x1, b.Y0, z0), d = new(x0, b.Y0, z1), f = new(x1, b.Y1, z0), k = new(x0, b.Y1, z1);
                var lit = b.Material != BakedBoxes.Solid;
                Face(e, f, g, k, 1);
                Face(a, d, c, q, 0.55f);
                Face(a, q, f, e, 0.85f);
                Face(c, d, k, g, 0.78f);
                Face(d, a, e, k, 0.7f);
                Face(q, c, g, f, 0.92f);

                void Face(Vector3 p0, Vector3 p1, Vector3 p2, Vector3 p3, float shade)
                {
                    var tint = lit ? color : new Color(color.R * shade, color.G * shade, color.B * shade);
                    foreach (var p in (ReadOnlySpan<Vector3>)[p0, p1, p2, p0, p2, p3])
                    {
                        points[at] = p;
                        colours[at++] = tint;
                    }
                }
            }
            var arrays = new Godot.Collections.Array();
            arrays.Resize((int)Mesh.ArrayType.Max);
            arrays[(int)Mesh.ArrayType.Vertex] = points;
            arrays[(int)Mesh.ArrayType.Color] = colours;
            mesh.AddSurface(Mesh.PrimitiveType.Triangles, arrays);
            mesh.SurfaceSetMaterial(mesh.GetSurfaceCount() - 1, glass ? Panes : Material);
        }
        return mesh;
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
