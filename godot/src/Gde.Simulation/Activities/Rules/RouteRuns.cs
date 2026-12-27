using Gde.Core;

namespace Gde.Activities;

/// <summary>Pass the points of a route in order, a number of laps. The score is the time.</summary>
public class CheckpointRun : ActivityRun
{
    public const double Countdown = 3;
    public const double TimeLimit = 900;
    public readonly Route Route;
    private readonly int _total;
    private const double CarPace = 31, KartPace = 7.6, RoadPace = 33;
    private static readonly double[] RivalSkill = [0.93, 0.97, 1.01];
    private readonly double[] _rivalSpeed = [];
    private readonly double[] _finished = [];
    private readonly double _length;
    private double _wait = Countdown;

    public CheckpointRun(RunSetup setup)
    {
        Route = setup.Data.Courses.Routes[setup.Definition.Route!];
        _total = Route.Points.Length * Math.Max(1, setup.Definition.Laps);
        var def = setup.Definition;
        if (def.Category != "race" || def.Together != Together.Compete) return;
        var pace = def.Route == "kartbaan" ? KartPace : def.Route == "ringrace" ? CarPace : RoadPace;
        pace *= setup.Difficulty == Difficulty.Relaxed ? 0.9 : setup.Difficulty == Difficulty.Hard ? 1.08 : 1;
        _rivalSpeed = [.. RivalSkill.Select(skill => pace * skill)];
        _finished = [.. RivalSkill.Select(_ => double.PositiveInfinity)];
        for (var i = 1; i < _total; i++) _length += Leg(i);
    }

    public int Total => _total;
    /// <summary>Computer drivers of a race with others; none in a time trial.</summary>
    public IReadOnlyList<double> Rivals => _rivalSpeed;

    /// <summary>The place among the rivals: one more than those who finished (or, on the way, are ahead).</summary>
    public int Place
    {
        get
        {
            var place = 1;
            for (var i = 0; i < _rivalSpeed.Length; i++)
                if (Done ? _finished[i] < Time : RivalDistance(i) > Travelled) place++;
            return place;
        }
    }

    // the way behind the player, counted over the points passed
    private double Travelled
    {
        get
        {
            var sum = 0.0;
            for (var i = 1; i < Passed; i++) sum += Leg(i);
            return sum;
        }
    }

    private double Leg(int index)
    {
        var (a, b) = (Route.Points[(index - 1) % Route.Points.Length], Route.Points[index % Route.Points.Length]);
        return Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y));
    }

    // a standing start and a little surge, never backwards
    private double RivalDistance(int rival) =>
        Math.Min(_length, _rivalSpeed[rival] * Math.Max(0, Time - 0.4 - 0.3 * rival) + 2 * Math.Sin(Time * 0.35 + rival * 2) * Math.Min(1, Time / 8));

    /// <summary>Where a rival is now, on the straight line between two points, and which way it goes.</summary>
    public (Spot At, double Heading) RivalAt(int rival)
    {
        var left = RivalDistance(rival);
        var index = 1;
        while (index < _total - 1 && left > Leg(index)) left -= Leg(index++);
        var (a, b) = (Route.Points[(index - 1) % Route.Points.Length], Route.Points[index % Route.Points.Length]);
        var share = Math.Clamp(left / Math.Max(0.01, Leg(index)), 0, 1);
        var heading = Math.Atan2(b.Y - a.Y, b.X - a.X);
        // side by side instead of in one another
        var side = (rival - (_rivalSpeed.Length - 1) / 2.0) * Math.Min(2.2, Route.Radius * 0.18);
        return (new Spot(a.X + (b.X - a.X) * share - Math.Sin(heading) * side, a.Y + (b.Y - a.Y) * share + Math.Cos(heading) * side), heading);
    }

    public int Passed { get; private set; }
    public double Time { get; private set; }
    public Spot? Next => Passed < _total ? Route.Points[Passed % Route.Points.Length] : null;

    public override void Tick(in RunContext context)
    {
        if (_wait > 0) { _wait -= context.Delta; return; }
        Time += context.Delta;
        for (var i = 0; i < _rivalSpeed.Length; i++)
            if (double.IsPositiveInfinity(_finished[i]) && RivalDistance(i) >= _length) _finished[i] = Time;
        Walked(context);
        var target = Route.Points[Passed % Route.Points.Length];
        var dx = context.Position.X - target.X;
        var dy = context.Position.Y - target.Y;
        if (dx * dx + dy * dy <= Route.Radius * Route.Radius)
        {
            Cue("checkpoint", ++Passed);
            if (Passed >= _total) { Arrive(); return; }
        }
        if (Time >= TimeLimit) Finish(Time, failed: true);
    }

    protected virtual void Walked(in RunContext context) { }
    protected virtual void Arrive() => Finish(Time);
}

/// <summary>The walking route: the score is the average pace, and only walked metres count.</summary>
public sealed class WalkRun(RunSetup setup) : CheckpointRun(setup)
{
    private const double MaxStep = 40, MaxSpeed = 8 * 4;
    private WorldPos? _last;
    private double _walked;

    protected override void Walked(in RunContext context)
    {
        if (_last is { } last)
        {
            var d = context.Position.DistanceTo(last);
            if (d <= MaxStep && d / context.Delta <= MaxSpeed) _walked += d;
        }
        _last = context.Position;
    }

    protected override void Arrive()
    {
        double length = 0;
        for (var i = 1; i < Route.Points.Length; i++)
            length += Math.Sqrt(Math.Pow(Route.Points[i].X - Route.Points[i - 1].X, 2) + Math.Pow(Route.Points[i].Y - Route.Points[i - 1].Y, 2));
        Finish(_walked / Time, failed: _walked < length * 0.8);
    }
}
