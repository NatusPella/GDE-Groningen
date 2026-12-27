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

    public override void _Ready()
    {
        Stretch = true;
        CustomMinimumSize = new Vector2(0, 240);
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
        var camera = new Camera3D { Fov = 40, Position = new Vector3(0, reach * 0.42f, reach) };
        _viewport.AddChild(camera);
        camera.LookAtFromPosition(camera.Position, new Vector3(0, 0.55f, 0));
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
        var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, Mesh = mesh, InstanceCount = 1 };
        multi.SetInstanceTransform(0, Transform3D.Identity);
        multi.SetInstanceCustomData(0, Models.Pack(paint));
        return new MultiMeshInstance3D { Multimesh = multi };
    }

    public override void _Process(double delta)
    {
        _turn += delta * 0.6;
        _turntable.Rotation = new Vector3(0, (float)_turn, 0);
    }
}
