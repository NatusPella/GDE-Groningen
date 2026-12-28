using Gde.Core;
using Gde.Countryside;
using Godot;

namespace Gde.Game.Countryside;

/// <summary>The cattle players bought, standing on their own pastures (herdview3d.js); at most a dozen of a herd are drawn.</summary>
public sealed partial class HerdView(GameSession session, Func<(double X, double Y)> origin, Func<(double X, double Y)> focus) : Node3D
{
    private const double RedrawSeconds = 2, Reach = 400;
    private const int Most = 12;

    private AnimalMeshes _meshes = new(GamePaths.Asset("models", "dieren"));
    private readonly Dictionary<AnimalKind, MultiMesh> _herds = [];
    private readonly Dictionary<AnimalKind, List<Transform3D>> _draw = [];
    private (double X, double Y) _anchor;
    private double _wait;

    public override void _Process(double delta)
    {
        var (ox, oy) = origin();
        Position = new Vector3((float)(_anchor.X - ox), 0, (float)(_anchor.Y - oy));
        if ((_wait -= delta) > 0) return;
        _wait = RedrawSeconds;
        Redraw();
    }

    private void Redraw()
    {
        var (x, y) = _anchor = focus();
        Position = new Vector3((float)(x - origin().X), 0, (float)(y - origin().Y));
        foreach (var list in _draw.Values) list.Clear();
        foreach (var player in session.Simulation.Players)
        {
            foreach (var parcel in session.Economy.Property.ParcelsOf(player.Id))
            {
                if (session.Business.Herds.Find(player.Id, parcel) is not { Count: > 0 } herd) continue;
                if (session.FarmDrive.Spot(parcel) is not { } spot || Math.Abs(spot.X - x) > Reach || Math.Abs(spot.Y - y) > Reach) continue;
                var (kind, size) = herd.Species switch { "schapen" => (AnimalKind.Sheep, 1f), "kippen" => (AnimalKind.Goose, 0.55f), _ => (AnimalKind.Cow, 1f) };
                if (!_draw.TryGetValue(kind, out var list)) _draw[kind] = list = [];
                // the same spots every time, from the name of the parcel: the animals do not jump about between redraws
                var random = new DeterministicRandom(Seed(parcel));
                for (var i = 0; i < Math.Min(Most, herd.Count); i++)
                {
                    var ax = spot.X + (random.NextDouble() - 0.5) * spot.Side * 0.8;
                    var ay = spot.Y + (random.NextDouble() - 0.5) * spot.Side * 0.8;
                    var basis = new Basis(Vector3.Up, (float)(random.NextDouble() * Math.Tau)).Scaled(Vector3.One * size);
                    list.Add(new Transform3D(basis, new Vector3((float)(ax - x), (float)session.World.GroundHeight(ax, ay), (float)(ay - y))));
                }
            }
        }
        foreach (var (kind, list) in _draw)
        {
            if (!_herds.TryGetValue(kind, out var mesh))
            {
                _herds[kind] = mesh = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = _meshes.Still(kind) };
                AddChild(new MultiMeshInstance3D { Multimesh = mesh });
            }
            mesh.InstanceCount = list.Count;
            for (var i = 0; i < list.Count; i++) mesh.SetInstanceTransform(i, list[i]);
        }
    }

    private static ulong Seed(string parcel)
    {
        var h = 1469598103934665603UL;
        foreach (var c in parcel) h = (h ^ c) * 1099511628211UL;
        return h;
    }
}
