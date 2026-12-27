using Godot;

namespace Gde.Game;

/// <summary>
/// The turbines, pylons and power lines of the province (farprops.js, countrymodels.js), in five multimeshes over the whole
/// world: the rotors and the red lamps move in the shader, nothing is done per frame but the floating origin.
/// </summary>
public partial class TallView : Node3D
{
    // rotors face the south-west wind
    private const float WindYaw = -Mathf.Pi / 4;
    private const float Hub = (float)TallThings.Hub;

    private const string Code = """
        shader_type spatial;
        render_mode cull_disabled;
        global uniform float gde_night;
        uniform float spin = 0.0;
        void vertex() {
            if (spin > 0.0) {
                float a = TIME * spin + MODEL_MATRIX[3].x * 0.0131 + MODEL_MATRIX[3].z * 0.0291 + float(INSTANCE_ID) * 2.4;
                float c = cos(a), s = sin(a);
                VERTEX.yz = mat2(vec2(c, s), vec2(-s, c)) * VERTEX.yz;
                NORMAL.yz = mat2(vec2(c, s), vec2(-s, c)) * NORMAL.yz;
            }
        }
        void fragment() {
            ALBEDO = pow(COLOR.rgb, vec3(2.2));
            ROUGHNESS = 0.9;
        }
        """;

    // all turbines flash together, 40 times a minute (turbinebeacon.js); kept a few pixels wide far away
    private const string Beacon = """
        shader_type spatial;
        render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled;
        global uniform float gde_night;
        void vertex() {
            vec3 centre = (MODEL_MATRIX * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            float radius = max(0.55, 0.0032 * distance(centre, INV_VIEW_MATRIX[3].xyz)) * 3.0;
            vec4 view = VIEW_MATRIX * vec4(centre, 1.0);
            view.xy += VERTEX.xy * radius;
            view.z += 1.5;
            POSITION = PROJECTION_MATRIX * view;
        }
        void fragment() {
            float r = length(UV);
            float phase = mod(TIME, 1.5);
            float blink = smoothstep(0.0, 0.05, phase) * (1.0 - smoothstep(0.55, 0.6, phase));
            float a = (1.0 - smoothstep(0.18, 0.36, r)) + 0.55 * exp(-r * r * 6.0) * (1.0 - smoothstep(0.7, 1.0, r));
            ALBEDO = vec3(1.0, 0.1, 0.05) * a * blink * mix(0.25, 1.0, smoothstep(0.05, 0.6, gde_night)) * 1.6;
        }
        """;

    private readonly TallThings _things;
    private readonly Func<double, double, float> _height;

    public TallView(TallThings things, Func<double, double, float> height) => (_things, _height) = (things, height);

    public override void _Ready()
    {
        var shader = new Shader { Code = Code };
        var still = new ShaderMaterial { Shader = shader };
        var turning = new ShaderMaterial { Shader = shader };
        turning.SetShaderParameter("spin", 1.15f);

        var towers = new List<Transform3D>();
        var rotors = new List<Transform3D>();
        var lamps = new List<Transform3D>();
        var facing = new Basis(Vector3.Up, -WindYaw);
        foreach (var (x, y, hub) in _things.Turbines)
        {
            var s = (float)hub / Hub;
            var basis = facing.Scaled(Vector3.One * s);
            var foot = new Vector3((float)x, _height(x, y), (float)y);
            towers.Add(new Transform3D(basis, foot));
            rotors.Add(new Transform3D(basis, foot + basis * new Vector3(-3.4f, Hub + 0.4f, 0)));
            lamps.Add(new Transform3D(Basis.Identity, foot + basis * new Vector3(4.6f, Hub + 2.3f + 0.4f, 0)));
        }
        Add(Tower(), still, towers);
        Add(Rotor(), turning, rotors);
        var quad = new SurfaceTool();
        quad.Begin(Mesh.PrimitiveType.Triangles);
        foreach (var (u, v) in ((int, int)[])[(-1, -1), (1, -1), (1, 1), (-1, -1), (1, 1), (-1, 1)])
        {
            quad.SetUV(new Vector2(u, v));
            quad.AddVertex(new Vector3(u, v, 0));
        }
        Add(quad.Commit(), new ShaderMaterial { Shader = new Shader { Code = Beacon } }, lamps);

        var pylons = new List<Transform3D>();
        foreach (var (x, y, yaw) in _things.Pylons)
            pylons.Add(new Transform3D(new Basis(Vector3.Up, -(float)yaw), new Vector3((float)x, _height(x, y), (float)y)));
        Add(Pylon(), still, pylons);

        // two arms with two wires each, hanging in four straight pieces
        var wires = new List<Transform3D>();
        foreach (var (i, j) in _things.Spans)
        {
            var (a, b) = (_things.Pylons[i], _things.Pylons[j]);
            foreach (var (h, half) in ((float, float)[])[(32, 6.8f), (40, 5.4f)])
            foreach (var side in (int[])[-1, 1])
            {
                Vector3 End((double X, double Y, double Yaw) p) =>
                    new((float)(p.X - Math.Sin(p.Yaw) * side * half), h - 2.1f + _height(p.X, p.Y), (float)(p.Y + Math.Cos(p.Yaw) * side * half));
                var (from, to) = (End(a), End(b));
                var last = from;
                foreach (var (t, sag) in ((float, float)[])[(0.25f, 4.1f), (0.5f, 5.5f), (0.75f, 4.1f), (1, 0)])
                {
                    var next = from.Lerp(to, t) - new Vector3(0, sag, 0);
                    var along = next - last;
                    if (along.LengthSquared() > 0.01f)
                    {
                        var across = along.Cross(Vector3.Up).Normalized();
                        wires.Add(new Transform3D(new Basis(along, across.Cross(along).Normalized(), across), (last + next) / 2));
                    }
                    last = next;
                }
            }
        }
        var wire = Begin();
        Box(wire, Vector3.Zero, new Vector3(1, 0.07f, 0.07f), 0x34373a);
        Add(wire.Commit(), still, wires);
    }

    /// <summary>Call when the floating origin of the scene moved.</summary>
    public void Update(double originX, double originY) => Position = new Vector3(-(float)originX, 0, -(float)originY);

    private void Add(Mesh mesh, Material material, List<Transform3D> places)
    {
        if (places.Count == 0) return;
        var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = mesh, InstanceCount = places.Count };
        for (var i = 0; i < places.Count; i++) multi.SetInstanceTransform(i, places[i]);
        AddChild(new MultiMeshInstance3D
        {
            Multimesh = multi,
            MaterialOverride = material,
            CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            // the whole province in one box, also below the sails of a turbine near the camera
            CustomAabb = new Aabb(new Vector3(-60000, -100, -60000), new Vector3(120000, 400, 120000)),
        });
    }

    private static SurfaceTool Begin()
    {
        var tool = new SurfaceTool();
        tool.Begin(Mesh.PrimitiveType.Triangles);
        return tool;
    }

    private static void Quad(SurfaceTool tool, Vector3 a, Vector3 b, Vector3 c, Vector3 d, int colour)
    {
        var normal = (c - a).Cross(b - a).Normalized();
        foreach (var p in (Vector3[])[a, b, c, a, c, d])
        {
            tool.SetColor(Color.Color8((byte)(colour >> 16), (byte)(colour >> 8), (byte)colour));
            tool.SetNormal(normal);
            tool.AddVertex(p);
        }
    }

    // a tapered square or round stem from one point to another
    private static void Stem(SurfaceTool tool, Vector3 from, Vector3 to, float r0, float r1, int sides, int colour)
    {
        var axis = (to - from).Normalized();
        var u = axis.Cross(Math.Abs(axis.Y) > 0.9f ? Vector3.Right : Vector3.Up).Normalized();
        var v = axis.Cross(u);
        for (var i = 0; i < sides; i++)
        {
            float a = i * Mathf.Tau / sides, b = (i + 1) * Mathf.Tau / sides;
            var (p, q) = (u * Mathf.Cos(a) + v * Mathf.Sin(a), u * Mathf.Cos(b) + v * Mathf.Sin(b));
            Quad(tool, from + p * r0, from + q * r0, to + q * r1, to + p * r1, colour);
        }
    }

    private static void Box(SurfaceTool tool, Vector3 at, Vector3 size, int colour)
    {
        var h = size / 2;
        Stem(tool, at - new Vector3(0, h.Y, 0), at + new Vector3(0, h.Y, 0), new Vector2(h.X, h.Z).Length(), new Vector2(h.X, h.Z).Length(), 4, colour);
        Quad(tool, at + new Vector3(-h.X, h.Y, -h.Z), at + new Vector3(h.X, h.Y, -h.Z), at + new Vector3(h.X, h.Y, h.Z), at + new Vector3(-h.X, h.Y, h.Z), colour);
    }

    private static ArrayMesh Tower()
    {
        var tool = Begin();
        Stem(tool, Vector3.Zero, new(0, Hub - 1.5f, 0), 2.2f, 1.25f, 10, 0xe8eae8);
        Stem(tool, Vector3.Zero, new(0, 1.2f, 0), 2.3f, 2.25f, 10, 0x9aa09a);
        Box(tool, new(-2.25f, 1.4f, 0), new(0.12f, 2.2f, 1), 0x6a706c);
        // the nacelle
        Stem(tool, new(-3.2f, Hub + 0.4f, 0), new(7, Hub + 0.4f, 0), 1.7f, 1.9f, 8, 0xe8eae8);
        Box(tool, new(6.9f, Hub + 2, 0), new(0.8f, 0.6f, 1.2f), 0x8a8e8a);
        return tool.Commit();
    }

    // hub and three blades in the local YZ plane, turning about X
    private static ArrayMesh Rotor()
    {
        var tool = Begin();
        Stem(tool, new(0, 0, 0), new(-3.2f, 0, 0), 1.6f, 0.05f, 8, 0xeef0ee);
        for (var k = 0; k < 3; k++)
        {
            var turn = new Basis(Vector3.Right, k * Mathf.Tau / 3);
            Quad(tool, turn * new Vector3(0, 1.2f, -1.8f), turn * new Vector3(0, 1.2f, 1.08f), turn * new Vector3(0.05f, 48, 0.17f), turn * new Vector3(0.05f, 48, -0.35f), 0xeef0ee);
        }
        return tool.Commit();
    }

    private static ArrayMesh Pylon()
    {
        var tool = Begin();
        const int steel = 0x8a9096;
        foreach (var (sx, sz) in ((int, int)[])[(-1, -1), (1, -1), (1, 1), (-1, 1)])
        {
            Stem(tool, new(sx * 3.8f, 0, sz * 3.8f), new(sx, 30, sz), 0.14f, 0.1f, 4, steel);
            Stem(tool, new(sx, 30, sz), new(sx * 0.7f, 44, sz * 0.7f), 0.1f, 0.08f, 4, steel);
        }
        static float Half(float y) => y < 30 ? 3.8f - y / 30 * 2.8f : 1;
        for (var y = 4f; y < 30; y += 6.5f)
            foreach (var s in (int[])[-1, 1])
            {
                var (w0, w1) = (Half(y), Half(y + 6.5f));
                Stem(tool, new(-w0, y, s * w0), new(w1, y + 6.5f, s * w1), 0.05f, 0.05f, 3, steel);
                Stem(tool, new(s * w0, y, -w0), new(s * w1, y + 6.5f, w1), 0.05f, 0.05f, 3, steel);
            }
        foreach (var (y, half) in ((float, float)[])[(32, 6.8f), (40, 5.4f)])
        {
            Box(tool, new(0, y, 0), new(1.2f, 0.35f, half * 2 + 0.4f), steel);
            foreach (var s in (int[])[-1, 1]) Box(tool, new(0, y - 1.1f, s * half), new(0.14f, 2, 0.14f), 0xb8c0c4);
        }
        Stem(tool, new(0, 44, 0), new(0, 47, 0), 0.7f, 0.02f, 4, steel);
        return tool.Commit();
    }
}
