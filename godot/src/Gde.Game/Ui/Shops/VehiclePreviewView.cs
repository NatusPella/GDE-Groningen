using Gde.Game.VehicleModels;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Ui.Shops;

/// <summary>The vehicle of a tuning choice, turning, with the parts on it (game/js/tuningshowroom.js).</summary>
public sealed partial class VehiclePreviewView(VehicleSpec spec, TuningParts parts) : SubViewportContainer
{
    private readonly Node3D _turntable = new();
    private double _turn = 0.7;

    public override void _Ready()
    {
        Stretch = true;
        CustomMinimumSize = new Vector2(0, 240);
        var viewport = new SubViewport { OwnWorld3D = true, TransparentBg = true, RenderTargetUpdateMode = SubViewport.UpdateMode.Always };
        Atmosphere.EdgeSmoothing.Apply(viewport);
        AddChild(viewport);
        viewport.AddChild(_turntable);
        var paint = Models.DefaultPaint(spec);
        _turntable.AddChild(Instance(Models.Mesh(spec), paint));
        if (parts != TuningParts.None) _turntable.AddChild(Instance(Models.Kit(spec, parts), paint));
        var reach = (float)Math.Max(spec.Length, 2) * 1.25f;
        var camera = new Camera3D { Fov = 40, Position = new Vector3(0, reach * 0.45f, reach) };
        viewport.AddChild(camera);
        camera.LookAtFromPosition(camera.Position, new Vector3(0, 0.6f, 0));
        viewport.AddChild(new DirectionalLight3D { RotationDegrees = new Vector3(-50, 35, 0) });
        viewport.AddChild(new WorldEnvironment
        {
            Environment = new Godot.Environment { AmbientLightSource = Godot.Environment.AmbientSource.Color, AmbientLightColor = new Color(0.7f, 0.72f, 0.78f) },
        });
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
