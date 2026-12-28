using Gde.Core;
using Gde.Transit;
using Godot;

namespace Gde.Game.Transit;

/// <summary>
/// The block signals ahead of the trains nearby (game/js/seinpalen3d.js): red when another train is in the block behind
/// the signal, yellow when one is in the block after that, else green. From the shared trains, so a guest sees the same.
/// </summary>
internal sealed class SignalMeshes(Node3D root, TrainSystem trains, Func<double, double, double> ground)
{
    private const int Posts = 12;
    private const double Reach = 700, Beside = 3.2, Height = 4.2;

    private static readonly Color Red = new("ff2a1a"), Yellow = new("ffb020"), Green = new("2aff58");
    private readonly List<(Node3D Node, StandardMaterial3D Lamp)> _pool = [];

    private static int Ahead(in TrainView train, double from, ReadOnlySpan<TrainView> all)
    {
        var path = train.Leg.Path;
        var next = TrainSystem.NextSignal(train.Leg.Calls, path.Length, from);
        var after = TrainSystem.NextSignal(train.Leg.Calls, path.Length, next);
        bool Taken(double a, double b, TrainId self, ReadOnlySpan<TrainView> others)
        {
            for (var along = a; along <= b + 10; along += 10)
            {
                var (at, _) = path.At(Math.Min(along, path.Length));
                foreach (var other in others)
                    if (other.Id != self && other.Position.DistanceTo(at) <= TrainSystem.BlockMargin) return true;
            }
            return false;
        }
        return Taken(from, next, train.Id, all) ? 0 : Taken(next, after, train.Id, all) ? 1 : 2;
    }

    public void Draw(double x, double y, double originX, double originY)
    {
        var used = 0;
        var all = trains.Trains;
        var here = new WorldPos(x, y);
        foreach (var train in all)
        {
            if (used == Posts || train.Position.DistanceTo(here) > Reach) continue;
            var signal = TrainSystem.NextSignal(train.Leg.Calls, train.Leg.Path.Length, train.Along);
            if (signal >= train.Leg.Path.Length) continue;
            var (at, heading) = train.Leg.Path.At(signal);
            if (used == _pool.Count) _pool.Add(Post());
            var (node, lamp) = _pool[used++];
            node.Visible = true;
            double px = at.X - Math.Sin(heading) * Beside, py = at.Y + Math.Cos(heading) * Beside;
            node.Position = new Vector3((float)(px - originX), (float)ground(px, py), (float)(py - originY));
            var aspect = Ahead(train, signal, all);
            lamp.AlbedoColor = aspect == 0 ? Red : aspect == 1 ? Yellow : Green;
        }
        for (var i = used; i < _pool.Count; i++) _pool[i].Node.Visible = false;
    }

    private (Node3D, StandardMaterial3D) Post()
    {
        var node = new Node3D();
        var dark = new StandardMaterial3D { AlbedoColor = new Color("2c3036") };
        var lamp = new StandardMaterial3D { ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
        node.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(0.18f, (float)Height, 0.18f) }, Position = new Vector3(0, (float)Height / 2, 0), MaterialOverride = dark });
        node.AddChild(new MeshInstance3D { Mesh = new SphereMesh { Radius = 0.28f, Height = 0.56f }, Position = new Vector3(0, (float)Height, 0), MaterialOverride = lamp });
        root.AddChild(node);
        return (node, lamp);
    }
}
