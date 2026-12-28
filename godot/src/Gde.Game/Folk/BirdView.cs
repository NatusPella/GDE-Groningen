using Gde.Core;
using Gde.Countryside;
using Gde.Wildlife;
using Godot;

namespace Gde.Game.Folk;

/// <summary>The meadow birds around this player: they stand, and take off when one comes close.</summary>
public sealed partial class BirdView(GameSession session) : Node3D
{
    private const double Radius = 170;

    private readonly List<Bird> _birds = [];
    private readonly List<Parcel> _parcels = [];
    private readonly Dictionary<int, (Node3D Node, double Flown)> _nodes = [];
    private readonly HashSet<int> _seen = [];
    private double _scan, _time, _x, _y;

    private bool Meadow(double x, double y)
    {
        foreach (var parcel in _parcels)
            if (parcel.Use == ParcelUse.Meadow && Inside(parcel.Ring, x, y)) return true;
        return false;
    }

    private static bool Inside(Gde.World.Point[] ring, double x, double y)
    {
        var inside = false;
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
            if (ring[i].Y > y != ring[j].Y > y && x < (ring[j].X - ring[i].X) * (y - ring[i].Y) / (ring[j].Y - ring[i].Y) + ring[i].X) inside = !inside;
        return inside;
    }

    public void Update(WorldPos focus, double originX, double originY, double delta)
    {
        _time += delta;
        var hour = session.Clock.Hour;
        // birds are about in daylight
        Visible = hour is >= 5 and < 22;
        if (!Visible) return;
        if ((_scan -= delta) <= 0 || Math.Abs(focus.X - _x) + Math.Abs(focus.Y - _y) > 35)
        {
            (_scan, _x, _y) = (3, focus.X, focus.Y);
            session.Countryside.ParcelsNear(focus.X, focus.Y, Radius + 20, _parcels);
            MeadowBirds.Around(session.Clock.Day, focus.X, focus.Y, Radius, Meadow, _birds);
            _seen.Clear();
            foreach (var bird in _birds) _seen.Add(bird.Seed);
            foreach (var key in _nodes.Keys.Where(k => !_seen.Contains(k)).ToArray())
            {
                _nodes[key].Node.QueueFree();
                _nodes.Remove(key);
            }
        }
        var terrain = session.World.Terrain!;
        foreach (var bird in _birds)
        {
            if (!_nodes.TryGetValue(bird.Seed, out var held))
            {
                held = (Shape(bird.Kind), 0);
                AddChild(held.Node);
            }
            var close = (bird.X - focus.X) * (bird.X - focus.X) + (bird.Y - focus.Y) * (bird.Y - focus.Y) < MeadowBirds.Flee * MeadowBirds.Flee;
            // up and away, and back once the coast is clear
            var flown = close || held.Flown > 0 && held.Flown < 3 ? held.Flown + delta : Math.Max(0, held.Flown - delta * 2);
            flown = Math.Min(flown, 12);
            _nodes[bird.Seed] = (held.Node, flown);
            var x = bird.X + Math.Cos(bird.Heading) * flown * 5;
            var y = bird.Y + Math.Sin(bird.Heading) * flown * 5;
            var up = Math.Min(9, flown * 3) + (flown > 0 ? Math.Sin(_time * 14 + bird.Seed) * 0.15 : 0);
            // pecking
            var peck = flown <= 0 && Math.Sin(_time * 1.3 + bird.Seed * 2.1) > 0.8 ? -0.5f : 0;
            held.Node.Position = new Vector3((float)(x - originX), (float)(terrain.TerrainHeight(x, y) + up), (float)(y - originY));
            held.Node.Rotation = new Vector3(0, (float)-bird.Heading, peck);
            foreach (var wing in (ReadOnlySpan<int>)[0, 1])
                if (held.Node.GetNodeOrNull<Node3D>("wing" + wing) is { } w) w.Visible = flown > 0;
        }
    }

    private static Node3D Shape(MeadowBird kind)
    {
        var node = new Node3D();
        var (body, size) = kind switch
        {
            MeadowBird.Lapwing => (new Color("26332f"), 1.0), MeadowBird.Godwit => (new Color("b08a5c"), 1.2),
            MeadowBird.Redshank => (new Color("8f7258"), 1.0), MeadowBird.Oystercatcher => (new Color("17191c"), 1.15), _ => (new Color("e9e6dc"), 2.6),
        };
        var legs = kind == MeadowBird.Stork ? 0.85 : 0.14 * size;
        var leg = kind is MeadowBird.Oystercatcher or MeadowBird.Redshank or MeadowBird.Stork ? new Color("d8502a") : new Color("3a2a1a");
        foreach (var z in (ReadOnlySpan<double>)[-0.04, 0.04]) Shapes.Box(node, leg, 0.015 * size, legs, 0.015 * size, 0, legs / 2, z * size);
        Shapes.Box(node, body, 0.34 * size, 0.16 * size, 0.16 * size, 0, legs + 0.08 * size, 0);
        Shapes.Box(node, kind == MeadowBird.Lapwing ? Colors.White : body, 0.2 * size, 0.08 * size, 0.17 * size, 0.02, legs + 0.04 * size, 0);
        Shapes.Box(node, body, 0.11 * size, 0.11 * size, 0.1 * size, 0.2 * size, legs + 0.2 * size, 0);
        Shapes.Box(node, leg, (kind == MeadowBird.Lapwing ? 0.07 : 0.16) * size, 0.02 * size, 0.02 * size, 0.33 * size, legs + 0.19 * size, 0);
        for (var i = 0; i < 2; i++)
            Shapes.Box(node, kind == MeadowBird.Stork ? new Color("17191c") : body, 0.14 * size, 0.015, 0.34 * size, 0, legs + 0.13 * size, (i == 0 ? -1 : 1) * 0.24 * size).Name = "wing" + i;
        return node;
    }
}
