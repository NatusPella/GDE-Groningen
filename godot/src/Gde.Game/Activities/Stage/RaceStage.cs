using Gde.Activities;
using Gde.Game.Characters;
using Godot;

namespace Gde.Game.Activities.Stage;

/// <summary>A race in the world: the gates of the route, the track of the kart circuit and the other drivers.</summary>
internal sealed partial class RaceStage : ActivityStage
{
    private static readonly Color Asphalt = new(0.22f, 0.22f, 0.24f), Red = new(0.85f, 0.18f, 0.15f), White = new(0.95f, 0.95f, 0.93f),
        Pole = new(0.6f, 0.62f, 0.66f), Banner = new(0.15f, 0.3f, 0.65f), Next = new(1f, 0.78f, 0.1f), Tyre = new(0.06f, 0.06f, 0.07f),
        Glass = new(0.35f, 0.5f, 0.65f);
    private static readonly Color[] Paints = [new(0.12f, 0.37f, 0.75f), new(0.88f, 0.7f, 0f), new(0.12f, 0.48f, 0.24f)];

    private readonly List<MeshInstance3D> _banners = [];
    private readonly List<Node3D> _cars = [];
    private Func<double, double, double>? _ground;
    private readonly List<DressingPiece> _crowd = [];
    private static readonly Color[] Shirts =
        [new(0.78f, 0.33f, 0.18f), new(0.18f, 0.44f, 0.69f), new(0.88f, 0.73f, 0.23f), new(0.25f, 0.54f, 0.32f), new(0.54f, 0.29f, 0.54f), new(0.85f, 0.82f, 0.76f)];
    private bool _karts;

    public override bool HidesPlayer => false;

    /// <summary>The height of the land, for a route that climbs.</summary>
    public Func<double, double, double>? Ground { set => _ground = value; }

    /// <summary>Whether something may stand on a map point: not in a building or in water.</summary>
    public Func<double, double, bool>? FreeSpot { get; set; }

    private Vector3 At(double x, double y, double above = 0) =>
        new((float)(x - Field.X), (float)((_ground?.Invoke(x, y) ?? Floor) - Floor + above), (float)(y - Field.Y));

    protected override Field Place(SceneFrame frame) => Field.South(frame.Marks[0].X, frame.Marks[0].Y);

    public override void Build(SceneFrame frame, Func<string, string> text)
    {
        var marks = frame.Marks;
        _karts = frame.Activity.StartsWith("kart", StringComparison.Ordinal);
        var width = _karts ? 6f : 14f;
        if (_karts)
            for (var i = 0; i < marks.Count; i++)
            {
                var (a, b) = (At(marks[i].X, marks[i].Y, 0.06), At(marks[(i + 1) % marks.Count].X, marks[(i + 1) % marks.Count].Y, 0.06));
                var side = (b - a).Cross(Vector3.Up).Normalized() * width / 2;
                Kit.Quads(this, [a - side, b - side, b + side, a + side], Asphalt);
                Kit.Post(this, a, width, 0.01f, Asphalt);
                var stripes = Math.Max(1, (int)(a.DistanceTo(b) / 2));
                for (var k = 0; k < stripes; k++)
                    foreach (var edge in (ReadOnlySpan<int>)[-1, 1])
                        Kit.Line(this, a.Lerp(b, (float)k / stripes) + side * edge + Vector3.Up * 0.02f,
                            a.Lerp(b, (k + 1f) / stripes) + side * edge + Vector3.Up * 0.02f, 0.35f, k % 2 == 0 ? Red : White);
            }
        for (var i = 0; i < marks.Count; i++)
        {
            var (before, after) = (marks[(i + marks.Count - 1) % marks.Count], marks[(i + 1) % marks.Count]);
            var across = new Vector3(after.X - before.X, 0, after.Y - before.Y).Cross(Vector3.Up);
            if (across.LengthSquared() < 0.01f) across = Vector3.Right;
            across = across.Normalized() * width / 2;
            var middle = At(marks[i].X, marks[i].Y);
            foreach (var side in (ReadOnlySpan<int>)[-1, 1])
                Kit.Bar(this, middle + across * side, middle + across * side + Vector3.Up * 4.4f, 0.28f, Pole);
            _banners.Add(Kit.Bar(this, middle - across + Vector3.Up * 4.4f, middle + across + Vector3.Up * 4.4f, 0.55f, Banner));
            Kit.Text(this, middle + Vector3.Up * 5.4f, i == 0 ? text("activitiesui.stage.start") : (i + 1).ToString(), 1.1f, White);
        }
        Dressing(frame, width, text);
    }

    // the finish: the gate passed last, which on a route of laps is one of the gates again
    private void Dressing(SceneFrame frame, float width, Func<string, string> text)
    {
        var marks = frame.Marks;
        if (marks.Count < 2 || frame.ScoreB < 1) return;
        var last = (frame.ScoreB - 1) % marks.Count;
        var (from, finish) = (marks[(last + marks.Count - 1) % marks.Count], marks[last]);
        foreach (var piece in RaceDressing.Plan(from.X, from.Y, finish.X, finish.Y, width, FreeSpot))
        {
            var at = At(piece.X, piece.Y);
            var along = Forward(piece.Angle);
            var across = along.Cross(Vector3.Up);
            switch (piece.Kind)
            {
                case DressingKind.Spectator: _crowd.Add(piece); break;
                case DressingKind.Cone:
                    Kit.Box(this, at + Vector3.Up * 0.03f, new Vector3(0.42f, 0.06f, 0.42f), Tyre);
                    Kit.Post(this, at + Vector3.Up * 0.2f, 0.32f, 0.3f, Red);
                    Kit.Post(this, at + Vector3.Up * 0.48f, 0.16f, 0.28f, White);
                    break;
                case DressingKind.Barrier:
                    for (var post = -1; post <= 1; post++)
                        Kit.Bar(this, at + along * (post * 1.5f), at + along * (post * 1.5f) + Vector3.Up * 1.05f, 0.08f, Pole);
                    Kit.Bar(this, at - along * 1.6f + Vector3.Up * 0.62f, at + along * 1.6f + Vector3.Up * 0.62f, 0.13f, Red);
                    Kit.Bar(this, at - along * 1.6f + Vector3.Up * 0.94f, at + along * 1.6f + Vector3.Up * 0.94f, 0.13f, White);
                    break;
                case DressingKind.FinishLine:
                    // chequered, two rows of squares over the road
                    var squares = (int)width;
                    for (var row = 0; row < 2; row++)
                        for (var k = 0; k < squares; k++)
                        {
                            var corner = at + across * (k - squares / 2f) + along * (row - 1) * 0.9f + Vector3.Up * 0.09f;
                            Kit.Quads(this, [corner, corner + across, corner + across + along * 0.9f, corner + along * 0.9f],
                                (row + k) % 2 == 0 ? White : Tyre);
                        }
                    // above the gate that is there already, a cloth of its own
                    Kit.Bar(this, at - across * width / 2 + Vector3.Up * 6.4f, at + across * width / 2 + Vector3.Up * 6.4f, 0.9f, Red);
                    foreach (var side in (ReadOnlySpan<int>)[-1, 1])
                        Kit.Bar(this, at + across * side * width / 2 + Vector3.Up * 4.4f, at + across * side * width / 2 + Vector3.Up * 6.4f, 0.28f, Pole);
                    Kit.Text(this, at + Vector3.Up * 7.4f, text("activitiesui.stage.finish"), 1.4f, White);
                    break;
            }
        }
    }

    private Node3D Car(int number)
    {
        var car = Model();
        var paint = Paints[number % Paints.Length];
        var (length, width, wheel) = _karts ? (1.8f, 1.2f, 0.36f) : (4.2f, 1.85f, 0.66f);
        if (_karts)
        {
            Kit.Box(car, new Vector3(0, 0.28f, 0), new Vector3(width * 0.75f, 0.16f, length), paint);
            Kit.Box(car, new Vector3(0, 0.45f, length * 0.35f), new Vector3(width * 0.5f, 0.2f, 0.4f), paint);
            Kit.Box(car, new Vector3(0, 0.75f, -0.25f), new Vector3(0.42f, 0.6f, 0.3f), paint.Darkened(0.3f));
            Kit.Ball(car, new Vector3(0, 1.25f, -0.2f), 0.34f, White);
        }
        else
        {
            Kit.Box(car, new Vector3(0, 0.62f, 0), new Vector3(width, 0.55f, length), paint);
            Kit.Box(car, new Vector3(0, 1.1f, -0.25f), new Vector3(width * 0.9f, 0.48f, length * 0.48f), Glass);
            Kit.Box(car, new Vector3(0, 1.37f, -0.3f), new Vector3(width * 0.86f, 0.08f, length * 0.4f), paint);
        }
        foreach (var x in (ReadOnlySpan<float>)[-width / 2, width / 2])
            foreach (var z in (ReadOnlySpan<float>)[-length * 0.33f, length * 0.33f])
                Kit.Bar(car, new Vector3(x - wheel * 0.25f, wheel / 2, z), new Vector3(x + wheel * 0.25f, wheel / 2, z), wheel, Tyre);
        return car;
    }

    public override void Update(SceneFrame frame, double delta)
    {
        for (var i = 0; i < _banners.Count && i < frame.Marks.Count; i++)
        {
            var next = frame.Marks[i].Kind == MarkKinds.NextGate;
            _banners[i].MaterialOverride = Kit.Material(next ? Next : Banner, next);
        }
        for (var i = 0; i < _crowd.Count; i++)
        {
            var fan = _crowd[i];
            // who claps, who waves, who takes a picture
            var action = (i % 5) switch { 0 => CharacterAction.Wave, 1 or 2 => CharacterAction.Clap, 3 => CharacterAction.Photo, _ => CharacterAction.Move };
            Person(100 + i, At(fan.X, fan.Y), fan.Angle, 0, action);
            Dress(100 + i, Shirts[i % Shirts.Length], Pole.Darkened(0.5f));
        }
        for (var i = 0; i < frame.Actors.Count; i++)
        {
            var actor = frame.Actors[i];
            if (i == _cars.Count) _cars.Add(Car(i));
            var (at, heading, _) = Smooth(i, At(actor.X, actor.Y), actor.Heading, delta);
            _cars[i].Transform = new Transform3D(Turn(heading), at);
        }
    }
}
