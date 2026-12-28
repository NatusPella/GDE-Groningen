using Godot;

namespace Gde.Game.Driving;

/// <summary>
/// The edge of the screen that darkens and slowly breathes when a lorry driver gets tired (vrachtschermen.js). Every
/// driver sees only their own.
/// </summary>
public sealed partial class TiredEdge : CanvasLayer
{
    private const double From = 0.6;

    private readonly ShaderMaterial _edge = new()
    {
        Shader = new Shader
        {
            Code = """
                shader_type canvas_item;
                uniform float strength = 0.0;
                void fragment() {
                    float away = distance(UV, vec2(0.5)) * 1.414;
                    COLOR = vec4(0.0, 0.0, 0.0, smoothstep(0.45, 1.0, away) * strength);
                }
                """,
        },
    };
    private double _time;

    public override void _Ready()
    {
        Layer = -1;
        var picture = new ColorRect { MouseFilter = Control.MouseFilterEnum.Ignore, Material = _edge };
        picture.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        AddChild(picture);
        Visible = false;
    }

    public void Show(double fatigue, double delta)
    {
        Visible = fatigue >= From;
        if (!Visible) return;
        _time += delta;
        var over = (Math.Min(1, fatigue) - From) / (1 - From);
        var strength = 0.15 + 0.45 * over + 0.08 * over * (0.5 + 0.5 * Math.Sin(_time * 0.9));
        _edge.SetShaderParameter("strength", (float)Math.Min(0.7, strength));
    }
}
