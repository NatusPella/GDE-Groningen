using Godot;

namespace Gde.Game.Places;

/// <summary>The towers of the inner city are lit from below once it gets dark (ambience3d.js, "uplight"): a soft glow, no lamp.</summary>
public sealed partial class TowerLights : Node3D
{
    // map place, height and reach of each tower (ambiencedata.js)
    private static readonly (double X, double Y, float Height, float Radius)[] Towers =
        [(213.81, 10.1, 95, 5.5f), (256.66, -4.99, 28, 13), (-195.07, 364.49, 44, 11), (86.48, 111.65, 16, 6)];

    private const string Code = """
        shader_type spatial;
        render_mode unshaded, blend_add, cull_disabled, depth_draw_never, shadows_disabled;
        global uniform float gde_night;
        void fragment() {
            ALBEDO = vec3(1.0, 0.81, 0.54);
            float down = clamp(UV.y * 2.0, 0.0, 1.0); // the side of a cylinder uses the upper half
            ALPHA = smoothstep(0.18, 0.58, gde_night) * down * down * 0.3;
        }
        """;

    private Vector2 _origin = new(float.NaN, float.NaN);

    public void Update(double originX, double originY, Func<double, double, double> ground)
    {
        var origin = new Vector2((float)originX, (float)originY);
        if (origin == _origin) return;
        _origin = origin;
        foreach (var child in GetChildren()) child.QueueFree();
        var material = new ShaderMaterial { Shader = new Shader { Code = Code } };
        foreach (var (x, y, height, radius) in Towers)
        {
            var reach = height * 0.85f;
            // the glow is strongest at the foot
            var mesh = new CylinderMesh
            {
                TopRadius = radius * 0.75f, BottomRadius = radius + 0.8f, Height = reach, RadialSegments = 12, Rings = 0, CapTop = false, CapBottom = false,
            };
            var at = new Vector3((float)(x - originX), (float)ground(x, y) + reach / 2, (float)(y - originY));
            AddChild(new MeshInstance3D { Mesh = mesh, MaterialOverride = material, Position = at, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
        }
    }
}
