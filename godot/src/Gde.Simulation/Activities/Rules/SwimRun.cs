using Gde.Progress;
namespace Gde.Activities;

/// <summary>A hundred metres: dive on the green, alternate Left and Right in rhythm, flip (Jump) at the wall.</summary>
public sealed class SwimRun : ActivityRun
{
    private const double Length = 25, IdealGap = 0.55, Impulse = 0.7, Drag = 0.5, Quad = 0.11, PerStroke = 0.009,
        Rest = 0.03, Tired = 0.25, DiveCycle = 1.4, DiveLow = 0.42, DiveHigh = 0.62, TurnWindow = 1.6, TurnLoss = 0.8;
    private const int Lengths = 4, PerfectTurns = 3;
    private double _clock, _time, _x, _speed, _lastAt = -9, _glide, _turnLoss, _stamina = 1;
    private int _direction = 1, _done, _perfect;
    private bool _swimming, _flipped;
    private Buttons _lastKey, _stroke;

    public double DiveMarker => 0.5 - 0.5 * Math.Cos(_clock / DiveCycle * Math.PI * 2);
    public double Position => _x;

    public override void Press(ActivityPress press, in RunContext context)
    {
        if (Done) return;
        if (!_swimming)
        {
            if (press.Button != Buttons.Primary) return;
            var m = DiveMarker;
            var q = m >= DiveLow && m <= DiveHigh ? 1 : Math.Clamp(1 - (m < DiveLow ? DiveLow - m : m - DiveHigh) * 3, 0, 0.9);
            _swimming = true;
            _glide = 0.6 + q * 0.9;
            _speed = q >= 0.95 ? 3.2 : 1.4 + q * 1.6;
            Cue("dive", q);
        }
        else if (press.Button is Buttons.Left or Buttons.Right) _stroke = press.Button;
        else if (press.Button == Buttons.Jump && (_direction > 0 ? Length - _x : _x) <= TurnWindow) _flipped = true;
    }

    public override void Tick(in RunContext context)
    {
        var dt = context.Delta;
        _clock += dt;
        if (!_swimming) return;
        _time += dt;
        Score = _time;
        if (_turnLoss > 0) { _turnLoss -= dt; _speed = Math.Max(_speed, 0.4); }
        if (_stroke != Buttons.None && _glide <= 0 && _turnLoss <= 0)
        {
            var gap = _time - _lastAt;
            var q = _lastKey == _stroke ? 0.12 : Math.Clamp(1 - (Math.Abs(gap - IdealGap) / IdealGap - 0.08) * 3, 0.05, 1);
            _speed += Impulse * q * (_stamina < Tired ? 0.5 : 1);
            _stamina = Math.Clamp(_stamina - PerStroke * (gap < 0.4 ? 3 : 1), 0, 1);
            _lastKey = _stroke;
            _lastAt = _time;
            Cue("stroke", q);
        }
        else if (_time - _lastAt > 0.9) _stamina = Math.Clamp(_stamina + Rest * dt, 0, 1);
        _stroke = Buttons.None;
        if (_glide > 0) _glide -= dt;
        _speed = Math.Max(0, _speed - (Drag * _speed + Quad * _speed * _speed) * dt * (_glide > 0 ? 0.35 : 1));
        _x += _direction * _speed * dt;
        if ((_direction > 0 ? Length - _x : _x) > 0) return;
        _x = _direction > 0 ? Length : 0;
        Cue("length", ++_done);
        if (_done >= Lengths)
        {
            if (_perfect >= PerfectTurns) Events.Add(new AchievementEarned(context.Player, "zwem_keer"));
            Finish(_time);
            return;
        }
        _direction = -_direction;
        if (_flipped) _perfect++;
        if (_flipped) _speed = Math.Max(_speed, 2.6);
        else { _speed = Math.Min(_speed, 0.8); _turnLoss = TurnLoss; _glide = 0.35; }
        _flipped = false;
    }
}
