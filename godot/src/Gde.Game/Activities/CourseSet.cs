using Gde.Activities;
using Gde.Core;
using Gde.Game.Activities.Stage;
using Godot;

namespace Gde.Game.Activities;

/// <summary>
/// The games one aims at, standing in the world: the shuffleboard with its four gates and the lane of midget golf, each
/// with its own camera. Presentation only: it is drawn from the run, which a guest has as a mirror, and the aim is the
/// player's own. Nothing of it is shared.
/// </summary>
internal sealed partial class CourseSet : Node3D
{
    // the shuffleboard: the aim -1..1 runs across half the width; the throw goes north, towards -Z
    private const float Half = 0.42f, Board = 0.8f, GateZ = -2.1f, FrontZ = 0.2f, EndZ = -2.75f, Stone = 0.085f;
    private const double Slide = 0.6;

    private static readonly Color Wood = new("c89356"), Dark = new("6d4526"), Puck = new("3b2a1c"), Felt = new("3f8f4a"),
        Edge = new("e8dfc6"), Block = new("8a5a32"), Sail = new("d5382c"), White = new("f7f5ee"), Hole = new("14110e"), Arrow = new("ffd23a");

    private static readonly Color Wall = new("b9a98c"), Shirt = new("2f6fb0"), Trousers = new("2b3550"), Skin = new("e0b08a");

    private readonly StageKit _kit = new();
    private Node3D _body = null!;
    private readonly MeshInstance3D[] _arms = new MeshInstance3D[2], _hands = new MeshInstance3D[2];
    private readonly Camera3D _camera = new() { Fov = 55, Near = 0.1f, Far = 1200 };
    private Camera3D? _before;
    private Node3D? _set;
    private ActivityRun? _built;
    private int _lane;
    private Node3D _aim = null!;
    private MeshInstance3D _ball = null!;
    private readonly List<MeshInstance3D> _stones = [], _blocks = [];
    private readonly int[] _counted = new int[4];
    private int _taken, _strokes;
    private Vector3 _from, _to;
    private double _moving;

    /// <summary>A set stands and its camera looks at it: the walking figure stays out of the picture.</summary>
    public bool Active => _set is not null;

    /// <summary>Where the set stands, in map metres.</summary>
    public (double X, double Y)? Spot { get; private set; }

    /// <summary>The height of the land at a map point.</summary>
    public Func<double, double, double>? Ground { get; set; }

    public override void _Ready() => AddChild(_camera);

    public void Show(ActivityRun? run, WorldPos? spot, Aim aim, double originX, double originY, double delta)
    {
        if (run is not (SjoelRun or MidgetRun or ClimbRun) || run.Done || spot is not { } at)
        {
            Clear();
            return;
        }
        Spot = (at.X, at.Y);
        if (!ReferenceEquals(run, _built) || run is MidgetRun midget && midget.Lane != _lane) Build(run);
        // the lane lies on the ground itself: a little higher, or paving covers its felt
        var lift = run is MidgetRun ? 0.14 : 0;
        _set!.Position = new Vector3((float)(at.X - originX), (float)((Ground?.Invoke(at.X, at.Y) ?? 0) + lift), (float)(at.Y - originY));
        _moving = Math.Max(0, _moving - delta);
        var (eye, look) = run switch { SjoelRun s => Sjoel(s, aim), MidgetRun m => Midget(m, aim), ClimbRun c => Climb(c), _ => default };
        if (!_camera.Current)
        {
            _before = GetViewport().GetCamera3D();
            _camera.MakeCurrent();
        }
        _camera.LookAtFromPosition(_set.Position + eye, _set.Position + look, Vector3.Up);
    }

    private void Clear()
    {
        _built = null;
        Spot = null;
        if (_set is null) return;
        _set.QueueFree();
        _set = null;
        _stones.Clear();
        _blocks.Clear();
        if (_camera.Current) _before?.MakeCurrent();
    }

    private void Build(ActivityRun run)
    {
        _set?.QueueFree();
        _stones.Clear();
        _blocks.Clear();
        AddChild(_set = new Node3D());
        _built = run;
        _moving = 0;
        if (run is SjoelRun sjoel) BuildSjoel(sjoel);
        else if (run is MidgetRun midget) BuildLane(midget);
        else if (run is ClimbRun climb) BuildWall(climb);
        _set.AddChild(_aim = new Node3D());
        _aim.Visible = run is not ClimbRun;
        _kit.Box(_aim, new Vector3(0, 0, -0.3f), new Vector3(0.02f, 0.006f, 0.45f), Arrow, true);
    }

    private void BuildSjoel(SjoelRun run)
    {
        const float length = FrontZ - EndZ, middle = (FrontZ + EndZ) / 2;
        // a wooden floor, the legs and the board itself
        _kit.Box(_set!, new Vector3(0, 0.02f, middle), new Vector3(1.8f, 0.04f, length + 1.2f), Block);
        foreach (var x in (ReadOnlySpan<float>)[-Half, Half])
            foreach (var z in (ReadOnlySpan<float>)[FrontZ - 0.15f, EndZ + 0.15f])
                _kit.Box(_set!, new Vector3(x, Board / 2, z), new Vector3(0.07f, Board, 0.07f), Dark);
        _kit.Box(_set!, new Vector3(0, Board - 0.025f, middle), new Vector3(Half * 2, 0.05f, length), Wood);
        foreach (var x in (ReadOnlySpan<float>)[-Half - 0.025f, Half + 0.025f])
            _kit.Box(_set!, new Vector3(x, Board + 0.02f, middle), new Vector3(0.05f, 0.09f, length), Dark);
        _kit.Box(_set!, new Vector3(0, Board + 0.02f, EndZ), new Vector3(Half * 2 + 0.1f, 0.09f, 0.05f), Dark);
        // the line one throws from
        _kit.Box(_set!, new Vector3(0, Board + 0.001f, -0.35f), new Vector3(Half * 2, 0.002f, 0.02f), Dark);
        // the bar with its four gates, and behind each its own box
        var half = (float)SjoelRun.Width * Half * 0.8f;
        var left = -Half;
        for (var i = 0; i < SjoelRun.Gates.Length; i++)
        {
            var x = (float)SjoelRun.Gates[i].At * Half;
            _kit.Box(_set!, new Vector3((left + x - half) / 2, Board + 0.04f, GateZ), new Vector3(x - half - left, 0.08f, 0.06f), Dark);
            _kit.Box(_set!, new Vector3(x, Board + 0.09f, GateZ), new Vector3(half * 2 + 0.02f, 0.02f, 0.06f), Dark);
            left = x + half;
            var number = _kit.Text(_set!, new Vector3(x, Board + 0.16f, GateZ), SjoelRun.Gates[i].Value.ToString(), 0.11f, White, false);
            number.RotationDegrees = new Vector3(-30, 0, 0);
            if (i < SjoelRun.Gates.Length - 1)
                _kit.Box(_set!, new Vector3((x + (float)SjoelRun.Gates[i + 1].At * Half) / 2, Board + 0.025f, (GateZ + EndZ) / 2), new Vector3(0.012f, 0.05f, GateZ - EndZ), Dark);
        }
        _kit.Box(_set!, new Vector3((left + Half) / 2, Board + 0.04f, GateZ), new Vector3(Half - left, 0.08f, 0.06f), Dark);
        _ball = Disc(Vector3.Zero);
        for (var i = 0; i < _counted.Length; i++)
            for (_counted[i] = 0; _counted[i] < run.In(i); _counted[i]++) InGate(i, _counted[i]);
        _taken = run.Taken;
    }

    private MeshInstance3D Disc(Vector3 at) => _kit.Post(_set!, at, Stone, 0.025f, Puck);

    // stones that went through a gate lie in rows in their box
    private void InGate(int gate, int nth) => _stones.Add(Disc(new Vector3(
        (float)SjoelRun.Gates[gate].At * Half + (nth % 2 == 0 ? -0.022f : 0.022f),
        Board + 0.013f + nth / 8 * 0.027f, EndZ + 0.08f + nth % 8 * 0.06f)));

    private (Vector3 Eye, Vector3 Look) Sjoel(SjoelRun run, Aim aim)
    {
        var start = new Vector3((float)aim.Across * Half * 0.92f, Board + 0.013f, -0.1f);
        if (run.Taken > _taken)
        {
            _taken = run.Taken;
            // where the thrown stone ends: in the box of its gate, or short of the bar
            var gate = -1;
            for (var i = 0; i < _counted.Length; i++)
                if (run.In(i) > _counted[i]) gate = i;
            _from = start;
            _to = gate >= 0 ? new Vector3((float)SjoelRun.Gates[gate].At * Half, _from.Y, GateZ - 0.2f) : new Vector3(start.X, start.Y, -1.5f);
            _moving = Slide;
            if (gate >= 0) InGate(gate, _counted[gate]++);
        }
        var share = (float)(1 - _moving / Slide);
        var sliding = _moving > 0;
        if (_stones.Count > 0) _stones[^1].Visible = !sliding;
        _ball.Position = sliding ? _from.Lerp(_to, share * (2 - share)) : start;
        _ball.Visible = sliding || run.Taken < SjoelRun.Stones;
        _aim.Position = start + new Vector3(0, 0, -0.05f);
        _aim.Visible = !sliding;
        return (new Vector3(0, 2.05f, 0.85f), new Vector3(0, Board, -1.45f));
    }

    // the climbing tower: a wall of 12 m with its holds, the big ones in another colour, and the climber on it
    private const float WallZ = -0.3f;

    private void BuildWall(ClimbRun run)
    {
        const float high = 12.6f, wide = 4.2f;
        _kit.Box(_set!, new Vector3(0, high / 2, WallZ - 0.25f), new Vector3(wide, high, 0.5f), Wall);
        foreach (var x in (ReadOnlySpan<float>)[-wide / 2 - 0.15f, wide / 2 + 0.15f])
            _kit.Box(_set!, new Vector3(x, high / 2 + 0.2f, WallZ - 0.25f), new Vector3(0.3f, high + 0.4f, 0.6f), Dark);
        _kit.Box(_set!, new Vector3(0, high + 0.2f, WallZ - 0.25f), new Vector3(wide + 0.9f, 0.3f, 1f), Sail);
        for (var h = 3; h < 12; h += 3)
            _kit.Box(_set!, new Vector3(0, h, WallZ + 0.01f), new Vector3(wide, 0.05f, 0.02f), Edge);
        // the mat to fall on
        _kit.Box(_set!, new Vector3(0, 0.12f, WallZ + 0.9f), new Vector3(wide, 0.24f, 1.8f), Felt);
        for (var i = 0; i < run.Holds.Count; i++)
        {
            var hold = run.Holds[i];
            var at = new Vector3((float)hold.X, (float)hold.H, WallZ + 0.06f);
            _kit.Box(_set!, at, hold.Big ? new Vector3(0.28f, 0.14f, 0.14f) : new Vector3(0.13f, 0.09f, 0.1f),
                hold.Big ? Arrow : i % 2 == 0 ? Sail : White);
        }
        _body = new Node3D();
        _set!.AddChild(_body);
        _kit.Box(_body, new Vector3(0, 0.98f, 0), new Vector3(0.42f, 0.58f, 0.24f), Shirt);
        _kit.Ball(_body, new Vector3(0, 1.45f, 0), 0.27f, Skin);
        _kit.Ball(_body, new Vector3(0, 1.54f, 0), 0.29f, Arrow);
        for (var k = 0; k < 2; k++)
        {
            var side = k == 0 ? -1 : 1;
            _arms[k] = _kit.Post(_body, Vector3.Zero, 0.1f, 1, Shirt);
            _hands[k] = _kit.Ball(_body, Vector3.Zero, 0.12f, Skin);
            Limb(_kit.Post(_body, Vector3.Zero, 0.14f, 1, Trousers), new Vector3(side * 0.12f, 0.72f, 0), new Vector3(side * 0.34f, 0.4f, -0.08f), 0.14f);
            Limb(_kit.Post(_body, Vector3.Zero, 0.12f, 1, Trousers), new Vector3(side * 0.34f, 0.4f, -0.08f), new Vector3(side * 0.28f, 0.02f, -0.12f), 0.12f);
        }
    }

    private static void Limb(MeshInstance3D bar, Vector3 from, Vector3 to, float thick)
    {
        var along = to - from;
        var y = along.Normalized();
        var x = y.Cross(Mathf.Abs(y.Y) > 0.99f ? Vector3.Right : Vector3.Forward).Normalized();
        bar.Transform = new Transform3D(new Basis(x * thick, y * along.Length(), x.Cross(y) * thick), (from + to) / 2);
    }

    private (Vector3 Eye, Vector3 Look) Climb(ClimbRun run)
    {
        var height = (float)run.Body + 0.24f;
        _body.Position = new Vector3(0, height, WallZ + 0.3f);
        for (var k = 0; k < 2; k++)
        {
            var side = k == 0 ? -1 : 1;
            var shoulder = new Vector3(side * 0.22f, 1.2f, 0);
            // the hand on its hold, or hanging by the side
            var hand = run.HandHold(k) is { } hold
                ? new Vector3((float)hold.X, (float)hold.H - height, -0.18f)
                : new Vector3(side * 0.38f, 0.72f, 0);
            Limb(_arms[k], shoulder, hand, 0.1f);
            _hands[k].Position = hand;
        }
        return (new Vector3(0.6f, height + 1.6f, 4.6f), new Vector3(0, height + 1.3f, WallZ));
    }

    // a point on the lane: x across, y along (north)
    private static Vector3 At(double x, double y, float height) => new((float)x, height, (float)-y);

    private void BuildLane(MidgetRun run)
    {
        _lane = run.Lane;
        var lane = run.Current;
        var width = (float)lane.Width;
        var length = (float)lane.Length + 0.6f;
        const float back = 0.4f;
        _kit.Box(_set!, At(0, (length - back) / 2, 0.03f), new Vector3(width, 0.06f, length + back), Felt);
        foreach (var x in (ReadOnlySpan<float>)[-width / 2 - 0.06f, width / 2 + 0.06f])
            _kit.Box(_set!, At(x, (length - back) / 2, 0.08f), new Vector3(0.12f, 0.16f, length + back), Edge);
        foreach (var y in (ReadOnlySpan<float>)[-back - 0.06f, length + 0.06f])
            _kit.Box(_set!, At(0, y, 0.08f), new Vector3(width + 0.24f, 0.16f, 0.12f), Edge);
        // the tee, the cup and its flag
        _kit.Box(_set!, At(0, 0, 0.063f), new Vector3(0.4f, 0.004f, 0.3f), Dark);
        _kit.Post(_set!, At(lane.CupX, lane.Length, 0.063f), 0.24f, 0.006f, Hole);
        _kit.Post(_set!, At(lane.CupX, lane.Length, 0.6f), 0.03f, 1.1f, White);
        _kit.Box(_set!, At(lane.CupX + 0.14, lane.Length, 1.02f), new Vector3(0.26f, 0.18f, 0.02f), Sail);
        foreach (var obstacle in lane.Obstacles)
        {
            var size = new Vector3((float)obstacle.W, obstacle.Mill ? 0.2f : 0.22f, (float)obstacle.D);
            var block = _kit.Box(_set!, At(obstacle.XAt(run.Clock), obstacle.Y, 0.06f + size.Y / 2), size, obstacle.Mill ? Sail : Block);
            _blocks.Add(block);
            if (!obstacle.Mill) continue;
            // the mill that drives the slider
            var side = width / 2 + 0.45f;
            _kit.Post(_set!, At(side, obstacle.Y, 0.45f), 0.3f, 0.9f, Edge);
            _kit.Box(_set!, At(side, obstacle.Y, 0.95f), new Vector3(0.42f, 0.16f, 0.42f), Sail);
            foreach (var turn in (ReadOnlySpan<float>)[45, -45])
                _kit.Box(_set!, At(side, obstacle.Y - 0.24, 0.85f), new Vector3(0.9f, 0.09f, 0.03f), White).RotationDegrees = new Vector3(0, 0, turn);
        }
        _ball = _kit.Ball(_set!, At(run.Lie.X, run.Lie.Y, 0.13f), 0.14f, White);
        _strokes = run.Strokes;
        _to = _ball.Position;
    }

    private (Vector3 Eye, Vector3 Look) Midget(MidgetRun run, Aim aim)
    {
        var lane = run.Current;
        for (var i = 0; i < _blocks.Count; i++)
            _blocks[i].Position = At(lane.Obstacles[i].XAt(run.Clock), lane.Obstacles[i].Y, _blocks[i].Position.Y);
        var lie = At(run.Lie.X, run.Lie.Y, 0.13f);
        if (run.Strokes != _strokes)
        {
            (_strokes, _from, _to, _moving) = (run.Strokes, _to, lie, Slide);
        }
        var share = (float)(1 - _moving / Slide);
        _ball.Position = _moving > 0 ? _from.Lerp(_to, share * (2 - share)) : lie;
        _aim.Position = lie;
        _aim.Rotation = new Vector3(0, (float)-aim.Yaw, 0);
        _aim.Visible = _moving <= 0;
        var ball = _ball.Position;
        return (new Vector3(ball.X * 0.5f, 2.6f, ball.Z + 2.6f), new Vector3(ball.X * 0.5f, 0, ball.Z - 2.6f));
    }
}
