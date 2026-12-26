using Gde.Core;

namespace Gde.Activities;

/// <summary>Pass the points of a route in order, a number of laps. The score is the time.</summary>
public class CheckpointRun : ActivityRun
{
    public const double Countdown = 3;
    public const double TimeLimit = 900;
    protected readonly Route Route;
    private readonly int _total;
    private double _wait = Countdown;

    public CheckpointRun(RunSetup setup)
    {
        Route = setup.Data.Courses.Routes[setup.Definition.Route!];
        _total = Route.Points.Length * Math.Max(1, setup.Definition.Laps);
    }

    public int Passed { get; private set; }
    public double Time { get; private set; }
    public Spot? Next => Passed < _total ? Route.Points[Passed % Route.Points.Length] : null;

    public override void Tick(in RunContext context)
    {
        if (_wait > 0) { _wait -= context.Delta; return; }
        Time += context.Delta;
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
