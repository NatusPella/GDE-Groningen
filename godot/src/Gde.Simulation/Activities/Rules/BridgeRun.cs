namespace Gde.Activities;

/// <summary>
/// The race under the eleven bridges against Jelle (game/js/pg_bruggenrace.js): one lap of the Diepenring, every bridge in
/// order. Jelle follows the same line at a steady pace. Bronze is finishing, silver is winning, gold is winning fast; only a
/// win pays, each tier once.
/// </summary>
public sealed class BridgeRun(RunSetup setup) : CheckpointRun(setup)
{
    public const double Pace = 8.3, Limit = 720;

    /// <summary>Metres along the line from the first bridge to the finish.</summary>
    private double Length => Enumerable.Range(1, Route.Points.Length - 1).Sum(Leg);

    private double Leg(int i)
    {
        var (a, b) = (Route.Points[i - 1], Route.Points[i]);
        return Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y));
    }

    /// <summary>Where Jelle is along the line now, in metres from the first bridge.</summary>
    public double Jelle => Math.Min(Length, Pace * Time);
    public bool JelleWins => Jelle >= Length;

    private int? _medal;
    public override int? Medal => _medal;

    public override void Tick(in RunContext context)
    {
        base.Tick(context);
        if (!Done && Time >= Limit) Finish(Time, failed: true);
    }

    protected override void Arrive()
    {
        var won = !JelleWins;
        _medal = !won ? 1 : Time <= Length / (Pace * 1.07) ? 3 : 2;
        Cue(won ? "won" : "jelle_wins");
        Finish(Time);
    }
}
