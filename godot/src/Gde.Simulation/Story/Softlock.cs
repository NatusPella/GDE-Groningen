namespace Gde.Story;

public enum StallAction { None, Hint, Bring, OfferSkip }

/// <summary>
/// The safety net under a story step that gets stuck (game/js/softlock.js): somebody who keeps trying and does not
/// come closer to the goal first gets a hint, later the question whether to be taken to the goal or to skip. Nothing happens without
/// a yes. It watches one player on their own machine, so in multiplayer everybody has their own.
/// </summary>
public sealed class StallWatch
{
    public const double HintSeconds = 120, AssistSeconds = 240, AgainSeconds = 120, NearSeconds = 240;
    public const double MoveMetres = 12, NearRing = 150, NearGoal = 60, InputGrace = 10, AwayMetres = 80;

    private string _step = "";
    private double _x, _y, _best, _still, _next = HintSeconds, _idle, _near;
    private bool _nearAsked, _hinted;

    /// <param name="busy">A menu, film, game or job is on: the clock waits.</param>
    /// <param name="trying">Somebody is pressing something; standing still with hands off builds up nothing.</param>
    /// <param name="goal">Metres to the goal of the step; infinity when it has no place.</param>
    public StallAction Step(double seconds, string step, double x, double y, bool busy, bool trying, double goal, bool canSkip)
    {
        seconds = Math.Clamp(seconds, 0, 1);
        if (step != _step)
        {
            (_step, _x, _y, _best, _near, _nearAsked) = (step, x, y, goal, 0, false);
            Reset();
        }
        // close to a goal only getting closer counts: walking in circles is being stuck too. Without one, moving does;
        // and far from it whoever covers ground is simply under way, to a race or the long way round.
        var moved = (x - _x) * (x - _x) + (y - _y) * (y - _y);
        var progress = !double.IsFinite(goal) ? moved > MoveMetres * MoveMetres
            : goal < _best - MoveMetres || goal > NearRing && moved > AwayMetres * AwayMetres;
        if (progress)
        {
            (_x, _y, _best) = (x, y, goal);
            Reset();
        }
        if (busy || step.Length == 0) return StallAction.None;
        _idle = trying ? 0 : _idle + seconds;
        if (_idle > InputGrace) return StallAction.None;
        // circling a goal that cannot be reached never stands still
        _near = goal <= NearRing ? _near + seconds : 0;
        if (!_nearAsked && _near >= NearSeconds)
        {
            _nearAsked = true;
            return Assist(goal, canSkip);
        }
        if ((_still += seconds) < _next) return StallAction.None;
        _next = _hinted ? _next + AgainSeconds : AssistSeconds;
        if (_hinted) return Assist(goal, canSkip);
        _hinted = true;
        return StallAction.Hint;
    }

    /// <summary>"No, I am looking around": the clock starts over.</summary>
    public void Reset() => (_still, _next, _hinted) = (0, HintSeconds, false);

    private static StallAction Assist(double goal, bool canSkip) =>
        double.IsFinite(goal) && goal > NearGoal ? StallAction.Bring : canSkip ? StallAction.OfferSkip : StallAction.Hint;
}
