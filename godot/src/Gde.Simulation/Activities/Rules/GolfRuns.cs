using Gde.Core;

namespace Gde.Activities;

/// <summary>Strokes over a number of holes; the score is strokes against par. Water costs a stroke.</summary>
public abstract class GolfRun(RunSetup setup, int holes) : ActivityRun
{
    private const int MaxOverPar = 4;
    protected readonly DeterministicRandom Random = new(setup.Seed);
    private double _flight;
    private bool _placed;

    public int Hole { get; private set; }
    public int Strokes { get; private set; }
    public Spot Lie { get; protected set; } = new(0, 0);
    protected abstract Spot Tee(int hole);
    protected abstract int Par(int hole);
    protected abstract GolfPhysics.Shot? Strike(ActivityPress press, IActivityWorld world);

    public override void Press(ActivityPress press, in RunContext context)
    {
        if (Done || _flight > 0 || press.Button != Buttons.Primary) return;
        Place();
        if (Strike(press, context.World) is not { } shot) return;
        Strokes++;
        _flight = shot.Time;
        if (shot.Water) { Strokes++; Cue("water"); }
        else Lie = new Spot(shot.X, shot.Y);
        Cue("shot", shot.Time);
        var limit = Par(Hole) + MaxOverPar;
        if (!shot.Holed && Strokes < limit) return;
        var taken = Math.Min(Strokes, limit);
        Score += taken - Par(Hole);
        Cue("hole", taken);
        if (shot.Holed && taken == 1) Cue("ace");
        else Cue("over_par", taken - Par(Hole));
        Strokes = 0;
        _placed = false;
        if (++Hole >= holes) Finish(Score);
    }

    private void Place()
    {
        if (_placed) return;
        Lie = Tee(Hole);
        _placed = true;
    }

    public override void Tick(in RunContext context)
    {
        if (!Done) Place();
        if (_flight > 0) _flight -= context.Delta;
    }
}

/// <summary>Press: A yaw, B power, Index disc (0 driver, 1 midrange, 2 putter), C release.</summary>
public sealed class DiscGolfRun(RunSetup setup, bool back) : GolfRun(setup, back ? setup.Data.Courses.Discgolf.Length * 2 : setup.Data.Courses.Discgolf.Length)
{
    private readonly DiscHole[] _course = setup.Data.Courses.Discgolf;

    // the back nine plays the same holes the other way round
    private DiscHole At(int hole) => hole < _course.Length ? _course[hole]
        : _course[hole - _course.Length] with { Tee = _course[hole - _course.Length].Basket, Basket = _course[hole - _course.Length].Tee };

    protected override Spot Tee(int hole) => At(hole).Tee;
    protected override int Par(int hole) => At(hole).Par;

    protected override GolfPhysics.Shot? Strike(ActivityPress press, IActivityWorld world)
    {
        if (press.Index is < 0 or > 2) return null;
        var shot = GolfPhysics.Throw(Lie.X, Lie.Y, press.A, press.B, press.Index, Math.Clamp(press.C, -1, 1),
            press.Index == 2 ? 0.08 : 0.17, At(Hole).Basket, world.WindX, world.WindY, Random);
        return !shot.Holed && world.IsWater(shot.X, shot.Y) ? shot with { Water = true } : shot;
    }
}

/// <summary>Press: A yaw, B power. On the green it is a putt, further out a pitch.</summary>
public sealed class PitchPuttRun(RunSetup setup) : GolfRun(setup, setup.Data.Courses.Pitchputt.Length)
{
    private const double PitchMax = 62, PuttSpeed = 7.2, Loft = 0.62;
    private readonly PuttHole[] _course = setup.Data.Courses.Pitchputt;

    protected override Spot Tee(int hole) => _course[hole].Tee;
    protected override int Par(int hole) => _course[hole].Par;

    protected override GolfPhysics.Shot? Strike(ActivityPress press, IActivityWorld world)
    {
        var hole = _course[Hole];
        if (GolfPhysics.OnGreen(hole, Lie.X, Lie.Y))
        {
            var v = PuttSpeed * Math.Clamp(press.B, 0.02, 1);
            return GolfPhysics.Roll(hole, Lie.X, Lie.Y, Math.Cos(press.A) * v, Math.Sin(press.A) * v);
        }
        double Gauss() => (Random.NextDouble() + Random.NextDouble() + Random.NextDouble() - 1.5) / 0.75;
        var carry = Math.Max(1, PitchMax * Math.Clamp(press.B, 0.05, 1) * (1 + Gauss() * 0.025));
        var yaw = press.A + Gauss() * 0.012;
        var speed = Math.Sqrt(carry * GolfPhysics.G / Math.Sin(2 * Loft));
        return GolfPhysics.Roll(hole, Lie.X, Lie.Y, Math.Cos(yaw) * speed * Math.Cos(Loft), Math.Sin(yaw) * speed * Math.Cos(Loft), speed * Math.Sin(Loft));
    }
}

/// <summary>
/// Closest to the basket (game/js/discgolfext.js): three throws at the first hole. The best counts fully, the others half.
/// </summary>
public sealed class ClosestRun(RunSetup setup) : ActivityRun
{
    private const int Throws = 3;
    private const double Falloff = 40, Circle = 10, Bonus = 25;
    private readonly DeterministicRandom _random = new(setup.Seed);
    private readonly DiscHole _hole = setup.Data.Courses.Discgolf[0];
    private readonly List<int> _points = new(Throws);
    private double _flight;

    public int Thrown => _points.Count;

    /// <summary>Points for one throw ending this far from the basket.</summary>
    public static int Points(double distance) =>
        (int)Math.Round(Math.Max(0, 100 * (1 - distance / Falloff)) + (distance <= Circle ? Bonus : 0));

    public override void Press(ActivityPress press, in RunContext context)
    {
        if (Done || _flight > 0 || Thrown >= Throws || press.Button != Buttons.Primary || press.Index is < 0 or > 2) return;
        var shot = GolfPhysics.Throw(_hole.Tee.X, _hole.Tee.Y, press.A, press.B, press.Index, Math.Clamp(press.C, -1, 1),
            press.Index == 2 ? 0.08 : 0.17, _hole.Basket, context.World.WindX, context.World.WindY, _random);
        _flight = shot.Time;
        var wet = !shot.Holed && context.World.IsWater(shot.X, shot.Y);
        var distance = shot.Holed ? 0 : Math.Sqrt(Math.Pow(_hole.Basket.X - shot.X, 2) + Math.Pow(_hole.Basket.Y - shot.Y, 2));
        _points.Add(wet ? 0 : Points(distance));
        if (wet) Cue("water");
        else Cue("closest", Math.Round(distance));
        var best = _points.Max();
        Score = best + _points.Sum(p => (int)Math.Round(p / 2.0)) - (int)Math.Round(best / 2.0);
    }

    public override void Tick(in RunContext context)
    {
        if (_flight > 0 && (_flight -= context.Delta) <= 0 && Thrown >= Throws) Finish(Score);
    }
}
