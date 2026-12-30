using Gde.Game.VehicleModels;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Ui.Shops;

/// <summary>
/// A vehicle with its parts on it (game/js/tuningshowroom.js): turning, or standing still as the picture on a
/// tile, which is drawn once and then costs nothing.
/// </summary>
public sealed partial class VehiclePreviewView(VehicleSpec spec, TuningParts parts, bool still = false) : SubViewportContainer
{
    private readonly Node3D _turntable = new();
    private double _turn = -0.65;
    private SubViewport _viewport = null!;
    private Camera3D _camera = null!;
    private double _zoom = 1, _resting;
    private float _reach;
    private bool _dragging;

    public override void _Ready()
    {
        // a picture, not a control: it takes no keyboard or pad focus
        FocusMode = FocusModeEnum.None;
        Stretch = true;
        // a picture on a tile keeps to the size of its tile
        if (!still) CustomMinimumSize = new Vector2(0, 240);
        _viewport = new SubViewport
        {
            OwnWorld3D = true, TransparentBg = true,
            RenderTargetUpdateMode = still ? SubViewport.UpdateMode.Once : SubViewport.UpdateMode.Always,
        };
        Atmosphere.EdgeSmoothing.Apply(_viewport);
        AddChild(_viewport);
        _viewport.AddChild(_turntable);
        _turntable.Rotation = new Vector3(0, (float)_turn, 0);
        var paint = Models.DefaultPaint(spec);
        _turntable.AddChild(Instance(Models.Mesh(spec), paint));
        if (parts != TuningParts.None) _turntable.AddChild(Instance(Models.Kit(spec, parts), paint));
        var reach = (float)Math.Max(spec.Length, 2) * (still ? 1.2f : 1.15f);
        _reach = reach;
        _camera = new Camera3D { Fov = 40, Position = new Vector3(0, reach * 0.42f, reach) };
        _viewport.AddChild(_camera);
        _camera.LookAtFromPosition(_camera.Position, new Vector3(0, 0.55f, 0));
        if (!still) Floor((float)Math.Max(spec.Length, 2) * 0.62f);
        _viewport.AddChild(new DirectionalLight3D { RotationDegrees = new Vector3(-50, 35, 0) });
        _viewport.AddChild(new WorldEnvironment
        {
            Environment = new Godot.Environment { AmbientLightSource = Godot.Environment.AmbientSource.Color, AmbientLightColor = new Color(0.7f, 0.72f, 0.78f) },
        });
        if (!still) return;
        SetProcess(false);
        // a picture drawn before the tile has its size would stay empty
        Resized += () => _viewport.RenderTargetUpdateMode = SubViewport.UpdateMode.Once;
    }

    // the vehicle shader reads paint and lamps from the instance, so a single mesh is a multimesh of one
    private static MultiMeshInstance3D Instance(Mesh mesh, Color paint)
    {
        var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, UseColors = Instancing.Colours, Mesh = mesh, InstanceCount = 1 };
        multi.SetInstanceTransform(0, Transform3D.Identity);
        multi.SetInstanceCustomData(0, Models.Pack(paint));
        Instancing.Whiten(multi);
        return new MultiMeshInstance3D { Multimesh = multi };
    }

    // the turntable of the showroom with a lit ring around it (game/js/showroomplan.js)
    private void Floor(float radius)
    {
        _viewport.AddChild(new MeshInstance3D
        {
            Mesh = new CylinderMesh { TopRadius = radius, BottomRadius = radius, Height = 0.12f, RadialSegments = 48 },
            MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color("1f3a28"), Roughness = 0.6f },
            Position = new Vector3(0, -0.07f, 0),
        });
        _viewport.AddChild(new MeshInstance3D
        {
            Mesh = new TorusMesh { InnerRadius = radius + 0.04f, OuterRadius = radius + 0.12f },
            MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color("f9c80e"), ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded },
        });
    }

    public override void _GuiInput(InputEvent @event)
    {
        if (still) return;
        if (@event is InputEventMouseButton button)
        {
            if (button.ButtonIndex == MouseButton.Left) _dragging = button.Pressed;
            else if (button.Pressed && button.ButtonIndex is MouseButton.WheelUp or MouseButton.WheelDown)
            {
                _zoom = Math.Clamp(_zoom * (button.ButtonIndex == MouseButton.WheelUp ? 0.9 : 1.1), 0.55, 1.8);
                _camera.Position = new Vector3(0, _reach * 0.42f, _reach) * (float)_zoom;
            }
            else return;
        }
        else if (@event is InputEventMouseMotion motion && _dragging) _turn += motion.Relative.X * 0.01;
        else return;
        // it turns by itself again after three seconds without a hand on it
        _resting = 3;
        _turntable.Rotation = new Vector3(0, (float)_turn, 0);
        AcceptEvent();
    }

    public override void _Process(double delta)
    {
        if ((_resting -= delta) <= 0 && !_dragging) _turn += delta * 0.28;
        _turntable.Rotation = new Vector3(0, (float)_turn, 0);
    }
}
