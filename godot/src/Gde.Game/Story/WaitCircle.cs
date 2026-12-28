using Godot;

namespace Gde.Game.Story;

/// <summary>
/// The ring you stand in while a step waits, filling up as you wait (game/js/wachtkring.js). Multiplayer: every player
/// sees the ring of their own step and their own progress.
/// </summary>
public sealed partial class WaitCircle : Node3D
{
    private const int Segments = 32;
    private readonly MeshInstance3D[] _pieces = new MeshInstance3D[Segments];
    private readonly StandardMaterial3D _waiting = Paint(new Color(1, 1, 1, 0.35f)), _done = Paint(new Color(1f, 0.78f, 0.1f, 0.9f));
    private double _radius;

    private static StandardMaterial3D Paint(Color colour) => new()
    {
        AlbedoColor = colour, Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
    };

    public override void _Ready()
    {
        var box = new BoxMesh { Size = new Vector3(0.6f, 0.04f, 0.18f) };
        for (var i = 0; i < Segments; i++) AddChild(_pieces[i] = new MeshInstance3D { Mesh = box, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
        Visible = false;
    }

    /// <summary>Lays the ring at a spot in the scene; share is how much of the wait is over.</summary>
    public void Show(Vector3 at, double radius, double share)
    {
        Visible = true;
        Position = at;
        if (Math.Abs(radius - _radius) > 0.01)
        {
            _radius = radius;
            var length = (float)(Math.Tau * radius / Segments * 0.7 / 0.6);
            for (var i = 0; i < Segments; i++)
            {
                var a = i * Mathf.Tau / Segments;
                _pieces[i].Position = new Vector3(Mathf.Cos(a) * (float)radius, 0, Mathf.Sin(a) * (float)radius);
                _pieces[i].Rotation = new Vector3(0, -a - Mathf.Pi / 2, 0);
                _pieces[i].Scale = new Vector3(length, 1, 1);
            }
        }
        for (var i = 0; i < Segments; i++) _pieces[i].MaterialOverride = i < share * Segments ? _done : _waiting;
    }
}
