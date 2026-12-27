using Gde.Activities;
using Gde.Game.Characters;
using Godot;

namespace Gde.Game.Activities.Stage;

/// <summary>The skate park in the Stadspark with its quarters, kickers, box and rails, and the skater or bike.</summary>
internal sealed partial class SkateStage : ActivityStage
{
    private static readonly Color Concrete = new(0.58f, 0.58f, 0.6f), Ramp = new(0.72f, 0.7f, 0.66f), Edge = new(0.85f, 0.25f, 0.2f),
        Steel = new(0.75f, 0.76f, 0.8f), Deck = new(0.15f, 0.15f, 0.18f), Wheel = new(0.95f, 0.85f, 0.2f), Bike = new(0.1f, 0.5f, 0.75f),
        Shirt = new(0.9f, 0.45f, 0.1f), Jeans = new(0.2f, 0.25f, 0.4f);

    private Node3D _board = null!;
    private bool _bike, _placed;
    private Vector3 _eye, _target, _behind;

    public override (Vector3 Eye, Vector3 Target)? View => (_eye, _target);

    // the park's frame of game/js/skatepark.js
    protected override Field Place(SceneFrame frame) => Field.Turned(-1116.2, 1724.9, -0.448);

    public override void Build(SceneFrame frame, Func<string, string> text)
    {
        _bike = frame.Kind == SceneKind.SkateBike;
        const double u = SkateRun.HalfLength, v = SkateRun.HalfWidth;
        Flat(-u - 1, -v - 1, u + 1, v + 1, 0.04, Concrete);
        foreach (var f in SkateRun.Features)
        {
            switch (f.Type)
            {
                case "rail":
                    Kit.Bar(this, Field.Offset(f.U0, f.V0, f.H), Field.Offset(f.U1, f.V1, f.H), 0.1f, Steel);
                    foreach (var at in (ReadOnlySpan<double>)[f.U0 + 0.3, (f.U0 + f.U1) / 2, f.U1 - 0.3])
                        Kit.Bar(this, Field.Offset(at, f.V0), Field.Offset(at, f.V0, f.H), 0.08f, Steel);
                    break;
                case "box":
                    Slope(f.U0, f.U1, f.V0, f.V1, 1);
                    foreach (var side in (ReadOnlySpan<double>)[f.V0, f.V1])
                        Kit.Bar(this, Field.Offset(f.U0, side, f.H), Field.Offset(f.U1, side, f.H), 0.08f, Steel);
                    break;
                case "kicker":
                    Slope(Math.Min(f.U0, f.U1), Math.Max(f.U0, f.U1), f.V0, f.V1, 8);
                    break;
                default:
                    var end = f.U1 + Math.Sign(f.U1 - f.U0) * 1.2;
                    Slope(Math.Min(f.U0, end), Math.Max(f.U0, end), f.V0, f.V1, 16);
                    Kit.Bar(this, Field.Offset(f.U1, f.V0, f.H), Field.Offset(f.U1, f.V1, f.H), 0.12f, Edge);
                    break;
            }
        }
        _board = Model();
        if (_bike) BikeModel();
        else
        {
            Kit.Box(_board, new Vector3(0, 0.1f, 0), new Vector3(0.24f, 0.03f, 0.85f), Deck);
            Kit.Box(_board, new Vector3(0, 0.12f, 0), new Vector3(0.1f, 0.012f, 0.6f), Edge);
            foreach (var z in (ReadOnlySpan<float>)[-0.28f, 0.28f])
                foreach (var x in (ReadOnlySpan<float>)[-0.1f, 0.1f])
                    Kit.Ball(_board, new Vector3(x, 0.05f, z), 0.08f, Wheel);
        }
    }

    private void Flat(double u0, double v0, double u1, double v1, double height, Color colour) =>
        Kit.Quads(this, [Field.Offset(u0, v0, height), Field.Offset(u1, v0, height), Field.Offset(u1, v1, height), Field.Offset(u0, v1, height)], colour);

    // the riding surface follows the rules' own height, with closed sides
    private void Slope(double u0, double u1, double v0, double v1, int steps)
    {
        var middle = (v0 + v1) / 2;
        double Height(double u) => SkateRun.Surface(Math.Clamp(u, u0 + 0.001, u1 - 0.001), middle) + 0.05;
        for (var i = 0; i < steps; i++)
        {
            var (a, b) = (u0 + (u1 - u0) * i / steps, u0 + (u1 - u0) * (i + 1) / steps);
            var (ha, hb) = (Height(a), Height(b));
            Kit.Quads(this, [Field.Offset(a, v0, ha), Field.Offset(b, v0, hb), Field.Offset(b, v1, hb), Field.Offset(a, v1, ha)], Ramp);
            foreach (var v in (ReadOnlySpan<double>)[v0, v1])
                Kit.Quads(this, [Field.Offset(a, v), Field.Offset(b, v), Field.Offset(b, v, hb), Field.Offset(a, v, ha)], Concrete);
        }
        foreach (var u in (ReadOnlySpan<double>)[u0, u1])
            Kit.Quads(this, [Field.Offset(u, v0), Field.Offset(u, v1), Field.Offset(u, v1, Height(u)), Field.Offset(u, v0, Height(u))], Concrete);
    }

    private void BikeModel()
    {
        foreach (var z in (ReadOnlySpan<float>)[-0.55f, 0.55f])
            for (var i = 0; i < 14; i++)
            {
                var (a, b) = (i * Mathf.Tau / 14, (i + 1) * Mathf.Tau / 14);
                Kit.Bar(_board, new Vector3(0, 0.33f + 0.3f * Mathf.Sin(a), z + 0.3f * Mathf.Cos(a)),
                    new Vector3(0, 0.33f + 0.3f * Mathf.Sin(b), z + 0.3f * Mathf.Cos(b)), 0.05f, Deck);
            }
        Vector3 back = new(0, 0.33f, -0.55f), front = new(0, 0.33f, 0.55f), crank = new(0, 0.3f, -0.05f), seat = new(0, 0.75f, -0.2f), head = new(0, 0.8f, 0.35f);
        foreach (var (a, b) in (ReadOnlySpan<(Vector3, Vector3)>)[(back, crank), (crank, head), (crank, seat), (seat, back), (seat, head), (head, front)])
            Kit.Bar(_board, a, b, 0.06f, Bike);
        Kit.Bar(_board, head, head + new Vector3(0, 0.22f, 0), 0.05f, Steel);
        Kit.Bar(_board, head + new Vector3(-0.3f, 0.22f, 0), head + new Vector3(0.3f, 0.22f, 0), 0.05f, Steel);
        Kit.Box(_board, seat + new Vector3(0, 0.03f, 0), new Vector3(0.12f, 0.06f, 0.24f), Deck);
    }

    public override void Update(SceneFrame frame, double delta)
    {
        if (frame.Actors.Count == 0) return;
        var actor = frame.Actors[0];
        var (at, heading, speed) = Smooth(0, Field.Offset(actor.X, actor.Y, actor.Z), Field.Heading(actor.Heading), delta);
        var down = (actor.Flags & SceneFlags.Down) != 0;
        if (_bike)
        {
            // a wheelie tips the bike about the wheel it stands on
            var pivot = new Vector3(0, 0.33f, actor.Tilt > 0 ? -0.55f : 0.55f);
            var tip = new Transform3D(Basis.Identity, pivot) * new Transform3D(new Basis(Vector3.Right, -actor.Tilt), Vector3.Zero) * new Transform3D(Basis.Identity, -pivot);
            _board.Transform = new Transform3D(Turn(heading), at) * tip;
            var seat = People?.SeatContact(5) ?? 0;
            Person(0, at + Vector3.Up * (0.8f - seat + Math.Max(0, actor.Tilt) * 0.4f) - Forward(heading) * 0.2f, heading, 0, CharacterAction.Sit);
        }
        else
        {
            var roll = new Basis(Vector3.Back, actor.Tilt);
            _board.Transform = new Transform3D(Turn(heading) * roll, at);
            var side = (actor.Flags & SceneFlags.Action) != 0 ? CharacterAction.Crouch : down ? CharacterAction.Down : CharacterAction.Move;
            // a skater stands side on
            Person(0, down ? at : at + Vector3.Up * 0.13f, heading + (down ? 0 : 1.2), speed > 0.5 ? 0.1 : 0, side);
        }
        Dress(0, Shirt, Jeans);

        var back = Forward(heading) * (speed > 1 ? 1 : 0.6f);
        _behind = _placed ? _behind.Lerp(back, (float)(1 - Math.Exp(-delta * 3))) : back;
        var eye = at - _behind.Normalized() * 6.5f + Vector3.Up * 3.2f;
        _eye = _placed ? _eye.Lerp(eye, (float)(1 - Math.Exp(-delta * 6))) : eye;
        _placed = true;
        _target = at + Vector3.Up * 0.9f;
    }
}
