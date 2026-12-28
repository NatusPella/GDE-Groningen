using Godot;

namespace Gde.Game.Driving;

/// <summary>
/// Four corner brackets on the ground round the vehicle that the enter key takes (vehicle/entermarker.js), pulsing
/// softly, so that of two vehicles side by side it is clear which one is meant. Each player sees only their own.
/// </summary>
public sealed partial class EnterMarker : Node3D
{
    private const float Bar = 0.09f, Lift = 0.05f, Margin = 0.25f;

    private readonly MeshInstance3D[] _bars = new MeshInstance3D[8];
    private readonly BoxMesh[] _boxes = new BoxMesh[8];
    private readonly StandardMaterial3D _paint = new()
    {
        ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, AlbedoColor = new Color(1f, 0.82f, 0.29f, 0.85f),
        Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
    };
    private (float, float) _size;
    private double _time;

    public override void _Ready()
    {
        for (var i = 0; i < 8; i++)
            AddChild(_bars[i] = new MeshInstance3D { Mesh = _boxes[i] = new BoxMesh { Material = _paint }, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
        Visible = false;
    }

    public void Show(Vector3 position, double heading, double length, double width, double delta)
    {
        var size = ((float)length / 2 + Margin, (float)width / 2 + Margin);
        if (size != _size)
        {
            _size = size;
            var (hl, hw) = size;
            var (along, across) = (Mathf.Min(1.2f, hl * 0.45f), Mathf.Min(0.9f, hw * 0.6f));
            var i = 0;
            foreach (var sx in (ReadOnlySpan<int>)[1, -1])
            foreach (var sz in (ReadOnlySpan<int>)[1, -1])
            {
                Place(i++, new Vector3(sx * (hl - along / 2), 0, sz * hw), new Vector3(along, 0.02f, Bar));
                Place(i++, new Vector3(sx * hl, 0, sz * (hw - across / 2)), new Vector3(Bar, 0.02f, across));
            }
        }
        _time += delta;
        _paint.AlbedoColor = _paint.AlbedoColor with { A = 0.7f + 0.25f * (float)Math.Sin(_time * 4) };
        Position = position + Vector3.Up * Lift;
        Rotation = new Vector3(0, -(float)heading, 0);
        Visible = true;
    }

    private void Place(int i, Vector3 at, Vector3 size)
    {
        _boxes[i].Size = size;
        _bars[i].Position = at;
    }
}
