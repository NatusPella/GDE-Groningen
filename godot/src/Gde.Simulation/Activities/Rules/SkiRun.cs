using Gde.Progress;
namespace Gde.Activities;

/// <summary>Water skiing: AxisX steers, AxisY spins, Jump over the wake, Grab in the air, round the buoys.</summary>
public sealed class SkiRun : ActivityRun
{
    private const double Len = 480, Rope = 14, BoatSpeed = 11, RampTime = 4, HalfWidth = 26, Swing = 7, SwingLength = 55,
        Wake = 7, Pull = 1.1, Damp = 0.9, Steer = 13, JumpBuffer = 0.4, GateEvery = 60, GateFirst = 50, GateSide = 14,
        GateSlack = 2, Gravity = 9.8, SpinRate = 4.2, FallTime = 1.8, RopeMax = 22;
    private const int Tries = 3;
    private double _time, _boat = Rope, _boatSpeed, _lane, _lateral, _z, _vz, _airTime, _spin, _jumpIn, _fall, _cool;
    private bool _air, _grab, _bigJump;
    private int _multiplier = 1, _falls, _gate;

    public double Distance => Math.Max(0, _boat - Rope);
    public double Lane => _lane;
    public double Height => _z;

    private static double BoatLane(double s) => Swing * Math.Sin(s / SwingLength);

    public override void Press(ActivityPress press, in RunContext context)
    {
        if (press.Button == Buttons.Jump) _jumpIn = JumpBuffer;
    }

    public override void Tick(in RunContext context)
    {
        var dt = context.Delta;
        _time += dt;
        _boatSpeed += ((_time >= 0.6 ? BoatSpeed : 0) - _boatSpeed) * Math.Min(1, dt / (RampTime / 3));
        _boat += _boatSpeed * dt;
        var s = _boat - Rope;
        var boat = BoatLane(s);
        if (_fall > 0)
        {
            _fall -= dt;
            _lane += (boat - _lane) * Math.Min(1, dt * 3);
            End(s);
            Report(context);
            return;
        }
        _cool = Math.Max(0, _cool - dt);
        _jumpIn = Math.Max(0, _jumpIn - dt);
        var before = _lane - boat;
        _lateral += (_air ? -Damp * 0.3 * _lateral : AxisX * Steer - Pull * before - Damp * _lateral) * dt;
        _lane += _lateral * dt;
        var rel = _lane - boat;
        var crossed = (Math.Abs(before) < Wake) != (Math.Abs(rel) < Wake);
        if (!_air && crossed && Math.Abs(rel) > Math.Abs(before) && Math.Abs(_lateral) > 3 && _jumpIn > 0 && _cool <= 0)
        {
            _vz = 3.6 + 0.35 * Math.Abs(_lateral);
            _air = true;
            _z = 0.01;
            _airTime = _spin = _jumpIn = 0;
            _grab = false;
            Cue("jump", _vz);
        }
        if (_air)
        {
            _airTime += dt;
            _vz -= Gravity * dt;
            _z += _vz * dt;
            _spin += AxisY * SpinRate * dt;
            if (Holding(Buttons.Grab) && !_grab && _z > 0.4) { _grab = true; Cue("grab"); }
            if (_z <= 0 && _vz < 0) Land();
        }
        if (Math.Abs(_lane) > HalfWidth || (Math.Abs(_lane - boat) > RopeMax && !_air)) Fall();
        for (var at = GateFirst + _gate * GateEvery; at < Len - 20 && s >= at; at += GateEvery)
        {
            var side = _gate++ % 2 == 0 ? 1 : -1;
            if (_lane * side >= GateSide - GateSlack)
            {
                Score += 120 * _multiplier;
                Cue("gate", 120 * _multiplier);
            }
            else Cue("miss", side);
        }
        End(s);
        Report(context);
    }

    private void Report(in RunContext context)
    {
        if (Done && _bigJump) Events.Add(new AchievementEarned(context.Player, "ski_sprong"));
    }

    private void Land()
    {
        var turns = _spin / Math.PI;
        _air = false;
        _z = _vz = 0;
        if (Math.Abs(turns - Math.Round(turns)) >= 0.28) { Fall(); return; }
        var points = Math.Round(_airTime * 50 + Math.Round(Math.Abs(turns)) * 100 + (_grab ? 60 : 0)) * _multiplier;
        Score += points;
        if (_multiplier < 3) _multiplier++;
        // a turn and a grab in one long jump
        _bigJump |= Math.Abs(Math.Round(turns)) >= 1 && _grab && _airTime > 0.9;
        _cool = 1.5;
        _spin = 0;
        _grab = false;
        Cue("land", points);
    }

    private void Fall()
    {
        _falls++;
        _fall = FallTime;
        Score = Math.Max(0, Score - 50);
        _multiplier = 1;
        _air = _grab = false;
        _z = _vz = _lateral = _spin = 0;
        Cue("fall", _falls);
        if (_falls >= Tries) Finish(Math.Round(Score));
    }

    private void End(double s)
    {
        if (!Done && s >= Len) Finish(Math.Round(Score + s / 4));
    }
}
