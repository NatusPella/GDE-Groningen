using Gde.Core;

namespace Gde.Activities;

/// <summary>
/// Shuffleboard in the village cafe: thirty stones at four gates. A is the aim across the board (-1..1), C the power.
/// A stone that is too soft stays on the board, one that is too hard bounces back. Every row of one stone in each gate
/// is worth twenty; what is left over counts the number of its gate.
/// </summary>
public sealed class SjoelRun(RunSetup setup) : ActivityRun
{
    public const int Stones = 30;
    public const double MinPower = 0.4, MaxPower = 0.9, Width = 0.13;
    /// <summary>The gates from left to right: where they are and what they count.</summary>
    public static readonly (double At, int Value)[] Gates = [(-0.6, 2), (-0.2, 3), (0.2, 4), (0.6, 1)];
    private const double Pause = 0.35;
    private readonly DeterministicRandom _random = new(setup.Seed);
    private readonly int[] _in = new int[4];
    private double _wait;
    private int _taken;

    public int Taken => _taken;
    public int In(int gate) => _in[gate];

    public static int Total(int[] counts)
    {
        var rows = counts.Min();
        var total = rows * 20;
        for (var i = 0; i < counts.Length; i++) total += (counts[i] - rows) * Gates[i].Value;
        return total;
    }

    public override void Press(ActivityPress press, in RunContext context)
    {
        if (Done || _wait > 0 || _taken >= Stones || press.Button != Buttons.Primary) return;
        var spread = setup.Difficulty switch { Difficulty.Relaxed => 0.14, Difficulty.Hard => 0.24, _ => 0.18 };
        var power = Math.Clamp(press.C, 0, 1);
        var at = Math.Clamp(press.A, -1, 1) + (_random.NextDouble() * 2 - 1) * spread;
        var gate = -1;
        if (power is >= MinPower and <= MaxPower)
            for (var i = 0; i < Gates.Length; i++)
                if (Math.Abs(at - Gates[i].At) <= Width) gate = i;
        _taken++;
        _wait = Pause;
        if (gate >= 0) _in[gate]++;
        Score = Total(_in);
        Cue(gate >= 0 ? "stone" : power < MinPower ? "short" : power > MaxPower ? "back" : "beside", gate);
    }

    public override void Tick(in RunContext context)
    {
        if (_wait > 0 && (_wait -= context.Delta) <= 0 && _taken >= Stones) Finish(Score);
    }
}
