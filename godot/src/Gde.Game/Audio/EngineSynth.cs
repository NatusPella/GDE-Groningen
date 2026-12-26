namespace Gde.Game.Audio;

/// <summary>Engine families, in the order of the profiles below (audio.js engineKind).</summary>
public enum EngineKind { Petrol, Hero, Diesel, Moped, Outboard, V8, Van, EStep, SportBike, NakedBike, Single, Electric, Tuned }

public static class Gearbox
{
    private static readonly double[] CarTops = [0.15, 0.3, 0.48, 0.7, 1.05], BusTops = [0.22, 0.45, 0.72, 1.05];
    private static readonly double[] Idle = [800, 850, 600, 1700, 900, 750, 750, 0, 1300, 1200, 1000, 1800, 900];
    private static readonly double[] Red = [6200, 6200, 2300, 8000, 5500, 7000, 4300, 48000, 13000, 10000, 7500, 12000, 7500];
    private static readonly double[] Level = [0.38, 0.4, 0.38, 0.2, 0.36, 0.38, 0.38, 0.24, 0.4, 0.4, 0.38, 0.2, 0.5];

    public static double IdleRpm(EngineKind kind) => Idle[(int)kind];
    public static double RedRpm(EngineKind kind) => Red[(int)kind];
    public static double OutputLevel(EngineKind kind) => Level[(int)kind];

    /// <summary>Revs from speed, gear and throttle (audio.js engineRpm); updates the gear.</summary>
    public static double Rpm(EngineKind kind, double speed, double maxSpeed, double throttle, ref int gear)
    {
        double idle = IdleRpm(kind), red = RedRpm(kind), abs = Math.Abs(speed), max = maxSpeed > 0 ? maxSpeed : 30, frac = abs / max;
        switch (kind)
        {
            case EngineKind.Moped: return throttle > 0 ? 3800 + 3400 * Math.Min(1, frac) : idle + 1800 * Math.Min(1, frac);
            case EngineKind.Electric: return 1800 + 9500 * Math.Min(1, abs / (max * 0.7));
            case EngineKind.EStep: return 2400 + 42000 * Math.Min(1, abs / 10);
            case EngineKind.Outboard: return idle + (red - idle) * (throttle != 0 ? 0.35 + 0.6 * Math.Min(1, frac) : frac * 0.4);
        }
        if (speed < -0.2)
        {
            gear = 0;
            return idle + (red * 0.7 - idle) * Math.Clamp(abs / (max * 0.25), 0, 1);
        }
        var tops = kind == EngineKind.Diesel ? BusTops : CarTops;
        gear = Math.Min(gear, tops.Length - 1);
        while (gear < tops.Length - 1 && frac > tops[gear]) gear++;
        while (gear > 0 && frac < tops[gear - 1] - 0.04) gear--;
        var rpm = Math.Max(idle, red * 0.93 * frac / tops[gear]);
        if (gear == 0 && throttle > 0 && abs < 4) rpm = Math.Max(rpm, idle + (kind == EngineKind.Diesel ? 300 : 700) * (1 - abs / 4));
        return rpm;
    }
}

/// <summary>
/// The player's engine plus tyre and wind noise, ported from sfx/engineworklet.js (mono): harmonics of the firing rate shaped by
/// a body and exhaust formant, gated exhaust rasp, and filtered noise for the road. Renders without allocating.
/// </summary>
public sealed class EngineSynth(double sampleRate)
{
    private const int Harmonics = 24;
    private const double MaxFrequency = 4200;

    private sealed record Profile(double Fpr, double Idle, double Red, double Odd, double Tilt, double CoastCorner, double LoadCorner,
        double Body, double BodyWidth, double BodyBoost, double Exhaust, double ExhaustWidth, double ExhaustBoost, double ExhaustRise,
        double Rasp, double Out, double Crank);

    private static readonly Profile[] Profiles =
    [
        new(2, 800, 6200, 0.1, 0.75, 450, 1500, 150, 110, 0.9, 380, 220, 0.8, 180, 0.2, 0.5, 0.6),
        new(2, 850, 6200, 0.2, 0.7, 420, 1400, 135, 100, 1.0, 330, 200, 0.9, 160, 0.28, 0.5, 0.8),
        new(3, 600, 2300, 0.12, 0.85, 300, 900, 95, 70, 1.0, 260, 160, 0.6, 90, 0.14, 0.55, 0.9),
        new(1, 1700, 8000, 0.22, 1.35, 380, 900, 170, 120, 0.8, 420, 200, 0.6, 120, 0.05, 0.3, 0.35),
        new(2, 900, 5500, 0.15, 0.85, 320, 800, 130, 100, 0.6, 300, 160, 0.4, 80, 0.08, 0.5, 0.5),
        new(4, 750, 7000, 0.26, 0.7, 480, 1700, 120, 100, 1.0, 320, 200, 0.9, 200, 0.26, 0.5, 0.55),
        new(2, 750, 4300, 0.08, 0.8, 380, 1100, 140, 110, 0.8, 340, 200, 0.6, 120, 0.15, 0.5, 0.8),
        new(2, 2400, 48000, 0.35, 1.7, 2200, 3600, 700, 300, 0.4, 1500, 500, 0.5, 300, 0, 0.3, 0.05),
        new(4, 1300, 13000, 0.18, 0.62, 700, 2600, 200, 140, 0.7, 520, 260, 0.9, 260, 0.3, 0.5, 0.5),
        new(2, 1200, 10000, 0.3, 0.8, 500, 1800, 140, 100, 1.0, 360, 200, 1.0, 200, 0.24, 0.5, 0.6),
        new(1, 1000, 7500, 0.35, 0.65, 380, 1200, 110, 90, 1.1, 300, 180, 0.8, 120, 0.12, 0.5, 0.9),
        new(2, 1800, 12000, 0.3, 1.5, 1200, 2400, 400, 250, 0.4, 900, 400, 0.4, 200, 0, 0.3, 0.05),
        new(2, 900, 7500, 0.3, 0.6, 600, 2200, 160, 110, 0.8, 450, 260, 1.5, 260, 0.5, 0.5, 0.5),
    ];

    private struct Biquad
    {
        private double _b0, _b1, _b2, _a1, _a2, _z1, _z2;

        public void BandPass(double f, double q, double rate) => Set(f, q, rate, 0);
        public void LowPass(double f, double q, double rate) => Set(f, q, rate, 1);

        private void Set(double f, double q, double rate, int type)
        {
            var w = Math.Tau * Math.Min(f, rate * 0.45) / rate;
            var cs = Math.Cos(w);
            var alpha = Math.Sin(w) / (2 * q);
            var a0 = 1 + alpha;
            (_b0, _b1, _b2) = type == 0 ? (alpha / a0, 0, -alpha / a0) : ((1 - cs) / 2 / a0, (1 - cs) / a0, (1 - cs) / 2 / a0);
            (_a1, _a2) = (-2 * cs / a0, (1 - alpha) / a0);
        }

        public double Run(double x)
        {
            var y = _b0 * x + _z1;
            _z1 = _b1 * x - _a1 * y + _z2;
            _z2 = _b2 * x - _a2 * y;
            return y;
        }
    }

    private readonly double[] _weights = new double[Harmonics + 1], _end = new double[Harmonics + 1], _step = new double[Harmonics + 1];
    private Biquad _rasp, _roar, _cobbles, _wind, _grass;
    private Profile _profile = Profiles[0];
    private uint _seed = 1234;
    private double _rpm = 800, _load = 0.2, _gain, _envelope, _theta, _crankTime, _starter, _starterPhase, _pink, _roadGain;
    private bool _running, _cranking;

    public double TargetRpm { get; set; } = 800;
    public double TargetLoad { get; set; } = 0.2;
    public double TargetGain { get; set; }
    public double RoadSpeed { get; set; }
    public double RoadGain { get; set; }
    public double Cobbles { get; set; }
    public double Grass { get; set; }
    public double Wind { get; set; } = 0.4;
    public bool Running => _running;

    public void Start(EngineKind kind, bool crank)
    {
        _profile = Profiles[(int)kind];
        (_running, _cranking, _crankTime) = (true, crank, 0);
    }

    public void Stop() => (_running, _cranking) = (false, false);

    public bool Silent => !_running && _envelope < 0.002 && _roadGain < 0.001 && RoadGain <= 0;

    private double Noise()
    {
        _seed ^= _seed << 13;
        _seed ^= _seed >> 17;
        _seed ^= _seed << 5;
        return _seed / 2147483648.0 - 1;
    }

    private static double Bump(double f, double centre, double width)
    {
        var d = (f - centre) / width;
        return Math.Exp(-d * d);
    }

    private void Weights(double fundamental, double load, double revs)
    {
        var p = _profile;
        var corner = p.CoastCorner + (p.LoadCorner - p.CoastCorner) * Math.Pow(Math.Min(1, load), 0.8) * (0.45 + 0.55 * Math.Min(1, revs));
        var exhaust = p.Exhaust + p.ExhaustRise * load;
        var odd = p.Odd * (1 + 0.5 * (1 - load));
        var power = 0.0;
        for (var k = 1; k <= Harmonics; k++)
        {
            var f = fundamental * k;
            var w = 0.0;
            if (f < MaxFrequency)
            {
                var r2 = f / corner * (f / corner);
                w = (k % 2 == 1 ? odd : 1) * Math.Pow(k, -p.Tilt) / (1 + r2 * r2);
                w *= 1 + p.BodyBoost * Bump(f, p.Body, p.BodyWidth) + p.ExhaustBoost * (0.5 + 0.5 * load) * Bump(f, exhaust, p.ExhaustWidth);
                if (f > MaxFrequency * 0.75) w *= (MaxFrequency - f) / (MaxFrequency * 0.25);
            }
            _end[k] = w;
            power += w * w;
        }
        var norm = power > 1e-12 ? 1 / Math.Sqrt(power) : 0;
        for (var k = 1; k <= Harmonics; k++) _end[k] *= norm;
    }

    private double Slew(double tau) => 1 - Math.Exp(-1 / (tau * sampleRate));

    /// <summary>Renders one block; call with at most a few hundred samples so the parameters stay smooth.</summary>
    public void Render(Span<float> output)
    {
        var n = output.Length;
        var seconds = n / sampleRate;
        var p = _profile;
        double rpmTarget = TargetRpm, loadTarget = TargetLoad, envelopeTarget = _running ? 1 : 0, starterTarget = 0;
        if (_cranking)
        {
            _crankTime += seconds;
            if (_crankTime >= p.Crank) _cranking = false;
            else (rpmTarget, loadTarget, envelopeTarget, starterTarget) = (260, 0.1, 0.35, 1);
        }
        else if (!_running) (rpmTarget, loadTarget) = (p.Idle * 0.3, 0);
        // a NaN target would poison the filters for good
        if (!double.IsFinite(rpmTarget)) rpmTarget = p.Idle;
        if (!double.IsFinite(loadTarget)) loadTarget = 0;

        var revs = _rpm / p.Red;
        Weights(Math.Max(1, _rpm) / 60 * p.Fpr / 2, _load, revs);
        for (var k = 1; k <= Harmonics; k++) _step[k] = (_end[k] - _weights[k]) / n;
        _rasp.BandPass(700 + 900 * _load + 500 * Math.Min(1, revs), 0.9, sampleRate);
        var raspAmount = p.Rasp * Math.Pow(Math.Max(0, _load), 1.3) * (0.35 + 0.65 * Math.Min(1, revs)) * 3;

        var speed = double.IsFinite(RoadSpeed) ? Math.Abs(RoadSpeed) : 0;
        _roar.BandPass(200 + Math.Min(speed, 40) * 12, 0.6, sampleRate);
        _cobbles.BandPass(110, 0.8, sampleRate);
        _grass.LowPass(320, 0.7, sampleRate);
        _wind.LowPass(160 + Math.Min(speed, 45) * 20, 0.7, sampleRate);
        var roarLevel = Math.Min(0.6, speed * 0.02) * (1 - 0.4 * Grass) * 2.2;
        var cobbleLevel = Math.Min(0.5, speed * 0.03) * Cobbles * 2.5;
        var grassLevel = Math.Min(0.5, speed * 0.05) * Grass * 0.5;
        var windLevel = Math.Min(0.8, speed / 30 * (speed / 30)) * Wind;

        double kr = Slew(_running ? 0.11 : 0.25), kl = Slew(0.12), kg = Slew(0.1), ke = Slew(_running ? 0.08 : 0.18);
        var phase = Math.Tau * p.Fpr / 120 / sampleRate;
        for (var i = 0; i < n; i++)
        {
            _rpm += (rpmTarget - _rpm) * kr;
            _load += (loadTarget - _load) * kl;
            _gain += (TargetGain - _gain) * kg;
            _envelope += (envelopeTarget - _envelope) * ke;
            _roadGain += (RoadGain - _roadGain) * kg;
            var noise = Noise();
            _theta += Math.Max(0, _rpm) * phase;
            if (_theta > Math.Tau) _theta -= Math.Tau;
            double previous = 0, current = Math.Sin(_theta), twice = 2 * Math.Cos(_theta), core = 0;
            for (var k = 1; k <= Harmonics; k++)
            {
                _weights[k] += _step[k];
                core += _weights[k] * current;
                (previous, current) = (current, twice * current - previous);
            }
            core *= 0.55 + 0.45 * _load;
            var rasp = raspAmount > 0.001 ? _rasp.Run(noise) * Math.Max(0, core) * raspAmount : 0;
            _starter += (starterTarget - _starter) * 0.0016;
            if (_starter > 1e-4)
            {
                _starterPhase += Math.Tau / sampleRate;
                core = core * (1 - 0.4 * _starter + 0.4 * _starter * Math.Sin(_starterPhase * 9)) + Math.Sin(_starterPhase * 240) * 0.1 * _starter;
            }
            var engine = (core + rasp * 0.9) * (0.5 + 0.5 * Math.Min(1, _rpm / p.Red * 1.4)) * _envelope * _gain * p.Out;

            _pink = _pink * 0.8 + noise * 0.2;
            var road = _roar.Run(_pink) * roarLevel + _cobbles.Run(_pink) * cobbleLevel + _grass.Run(noise) * grassLevel + _wind.Run(noise) * windLevel;
            output[i] = (float)Math.Clamp(engine * 0.9 + road * _roadGain, -1, 1);
        }
        Array.Copy(_end, _weights, _end.Length);
    }
}
