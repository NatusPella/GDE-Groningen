using Gde.Core;

namespace Gde.Activities;

/// <summary>Five penalties. A is the aim across (-1..1 between the posts), B the height (1 is the bar), C the power.</summary>
public sealed class PenaltyRun(RunSetup setup) : ActivityRun
{
    private const int Shots = 5;
    private const double MaxAcross = 1.45, MaxHeight = 1.35, BestPower = 0.78, Pause = 1.5;
    private readonly DeterministicRandom _random = new(setup.Seed);
    private double _wait;
    private int _taken;

    public int Taken => _taken;

    public override void Press(ActivityPress press, in RunContext context)
    {
        if (Done || _wait > 0 || press.Button != Buttons.Primary) return;
        var (spread, reads) = setup.Difficulty switch
        {
            Difficulty.Relaxed => (0.07, 0.15),
            Difficulty.Hard => (0.18, 0.42),
            _ => (0.12, 0.28),
        };
        var power = Math.Clamp(press.C, 0, 1);
        var total = spread + Math.Abs(power - BestPower) * 0.9 + (power < 0.2 ? 0.2 : 0);
        var u = Math.Clamp(press.A, -MaxAcross, MaxAcross) + (_random.NextDouble() * 2 - 1) * total;
        var v = Math.Max(0.02, Math.Clamp(press.B, 0, MaxHeight) + (_random.NextDouble() * 2 - 1) * total * 0.8);
        int dive;
        if (_random.NextDouble() < reads && Math.Abs(press.A) > 0.18) dive = Math.Sign(press.A);
        else
        {
            var r = _random.NextDouble();
            dive = r < 0.4 ? -1 : r < 0.8 ? 1 : 0;
        }
        var reach = dive == 0 ? 0.5 : 0.56;
        if (v > 0.72) reach *= dive == 0 ? 0.65 : 0.55;
        if (power < 0.4) reach += 0.3;
        var outcome = Math.Abs(Math.Abs(u) - 1) < 0.045 && v <= 1.04 ? "post"
            : Math.Abs(v - 1) < 0.045 && Math.Abs(u) <= 1 ? "bar"
            : Math.Abs(u) > 1 ? "wide"
            : v > 1 ? "over"
            : Math.Abs(u - dive * 0.62) <= reach ? "save"
            : "goal";
        if (outcome == "goal") Score++;
        _taken++;
        _wait = Pause;
        Cue(outcome, dive);
    }

    public override void Tick(in RunContext context)
    {
        if (_wait > 0 && (_wait -= context.Delta) <= 0 && _taken >= Shots) Finish(Score);
    }
}
