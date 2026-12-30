using Gde.Game.Ui;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Driving;

/// <summary>
/// What the driver of this computer has around them: the cabin in the cabin camera, the beam of the headlights at night and the
/// readout of gear, nitro and lamps. The own model is hidden meanwhile; the cabin closes all round below the windows.
/// </summary>
public partial class CockpitView : Node3D
{
    private Node3D _cabin = null!, _wheel = null!;
    private MeshInstance3D _bonnet = null!;
    // the back seat, the shelf and what lies on the seat beside the driver
    private readonly StandardMaterial3D _cover = new() { Roughness = 0.9f };
    private readonly StandardMaterial3D _stuff = new() { Roughness = 0.9f };
    private MeshInstance3D _clutter = null!;
    private readonly StandardMaterial3D _paint = new() { Roughness = 0.45f };
    private SpotLight3D _beam = null!;
    private MeshInstance3D _pool = null!;
    private readonly ShaderMaterial _poolPaint = new();
    private Label _readout = null!;
    private CanvasLayer _readoutLayer = null!;
    private bool _adopted;
    // the insides of buses, boats, aircraft and machines, built the first time they are used
    private readonly Dictionary<string, Node3D> _others = [];
    private Node3D? _shown;

    public override void _Ready()
    {
        var dark = new StandardMaterial3D { AlbedoColor = new Color(0.12f, 0.12f, 0.135f), Roughness = 0.9f };
        var trim = new StandardMaterial3D { AlbedoColor = new Color(0.2f, 0.2f, 0.23f), Roughness = 0.7f };
        var dial = new StandardMaterial3D { AlbedoColor = new Color(0.82f, 0.8f, 0.72f), EmissionEnabled = true, Emission = new Color(0.35f, 0.32f, 0.24f) };
        var needle = new StandardMaterial3D { AlbedoColor = new Color(0.85f, 0.25f, 0.2f), ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
        var screen = new StandardMaterial3D { AlbedoColor = new Color(0.08f, 0.2f, 0.2f), EmissionEnabled = true, Emission = new Color(0.06f, 0.2f, 0.2f) };
        AddChild(_cabin = new Node3D { Visible = false });
        // around the eye; -Z is forward and the middle of the car is 0.38 to the right of the driver
        _cabin.AddChild(_bonnet = new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(1.66f, 0.08f, 1.1f) }, Position = new Vector3(0.38f, -0.5f, -1.45f), Rotation = new Vector3(-0.05f, 0, 0), MaterialOverride = _paint });
        // the dashboard, its top a hand below the eye and a lip towards the driver (carinteriorlayout.js dashLayout)
        Box(_cabin, new Vector3(2.45f, 0.2f, 0.34f), new Vector3(0.38f, -0.39f, -0.79f), dark);
        Box(_cabin, new Vector3(2.45f, 0.025f, 0.06f), new Vector3(0.38f, -0.29f, -0.62f), trim);
        Box(_cabin, new Vector3(2.45f, 0.5f, 0.1f), new Vector3(0.38f, -0.72f, -0.67f), trim);
        // the instruments behind the wheel under their hood
        Box(_cabin, new Vector3(0.42f, 0.11f, 0.08f), new Vector3(0, -0.257f, -0.68f), dark);
        Box(_cabin, new Vector3(0.46f, 0.025f, 0.13f), new Vector3(0, -0.197f, -0.67f), trim);
        foreach (var x in (ReadOnlySpan<float>)[-0.1f, 0.1f])
        {
            _cabin.AddChild(new MeshInstance3D
            {
                Mesh = new CylinderMesh { TopRadius = 0.045f, BottomRadius = 0.045f, Height = 0.01f, RadialSegments = 16 },
                Position = new Vector3(x, -0.255f, -0.636f), Rotation = new Vector3(Mathf.Pi / 2, 0, 0), MaterialOverride = dial,
            });
            Box(_cabin, new Vector3(0.006f, 0.04f, 0.004f), new Vector3(x - 0.012f, -0.243f, -0.628f), needle, new Vector3(0, 0, 0.7f));
        }
        // the middle console with its screen and two air vents
        Box(_cabin, new Vector3(0.24f, 0.13f, 0.02f), new Vector3(0.46f, -0.385f, -0.612f), screen);
        foreach (var x in (ReadOnlySpan<float>)[0.26f, 0.66f]) Box(_cabin, new Vector3(0.11f, 0.05f, 0.02f), new Vector3(x, -0.35f, -0.612f), trim);
        // slim pillars at the corners of the windscreen, leaning towards the roof
        foreach (var (low, high) in ((Vector3, Vector3)[])[(new(-0.86f, -0.3f, -0.98f), new(-0.66f, 0.43f, -0.66f)), (new(1.62f, -0.3f, -0.98f), new(1.42f, 0.43f, -0.66f))])
            Strut(_cabin, low, high, 0.03f, trim);
        // door sills, the edge of the roof and the mirror
        foreach (var x in (ReadOnlySpan<float>)[-0.88f, 1.64f]) Box(_cabin, new Vector3(0.07f, 0.3f, 0.95f), new Vector3(x, -0.47f, -0.45f), dark);
        Box(_cabin, new Vector3(2.2f, 0.07f, 0.2f), new Vector3(0.38f, 0.44f, -0.6f), trim);
        Box(_cabin, new Vector3(0.22f, 0.07f, 0.03f), new Vector3(0.42f, 0.35f, -0.66f), dark);
        // all round below the window line, so looking aside or back never shows the street through the doors
        Shell(dark, trim);
        _cabin.AddChild(_wheel = new Node3D { Position = new Vector3(0, -0.43f, -0.52f), Rotation = new Vector3(-0.35f, 0, 0) });
        var rim = new MeshInstance3D { Mesh = new TorusMesh { InnerRadius = 0.145f, OuterRadius = 0.172f, Rings = 32, RingSegments = 8 }, MaterialOverride = trim, Rotation = new Vector3(Mathf.Pi / 2, 0, 0) };
        _wheel.AddChild(rim);
        Box(_wheel, new Vector3(0.3f, 0.035f, 0.02f), Vector3.Zero, trim);
        Box(_wheel, new Vector3(0.035f, 0.15f, 0.02f), new Vector3(0, -0.075f, 0), trim);
        Box(_wheel, new Vector3(0.09f, 0.075f, 0.03f), Vector3.Zero, dark);

        AddChild(_beam = new SpotLight3D { Visible = false, LightColor = new Color(1, 0.95f, 0.82f), SpotAngle = 30, SpotAttenuation = 0.35f });
        AddChild(_pool = BeamPool(_poolPaint));

        AddChild(_readoutLayer = new CanvasLayer { Layer = 2 });
        AddReadout();
    }

    private void AddReadout()
    {
        _readout = new Label { HorizontalAlignment = HorizontalAlignment.Right, Visible = false };
        UiTheme.SetSize(_readout, UiTheme.HelpSize);
        _readout.ThemeTypeVariation = "WorldLabel";
        _readoutLayer.AddChild(_readout);
        _readout.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.BottomRight);
        _readout.GrowHorizontal = Control.GrowDirection.Begin;
        _readout.GrowVertical = Control.GrowDirection.Begin;
        _readout.OffsetRight = -24;
        _readout.OffsetBottom = -110;
    }

    private void Shell(Material dark, Material trim)
    {
        var card = new StandardMaterial3D { AlbedoColor = new Color(0.36f, 0.38f, 0.42f), Roughness = 0.9f };
        var lining = new StandardMaterial3D { AlbedoColor = new Color(0.42f, 0.44f, 0.48f), Roughness = 0.95f };
        var chrome = new StandardMaterial3D { AlbedoColor = new Color(0.73f, 0.74f, 0.75f), Metallic = 0.7f, Roughness = 0.3f };
        // no shadows: a roof over the eye would turn the dashboard black
        void Part(Vector3 size, Vector3 at, Material material) =>
            _cabin.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = size }, Position = at, MaterialOverride = material, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
        // the inner side of both sides; the middle of the car is 0.38 to the right of the driver
        foreach (var (x, inward) in ((float, float)[])[(-0.9f, 1), (1.66f, -1)])
        {
            // front door and the panel beside the back seat
            Part(new Vector3(0.05f, 0.66f, 1.44f), new Vector3(x, -0.66f, -0.27f), card);
            Part(new Vector3(0.05f, 0.66f, 0.85f), new Vector3(x, -0.66f, 0.875f), card);
            Part(new Vector3(0.07f, 0.04f, 2.3f), new Vector3(x, -0.31f, 0.15f), trim);
            // armrest and handle
            Part(new Vector3(0.11f, 0.05f, 0.6f), new Vector3(x + inward * 0.06f, -0.52f, -0.18f), dark);
            Part(new Vector3(0.03f, 0.025f, 0.14f), new Vector3(x + inward * 0.04f, -0.41f, -0.48f), chrome);
            // middle and rear pillar, and the edge of the roof
            Part(new Vector3(0.06f, 0.78f, 0.09f), new Vector3(x, 0.07f, 0.42f), lining);
            Part(new Vector3(0.06f, 0.78f, 0.16f), new Vector3(x, 0.07f, 1.26f), lining);
            Part(new Vector3(0.1f, 0.07f, 1.95f), new Vector3(x + inward * 0.03f, 0.44f, 0.36f), lining);
        }
        // roof lining, floor, the wall under the dashboard and the back seat with the shelf behind it
        Part(new Vector3(2.6f, 0.04f, 1.95f), new Vector3(0.38f, 0.49f, 0.36f), lining);
        Part(new Vector3(2.6f, 0.05f, 2.35f), new Vector3(0.38f, -0.99f, 0.15f), dark);
        Part(new Vector3(2.6f, 0.62f, 0.05f), new Vector3(0.38f, -0.68f, -0.99f), dark);
        Part(new Vector3(2.55f, 0.16f, 0.45f), new Vector3(0.38f, -0.76f, 0.9f), _cover);
        Part(new Vector3(2.55f, 0.6f, 0.12f), new Vector3(0.38f, -0.5f, 1.2f), _cover);
        _cabin.AddChild(_clutter = new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = new Vector3(0.36f, 0.2f, 0.3f) }, Position = new Vector3(0.8f, -0.66f, -0.25f),
            MaterialOverride = _stuff, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off, Visible = false,
        });
        Part(new Vector3(2.6f, 0.04f, 0.16f), new Vector3(0.38f, -0.31f, 1.28f), trim);
    }

    private static void Box(Node3D parent, Vector3 size, Vector3 at, Material material, Vector3 tilt = default) =>
        parent.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = size }, Position = at, Rotation = tilt, MaterialOverride = material });

    /// <summary>Whether this vehicle has a cabin to sit in: two wheelers are ridden in the open.</summary>
    public static bool HasCabin(VehicleSpec spec) => !spec.TwoWheeled && spec.Family != VehicleFamily.Trailer
        // no inside in a canoe or on a water bike
        && (spec.Family != VehicleFamily.Boat || (spec.Length >= 5 && spec.Width >= 1.8));

    /// <summary>Where the eyes of the driver are: ahead of the middle, to the left and above the ground.</summary>
    public static (float Ahead, float Left, float Up) Eye(VehicleSpec spec) => spec.Family switch
    {
        // the flight deck of the airliner, high in the nose
        _ when spec.Heavy => (11.6f, 0.45f, 3.45f),
        VehicleFamily.Truck or VehicleFamily.Bus => ((float)spec.Length / 2 - 0.9f, 0.5f, 2.35f),
        VehicleFamily.Tractor => (0, 0, 2.2f),
        VehicleFamily.Boat => ((float)-spec.Length * 0.15f, 0.2f, spec.Length > 20 ? 4.2f : 1.9f),
        VehicleFamily.Motorcycle or VehicleFamily.Scooter or VehicleFamily.Bicycle => (0.1f, 0, 1.55f),
        _ => (0.1f, 0.38f, 1.22f),
    };

    /// <summary>The cover and the clutter of the car one sits in: the same as seen from outside.</summary>
    public void Upholster(long vehicle)
    {
        var (cover, clutter) = Gde.Ui.Upholstery.Of(vehicle);
        _cover.AlbedoColor = new Color((Gde.Ui.Upholstery.Covers[cover] << 8) | 0xff);
        _clutter.Visible = clutter != Gde.Ui.Clutter.None;
        _stuff.AlbedoColor = clutter == Gde.Ui.Clutter.Bag ? new Color(0.45f, 0.2f, 0.16f) : clutter == Gde.Ui.Clutter.Coat ? new Color(0.18f, 0.28f, 0.45f) : new Color(0.55f, 0.42f, 0.24f);
    }

    /// <summary>The cabin round the eye of the driver, turned with the vehicle; null when the view is not from inside.</summary>
    public void Cabin((Vector3 At, double Heading, VehicleSpec Spec, Color Paint, double Steer)? seat)
    {
        _cabin.Visible = seat is not null;
        if (_shown is not null) _shown.Visible = false;
        if (seat is not var (at, heading, spec, paint, steer)) return;
        if (Cabins.Has(spec.Family))
        {
            _cabin.Visible = false;
            if (!_others.TryGetValue(spec.Id, out var other)) AddChild(_others[spec.Id] = other = Cabins.Build(spec));
            _shown = other;
            other.Visible = true;
            other.Position = at;
            other.Rotation = new Vector3(0, (float)(heading + Math.PI), 0);
            return;
        }
        _cabin.Position = at;
        _cabin.Rotation = new Vector3(0, (float)(heading + Math.PI), 0);
        // a cab over the engine has no bonnet ahead of the glass
        _bonnet.Visible = spec.Family is VehicleFamily.Car or VehicleFamily.Tractor;
        _paint.AlbedoColor = paint;
        _wheel.Rotation = new Vector3(-0.35f, 0, (float)(-steer * 2.2));
    }

    /// <summary>
    /// The beam of the own headlights; high beam reaches further and shines stronger (game/js/highbeam.js). The lamp
    /// lights what stands ahead, but hardly the road it grazes: the pool on the road is drawn (nightlights3d.js cones).
    /// </summary>
    public void Beam(bool on, bool high, Vector3 from, double heading)
    {
        _beam.Visible = _pool.Visible = on;
        if (!on) return;
        var turn = (float)(heading + Math.PI);
        _beam.Position = from + Vector3.Up * 0.9f;
        _beam.Rotation = new Vector3(high ? -0.03f : -0.09f, turn, 0);
        _beam.SpotRange = high ? 70 : 42;
        _beam.LightEnergy = high ? 14 : 9;
        _pool.Position = from + Vector3.Up * 0.07f;
        _pool.Rotation = new Vector3(0, turn, 0);
        _pool.Scale = new Vector3(1, 1, high ? 1.7f : 1);
        // a flash of high beam by day is barely seen on the road
        _poolPaint.SetShaderParameter("strength", high ? 0.16f : 0.13f);
    }

    // a fan on the road from the nose, 1.4 m wide there and 7 m at 20 m ahead (-Z)
    private static MeshInstance3D BeamPool(ShaderMaterial paint)
    {
        paint.Shader = new Shader
        {
            Code = """
                shader_type spatial;
                render_mode unshaded, blend_add, depth_draw_never, cull_disabled, shadows_disabled, fog_disabled;
                uniform float strength = 0.13;
                global uniform float gde_night;
                void fragment() {
                    float side = abs(UV.x * 2.0 - 1.0);
                    float along = smoothstep(0.0, 0.14, UV.y) * (1.0 - smoothstep(0.35, 1.0, UV.y));
                    ALBEDO = vec3(1.0, 0.9, 0.68) * strength * along * (1.0 - smoothstep(0.3, 1.0, side)) * (0.15 + 0.85 * gde_night);
                }
                """,
        };
        Vector3[] corners = [new(-0.7f, 0, 0), new(0.7f, 0, 0), new(3.6f, 0, -20), new(-3.6f, 0, -20)];
        // UV is across and along; the fan is cut into strips so the texture does not fold along the diagonal
        const int strips = 8;
        var points = new List<Vector3>();
        var uvs = new List<Vector2>();
        for (var i = 0; i < strips; i++)
        {
            float a = i / (float)strips, b = (i + 1) / (float)strips;
            Vector3 al = corners[0].Lerp(corners[3], a), ar = corners[1].Lerp(corners[2], a), bl = corners[0].Lerp(corners[3], b), br = corners[1].Lerp(corners[2], b);
            points.AddRange([al, br, ar, al, bl, br]);
            uvs.AddRange([new(0, a), new(1, b), new(1, a), new(0, a), new(0, b), new(1, b)]);
        }
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = points.ToArray();
        arrays[(int)Mesh.ArrayType.TexUV] = uvs.ToArray();
        var mesh = new ArrayMesh();
        mesh.AddSurface(Mesh.PrimitiveType.Triangles, arrays);
        return new MeshInstance3D { Mesh = mesh, MaterialOverride = paint, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off, Visible = false };
    }

    // a bar from one point to another
    private static void Strut(Node3D parent, Vector3 from, Vector3 to, float thick, Material material)
    {
        var up = (to - from).Normalized();
        var side = up.Cross(Vector3.Back).Normalized();
        parent.AddChild(new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = new Vector3(thick, from.DistanceTo(to), thick) },
            Transform = new Transform3D(new Basis(side, up, side.Cross(up)), (from + to) / 2),
            MaterialOverride = material,
        });
    }

    public void Readout(string text)
    {
        // the column it moved into goes with the screens (another seat after joining): then a new line
        if (!IsInstanceValid(_readout))
        {
            AddReadout();
            _adopted = false;
        }
        // in the column of the speedometer, so it never lies under it
        _adopted = _adopted || UiZones.Adopt(_readout, UiZone.AboveSpeed);
        _readout.Visible = text.Length > 0;
        if (_readout.Text != text) _readout.Text = text;
    }
}
