using Gde.Core;
using Gde.Game.Countryside;
using Gde.Traffic;
using Godot;

namespace Gde.Game.Police;

/// <summary>The barriers of the closed roads (roadclosures3d.js): a red and white boom on two posts, as wide as the carriageway.</summary>
public partial class ClosureView : Node3D
{
    private const float BoomHeight = 1.0f;
    private const int Segments = 6, EveryFrames = 30;
    private const double ShowWithin = 300;

    private readonly List<(MeshInstance3D Mesh, ClosureBar Bar)> _bars = [];
    private int _frame;

    public ClosureView(RoadClosures closures)
    {
        var material = new StandardMaterial3D { VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, Roughness = 0.8f };
        var meshes = new Dictionary<double, Mesh>();
        foreach (var closure in closures.All)
            foreach (var bar in closure.Bars)
            {
                if (!meshes.TryGetValue(bar.Width, out var mesh)) meshes[bar.Width] = mesh = Build((float)bar.Width, material);
                var instance = new MeshInstance3D { Mesh = mesh, Visible = false };
                AddChild(instance);
                _bars.Add((instance, bar));
            }
    }

    private static Mesh Build(float width, Material material)
    {
        var shapes = new AnimalMeshes.Shapes();
        var segment = width / Segments;
        for (var i = 0; i < Segments; i++)
            shapes.Box(0, BoomHeight, -width / 2 + segment * (i + 0.5f), 0.08f, 0.14f, segment, i % 2 == 0 ? 0xc8322b : 0xf1efe8);
        for (var side = -1; side <= 1; side += 2)
            shapes.Box(0, (BoomHeight + 0.25f) / 2, side * (width / 2 + 0.1f), 0.16f, BoomHeight + 0.25f, 0.16f, 0x4a4d52);
        return shapes.Build(material);
    }

    /// <summary>Every frame; which bars are near is looked at twice a second.</summary>
    public void Update(WorldPos focus, double originX, double originY, Func<double, double, double> height)
    {
        var look = _frame++ % EveryFrames == 0;
        Position = new Vector3((float)-originX, 0, (float)-originY);
        if (!look) return;
        foreach (var (mesh, bar) in _bars)
        {
            var near = Math.Abs(bar.X - focus.X) < ShowWithin && Math.Abs(bar.Y - focus.Y) < ShowWithin;
            if (near && !mesh.Visible)
                mesh.Transform = new Transform3D(new Basis(Vector3.Up, (float)-bar.Angle), new Vector3((float)bar.X, (float)height(bar.X, bar.Y), (float)bar.Y));
            mesh.Visible = near;
        }
    }
}
