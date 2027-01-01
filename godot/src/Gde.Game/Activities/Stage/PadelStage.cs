using Gde.Activities;
using Godot;

namespace Gde.Game.Activities.Stage;

/// <summary>The padel cage: blue floor, net, glass walls with mesh above them, four players with rackets and the ball.</summary>
internal sealed partial class PadelStage : ActivityStage
{
    private static readonly Color Court = new(0.08f, 0.33f, 0.62f), White = new(0.95f, 0.95f, 0.95f), Glass = new(0.7f, 0.85f, 0.95f, 0.16f),
        Steel = new(0.18f, 0.2f, 0.22f), Yellow = new(0.85f, 0.95f, 0.15f), Home = new(1f, 0.55f, 0.1f), Away = new(0.55f, 0.2f, 0.65f),
        Shadow = new(0, 0, 0, 0.35f);

    private Node3D _ball = null!, _shadow = null!, _marker = null!;
    private readonly Node3D[] _rackets = new Node3D[4];
    private Vector3 _eye, _target;

    public override (Vector3 Eye, Vector3 Target)? View => (_eye, _target);

    // exactly on a court of the built world: its middle, and its long axis at -0.366 rad
    private const double CourtTurn = -0.366;

    protected override Field Place(SceneFrame frame) =>
        new(-1794.01, 933.19, -Math.Sin(CourtTurn), Math.Cos(CourtTurn), Math.Cos(CourtTurn), Math.Sin(CourtTurn));

    public override void Build(SceneFrame frame, Func<string, string> text)
    {
        const double w = PadelArena.Width / 2, l = PadelArena.Length / 2;
        Kit.Quads(this, [Field.Offset(-w - 1.5, -l - 1.5, 0.05), Field.Offset(w + 1.5, -l - 1.5, 0.05), Field.Offset(w + 1.5, l + 1.5, 0.05), Field.Offset(-w - 1.5, l + 1.5, 0.05)], Steel);
        Kit.Quads(this, [Field.Offset(-w, -l, 0.07), Field.Offset(w, -l, 0.07), Field.Offset(w, l, 0.07), Field.Offset(-w, l, 0.07)], Court);
        foreach (var v in (ReadOnlySpan<double>)[-PadelArena.ServiceLine, PadelArena.ServiceLine]) Paint(-w, v, w, v);
        Paint(0, -PadelArena.ServiceLine, 0, PadelArena.ServiceLine);
        Kit.Quads(this, [Field.Offset(-w, 0), Field.Offset(w, 0), Field.Offset(w, 0, PadelArena.NetHeight), Field.Offset(-w, 0, PadelArena.NetHeight)], new Color(0.05f, 0.05f, 0.05f, 0.55f));
        Kit.Bar(this, Field.Offset(-w, 0, PadelArena.NetHeight), Field.Offset(w, 0, PadelArena.NetHeight), 0.07f, White);
        foreach (var x in (ReadOnlySpan<double>)[-w, w]) Kit.Bar(this, Field.Offset(x, 0), Field.Offset(x, 0, 1.05), 0.1f, Steel);
        Wall(-w, -l, w, -l);
        Wall(-w, l, w, l);
        Wall(-w, -l, -w, l);
        Wall(w, -l, w, l);
        for (var i = 0; i < 4; i++)
        {
            var racket = _rackets[i] = Model();
            Kit.Box(racket, new Vector3(0.38f, 0.95f, 0.25f), new Vector3(0.28f, 0.34f, 0.04f), Steel);
            Kit.Box(racket, new Vector3(0.38f, 0.74f, 0.25f), new Vector3(0.05f, 0.14f, 0.04f), White);
        }
        _ball = Model();
        Kit.Ball(_ball, Vector3.Zero, 0.16f, Yellow, true);
        _shadow = Model();
        Kit.Post(_shadow, Vector3.Zero, 0.28f, 0.01f, Shadow);
        _marker = Model();
        Kit.Post(_marker, new Vector3(0, 0.09f, 0), 0.9f, 0.01f, new Color(Yellow, 0.5f), true);
    }

    private void Paint(double x0, double y0, double x1, double y1) => Kit.Line(this, Field.Offset(x0, y0, 0.09), Field.Offset(x1, y1, 0.09), 0.07f, White);

    private void Wall(double x0, double y0, double x1, double y1)
    {
        Kit.Quads(this, [Field.Offset(x0, y0), Field.Offset(x1, y1), Field.Offset(x1, y1, PadelArena.GlassHeight), Field.Offset(x0, y0, PadelArena.GlassHeight)], Glass);
        foreach (var height in (ReadOnlySpan<double>)[PadelArena.GlassHeight, PadelArena.WallHeight])
            Kit.Bar(this, Field.Offset(x0, y0, height), Field.Offset(x1, y1, height), 0.06f, Steel);
        var posts = (int)Math.Ceiling(Math.Max(Math.Abs(x1 - x0), Math.Abs(y1 - y0)) / 3.4);
        for (var i = 0; i <= posts; i++)
        {
            var at = Field.Offset(x0 + (x1 - x0) * i / posts, y0 + (y1 - y0) * i / posts);
            Kit.Bar(this, at, at + Vector3.Up * (float)PadelArena.WallHeight, 0.08f, Steel);
        }
    }

    private double _still, _jolt, _strength;

    /// <summary>A very good hit or a smash holds the ball for a few frames and nudges the camera.</summary>
    public void Hit(double quality, bool smash)
    {
        if (!smash && quality <= 0.85) return;
        _still = smash ? 0.06 : 0.04 + 0.02 * (quality - 0.85) / 0.15;
        (_jolt, _strength) = (0.07, smash ? 1 : quality);
    }

    public override void Update(SceneFrame frame, double delta)
    {
        for (var i = 0; i < frame.Actors.Count && i < 4; i++)
        {
            var actor = frame.Actors[i];
            var heading = Field.Heading(actor.Heading);
            var (at, _, speed) = Smooth(i, Field.Offset(actor.X, actor.Y), heading, delta);
            Person(i, at, heading, speed, mine: (actor.Flags & SceneFlags.Mine) != 0);
            Dress(i, actor.Team == 0 ? Home : Away, Steel);
            // a swing turns the racket through
            _rackets[i].Transform = new Transform3D(Turn(heading) * new Basis(Vector3.Up, (actor.Flags & SceneFlags.Action) != 0 ? 1.4f : -0.3f), at);
            if ((actor.Flags & SceneFlags.Mine) == 0) continue;
            _marker.Position = at;
            var side = actor.Y < 0 ? -1 : 1;
            _eye = Field.Offset(actor.X * 0.25, side * 17, 10.5);
            _target = Field.Offset(0, -side * 1.5, 0.4);
        }
        var (ball, _, _) = Smooth(-1, Field.Offset(frame.BallX, frame.BallY, frame.BallZ + 0.08), 0, delta);
        if ((_still -= delta) <= 0) _ball.Position = ball;
        if (_jolt > 0 && !Ui.UiTheme.Calm)
        {
            _jolt -= delta;
            _eye.Y += (float)((0.05 + 0.09 * _strength) * Math.Max(0, _jolt / 0.07));
        }
        _shadow.Position = ball with { Y = 0.1f };
    }
}
