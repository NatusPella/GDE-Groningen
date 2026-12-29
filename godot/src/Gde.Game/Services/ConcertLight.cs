using Godot;

namespace Gde.Game.Services;

/// <summary>
/// The light of a concert stage (concertlight3d.js): beams that sway and change colour, the spots at their top and a
/// low haze. All glow, no real lights, so it costs next to nothing.
/// </summary>
public sealed partial class ConcertLight : Node3D
{
    private const double Step = 2.4;
    private static readonly Color[] Colours =
        [new(1, 0.25f, 0.3f), new(1, 0.75f, 0.2f), new(0.3f, 1, 0.55f), new(0.25f, 0.55f, 1), new(0.85f, 0.35f, 1)];

    private readonly Node3D[] _beams = new Node3D[6];
    private readonly StandardMaterial3D[] _light = new StandardMaterial3D[6];
    private double _time;

    public override void _Ready()
    {
        for (var i = 0; i < _beams.Length; i++)
        {
            _light[i] = Glow();
            AddChild(_beams[i] = new Node3D { Position = new Vector3(-3.5f + i * 1.4f, 4, -2) });
            var cone = new CylinderMesh { TopRadius = 0.12f, BottomRadius = 1.1f, Height = 5, RadialSegments = 10, Rings = 0, CapTop = false, CapBottom = false };
            _beams[i].AddChild(new MeshInstance3D { Mesh = cone, MaterialOverride = _light[i], Position = new Vector3(0, -2.5f, 0) });
            _beams[i].AddChild(new MeshInstance3D { Mesh = new SphereMesh { Radius = 0.18f, Height = 0.36f, RadialSegments = 8, Rings = 4 }, MaterialOverride = _light[i] });
        }
        var haze = Glow();
        haze.AlbedoColor = new Color(0.7f, 0.75f, 0.9f, 0.07f);
        AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(8, 0.5f, 5) }, MaterialOverride = haze, Position = new Vector3(0, 1.6f, 0) });
    }

    private static StandardMaterial3D Glow() => new()
    {
        ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
        BlendMode = BaseMaterial3D.BlendModeEnum.Add, CullMode = BaseMaterial3D.CullModeEnum.Disabled,
    };

    public override void _Process(double delta)
    {
        _time += delta;
        for (var i = 0; i < _beams.Length; i++)
        {
            var at = _time / Step + i;
            var index = (int)at;
            // a soft change in the last quarter of each colour
            var colour = Colours[index % Colours.Length].Lerp(Colours[(index + 1) % Colours.Length], (float)Math.Clamp((at - index - 0.75) * 4, 0, 1));
            _light[i].AlbedoColor = new Color(colour, 0.22f);
            _beams[i].Rotation = new Vector3((float)(0.35 + 0.2 * Math.Sin(_time * 0.9 + i)), 0, (float)(0.3 * Math.Sin(_time * 0.6 + i * 1.3)));
        }
    }
}
