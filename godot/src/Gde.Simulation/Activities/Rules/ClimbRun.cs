using Gde.Core;

namespace Gde.Activities;

/// <summary>
/// Twelve metres up: hold Left or Right to reach and grip with that hand; arms tire, big holds rest. Option 1 is the
/// climb without a clock: nothing counts, the arms last, and at the top there is the view.
/// </summary>
public sealed class ClimbRun : ActivityRun
{
    private const double Height = 12, HalfWidth = 1.6, RowGap = 0.6, ReachTime = 0.7, AutoReach = 1.2, ReachUp = 0.85,
        ReachSide = 1.7, MinUp = 0.25, Penalty = 4, Both = 0.065, One = 0.16, Recover = 0.07, Chalk = 0.35;
    private const int Tries = 3;
    private static readonly ulong[] Seeds = [7, 8, 10, 13, 23, 28, 43, 47];

    public sealed record Hold(double H, double X, bool Big);

    private enum Grip { Free, Reach, Gripping, Missed }

    private struct Hand
    {
        public Grip State;
        public Hold? Hold, Target;
        public double Time;
        public bool WasDown, Auto;
    }

    private readonly Hand[] _hands = new Hand[2];
    private readonly Hold[] _holds;
    private double _time, _penalty, _body, _arms = 1;
    private bool _ground = true, _chalked, _started;
    private int _falls;

    public IReadOnlyList<Hold> Holds => _holds;
    public double Body => _body;
    public double Arms => _arms;
    /// <summary>The hold the left (0) or right (1) hand has or is reaching for.</summary>
    public Hold? HandHold(int hand) => _hands[hand].Target ?? _hands[hand].Hold;
    private readonly bool _free;
    public override bool Unranked => _free;

    public ClimbRun(RunSetup setup)
    {
        _free = setup.Option == 1;
        // one route per game day; a contest always climbs the first
        var rng = new DeterministicRandom(Seeds[Math.Max(0, setup.World.Day - 1) % Seeds.Length]);
        var holds = new List<Hold>();
        for (var h = 0.7; h <= Height - 0.4; h += RowGap)
        {
            var n = 3 + (rng.NextDouble() < 0.4 ? 1 : 0);
            for (var i = 0; i < n; i++)
            {
                var x = -HalfWidth + (i + 0.5 + (rng.NextDouble() - 0.5) * 0.7) / n * HalfWidth * 2;
                holds.Add(new Hold(h + (rng.NextDouble() - 0.5) * 0.16, x, rng.NextDouble() < 0.25));
            }
        }
        holds.Sort((a, b) => a.H != b.H ? a.H.CompareTo(b.H) : a.X.CompareTo(b.X));
        holds.Add(new Hold(Height, 0, true));
        _holds = holds.ToArray();
    }

    private Hold? Next(int k)
    {
        ref var you = ref _hands[1 - k];
        var anchor = you.State == Grip.Gripping ? you.Hold : you.State == Grip.Reach ? you.Target : null;
        var refH = anchor?.H ?? _body + 1.0;
        var refX = anchor?.X ?? 0;
        var min = anchor is null ? MinUp : anchor.H + 0.35;
        Hold? best = null;
        for (var i = 0; i < _holds.Length; i++)
        {
            var h = _holds[i];
            if (h == you.Hold || h == you.Target || h.H < min || h.H > refH + ReachUp || Math.Abs(h.X - refX) > ReachSide) continue;
            if (_ground && h.H > 2.4) continue;
            if (best is null || h.H < best.H - 0.01 || (Math.Abs(h.H - best.H) <= 0.01 && Math.Abs(h.X - refX) < Math.Abs(best.X - refX))) best = h;
        }
        return best;
    }

    private void Reach(int k, bool auto)
    {
        ref var hand = ref _hands[k];
        hand.Target = Next(k);
        hand.Time = 0;
        hand.Auto = auto && hand.Target is not null;
        hand.State = hand.Target is null ? Grip.Missed : Grip.Reach;
        if (hand.Target is null) hand.Hold = null;
    }

    public override void Tick(in RunContext context)
    {
        var dt = context.Delta;
        if (!_started && !Holding(Buttons.Left | Buttons.Right)) return;
        _started = true;
        _time += dt;
        if (!_free) Score = _time;
        if (Holding(Buttons.Secondary) && !_chalked) { _chalked = true; _arms = Math.Min(1, _arms + Chalk); Cue("chalk"); }
        var gripped = 0;
        var fresh = false;
        for (var k = 0; k < 2; k++)
        {
            ref var hand = ref _hands[k];
            var down = Holding(k == 0 ? Buttons.Left : Buttons.Right);
            if (hand.State == Grip.Gripping && !down) { hand.State = Grip.Free; hand.Hold = null; }
            else if (hand.State == Grip.Free && down && !hand.WasDown) Reach(k, false);
            else if (hand.State == Grip.Reach)
            {
                if (!down) { hand.State = Grip.Free; hand.Target = null; }
                else if ((hand.Time += dt) >= (hand.Auto ? AutoReach : ReachTime))
                {
                    hand.State = Grip.Gripping;
                    hand.Hold = hand.Target;
                    hand.Target = null;
                    fresh = true;
                    Cue("grip", hand.Hold!.H);
                }
            }
            else if (hand.State == Grip.Missed)
            {
                if (!down) hand.State = Grip.Free;
                else Reach(k, false);
            }
            hand.WasDown = down;
            if (hand.State == Grip.Gripping) gripped++;
        }

        var left = _hands[0].State == Grip.Gripping ? _hands[0].Hold : null;
        var right = _hands[1].State == Grip.Gripping ? _hands[1].Hold : null;
        var bigOne = left is { Big: true } || right is { Big: true };
        if (!_ground)
        {
            if (left is { Big: true } && right is { Big: true }) _arms = Math.Min(1, _arms + Recover * dt);
            else if (gripped == 2) _arms = Math.Max(0, _arms - Both * (bigOne ? 0.5 : 1) * dt);
            else if (gripped == 1) _arms = Math.Max(0, _arms - One * (bigOne ? 0.55 : 1) * dt);
        }
        if (_free) _arms = 1;
        var high = Math.Max(_hands[0].Hold?.H ?? -1, _hands[1].Hold?.H ?? -1);
        if (high >= 0)
        {
            var one = _hands[0].Hold is null || _hands[1].Hold is null;
            var target = Math.Max(0, high - 1.15 - (one ? 0.15 : 0));
            _body += (target - _body) * Math.Min(1, dt * 6);
        }
        _ground = _body < 0.25;
        if (!_ground && (gripped == 0 || _arms <= 0)) { Fall(); return; }
        if (high >= Height - 0.01) { Cue("top"); Finish(_free ? 0 : _time + _penalty); return; }
        if (!fresh && Holding(Buttons.Left) && Holding(Buttons.Right) && gripped == 2)
        {
            var a = _hands[0].Hold!;
            var d = _hands[1].Hold!;
            if (!(a.Big && d.Big && _arms < 1)) Reach(a.H <= d.H ? 0 : 1, auto: true);
        }
    }

    private void Fall()
    {
        _falls++;
        _penalty += Penalty;
        Cue("fall", _body);
        _hands[0] = default;
        _hands[1] = default;
        _ground = true;
        _body = 0;
        _arms = 1;
        _chalked = false;
        if (_falls >= Tries && !_free) Finish(_time + _penalty, failed: true);
    }
}
