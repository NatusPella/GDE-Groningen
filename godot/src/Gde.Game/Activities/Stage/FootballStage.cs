using Gde.Game.Ui;
using Gde.Activities;
using Gde.Football;
using Gde.Game.Characters;
using Godot;

namespace Gde.Game.Activities.Stage;

/// <summary>
/// The match: pitch, goals, stands with a crowd, scoreboard and players; in the stadium with floodlights and roofs,
/// on a village pitch with one low row along each side.
/// </summary>
internal sealed partial class FootballStage : ActivityStage
{
    private static readonly Color Grass = new(0.2f, 0.45f, 0.2f), Stripe = new(0.24f, 0.5f, 0.23f), White = new(0.95f, 0.95f, 0.95f),
        Concrete = new(0.5f, 0.51f, 0.54f), Roof = new(0.2f, 0.22f, 0.28f), Home = new(0.1f, 0.55f, 0.25f), Away = new(0.85f, 0.2f, 0.15f),
        Dark = new(0.08f, 0.09f, 0.12f), Accent = new(1f, 0.8f, 0.15f);
    private static readonly string[] Boards = ["football.board.wiebelwerk", "football.board.delfstof", "football.board.grunn", "football.board.summer"];

    private static Color Rgb(int value) => new((uint)value << 8 | 0xff);

    private Node3D _ball = null!, _marker = null!;
    private Label3D _score = null!;
    // where each spectator sits, and which way they look on the map
    private (Vector3 At, float Heading)[] _seats = [];
    private Color[] _shirts = [];
    private double _width, _length, _cheer, _clock, _fill;
    private int _homeGoals, _jumping = 1;
    private int _goals = -1;
    private Vector3 _eye, _target;
    private Shot _shot;
    private bool _placed, _village;
    private Label3D _replayLabel = null!;
    private const int Referee = 100;
    private Node3D _card = null!;
    private MeshInstance3D _yellowCard = null!, _redCard = null!;
    private double _refX, _refY;

    public Director Director { get; } = new();

    public override (Vector3 Eye, Vector3 Target)? View => (_eye, _target);

    protected override Field Place(SceneFrame frame)
    {
        _village = frame.Marks.Count > 1;
        // the Euroborg, or the village park with its long side along the pitch
        return _village ? Field.Turned(frame.Marks[1].X, frame.Marks[1].Y, frame.Marks[1].Z - Math.PI / 2) : Field.North(1804.3, 1458.1);
    }

    public override void Build(SceneFrame frame, Func<string, string> text)
    {
        var size = frame.Marks[0];
        (_width, _length) = (size.X, size.Y);
        var (hw, hl) = (_width / 2, _length / 2);
        for (var i = 0; i < 10; i++)
        {
            var from = -hl + i * _length / 10;
            Plane(-hw - 2, from, hw + 2, from + _length / 10, 0.02, i % 2 == 0 ? Grass : Stripe);
        }
        Plane(-hw - 7, -hl - 7, hw + 7, hl + 7, 0, Concrete);
        Lines(hw, hl, size.Kind == 11);
        Goal(hl, size.Z, size.Kind == 11 ? 2.44f : 1.7f);
        Goal(-hl, size.Z, size.Kind == 11 ? 2.44f : 1.7f);
        Stands(hw, hl);
        for (var i = 0; i < 4 && !_village; i++)
        {
            var corner = Field.Offset((i % 2 == 0 ? -1 : 1) * (hw + 9), (i < 2 ? -1 : 1) * (hl + 9));
            Kit.Post(this, corner + Vector3.Up * 9, 0.4f, 18, Concrete);
            Kit.Box(this, corner + Vector3.Up * 18.4f, new Vector3(2.4f, 0.9f, 2.4f), White, true);
        }
        // the hoardings carry invented names only
        for (var i = 0; i < 8; i++)
        {
            var side = i % 2 == 0 ? -1 : 1;
            var at = Field.Offset(side * (hw + 2.6), -hl + (i / 2 + 0.5) * _length / 4);
            Kit.Box(this, at + Vector3.Up * 0.45f, new Vector3(0.2f, 0.9f, (float)_length / 5), Dark);
            var name = Kit.Text(this, at + new Vector3(-side * 0.13f, 0.45f, 0), text(Boards[i / 2]), 0.7f, Accent, false);
            name.RotationDegrees = new Vector3(0, -side * 90, 0);
        }
        var board = Field.Offset(0, hl + 9.5, 8);
        Kit.Box(this, board + new Vector3(0, 0, -0.3f), new Vector3(12, 3.4f, 0.4f), Dark);
        _score = Kit.Text(this, board, "0 - 0", 2.2f, Accent, false);
        _replayLabel = Kit.Text(this, board + new Vector3(0, 3, 0), text("football.replay"), 1.6f, White, false);
        _replayLabel.Visible = false;
        _card = Model();
        _yellowCard = Card(Accent);
        _redCard = Card(Away);
        _ball = Model();
        var round = size.Kind == 11 ? 0.3f : 0.26f;
        Kit.Ball(_ball, Vector3.Zero, round, White);
        // the dark patches show that it rolls (footballball3d.js)
        foreach (var side in (ReadOnlySpan<Vector3>)[Vector3.Up, Vector3.Down, Vector3.Left, Vector3.Right, Vector3.Forward, Vector3.Back])
            Kit.Ball(_ball, side * round * 0.34f, round * 0.42f, Dark);
        _marker = Model();
        Kit.Post(_marker, new Vector3(0, 0.03f, 0), 1.4f, 0.02f, new Color(Accent, 0.6f), true);
        Kit.Ball(_marker, new Vector3(0, 2.4f, 0), 0.3f, Accent, true);
    }

    private MeshInstance3D Card(Color colour)
    {
        var card = new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = new Vector3(0.16f, 0.22f, 0.02f) },
            MaterialOverride = new StandardMaterial3D { AlbedoColor = colour, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded },
        };
        _card.AddChild(card);
        return card;
    }

    // the referee keeps a few metres from the ball and holds up the card (#1179); only presentation, so every screen draws its own
    private void DrawReferee(double ballX, double ballY, double delta)
    {
        var side = ballX > 0 ? -5.0 : 5.0;
        var (dx, dy) = (ballX + side - _refX, ballY - 3 - _refY);
        var far = Math.Sqrt(dx * dx + dy * dy);
        var card = Director.CardSeconds > 0;
        if (!card && far > 1.5)
        {
            var step = Math.Min(far, (far > 12 ? 6.5 : 3.5) * delta);
            (_refX, _refY) = (_refX + dx / far * step, _refY + dy / far * step);
        }
        var (at, heading, speed) = Smooth(Referee, Field.Offset(_refX, _refY), Field.Heading(Math.Atan2(ballY - _refY, ballX - _refX)), delta);
        Person(Referee, at, heading, speed, card ? CharacterAction.HandsUp : CharacterAction.Move);
        Dress(Referee, Dark, Dark);
        _card.Visible = card;
        _card.Position = at + Vector3.Up * 2.15f;
        _card.Rotation = new Vector3(0, Mathf.Atan2(Forward(heading).X, Forward(heading).Z), 0);
        _redCard.Visible = Director.RedCard;
        _yellowCard.Visible = !Director.RedCard;
    }

    private void Plane(double x0, double y0, double x1, double y1, double height, Color colour) =>
        Kit.Quads(this, [Field.Offset(x0, y0, height), Field.Offset(x1, y0, height), Field.Offset(x1, y1, height), Field.Offset(x0, y1, height)], colour);

    private void Paint(double x0, double y0, double x1, double y1) => Kit.Line(this, Field.Offset(x0, y0, 0.04), Field.Offset(x1, y1, 0.04), 0.14f, White);

    private void Lines(double hw, double hl, bool big)
    {
        Paint(-hw, -hl, hw, -hl);
        Paint(-hw, hl, hw, hl);
        Paint(-hw, -hl, -hw, hl);
        Paint(hw, -hl, hw, hl);
        Paint(-hw, 0, hw, 0);
        var radius = big ? 7.0 : 3.5;
        for (var i = 0; i < 32; i++)
        {
            var (a, b) = (i * Math.Tau / 32, (i + 1) * Math.Tau / 32);
            Paint(Math.Cos(a) * radius, Math.Sin(a) * radius, Math.Cos(b) * radius, Math.Sin(b) * radius);
        }
        var (bw, bd) = big ? (15.0, 13.0) : (6.5, 6.5);
        foreach (var end in (ReadOnlySpan<int>)[-1, 1])
        {
            Paint(-bw, end * hl, -bw, end * (hl - bd));
            Paint(bw, end * hl, bw, end * (hl - bd));
            Paint(-bw, end * (hl - bd), bw, end * (hl - bd));
        }
    }

    private void Goal(double line, float width, float height)
    {
        var deep = line + Math.Sign(line) * (height > 2 ? 2.1 : 1.3);
        var w = width / 2;
        foreach (var x in (ReadOnlySpan<float>)[-w, w])
        {
            Kit.Bar(this, Field.Offset(x, line), Field.Offset(x, line, height), 0.12f, White);
            Kit.Bar(this, Field.Offset(x, line, height), Field.Offset(x, deep, height * 0.8), 0.05f, White);
            Kit.Bar(this, Field.Offset(x, deep), Field.Offset(x, deep, height * 0.8), 0.05f, White);
        }
        Kit.Bar(this, Field.Offset(-w, line, height), Field.Offset(w, line, height), 0.12f, White);
        var net = new Color(1, 1, 1, 0.18f);
        Kit.Quads(this, [Field.Offset(-w, deep), Field.Offset(w, deep), Field.Offset(w, deep, height * 0.8), Field.Offset(-w, deep, height * 0.8)], net);
        Kit.Quads(this, [Field.Offset(-w, line, height), Field.Offset(w, line, height), Field.Offset(w, deep, height * 0.8), Field.Offset(-w, deep, height * 0.8)], net);
    }

    // four stands of five rows; the one behind the camera stays low so the view stays free
    private void Stands(double hw, double hl)
    {
        var seats = new List<(Vector3 At, float Heading)>();
        var colours = new List<Color>();
        var random = new Random(7);
        foreach (var (axisX, side) in (ReadOnlySpan<(bool, int)>)[(true, -1), (true, 1), (false, 1), (false, -1)])
        {
            var rows = _village || !axisX && side < 0 ? 1 : 5;
            var length = axisX ? _length : _width;
            for (var row = 0; row < rows; row++)
            {
                var out_ = (axisX ? hw : hl) + 3.6 + row * 0.9;
                var height = 0.5 + row * 0.6;
                Vector3 At(double along, double up) => axisX ? Field.Offset(side * out_, along, up) : Field.Offset(along, side * out_, up);
                var size = axisX ? new Vector3(0.9f, (float)height, (float)length) : new Vector3((float)length, (float)height, 0.9f);
                Kit.Box(this, At(0, height / 2), size, Concrete);
                for (var along = -length / 2 + 0.5; along < length / 2; along += 0.85)
                {
                    if (random.NextDouble() < 0.2) continue;
                    var inward = axisX ? Field.Offset(-side, 0) : Field.Offset(0, -side);
                    seats.Add((At(along, height), MathF.Atan2(inward.Z, inward.X)));
                    var shirt = random.NextDouble();
                    colours.Add(shirt < 0.45 ? Home : shirt < 0.6 ? White : Color.FromHsv((float)random.NextDouble(), 0.6f, 0.8f));
                }
            }
            if (rows == 1) continue;
            var back = (axisX ? hw : hl) + 3.6 + rows * 0.9;
            var roof = axisX ? Field.Offset(side * (back - 1.5), 0, 5.6) : Field.Offset(0, side * (back - 1.5), 5.6);
            Kit.Box(this, roof, axisX ? new Vector3(4, 0.25f, (float)length) : new Vector3((float)length, 0.25f, 4), Roof);
        }
        // how many came differs per match (arenacrowd.js): the filled seats are spread over all stands
        var draw = new Random();
        var order = Enumerable.Range(0, seats.Count).OrderBy(_ => draw.NextDouble()).ToArray();
        seats = [.. order.Select(i => seats[i])];
        colours = [.. order.Select(i => colours[i])];
        _fill = _village ? 0.2 + 0.3 * draw.NextDouble() : 0.5 + 0.5 * draw.NextDouble();
        _seats = [.. seats];
        _shirts = [.. colours];
    }

    private readonly Dictionary<int, Label3D> _numbers = [];

    private void Number(int actor, int number, Vector3 at, double heading, bool down)
    {
        if (!_numbers.TryGetValue(actor, out var label))
        {
            AddChild(label = new WorldSign { Text = number.ToString(), PixelSize = 0.006f, FontSize = 40, OutlineSize = 8, DoubleSided = false });
            _numbers[actor] = label;
        }
        var back = -Forward(heading);
        label.Visible = !down;
        label.Position = at + back * 0.24f + Vector3.Up * 1.2f;
        label.Rotation = new Vector3(0, Mathf.Atan2(back.X, back.Z), 0);
    }

    // real people on the stands: sitting, up with their hands together where the wave passes, jumping at a goal
    private const int FirstSpectator = 1000;
    private static readonly Color[] Trousers = [new(0.16f, 0.2f, 0.32f), new(0.12f, 0.12f, 0.13f), new(0.42f, 0.36f, 0.27f), new(0.3f, 0.34f, 0.4f)];

    private void Spectators(bool wave)
    {
        if (People is null) return;
        var front = _clock % 45 - 37;
        var present = (int)(_seats.Length * _fill);
        for (var i = 0; i < present; i++)
        {
            var (at, heading) = _seats[i];
            // the crest travels round the ground by the angle of the seat
            var turn = (Math.Atan2(at.Z, at.X) / Math.Tau + 1) % 1;
            var cheering = _cheer > 0 && i % _jumping == 0;
            var up = cheering || wave && Math.Max(0, 1 - Math.Abs(front / 7 * 1.2 - 0.1 - turn) * 9) > 0.3;
            var seed = i * 7919 + 13;
            var rise = !up ? -People.SeatContact(seed) : cheering ? 0.35f * Mathf.Abs((float)Math.Sin(_clock * 9 + i * 1.7)) : 0;
            People.Dress(FirstSpectator + i, _shirts[i], Trousers[i % Trousers.Length]);
            People.Extra(FirstSpectator + i, Position + at + new Vector3(0, rise, 0), heading, seed, up ? Gde.Anim.Clip.Clap : Gde.Anim.Clip.Sit, (float)_clock);
        }
    }

    public override void Update(SceneFrame frame, double delta)
    {
        _clock += delta;
        var replay = Director.Tick(delta);
        _replayLabel.Visible = replay is not null;
        if (Director.WantsFrame) Record(frame);
        var mine = Vector3.Zero;
        double ownX = 0, ownY = 0;
        for (var i = 0; i < frame.Actors.Count; i++)
        {
            var actor = frame.Actors[i];
            if ((actor.Flags & SceneFlags.Hidden) != 0) continue;
            var (x, y, facing) = replay is not null && i * 3 + 2 < replay.Players.Length
                ? (replay.Players[i * 3], replay.Players[i * 3 + 1], replay.Players[i * 3 + 2])
                : (actor.X, actor.Y, actor.Heading);
            var (at, heading, speed) = Smooth(i, Field.Offset(x, y), Field.Heading(facing), delta);
            // the scorers throw their arms up while they stand, the others carry on
            var happy = replay is null && _cheer > 0 && speed < 1.5 && (actor.Team == 0) == (_jumping == 1);
            Person(i, at, heading, speed, (actor.Flags & SceneFlags.Down) != 0 && replay is null ? CharacterAction.Down
                : replay is not null ? CharacterAction.Move
                : happy || (actor.Flags & SceneFlags.Action) != 0 ? CharacterAction.HandsUp
                : actor.Tilt > 0.5f ? CharacterAction.Crouch : actor.Tilt < -0.5f ? CharacterAction.Kick : CharacterAction.Move, (actor.Flags & SceneFlags.Mine) != 0);
            var keeper = (actor.Flags & SceneFlags.Special) != 0;
            var kit = actor.Team == 0 ? frame.HomeKit : frame.AwayKit;
            var (pattern, accent) = actor.Team == 0 ? frame.HomeStripes : frame.AwayStripes;
            Dress(i, Rgb(keeper ? kit.Keeper : kit.Shirt), Rgb(kit.Shorts));
            if (!keeper) People?.Stripe(i, pattern, Rgb(accent));
            // above the street game the shirts carry a number (clothingkit.js)
            if (!_village) Number(i, keeper ? 1 : i % 11 + 2, at, heading, (actor.Flags & SceneFlags.Down) != 0);
            if ((actor.Flags & SceneFlags.Mine) == 0) continue;
            mine = at;
            (ownX, ownY) = (x, y);
            _marker.Position = at;
        }
        var (bx, by, bz) = replay is not null ? (replay.Ball[0], replay.Ball[1], replay.Ball[2]) : (frame.BallX, frame.BallY, frame.BallZ);
        if (!_village)
        {
            // the referee keeps up with play, a few metres off the ball (footballroster.js)
            var whistle = frame.Actors.Count;
            var (spot, turned, pace) = Smooth(whistle, Field.Offset(bx * 0.5 - 7, by - 5), Field.Heading(Math.Atan2(5, bx * 0.5 + 7)), delta * 0.4);
            Person(whistle, spot, turned, pace);
            Dress(whistle, Dark, Dark);
        }
        var (ball, _, _) = Smooth(-1, Field.Offset(bx, by, bz + 0.14), 0, delta);
        var moved = new Vector3(ball.X - _ball.Position.X, 0, ball.Z - _ball.Position.Z);
        if (moved.LengthSquared() is > 0.00001f and < 25)
            _ball.Basis = new Basis(Vector3.Up.Cross(moved).Normalized(), moved.Length() / 0.15f) * _ball.Basis.Orthonormalized();
        _ball.Position = ball;
        _score.Text = $"{frame.ScoreA} - {frame.ScoreB}";
        DrawReferee(bx, by, delta);

        var goals = frame.ScoreA + frame.ScoreB;
        // the home goal brings the whole ground up, one of the visitors only their own corner (arenalive.js)
        if (_goals >= 0 && goals > _goals)
        {
            (_cheer, _jumping) = (4, frame.ScoreA > _homeGoals ? 1 : 6);
            Confetti(ball);
        }
        (_goals, _homeGoals) = (goals, frame.ScoreA);
        _cheer -= delta;
        // a close match in a full stadium starts a wave of its own now and then
        Spectators(!_village && _cheer <= -0.1 && Math.Abs(frame.ScoreA - frame.ScoreB) <= 1 && _clock % 45 > 37);

        var pose = Director.Pose(_length, _width, bx, by, ownX, ownY);
        var eye = Field.Offset(pose.X, pose.Y, pose.Z);
        var look = Field.Offset(pose.AtX, pose.AtY, pose.AtZ);
        // a new shot is a hard cut, inside a shot the camera glides
        var glide = _placed && Director.Shot == _shot ? (float)(1 - Math.Exp(-delta * 4)) : 1;
        _eye = _eye.Lerp(eye, glide);
        _target = _target.Lerp(look, glide);
        (_shot, _placed) = (Director.Shot, true);
    }

    // a burst above where the ball went in; the particles clean themselves up (footballfx3d.js)
    private void Confetti(Vector3 at)
    {
        var burst = new CpuParticles3D
        {
            Mesh = new QuadMesh { Size = new Vector2(0.14f, 0.14f), Material = _confetti },
            Position = at + Vector3.Up * 1.5f, Amount = 90, Lifetime = 3, OneShot = true, Explosiveness = 0.95f,
            Direction = Vector3.Up, Spread = 60, InitialVelocityMin = 4, InitialVelocityMax = 9, Gravity = new Vector3(0, -4, 0),
            DampingMin = 1, DampingMax = 2, HueVariationMin = -0.5f, HueVariationMax = 0.5f,
        };
        burst.Finished += burst.QueueFree;
        AddChild(burst);
        burst.Emitting = true;
    }

    private readonly StandardMaterial3D _confetti = new()
    {
        AlbedoColor = new Color("f2c14e"), ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
        BillboardMode = BaseMaterial3D.BillboardModeEnum.Particles, CullMode = BaseMaterial3D.CullModeEnum.Disabled,
    };

    private void Record(SceneFrame frame)
    {
        var players = new float[frame.Actors.Count * 3];
        for (var i = 0; i < frame.Actors.Count; i++)
            (players[i * 3], players[i * 3 + 1], players[i * 3 + 2]) = ((float)frame.Actors[i].X, (float)frame.Actors[i].Y, (float)frame.Actors[i].Heading);
        Director.Record([(float)frame.BallX, (float)frame.BallY, (float)frame.BallZ], players);
    }
}
