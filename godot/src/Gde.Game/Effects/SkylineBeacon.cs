using Godot;

namespace Gde.Game.Effects;

/// <summary>
/// Keeps the Martinitoren readable in mist: a simple silhouette over the real tower that takes only part of the fog
/// colour. It appears when the fog would hide more than that.
/// </summary>
public partial class SkylineBeacon : Node3D
{
    private const double X = 213.81, Y = 10.1;
    private readonly StandardMaterial3D _material = new()
    {
        ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, DisableFog = true, Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
    };

    public override void _Ready()
    {
        // width, top width, from, to
        foreach (var (bottom, top, from, to) in ((float, float, float, float)[])[(13, 12.5f, 0, 40), (9.5f, 9, 40, 62), (6.5f, 5.5f, 62, 78), (4, 0.2f, 78, 97)])
            AddChild(new MeshInstance3D
            {
                Mesh = new CylinderMesh { BottomRadius = bottom * 0.62f, TopRadius = top * 0.62f, Height = to - from, RadialSegments = 4, Rings = 0, Material = _material },
                Position = new Vector3(0, (from + to) / 2, 0),
                Rotation = new Vector3(0, MathF.PI / 4, 0),
                CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            });
    }

    public void Update(double originX, double originY, float ground, Vector3 camera, Color fog, float density, double cap)
    {
        Position = new Vector3((float)(X - originX), ground, (float)(Y - originY));
        var distance = camera.DistanceTo(Position + Vector3.Up * 50);
        var hidden = 1 - MathF.Exp(-distance * density);
        var alpha = Math.Clamp((hidden - (float)cap) / 0.15f, 0, 1);
        Visible = alpha > 0 && distance > 120;
        if (!Visible) return;
        _material.AlbedoColor = new Color("4a3f38").Lerp(fog, (float)cap) with { A = alpha };
    }
}
