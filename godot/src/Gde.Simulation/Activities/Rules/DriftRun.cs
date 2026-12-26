using Gde.Core;

namespace Gde.Activities;

/// <summary>Sliding in a zone, measured from the driver's own movement: the angle between velocity and heading.</summary>
public sealed class DriftRun(RunSetup setup) : ActivityRun
{
    private const double MinSlip = 0.2, MinSpeed = 9, Grace = 0.8, Step = 2.5, Rate = 9, SlipCap = 1.2, MaxRun = 90, ExitGrace = 3;
    private const int MaxMultiplier = 5;
    private WorldPos? _last;
    private double _time, _outside, _gap, _sliding, _chain, _total;
    private int _flips, _sign;
    private bool _inChain, _any;

    public int Multiplier { get; private set; } = 1;

    public void Crash()
    {
        _chain = _sliding = _gap = 0;
        _flips = _sign = 0;
        _inChain = false;
        Multiplier = 1;
        Cue("crash");
    }

    public override void Tick(in RunContext context)
    {
        _time += context.Delta;
        double speed = 0, slip = 0;
        if (_last is { } last)
        {
            var dx = context.Position.X - last.X;
            var dy = context.Position.Y - last.Y;
            speed = Math.Sqrt(dx * dx + dy * dy) / context.Delta;
            if (speed > 80) speed = 0; // a jump, not driving
            else if (speed > 1) slip = Math.IEEERemainder(Math.Atan2(dy, dx) - context.Heading, Math.PI * 2);
            if (Math.Abs(slip) > Math.PI / 2) slip = 0; // reversing
        }
        _last = context.Position;

        if (Math.Abs(slip) >= MinSlip && speed >= MinSpeed)
        {
            if (!_inChain) { _inChain = _any = true; _sliding = 0; _flips = 0; }
            _gap = 0;
            _sliding += context.Delta;
            var sign = Math.Sign(slip);
            if (_sign != 0 && sign != _sign) _flips++;
            _sign = sign;
            Multiplier = Math.Min(MaxMultiplier, 1 + (int)(_sliding / Step) + _flips);
            _chain += speed * Math.Min(Math.Abs(slip), SlipCap) * Rate * Multiplier * context.Delta;
        }
        else if (_inChain && (_gap += context.Delta) >= Grace) Bank();

        Score = _total + Math.Round(_chain);
        var zone = setup.Definition;
        _outside = context.Position.DistanceTo(new WorldPos(zone.X, zone.Y)) > zone.Reach ? _outside + context.Delta : 0;
        if (_time < MaxRun && _outside <= ExitGrace) return;
        if (_inChain) Bank();
        Finish(_total, failed: !_any);
    }

    private void Bank()
    {
        var points = Math.Round(_chain);
        _total += points;
        Cue("banked", points);
        _chain = _sliding = _gap = 0;
        _flips = _sign = 0;
        _inChain = false;
        Multiplier = 1;
    }
}
