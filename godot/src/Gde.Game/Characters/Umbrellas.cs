using Gde.Pedestrians;
using Godot;

namespace Gde.Game.Characters;

/// <summary>Plain low-poly umbrellas, no brands: one multimesh for the canopies and one for the sticks.</summary>
public sealed class Umbrellas
{
    private const int Capacity = 128, Panels = 8;
    private const float Radius = 0.55f, Rise = 0.2f;
    private static readonly uint[] Colours = [0x2b2f36, 0x23395d, 0xb8342c, 0xe0a81e, 0x2f6b4a, 0xe8e2d0, 0x6d3f78, 0x1b1b1d, 0x3f7fa6];

    private readonly MultiMesh _canopies, _sticks;
    private int _count;

    public Umbrellas(Node3D parent)
    {
        _canopies = Add(parent, Canopy(), 0.7f, true);
        _sticks = Add(parent, new CylinderMesh { TopRadius = 0.011f, BottomRadius = 0.011f, Height = 1, RadialSegments = 5, Rings = 0 }, 0.4f, false);
    }

    private static MultiMesh Add(Node3D parent, Mesh mesh, float roughness, bool coloured)
    {
        var material = new StandardMaterial3D
        {
            Roughness = roughness, CullMode = BaseMaterial3D.CullModeEnum.Disabled, VertexColorUseAsAlbedo = coloured, VertexColorIsSrgb = true,
            AlbedoColor = coloured ? Colors.White : new Color(0.16f, 0.16f, 0.17f),
        };
        var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = coloured, Mesh = mesh, InstanceCount = Capacity, VisibleInstanceCount = 0 };
        parent.AddChild(new MultiMeshInstance3D { Multimesh = multi, MaterialOverride = material, CustomAabb = new Aabb(new Vector3(-5000, -20, -5000), new Vector3(10000, 200, 10000)) });
        return multi;
    }

    // flat panels from a tip to the rim, the rim scalloped between the ribs
    private static ArrayMesh Canopy()
    {
        var surface = new SurfaceTool();
        surface.Begin(Mesh.PrimitiveType.Triangles);
        var tip = new Vector3(0, Rise, 0);
        Vector3 Rim(float turn, float reach, float drop) => new(MathF.Cos(turn) * reach, drop, MathF.Sin(turn) * reach);
        for (var i = 0; i < Panels; i++)
        {
            float from = i * Mathf.Tau / Panels, to = (i + 1) * Mathf.Tau / Panels;
            Vector3 a = Rim(from, Radius, 0), b = Rim(to, Radius, 0), middle = Rim((from + to) / 2, Radius * 0.93f, 0.025f);
            var shade = i % 2 == 0 ? Colors.White : new Color(0.86f, 0.86f, 0.86f);
            foreach (var (one, two) in (ReadOnlySpan<(Vector3, Vector3)>)[(a, middle), (middle, b)])
            {
                var normal = (two - tip).Cross(one - tip).Normalized();
                foreach (var point in (ReadOnlySpan<Vector3>)[tip, one, two])
                {
                    surface.SetNormal(normal);
                    surface.SetColor(shade);
                    surface.AddVertex(point);
                }
            }
        }
        return surface.Commit();
    }

    public void Begin() => _count = 0;

    /// <param name="hand">Where it is held and <paramref name="top"/> where the canopy sits, in the space of the renderer.</param>
    public void Add(Vector3 hand, Vector3 top, float scale, int seed)
    {
        if (_count == Capacity) return;
        var along = top - hand;
        var length = along.Length();
        if (length < 0.05f) return;
        var up = along / length;
        var side = up.Cross(Vector3.Back).Normalized();
        var basis = new Basis(side, up, side.Cross(up));
        // the canopy stays nearly level, whatever the stick does
        var level = up.Lerp(Vector3.Up, 0.7f).Normalized();
        var flat = level.Cross(Vector3.Back).Normalized();
        _canopies.SetInstanceTransform(_count, new Transform3D(new Basis(flat, level, flat.Cross(level)).Scaled(Vector3.One * scale), top));
        var colour = Colours[(int)(WeatherDress.Share(seed, 7) * Colours.Length)];
        _canopies.SetInstanceColor(_count, new Color((colour << 8) | 0xff));
        _sticks.SetInstanceTransform(_count++, new Transform3D(new Basis(basis.X, basis.Y * (length + Rise), basis.Z), hand + up * (length + Rise) / 2));
    }

    public void End() => _canopies.VisibleInstanceCount = _sticks.VisibleInstanceCount = _count;
}
