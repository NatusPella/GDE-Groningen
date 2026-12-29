using Gde.Core;

namespace Gde.Activities;

/// <summary>
/// Five shots with the milk churn. Hold Secondary to pour water, then Primary lights the gas with A the aim
/// (radians) and B the elevation. Simulated in the field's own frame (u forward, v right).
/// </summary>
public sealed class CarbidRun : ActivityRun
{
    private const double FieldX = 1683.9, FieldY = -4025.98, FieldRot = -1.5875, PourRate = 0.5, G = 9.81, Drag = 0.0035,
        WindPush = 0.35, MouthPivot = -0.26, MouthRadius = 0.6, MouthZ = 0.643;
    private const int Shots = 5, Substeps = 4;

    private enum Phase { Aim, Gas, Flight, Pause }

    public sealed class Target(string kind, double u, double v, int on = -1)
    {
        public string Kind { get; } = kind;
        public double U { get; } = u;
        public double V { get; } = v;
        public int On { get; } = on;
        public bool Hit { get; set; }
        public int Points => Kind == "bale" ? 10 : Kind == "drum" ? 20 : 40;
        public (double HalfU, double HalfV, double H) Size => Kind == "bale" ? (0.66, 0.6, 1.32) : Kind == "drum" ? (0.3, 0.3, 0.88) : (0.35, 0.7, 2.4);
        public double Z => On >= 0 ? 1.32 : 0;
    }

    private readonly Target[] _targets =
    [
        new("bale", 15, 3), new("bale", 32, -4), new("bale", 38, 5), new("bale", 47, -1),
        new("drum", 47, -1, 3), new("bale", 55, 6), new("bale", 73, -5),
        new("bale", 81, 3), new("drum", 81, 3, 7), new("drum", 89, -3), new("doll", 96, 4),
    ];
    private readonly DeterministicRandom _random;
    private Phase _phase;
    private double _water, _gasTime, _rise, _peak, _windU, _windV, _timer;
    private double _u, _v, _z, _vu, _vv, _vz;
    private bool _wet;
    private int _shot;

    public IReadOnlyList<Target> Targets => _targets;
    public int Shot => _shot;
    public double Water => _water;
    public double Gas => _phase == Phase.Gas ? GasAt(_gasTime) : 0;
    public double Rise => _rise;
    public (double U, double V, double Z) Lid => (_u, _v, _z);
    /// <summary>Wind along and across the field, m/s; positive across is to the right.</summary>
    public (double U, double V) Wind => (_windU, _windV);
    /// <summary>Wind force as the board says it.</summary>
    public int WindForce => (int)Math.Round(Math.Abs(_windV) * 1.2 + Math.Abs(_windU) * 0.5);

    /// <summary>Where the lid would land when lit right now, without the targets in the way; null without gas.</summary>
    public (double U, double V)? Landing(double yaw, double elevation)
    {
        if (_phase != Phase.Gas) return null;
        var gas = GasAt(_gasTime);
        if (gas < 0.12) return null;
        var (u, v, z, vu, vv, vz) = Launch(_gasTime < _rise * 0.72 ? gas * 0.6 : gas, false, yaw, elevation);
        const double h = 1.0 / 60;
        for (var i = 0; i < 9 * 60 && z > 0.04; i++)
        {
            double ru = vu - _windU, rv = vv - _windV, speed = Math.Sqrt(ru * ru + rv * rv + vz * vz);
            vu -= (Drag * speed * ru - WindPush * _windU * 0.2) * h;
            vv -= (Drag * speed * rv - WindPush * _windV * 0.2) * h;
            vz -= (G + Drag * speed * vz) * h;
            u += vu * h;
            v += vv * h;
            z += vz * h;
        }
        return (u, v);
    }

    private static (double U, double V, double Z, double Vu, double Vv, double Vz) Launch(double power, bool dud, double yaw, double elevation)
    {
        yaw = Math.Clamp(yaw, -0.42, 0.42);
        elevation = Math.Clamp(elevation, 0.26, 0.8);
        var r = MouthPivot + MouthRadius * Math.Cos(elevation);
        var speed = dud ? 3 : 14 + 24 * power;
        return (Math.Cos(yaw) * r, Math.Sin(yaw) * r, MouthZ + MouthRadius * Math.Sin(elevation),
            Math.Cos(yaw) * speed * Math.Cos(elevation), Math.Sin(yaw) * speed * Math.Cos(elevation), speed * Math.Sin(elevation));
    }

    public CarbidRun(RunSetup setup)
    {
        _random = new DeterministicRandom(setup.Seed);
        NewWind();
    }

    private void NewWind() => (_windV, _windU) = (_random.NextDouble() * 5.2 - 2.6, _random.NextDouble() * 2.4 - 1.2);

    private double GasAt(double t)
    {
        if (t < _rise) { var k = t / _rise; return _peak * k * k * (3 - 2 * k); }
        return t < _rise + 1.1 ? _peak : Math.Max(0, _peak - 0.28 * (t - _rise - 1.1));
    }

    public override void Press(ActivityPress press, in RunContext context)
    {
        if (Done || _phase != Phase.Gas || press.Button != Buttons.Primary) return;
        var gas = GasAt(_gasTime);
        var dud = gas < 0.12;
        var early = !dud && _gasTime < _rise * 0.72;
        var power = early ? gas * 0.6 : gas;
        (_u, _v, _z, _vu, _vv, _vz) = Launch(power, dud, press.A, press.B);
        (_phase, _timer, _wet) = (Phase.Flight, 0, false);
        Cue(dud ? "dud" : early ? "early" : "bang", power);
    }

    public override void Tick(in RunContext context)
    {
        var dt = context.Delta;
        switch (_phase)
        {
            case Phase.Aim:
                if (Holding(Buttons.Secondary)) _water = Math.Min(1, _water + PourRate * dt);
                else if (_water > 0)
                {
                    _peak = _water <= 0.65 ? 0.2 + 0.8 * (_water / 0.65) : Math.Max(0.3, 1 - (_water - 0.65) * 1.9);
                    _rise = 2.2 + (1 - _water) * 1.4;
                    (_phase, _gasTime) = (Phase.Gas, 0);
                    if (_water > 0.9) Cue("too_wet");
                }
                break;
            case Phase.Gas:
                _gasTime += dt;
                if (_gasTime > _rise && GasAt(_gasTime) < 0.08) { Cue("gas_gone"); Next(); }
                break;
            case Phase.Flight:
                _timer += dt;
                if (Fly(dt, context.World) || _timer > 9)
                {
                    var distance = Math.Sqrt(_u * _u + _v * _v);
                    if (!_wet) Score += Math.Floor(distance / 10);
                    Cue(_wet ? "splash" : "landed", Math.Round(distance));
                    Next();
                }
                break;
            case Phase.Pause:
                if ((_timer -= dt) > 0) break;
                if (_shot >= Shots) Finish(Score);
                else { _phase = Phase.Aim; NewWind(); }
                break;
        }
    }

    private void Next()
    {
        _shot++;
        (_phase, _timer, _water) = (Phase.Pause, 1.6, 0);
    }

    // returns true when the lid lies still
    private bool Fly(double dt, IActivityWorld world)
    {
        var h = dt / Substeps;
        for (var step = 0; step < Substeps; step++)
        {
            var ru = _vu - _windU;
            var rv = _vv - _windV;
            var speed = Math.Sqrt(ru * ru + rv * rv + _vz * _vz);
            if (_z > 0.05)
            {
                _vu -= (Drag * speed * ru - WindPush * _windU * 0.2) * h;
                _vv -= (Drag * speed * rv - WindPush * _windV * 0.2) * h;
                _vz -= (G + Drag * speed * _vz) * h;
            }
            _u += _vu * h;
            _v += _vv * h;
            _z += _vz * h;
            HitTargets();
            if (_z > 0.04) continue;
            var x = FieldX + Math.Cos(FieldRot) * _u - Math.Sin(FieldRot) * _v;
            var y = FieldY + Math.Sin(FieldRot) * _u + Math.Cos(FieldRot) * _v;
            _wet = world.IsWater(x, y);
            _z = 0;
            return true;
        }
        return false;
    }

    private void HitTargets()
    {
        for (var i = 0; i < _targets.Length; i++)
        {
            var t = _targets[i];
            var (hu, hv, height) = t.Size;
            if (t.Hit || Math.Abs(_u - t.U) > hu + 0.45 || Math.Abs(_v - t.V) > hv + 0.45 || _z < t.Z - 0.1 || _z > t.Z + height + 0.3) continue;
            t.Hit = true;
            var points = t.Points;
            // what stands on top falls with it
            foreach (var top in _targets)
                if (!top.Hit && top.On == i) { top.Hit = true; points += top.Points; }
            _vu *= -0.25;
            _vv *= -0.25;
            _vz = Math.Abs(_vz) * 0.3 + 1;
            Score += points;
            Cue("hit:" + t.Kind, points);
            return;
        }
    }
}
