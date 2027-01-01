using Gde.Game.Ui;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>The plates of all cars near the camera: one multimesh with a front and a back plate per car, one shared atlas.</summary>
internal sealed class PlateDraw
{
    public const float Distance = 45;
    private const int CellWidth = 256, CellHeight = 56;
    private const float Width = 0.52f, Height = 0.115f, BackHeight = 0.18f;

    private const string Code = """
        shader_type spatial;
        render_mode unshaded;
        uniform sampler2D atlas : source_color, filter_linear_mipmap_anisotropic;
        void vertex() {
            // r holds the number of the plate and, in its fraction, the height of the back one
            float i = floor(INSTANCE_CUSTOM.r);
            vec2 cell = vec2(mod(i, 4.0), floor(i / 4.0));
            UV = (cell + UV) * vec2(0.25, 0.125);
            // where the two plates sit comes from the car: distance to the nose and tail, and their heights
            VERTEX.z += UV2.y < 0.5 ? INSTANCE_CUSTOM.g : -INSTANCE_CUSTOM.b;
            // OpenGL keeps the custom data as half floats, too coarse for the fraction: the instance colour has the height
            VERTEX.y += UV2.y < 0.5 ? INSTANCE_CUSTOM.a : OUTPUT_IS_SRGB ? COLOR.r : fract(INSTANCE_CUSTOM.r) * 10.0;
        }
        void fragment() { ALBEDO = texture(atlas, UV).rgb * 0.85; }
        """;

    private static readonly HashSet<string> Without = ["klusbus", "klusbus-ladders", "pakezel", "bezorgbus", "wendbus", "poen", "quad", "fjordfrituur", "ambulance", "trekkerlimo"];

    // of every car, found when its near mesh is built behind the loading screen: building the geometry of a model
    // again at its first plate held up the frame for up to 45 ms
    private static readonly Dictionary<string, (float Front, float Back, float Low, float High)> Places = [];
    private readonly MultiMesh _mesh;
    // the invented plates in the first half of the atlas, those of the players' own cars in the second
    private readonly SubViewport _atlas;
    private readonly Label[] _own = new Label[PlateText.Count];
    private readonly Dictionary<string, int> _cells = [];

    public PlateDraw(Node parent)
    {
        var view = _atlas = new SubViewport
        {
            Size = new Vector2I(CellWidth * PlateText.Columns, CellHeight * PlateText.Rows * 2), Disable3D = true,
            RenderTargetUpdateMode = SubViewport.UpdateMode.Once,
        };
        for (var i = 0; i < PlateText.Count; i++) view.AddChild(Cell(i, PlateText.Text(i)));
        for (var i = 0; i < PlateText.Count; i++)
        {
            var cell = Cell(PlateText.Count + i, "");
            _own[i] = cell.GetChild<Label>(1);
            view.AddChild(cell);
        }
        parent.AddChild(view);
        var material = new ShaderMaterial { Shader = Rendering.ShaderVariants.Shared(Code) };
        material.SetShaderParameter("atlas", view.GetTexture());
        _mesh = new MultiMesh
        {
            TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, UseColors = Instancing.Colours, Mesh = Pair(material), InstanceCount = 32, VisibleInstanceCount = 0,
        };
        Instancing.Whiten(_mesh);
        parent.AddChild(new MultiMeshInstance3D
        {
            Multimesh = _mesh, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            CustomAabb = new Aabb(new Vector3(-5000, -50, -5000), new Vector3(10000, 500, 10000)),
        });
    }

    public int Count { get; private set; }

    public static bool Carries(VehicleSpec spec) => spec.Family == VehicleFamily.Car && !Without.Contains(spec.Id);

    public void Begin() => Count = 0;

    public void End() => _mesh.VisibleInstanceCount = Count;

    public void Add(long id, VehicleSpec spec, in Transform3D pose, string? own = null)
    {
        // the room is fixed: a full street shows the plates of the nearest few dozen, which is what can be read anyway
        if (Count == _mesh.InstanceCount) return;
        if (!Places.TryGetValue(spec.Id, out var place))
        {
            Remember(spec, Models.Geometry(spec, VehicleLod.Near));
            place = Places[spec.Id];
        }
        _mesh.SetInstanceTransform(Count, pose);
        if (Instancing.Colours) _mesh.SetInstanceColor(Count, new Color(place.High, 1, 1));
        _mesh.SetInstanceCustomData(Count, new Color((own is { Length: > 0 } ? CellOf(own) : PlateText.IndexOf(id)) + place.High * 0.1f, place.Front, place.Back, place.Low));
        Count++;
    }

    // a text of its own gets a cell of the atlas, which is drawn again once
    private int CellOf(string text)
    {
        if (_cells.TryGetValue(text, out var cell)) return cell;
        var free = _cells.Count % PlateText.Count;
        foreach (var old in _cells.Where(c => c.Value == PlateText.Count + free).Select(c => c.Key).ToList()) _cells.Remove(old);
        _own[free].Text = text;
        _atlas.RenderTargetUpdateMode = SubViewport.UpdateMode.Once;
        return _cells[text] = PlateText.Count + free;
    }

    // over the blank plate the model already has; a model without one gets ours against its bumper
    public static void Remember(VehicleSpec spec, MeshData data)
    {
        const float low = 0.42f;
        float half = (float)spec.Length / 2, seenFront = 0, seenBack = 0;
        Span<(float Bottom, float Top, float Out)> plate = [(9, 0, 0), (9, 0, 0)];
        for (var i = 0; i < data.Vertices.Count; i++)
        {
            var v = data.Vertices[i];
            if (Math.Abs(v.X) > 0.4f) continue;
            if (Math.Abs(v.Y - low) < 0.12f) (seenFront, seenBack) = (Math.Max(seenFront, v.Z), Math.Max(seenBack, -v.Z));
            if (v.Y is < 0.25f or > 1.1f || Math.Abs(v.Z) < half - 0.4f || !Yellow(data.Colors[i])) continue;
            ref var end = ref plate[v.Z > 0 ? 0 : 1];
            end = (Math.Min(end.Bottom, v.Y), Math.Max(end.Top, v.Y), Math.Max(end.Out, Math.Abs(v.Z)));
        }
        (float Out, float Height) At((float Bottom, float Top, float Out) end, float seen) =>
            end.Out > 0 ? (end.Out + 0.008f, (end.Bottom + end.Top) / 2) : ((seen > 0 ? seen : half) + 0.012f, low);
        var (front, back) = (At(plate[0], seenFront), At(plate[1], seenBack));
        Places[spec.Id] = (front.Out, back.Out, front.Height, back.Height);
    }

    private static bool Yellow(Color c) => c.R > 0.6f && c.G > 0.55f * c.R && c.G < 0.9f * c.R && c.B < 0.35f * c.G;

    // two quads about the origin: the shader moves the first to the nose and the second to the tail
    private static ArrayMesh Pair(Material material)
    {
        const float w = Width / 2, h = Height / 2, tall = BackHeight / 2;
        var vertices = new Vector3[]
        {
            new(-w, h, 0), new(w, h, 0), new(w, -h, 0), new(-w, -h, 0),
            new(w, tall, 0), new(-w, tall, 0), new(-w, -tall, 0), new(w, -tall, 0),
        };
        var uv = new Vector2[] { new(0, 0), new(1, 0), new(1, 1), new(0, 1), new(0, 0), new(1, 0), new(1, 1), new(0, 1) };
        var uv2 = new Vector2[] { new(0, 0), new(0, 0), new(0, 0), new(0, 0), new(0, 1), new(0, 1), new(0, 1), new(0, 1) };
        using var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = vertices;
        arrays[(int)Mesh.ArrayType.TexUV] = uv;
        arrays[(int)Mesh.ArrayType.TexUV2] = uv2;
        arrays[(int)Mesh.ArrayType.Index] = new[] { 0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7 };
        var mesh = new ArrayMesh();
        mesh.AddSurface(Mesh.PrimitiveType.Triangles, arrays);
        mesh.SurfaceSetMaterial(0, material);
        return mesh;
    }

    private static Control Cell(int index, string plate)
    {
        var cell = new ColorRect
        {
            Color = new Color("e3bb1c"), Size = new Vector2(CellWidth, CellHeight),
            Position = new Vector2(index % PlateText.Columns * CellWidth, index / PlateText.Columns * CellHeight),
        };
        cell.AddChild(new ColorRect { Color = new Color("1f3f8f"), Size = new Vector2(36, CellHeight) });
        var text = new Label
        {
            Text = plate, Position = new Vector2(36, 0), Size = new Vector2(CellWidth - 36, CellHeight),
            HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center,
        };
        UiTheme.SetSize(text, UiTheme.ButtonSize);
        UiTheme.Tint(text, "font_color", new Color("1b1b1c"));
        cell.AddChild(text);
        return cell;
    }
}
