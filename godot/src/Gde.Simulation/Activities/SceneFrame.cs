using Gde.Football;

namespace Gde.Activities;

public enum SceneKind : byte { None, Football, Padel, Skate, SkateBike, Bumper, Regatta, Dive, Race, Drill }

[Flags]
public enum SceneFlags : byte { None = 0, Mine = 1, Action = 2, Down = 4, Hidden = 8, Special = 16 }

/// <summary>A person, car or boat in a running game. Heading in radians, 0 along the field's X towards its Y.</summary>
public record struct SceneActor(float X, float Y, float Z, float Heading, float Tilt, byte Team, SceneFlags Flags);

/// <summary>Something that stands or floats in the scene: buoy, gate or find.</summary>
public record struct SceneMark(float X, float Y, float Z, byte Kind);

public static class MarkKinds
{
    public const byte Buoy = 0, NextBuoy = 1, Gate = 2, NextGate = 3, Find = 4, Wreck = 5;
}

/// <summary>
/// What one participant sees of a running game, as plain numbers: filled from the run on the side that simulates,
/// sent to a guest, drawn by the game. Court games use the field's own coordinates, the others world metres.
/// </summary>
public sealed class SceneFrame
{
    private const double FindRange = 60;

    public SceneKind Kind;
    public string Activity = "";
    /// <summary>The colours of the two football sides.</summary>
    public (int Shirt, int Shorts, int Keeper) HomeKit, AwayKit;
    public (string Pattern, int Accent) HomeStripes, AwayStripes;
    public readonly List<SceneActor> Actors = new(24);
    public readonly List<SceneMark> Marks = new(16);
    public float BallX, BallY, BallZ;
    public int ScoreA, ScoreB;
    /// <summary>Seconds left, or the running time of a race or regatta.</summary>
    public float Time;
    /// <summary>Football: half. Padel: points (mine*16+theirs). Regatta: wind from. Dive: breath. Race: place.</summary>
    public float Value;

    public void Clear()
    {
        Kind = SceneKind.None;
        Activity = "";
        Actors.Clear();
        Marks.Clear();
        BallX = BallY = BallZ = Time = Value = 0;
        ScoreA = ScoreB = 0;
    }

    /// <param name="hasFound">Whether this player already has a find (set, id); found ones are not shown.</param>
    public void Capture(string activity, ActivityRun run, ActivityData data, double x, double y, Func<string, string, bool>? hasFound = null)
    {
        Clear();
        Activity = activity;
        switch (run)
        {
            case FootballRun { Arena: not null } football: Football(football); break;
            case ArenaRun { Arena: PadelArena arena } seat: Padel(arena, seat); break;
            case ArenaRun { Arena: BumperArena fair } seat: Bumper(fair, seat); break;
            case ArenaRun { Arena: RegattaArena race } seat: Regatta(race, seat); break;
            case SkateRun skate: Skate(skate); break;
            case DrillRun drill: Drill(drill); break;
            case SkateBikeRun bike: Bike(bike); break;
            case DiveRun dive: Dive(dive, data, x, y, hasFound); break;
            case CheckpointRun race when data.Find(activity)?.Category == "race": Race(race); break;
        }
    }

    private static SceneActor Actor(double x, double y, double z, double heading, double tilt, int team, SceneFlags flags) =>
        new((float)x, (float)y, (float)z, (float)heading, (float)tilt, (byte)team, flags);

    private void Ball(double x, double y, double z) => (BallX, BallY, BallZ) = ((float)x, (float)y, (float)z);

    /// <summary>A match nobody here plays in, for the broadcast.</summary>
    public void Capture(Match match)
    {
        Clear();
        Activity = "voetbal";
        Football(match, null, null);
    }

    private void Football(FootballRun run) => Football(run.Match, run, ((FootballArena)run.Arena!).Park);

    private void Football(Match match, FootballRun? run, Park? park)
    {
        Kind = SceneKind.Football;
        foreach (var p in match.Players)
        {
            var flags = run is not null && ReferenceEquals(p.Human, run) ? SceneFlags.Mine : SceneFlags.None;
            if (p.SentOff) flags |= SceneFlags.Hidden;
            if (p.Stun > 0) flags |= SceneFlags.Down;
            if (p.Role == Role.Keeper) flags |= SceneFlags.Special;
            // the side that does not kick off again has just scored and celebrates
            if (match.Phase == MatchPhase.Goal && p.Team != match.RestartTeam) flags |= SceneFlags.Action;
            // the tilt tells a tackle (1) or a shot (-1)
            Actors.Add(Actor(p.X, p.Y, 0, p.Heading, p.Tackling ? 1 : p.Kicking > 0 ? -1 : 0, p.Team, flags));
        }
        Ball(match.Ball.X, match.Ball.Y, match.Ball.Z);
        (ScoreA, ScoreB, Time, Value) = (match.Score[0], match.Score[1], (float)match.TimeLeft, match.Half);
        if (run?.Arena is FootballArena arena)
        {
            (HomeKit, AwayKit) = (arena.HomeKit, arena.AwayKit);
            (HomeStripes, AwayStripes) = (arena.HomeStripes, arena.AwayStripes);
        }
        // the size of the pitch travels as a mark
        Marks.Add(new SceneMark((float)match.Pitch.Width, (float)match.Pitch.Length, (float)match.Pitch.GoalWidth, (byte)match.Pitch.Size));
        // and a village pitch: its middle and the direction of its long side; without it the game is in the stadium
        if (park is not null) Marks.Add(new SceneMark((float)park.X, (float)park.Y, (float)park.Angle, 0));
    }

    // Marks: 1 passed well, 2 missed, plus 4 for the one whose turn it is. The ball goes with the player, except in
    // passing (there the run moves the ball) and shooting (it lies on its spot).
    private void Drill(DrillRun run)
    {
        Kind = SceneKind.Drill;
        for (var i = 0; i < run.Marks.Count; i++)
        {
            var m = run.Marks[i];
            var kind = !m.Done ? 0 : m.Hit ? 1 : 2;
            if (i == Math.Min(run.Taken, run.Marks.Count - 1)) kind += 4;
            Marks.Add(new SceneMark((float)m.X, (float)m.Z, (float)m.Z, (byte)kind));
        }
        var shooting = run.Drill == Gde.Football.Attribute.Shot;
        // a shot's mark holds where in the goal, not where on the field
        if (shooting)
            for (var i = 0; i < Marks.Count; i++) Marks[i] = Marks[i] with { Y = (float)run.Marks[i].Z };
        Actors.Add(Actor(shooting ? 0 : run.X, shooting ? -1 : run.Z, 0, 0, 0, 0, SceneFlags.Mine));
        if (run.Drill == Gde.Football.Attribute.Defend) Actors.Add(Actor(run.OtherX, run.OtherZ, 0, 0, 0, 1, SceneFlags.None));
        Ball(shooting ? 0 : run.X, shooting ? 0 : run.Drill == Gde.Football.Attribute.Pass ? run.Z : run.Z + 0.6, 0);
        Value = (int)run.Drill;
    }

    private void Padel(PadelArena arena, ArenaRun seat)
    {
        Kind = SceneKind.Padel;
        for (var i = 0; i < arena.Players.Length; i++)
        {
            var p = arena.Players[i];
            var flags = p.Human == seat ? SceneFlags.Mine : SceneFlags.None;
            if (p.Swing > 0) flags |= SceneFlags.Action;
            Actors.Add(Actor(p.U, p.V, 0, p.Team == 0 ? Math.PI / 2 : -Math.PI / 2, 0, p.Team, flags));
        }
        Ball(arena.Ball.U, arena.Ball.V, arena.Ball.Z);
        var mine = arena.Players[Math.Min(seat.Seat, 3)].Team;
        (ScoreA, ScoreB) = (arena.Score.Games[mine], arena.Score.Games[1 - mine]);
        Value = arena.Score.Points[mine] * 16 + arena.Score.Points[1 - mine];
    }

    private void Bumper(BumperArena fair, ArenaRun seat)
    {
        Kind = SceneKind.Bumper;
        for (var i = 0; i < fair.Cars.Length; i++)
        {
            var car = fair.Cars[i];
            var flags = car.Driver == seat ? SceneFlags.Mine : SceneFlags.None;
            Actors.Add(Actor(car.U, car.V, 0, car.Heading, 0, i, flags));
        }
        (ScoreA, Time) = (fair.Cars[seat.Seat].Score, (float)fair.TimeLeft);
    }

    private void Regatta(RegattaArena race, ArenaRun seat)
    {
        Kind = SceneKind.Regatta;
        var next = -1;
        for (var i = 0; i < race.Boats.Count; i++)
        {
            var b = race.Boats[i];
            var flags = b.Skipper == seat ? SceneFlags.Mine : SceneFlags.None;
            if (b.Capsized > 0) flags |= SceneFlags.Down;
            if (b.Skipper == seat) (next, ScoreA, Time) = (b.Next, race.Sprint ? b.Next + 1 : b.Lap + 1, (float)(b.Time ?? 0));
            // a bridge that is not open yet: metres to it and the seconds it still needs
            if (b.Skipper == seat && b.Bridge is { Open: false } shut) (ScoreB, BallZ) = ((int)Math.Round(shut.Metres) + 1, (float)shut.Seconds);
            // tilt is the heel; Z carries the sheet
            Actors.Add(Actor(b.X, b.Y, b.Trim, b.Heading, b.Heel, i, flags));
        }
        for (var i = 0; i < race.Buoys.Length; i++)
            Marks.Add(new SceneMark((float)race.Buoys[i].X, (float)race.Buoys[i].Y, 0, i == next ? MarkKinds.NextBuoy : MarkKinds.Buoy));
        Value = (float)race.Wind.From;
    }

    private void Skate(SkateRun run)
    {
        Kind = SceneKind.Skate;
        var b = run.Board;
        var flags = SceneFlags.Mine;
        if (b.Stun > 0) flags |= SceneFlags.Down;
        if (b.Grinding) flags |= SceneFlags.Special;
        if (b.Grabbed) flags |= SceneFlags.Action;
        // tilt is the flip in turns, or the balance on a grind
        var tilt = b.Grinding ? b.Balance * 0.5 : b.Flip is { } ? b.FlipTime / 0.55 * Math.Tau : 0;
        Actors.Add(Actor(b.U, b.V, b.Z, b.Heading + b.Spin, tilt, 0, flags));
        (ScoreA, ScoreB, Time) = ((int)run.Banked, (int)run.Chain, (float)run.TimeLeft);
        Value = run.Multiplier;
    }

    private void Bike(SkateBikeRun run)
    {
        Kind = SceneKind.SkateBike;
        var tilt = run.Wheelie ? 0.55 : run.Stoppie ? -0.45 : 0;
        Actors.Add(Actor(run.U, run.V, run.Height, run.Heading, tilt, 0, SceneFlags.Mine));
        (ScoreA, Time) = ((int)run.Score, (float)run.TimeLeft);
    }

    private void Dive(DiveRun run, ActivityData data, double x, double y, Func<string, string, bool>? hasFound)
    {
        Kind = SceneKind.Dive;
        Actors.Add(Actor(x + run.U, y + run.V, run.Depth, run.Heading, 0, 0, SceneFlags.Mine));
        foreach (var (set, collection) in data.Collections)
        {
            if (!collection.Dive) continue;
            foreach (var item in collection.Items)
                if (item.X is { } ix && item.Y is { } iy && Math.Abs(ix - x) < FindRange && Math.Abs(iy - y) < FindRange
                    && hasFound?.Invoke(set, item.Id) != true)
                    Marks.Add(new SceneMark((float)ix, (float)iy, (float)(item.Depth ?? 1), MarkKinds.Find));
        }
        Value = (float)run.Breath;
        Time = (float)run.Score;
    }

    private void Race(CheckpointRun race)
    {
        Kind = SceneKind.Race;
        var route = race.Route.Points;
        var next = race.Next is null ? -1 : race.Passed % route.Length;
        for (var i = 0; i < route.Length; i++)
            Marks.Add(new SceneMark((float)route[i].X, (float)route[i].Y, (float)race.Route.Radius, i == next ? MarkKinds.NextGate : MarkKinds.Gate));
        for (var i = 0; i < race.Rivals.Count; i++)
        {
            var (at, heading) = race.RivalAt(i);
            Actors.Add(Actor(at.X, at.Y, 0, heading, 0, i, SceneFlags.None));
        }
        (ScoreA, ScoreB, Time, Value) = (race.Passed, race.Total, (float)race.Time, race.Place);
    }

    public void Write(BinaryWriter w)
    {
        w.Write((byte)Kind);
        w.Write(Activity);
        w.Write(BallX); w.Write(BallY); w.Write(BallZ);
        w.Write(ScoreA); w.Write(ScoreB); w.Write(Time); w.Write(Value);
        w.Write((byte)Actors.Count);
        foreach (var a in Actors)
        {
            w.Write(a.X); w.Write(a.Y); w.Write(a.Z); w.Write(a.Heading); w.Write(a.Tilt);
            w.Write(a.Team); w.Write((byte)a.Flags);
        }
        w.Write((byte)Math.Min(Marks.Count, 255));
        for (var i = 0; i < Marks.Count && i < 255; i++)
        {
            var m = Marks[i];
            w.Write(m.X); w.Write(m.Y); w.Write(m.Z); w.Write(m.Kind);
        }
    }

    /// <summary>Reads what <see cref="Write"/> wrote; false (and empty) for anything else.</summary>
    public bool Read(BinaryReader r)
    {
        Clear();
        try
        {
            var kind = (SceneKind)r.ReadByte();
            if (kind > SceneKind.Drill) return false;
            Activity = r.ReadString();
            (BallX, BallY, BallZ) = (r.ReadSingle(), r.ReadSingle(), r.ReadSingle());
            (ScoreA, ScoreB, Time, Value) = (r.ReadInt32(), r.ReadInt32(), r.ReadSingle(), r.ReadSingle());
            for (var n = r.ReadByte(); n > 0; n--)
                Actors.Add(new SceneActor(r.ReadSingle(), r.ReadSingle(), r.ReadSingle(), r.ReadSingle(), r.ReadSingle(), r.ReadByte(), (SceneFlags)r.ReadByte()));
            for (var n = r.ReadByte(); n > 0; n--)
                Marks.Add(new SceneMark(r.ReadSingle(), r.ReadSingle(), r.ReadSingle(), r.ReadByte()));
            Kind = kind;
            return true;
        }
        catch (EndOfStreamException)
        {
            Clear();
            return false;
        }
    }
}
