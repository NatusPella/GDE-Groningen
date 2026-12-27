namespace Gde.Racing;

public enum SprintPhase { Lights, Green, Driving, Done }

/// <summary>
/// game/js/stoplichtsprint.js: 400 metres straight from the lights against one rival, one run per player. Pure rules;
/// the JavaScript game has not put it on the map yet. Feed <see cref="Step"/> once per tick.
/// </summary>
public sealed class StoplightSprint(int level = 0)
{
    public const double Length = 400, AmberGap = 0.6, FalseStartPenalty = 1, PerfectBonus = 0.1, RivalBase = 17.4, RivalPerLevel = 0.45,
        RivalMin = 12.5, GiveUp = 40;
    public const int Ambers = 3, PerfectMax = 3;

    private const double RivalReaction = 0.25;

    public SprintPhase Phase { get; private set; }
    public double Elapsed { get; private set; }
    public int Lights { get; private set; }
    public double Reaction { get; private set; } = -1;
    public bool FalseStart { get; private set; }
    public int Perfect { get; private set; }
    public double? Time { get; private set; }
    public bool Won { get; private set; }
    private double _green;

    public static double RivalTime(int level) => Math.Max(RivalMin, RivalBase - RivalPerLevel * Math.Max(0, level));

    /// <summary>Where the rival is this many seconds after green.</summary>
    public static double RivalAt(int level, double since)
    {
        var total = RivalTime(level);
        var t = Math.Max(0, since - RivalReaction);
        return Math.Min(Length, Length / (total * total) * t * t);
    }

    /// <summary>A gear change; perfect when the shift light was on.</summary>
    public void Shift(bool shiftLight)
    {
        if (Phase == SprintPhase.Driving && shiftLight && Perfect < PerfectMax) Perfect++;
    }

    public void Step(double delta, double throttle, double travelled)
    {
        if (Phase == SprintPhase.Done) return;
        Elapsed += delta;
        if (Phase == SprintPhase.Lights)
        {
            Lights = Math.Min(Ambers, (int)(Elapsed / AmberGap));
            if (Lights >= Ambers && Elapsed >= Ambers * AmberGap + 0.4) (Phase, _green) = (SprintPhase.Green, Elapsed);
            else if (throttle > 0.5 && travelled > 1) FalseStart = true;
            return;
        }
        var since = Elapsed - _green;
        if (Phase == SprintPhase.Green)
        {
            if (throttle <= 0.1 && travelled <= 0.5) return;
            (Reaction, Phase) = (Math.Max(0, since), SprintPhase.Driving);
        }
        if (travelled >= Length)
        {
            Time = Math.Max(0, since + (FalseStart ? FalseStartPenalty : 0) - Perfect * PerfectBonus);
            Won = Time < RivalTime(level) + RivalReaction;
            Phase = SprintPhase.Done;
        }
        else if (since > GiveUp) Phase = SprintPhase.Done;
    }

    /// <summary>Money for a win: more for a sharp start and clean shifts, less after a false start.</summary>
    public int Prize => Won ? 120 + (Reaction is >= 0 and < 0.3 ? 30 : 0) + 15 * Perfect - (FalseStart ? 40 : 0) : 0;
}
