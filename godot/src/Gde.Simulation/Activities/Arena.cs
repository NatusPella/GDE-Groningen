using Gde.Core;

namespace Gde.Activities;

/// <summary>
/// A game all participants share: one court, track or pitch. The session owns it, ticks it once per step and reads
/// the held controls of every seat; seats without a player (or whose player left) are played by the computer.
/// </summary>
public abstract class ActivityArena
{
    private readonly List<ArenaRun> _seats = new(8);

    public IReadOnlyList<ArenaRun> Seats => _seats;

    /// <summary>Gives a player a seat; all joins happen before the first tick.</summary>
    public ArenaRun Join(PlayerId player)
    {
        var run = NewRun();
        run.Player = player;
        run.Seat = _seats.Count;
        _seats.Add(run);
        Seated(run);
        return run;
    }

    public void Leave(ArenaRun run)
    {
        run.Gone = true;
        Vacated(run);
    }

    protected virtual ArenaRun NewRun() => new();
    protected virtual void Seated(ArenaRun run) { }
    protected virtual void Vacated(ArenaRun run) { }

    public abstract void Tick(double delta);

    /// <summary>A press of a seated player, for things that are not held (serve, pass).</summary>
    public virtual void Press(ArenaRun run, ActivityPress press) { }
}

/// <summary>One player's seat in an arena.</summary>
public class ArenaRun : ActivityRun
{
    private int? _medal;

    public PlayerId Player { get; internal set; }
    public int Seat { get; internal set; }
    public bool Gone { get; internal set; }
    public ActivityArena? Arena { get; internal set; }
    public override int? Medal => _medal;

    internal void Complete(double score, int? medal = null, bool failed = false, long? money = null)
    {
        if (Done) return;
        _medal = medal;
        Money = money;
        Finish(score, failed);
    }

    internal void Live(double score) => Score = score;
    internal void Say(string cue, double value = 0) => Cue(cue, value);
    internal void Tell(IEvent happened) => Events.Add(happened);

    public override void Press(ActivityPress press, in RunContext context) => Arena?.Press(this, press);
}
