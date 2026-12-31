using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// The faint disc of a rotor at speed. A frame catches the blades as if they stand still; the eye sees them smeared out.
/// </summary>
internal sealed class RotorBlur
{
    private const int Room = 8;
    private readonly MultiMesh _discs;
    private readonly Dictionary<string, (Vector3 Hub, float Reach)> _rotors = [];

    public RotorBlur(Node parent)
    {
        var material = new ShaderMaterial
        {
            Shader = new Shader
            {
                Code = """
                    shader_type spatial;
                    render_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled;
                    varying vec2 at;
                    void vertex() { at = VERTEX.xz; }
                    void fragment() {
                        float r = length(at);
                        ALBEDO = vec3(0.06, 0.065, 0.07);
                        // denser near the hub, where the blades fill more of the circle, and a thin line of the tips
                        float tips = smoothstep(0.93, 0.96, r) * (1.0 - smoothstep(0.97, 1.0, r));
                        ALPHA = (mix(0.34, 0.16, smoothstep(0.1, 0.9, r)) + 0.12 * tips) * (1.0 - step(1.0, r));
                    }
                    """,
            },
        };
        _discs = new MultiMesh
        {
            TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, InstanceCount = Room, VisibleInstanceCount = 0,
            Mesh = new PlaneMesh { Size = new Vector2(2, 2), Material = material },
        };
        parent.AddChild(new MultiMeshInstance3D
        {
            Multimesh = _discs, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            CustomAabb = new Aabb(new Vector3(-5000, -50, -5000), new Vector3(10000, 1500, 10000)),
        });
    }

    public void Begin() => _discs.VisibleInstanceCount = 0;

    public void Add(VehicleSpec spec, in Transform3D pose)
    {
        var at = _discs.VisibleInstanceCount;
        if (at >= Room) return;
        if (!_rotors.TryGetValue(spec.Id, out var rotor)) _rotors[spec.Id] = rotor = Find(Models.Geometry(spec, VehicleLod.Near));
        if (rotor.Reach <= 0) return;
        _discs.SetInstanceTransform(at, pose * new Transform3D(Basis.FromScale(new Vector3(rotor.Reach, 1, rotor.Reach)), rotor.Hub));
        _discs.VisibleInstanceCount = at + 1;
    }

    // the mast and the reach of the blades, out of the mesh itself
    private static (Vector3, float) Find(MeshData mesh)
    {
        var (hub, reach) = (Vector3.Zero, 0f);
        for (var i = 0; i < mesh.Vertices.Count; i++)
        {
            if ((int)(mesh.Uv[i].X + 0.5f) / 32 % 16 != (int)Motion.RotorUp) continue;
            hub = new Vector3(mesh.Uv[i].Y, mesh.Uv2[i].X, mesh.Uv2[i].Y);
            var off = mesh.Vertices[i] - hub;
            reach = MathF.Max(reach, new Vector2(off.X, off.Z).Length());
        }
        return (hub + new Vector3(0, 0.02f, 0), reach);
    }
}
