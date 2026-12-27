using Gde.Game.Ui;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Driving;

/// <summary>
/// What the driver of this computer has around them: the cabin in the cabin camera, the beam of the headlights at night and the
/// readout of gear, nitro and lamps. The outside of the vehicle is the model itself, which is see-through from within.
/// </summary>
public partial class CockpitView : Node3D
{
    private Node3D _cabin = null!, _wheel = null!;
    private MeshInstance3D _bonnet = null!;
    private readonly StandardMaterial3D _paint = new() { Roughness = 0.45f };
    private SpotLight3D _beam = null!;
    private Label _readout = null!;
    private bool _adopted;

    public override void _Ready()
    {
        var dark = new StandardMaterial3D { AlbedoColor = new Color(0.09f, 0.09f, 0.1f), Roughness = 0.9f };
        var trim = new StandardMaterial3D { AlbedoColor = new Color(0.16f, 0.16f, 0.18f), Roughness = 0.7f };
        AddChild(_cabin = new Node3D { Visible = false });
        // around the eye; -Z is forward
        _cabin.AddChild(_bonnet = new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(1.66f, 0.08f, 1.1f) }, Position = new Vector3(0.38f, -0.5f, -1.45f), Rotation = new Vector3(-0.05f, 0, 0), MaterialOverride = _paint });
        Box(_cabin, new Vector3(1.6f, 0.22f, 0.3f), new Vector3(0.38f, -0.5f, -0.72f), dark);
        Box(_cabin, new Vector3(0.5f, 0.1f, 0.12f), new Vector3(0, -0.36f, -0.7f), trim);
        foreach (var x in (ReadOnlySpan<float>)[-0.5f, 1.25f])
            Box(_cabin, new Vector3(0.07f, 0.9f, 0.07f), new Vector3(x, 0.05f, -0.72f), trim, new Vector3(0.45f, 0, 0));
        Box(_cabin, new Vector3(1.9f, 0.1f, 0.2f), new Vector3(0.38f, 0.36f, -0.62f), trim);
        _cabin.AddChild(_wheel = new Node3D { Position = new Vector3(0, -0.47f, -0.54f), Rotation = new Vector3(-0.35f, 0, 0) });
        var rim = new MeshInstance3D { Mesh = new TorusMesh { InnerRadius = 0.15f, OuterRadius = 0.18f, Rings = 32, RingSegments = 8 }, MaterialOverride = dark, Rotation = new Vector3(Mathf.Pi / 2, 0, 0) };
        _wheel.AddChild(rim);
        Box(_wheel, new Vector3(0.3f, 0.035f, 0.02f), Vector3.Zero, trim);

        AddChild(_beam = new SpotLight3D { Visible = false, LightColor = new Color(1, 0.95f, 0.82f), SpotAngle = 32, SpotAttenuation = 0.8f });

        var layer = new CanvasLayer { Layer = 2 };
        AddChild(layer);
        _readout = new Label { HorizontalAlignment = HorizontalAlignment.Right, Visible = false };
        _readout.AddThemeFontSizeOverride("font_size", 18);
        _readout.ThemeTypeVariation = "WorldLabel";
        layer.AddChild(_readout);
        _readout.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.BottomRight);
        _readout.GrowHorizontal = Control.GrowDirection.Begin;
        _readout.GrowVertical = Control.GrowDirection.Begin;
        _readout.OffsetRight = -24;
        _readout.OffsetBottom = -110;
    }

    private static void Box(Node3D parent, Vector3 size, Vector3 at, Material material, Vector3 tilt = default) =>
        parent.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = size }, Position = at, Rotation = tilt, MaterialOverride = material });

    /// <summary>Whether this vehicle has a cabin to sit in: two wheelers are ridden in the open.</summary>
    public static bool HasCabin(VehicleSpec spec) => !spec.TwoWheeled && spec.Family is not (VehicleFamily.Boat or VehicleFamily.Trailer);

    /// <summary>Where the eyes of the driver are: ahead of the middle, to the left and above the ground.</summary>
    public static (float Ahead, float Left, float Up) Eye(VehicleSpec spec) => spec.Family switch
    {
        VehicleFamily.Truck or VehicleFamily.Bus => ((float)spec.Length / 2 - 0.9f, 0.5f, 2.35f),
        VehicleFamily.Tractor => (0, 0, 2.2f),
        VehicleFamily.Motorcycle or VehicleFamily.Scooter or VehicleFamily.Bicycle => (0.1f, 0, 1.55f),
        _ => (0.1f, 0.38f, 1.22f),
    };

    /// <summary>The cabin round the eye of the driver, turned with the vehicle; null when the view is not from inside.</summary>
    public void Cabin((Vector3 At, double Heading, VehicleSpec Spec, Color Paint, double Steer)? seat)
    {
        _cabin.Visible = seat is not null;
        if (seat is not var (at, heading, spec, paint, steer)) return;
        _cabin.Position = at;
        _cabin.Rotation = new Vector3(0, (float)(heading + Math.PI), 0);
        // a cab over the engine has no bonnet ahead of the glass
        _bonnet.Visible = spec.Family is VehicleFamily.Car or VehicleFamily.Tractor;
        _paint.AlbedoColor = paint;
        _wheel.Rotation = new Vector3(-0.35f, 0, (float)(-steer * 2.2));
    }

    /// <summary>The beam of the own headlights; high beam reaches further and shines stronger (game/js/highbeam.js).</summary>
    public void Beam(bool on, bool high, Vector3 from, double heading)
    {
        _beam.Visible = on;
        if (!on) return;
        _beam.Position = from + Vector3.Up * 0.9f;
        _beam.Rotation = new Vector3(high ? -0.04f : -0.11f, (float)(heading + Math.PI), 0);
        _beam.SpotRange = high ? 68 : 40;
        _beam.LightEnergy = high ? 7 : 5;
    }

    public void Readout(string text)
    {
        // in the column of the speedometer, so it never lies under it
        _adopted = _adopted || UiZones.Adopt(_readout, UiZone.AboveSpeed);
        _readout.Visible = text.Length > 0;
        if (_readout.Text != text) _readout.Text = text;
    }
}
