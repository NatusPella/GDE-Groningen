using Godot;
using Gde.Core;

namespace Gde.Game.City;

/// <summary>
/// The water of the open-air pool (game/js/poolwater.js): a tiled bottom with five lanes seen through, light rings that
/// move over it and a glint on the surface. A single plane with its own shader; nothing is simulated.
/// </summary>
public sealed partial class PoolView : MeshInstance3D
{
    public static readonly WorldPos Centre = new(415, 1794.5);
    private const double Shown = 260;

    private const string Code = """
        shader_type spatial;
        render_mode blend_mix, depth_draw_opaque, cull_back;
        void fragment() {
            vec2 m = UV * vec2(25.0, 12.5);
            vec3 water = mix(vec3(0.33, 0.80, 0.94), vec3(0.16, 0.65, 0.84), UV.x);
            vec2 tile = abs(fract(m * 2.0) - 0.5);
            water += step(0.47, max(tile.x, tile.y)) * 0.08;
            float lane = step(abs(fract(UV.y * 5.0) - 0.5), 0.03) * step(0.03, UV.x) * step(UV.x, 0.97);
            water = mix(water, vec3(0.09, 0.15, 0.23), lane * 0.8);
            vec2 w = m * 0.16 + vec2(sin(m.y * 1.3 + TIME * 0.9), sin(m.x * 1.1 - TIME * 0.7)) * 0.09;
            float a = sin(w.x * 6.2832) * sin(w.y * 6.2832);
            float b = sin((w.x * 0.7 - w.y * 0.5 + TIME * 0.06) * 12.566);
            water += pow(max(0.0, 1.0 - abs(a * 0.6 + b * 0.4)), 5.0) * 0.28;
            ALBEDO = water;
            ROUGHNESS = 0.08;
            METALLIC = 0.1;
            ALPHA = 0.92;
        }
        """;

    public PoolView()
    {
        Mesh = new PlaneMesh { Size = new Vector2(25, 12.5f), Material = new ShaderMaterial { Shader = Rendering.ShaderVariants.Shared(Code) } };
        CastShadow = ShadowCastingSetting.Off;
        Visible = false;
    }

    public void UpdateFrame(double originX, double originY, WorldPos focus, Func<double, double, double> ground)
    {
        Visible = focus.DistanceTo(Centre) < Shown;
        if (Visible) Position = new Vector3((float)(Centre.X - originX), (float)ground(Centre.X, Centre.Y) + 0.12f, (float)(Centre.Y - originY));
    }
}
