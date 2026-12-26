namespace Gde.Activities;

/// <summary>Played by another system (match engine, lesson, skate or bumper physics), which reports the result.</summary>
public sealed class OutcomeRun : ActivityRun
{
    private int _medal = -1;

    public override int? Medal => _medal >= 0 ? _medal : null;

    public override void Outcome(ActivityOutcome outcome)
    {
        _medal = Math.Min(outcome.Medal, 3);
        Score = outcome.Value;
        if (outcome.Final) Finish(outcome.Value);
    }
}

/// <summary>Padel scoring: one outcome per rally with the winning team (0 is the players). Golden point at deuce.</summary>
public sealed class PadelRun : ActivityRun
{
    public const int GamesToWin = 4;
    private readonly int[] _points = new int[2];
    private readonly int[] _games = new int[2];

    public IReadOnlyList<int> Points => _points;
    public IReadOnlyList<int> Games => _games;
    public override int? Medal => _games[0] >= GamesToWin ? 1 : 0;

    public override void Outcome(ActivityOutcome outcome)
    {
        var team = (int)outcome.Value;
        if (team is not (0 or 1)) return;
        var golden = _points[0] >= 3 && _points[1] >= 3;
        _points[team]++;
        Cue("point", team);
        if (!golden && _points[team] < 4) return;
        _games[team]++;
        _points[0] = _points[1] = 0;
        Cue("game", team);
        Score = _games[0] - _games[1];
        if (_games[team] >= GamesToWin) Finish(Score);
    }
}

/// <summary>The big wheel: two slow laps, only to look around.</summary>
public sealed class WheelRun : ActivityRun
{
    public const double Omega = 0.12;
    public const double Duration = 2 * Math.PI * 2 / Omega;
    private double _time;

    public override void Tick(in RunContext context)
    {
        _time += context.Delta;
        if (_time >= Duration) Finish(1);
    }
}

/// <summary>Free diving: hold Down to sink, Up to rise. No harm: out of breath you float up. Ends by quitting.</summary>
public sealed class DiveRun : ActivityRun
{
    private const double MinWater = 1.2, FloorGap = 0.4, MaxDepth = 12, Sink = 1.5, Rise = 2.2, PanicRise = 3.4,
        Air = 28, Refill = 8, Surface = 0.25, Again = 0.3;
    private bool _forced;

    public double Depth { get; private set; }
    public double Breath { get; private set; } = 1;

    public override void Tick(in RunContext context)
    {
        var water = context.World.WaterDepth(context.Position.X, context.Position.Y);
        var max = water < MinWater ? 0 : Math.Min(MaxDepth, water - FloorGap);
        var surface = Depth <= Surface;
        if (_forced && surface) _forced = false;
        var down = Holding(Buttons.Down);
        if (_forced) Depth -= PanicRise * context.Delta;
        else if (down && max > 0 && (Breath >= Again || (!surface && Breath > 0))) Depth += Sink * context.Delta;
        else if (Holding(Buttons.Up) || (!down && Depth > 0)) Depth -= (Holding(Buttons.Up) ? Rise : Rise * 0.45) * context.Delta;
        Depth = Math.Max(0, Math.Min(Depth, max));
        if (Depth > Surface)
        {
            Breath = Math.Max(0, Breath - context.Delta / Air);
            if (Breath <= 0 && !_forced) { _forced = true; Cue("breathless"); }
        }
        else Breath = Math.Min(1, Breath + context.Delta * Refill / Air);
        Score = Math.Max(Score, Depth);
    }
}
