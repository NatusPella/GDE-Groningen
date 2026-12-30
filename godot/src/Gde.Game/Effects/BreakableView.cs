using Gde.Breakables;
using Godot;

namespace Gde.Game.Effects;

/// <summary>
/// Shows what the simulation says lies flat: the standing piece leaves the picture and a copy tumbles away
/// (game/js/breakables.js). The copies are only picture, each screen its own.
/// </summary>
public sealed partial class BreakableView(GameSession session, TileStreamer streamer, Func<(double X, double Y)> origin) : Node3D
{
    private const int Most = 24;
    private const float Life = 26, Fade = 1.2f, Gravity = 9.81f;

    private sealed class Body
    {
        public required long Key;
        public required MultiMeshInstance3D Node;
        public required PropClass Class;
        public double X, Y;
        public float Height, Ground, Age, Theta, Omega;
        public Vector3 Velocity, Spin, Axis;
        public Basis Basis;
    }

    private readonly List<Body> _bodies = [];
    private readonly List<long> _back = [];
    private int _seen = -1;

    // things that are not part of the tiles: camera posts and the stalls of events, each a node of its own
    private readonly Dictionary<long, (Func<bool> Alive, Action<bool> Down, TileStreamer.Fallen As)> _standing = [];
    private readonly HashSet<long> _hidden = [];

    /// <summary>Registers a node that can be knocked over; As says where it stands in the world.</summary>
    public void Stand(long key, MeshInstance3D node, TileStreamer.Fallen As) =>
        Stand(key, () => IsInstanceValid(node), down => node.Visible = !down, As);

    /// <summary>The same for a thing of several parts: whether it still exists, and how to take it out of the picture.</summary>
    public void Stand(long key, Func<bool> alive, Action<bool> down, TileStreamer.Fallen As)
    {
        _standing[key] = (alive, down, As);
        var broken = session.Breakables.Broken.ContainsKey(key);
        if (broken) _hidden.Add(key);
        else _hidden.Remove(key);
        down(broken);
    }

    private TileStreamer.Fallen? Knock(long key, bool down)
    {
        var fallen = streamer.Knock(key, down);
        if (!_standing.TryGetValue(key, out var own)) return fallen;
        if (!own.Alive())
        {
            _standing.Remove(key);
            _hidden.Remove(key);
            return fallen;
        }
        var stood = !_hidden.Contains(key);
        own.Down(down);
        if (down) _hidden.Add(key);
        else _hidden.Remove(key);
        return down && stood ? own.As : fallen;
    }

    public override void _Process(double delta)
    {
        var breakables = session.Breakables;
        if (breakables.Version != _seen)
        {
            _seen = breakables.Version;
            _back.Clear();
            foreach (var key in streamer.Down)
                if (!breakables.Broken.ContainsKey(key)) _back.Add(key);
            foreach (var key in _back)
            {
                Knock(key, false);
                Remove(key);
            }
            foreach (var (key, broken) in breakables.Broken)
                // a taken one is simply gone, nothing flies
                if (Knock(key, true) is { } fallen && broken.Speed >= 0) Throw(fallen, broken);
            _back.Clear();
            foreach (var key in streamer.Dark)
                if (!breakables.Dark.ContainsKey(key)) _back.Add(key);
            foreach (var key in _back) streamer.Darken(key, false);
            foreach (var key in breakables.Dark.Keys) streamer.Darken(key, true);
        }
        var (ox, oy) = origin();
        for (var i = _bodies.Count - 1; i >= 0; i--)
        {
            var b = _bodies[i];
            Step(b, (float)delta);
            var size = Math.Min(1, 1 - (b.Age - Life) / Fade);
            if (size <= 0)
            {
                b.Node.QueueFree();
                _bodies.RemoveAt(i);
                continue;
            }
            b.Node.Position = new Vector3((float)(b.X - ox), b.Height, (float)(b.Y - oy));
            b.Node.Basis = b.Basis * Basis.FromScale(Vector3.One * size);
        }
    }

    private void Remove(long key)
    {
        for (var i = _bodies.Count - 1; i >= 0; i--)
        {
            if (_bodies[i].Key != key) continue;
            _bodies[i].Node.QueueFree();
            _bodies.RemoveAt(i);
        }
    }

    private void Throw(TileStreamer.Fallen fallen, in BrokenProp broken)
    {
        if ((fallen.Class ?? (Gde.World.TreeSpecies.Of(fallen.Kind) is null ? PropTable.Of(fallen.Kind) : PropTable.FallingTree)) is not { } what) return;
        if (_bodies.Count == Most)
        {
            _bodies[0].Node.QueueFree();
            _bodies.RemoveAt(0);
        }
        var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, UseColors = Instancing.Colours, Mesh = fallen.Mesh ?? streamer.Furniture(fallen.Kind), InstanceCount = 1 };
        multi.SetInstanceTransform(0, Transform3D.Identity);
        Instancing.Whiten(multi);
        multi.SetInstanceCustomData(0, TileStreamer.IsLamp(fallen.Kind) ? TileStreamer.DeadLamp : fallen.Tint);
        var node = new MultiMeshInstance3D { Multimesh = multi };
        AddChild(node);
        var direction = new Vector3((float)broken.Nx, 0, (float)broken.Ny);
        var speed = (float)Math.Min(26, broken.Speed);
        var lift = what.Topple || what.Slide ? 0 : Math.Min(6.5f, 1 + speed * 0.2f) * Math.Clamp(1.25f - (float)what.Mass / 250, 0.5f, 1);
        // falls over about the axis across the direction it was hit
        var axis = direction.LengthSquared() > 1e-4f ? Vector3.Up.Cross(direction).Normalized() : Vector3.Right;
        _bodies.Add(new Body
        {
            Key = broken.Key, Node = node, Class = what, X = fallen.X, Y = fallen.Y, Height = fallen.Height, Ground = fallen.Height, Basis = fallen.Basis,
            Velocity = direction * speed * (what.Topple ? 0.15f : what.Slide ? 0.5f : 0.8f) + Vector3.Up * lift, Axis = axis,
            Omega = Math.Clamp(speed * 1.1f / (float)what.Height, 0.6f, 4.5f),
            Spin = what.Topple || what.Slide ? Vector3.Zero : axis * Math.Clamp(speed * 0.8f, 1, 12),
        });
        GD.Print($"breakables: {fallen.Kind} down");
    }

    private static void Step(Body b, float dt)
    {
        b.Age += dt;
        if (b.Class.Topple)
        {
            if (b.Theta < 1.52f)
            {
                b.Omega += 1.5f * Gravity / (float)Math.Max(1, b.Class.Height) * Mathf.Sin(Math.Max(0.05f, b.Theta)) * dt;
                var turn = Math.Min(b.Omega * dt, 1.52f - b.Theta);
                b.Theta += turn;
                b.Basis = new Basis(b.Axis, turn) * b.Basis;
            }
        }
        else if (b.Spin.LengthSquared() > 0.01f)
            b.Basis = new Basis(b.Spin.Normalized(), b.Spin.Length() * dt) * b.Basis;
        if (!b.Class.Slide && !b.Class.Topple) b.Velocity.Y -= Gravity * dt;
        b.X += b.Velocity.X * dt;
        b.Y += b.Velocity.Z * dt;
        b.Height += b.Velocity.Y * dt;
        if (b.Height > b.Ground) return;
        b.Height = b.Ground;
        b.Velocity.Y = b.Velocity.Y < -1.5f ? -b.Velocity.Y * 0.28f : 0;
        var friction = Mathf.Exp(-3.5f * dt);
        b.Velocity.X *= friction;
        b.Velocity.Z *= friction;
        b.Spin *= Mathf.Exp(-4 * dt);
    }
}
