namespace Gde.Activities;

public enum VaultPhase { Run, Grab, Climb, Flight }

/// <summary>
/// The pole vault duel after the story (game/js/pg_fierljep.js): three jumps against Jelle. Press Primary as the
/// needle passes the middle for the run-up and the grab, then tap as fast as you can to climb.
/// </summary>
public sealed class FierljepRun : ActivityRun
{
    public const int Attempts = 3;
    private const double BonusMax = 8, GoldBonus = 6.6, ClimbSeconds = 2.2, ClimbTaps = 13, Width = 24.75;
    private readonly Random _random;
    private readonly double[] _quality = new double[3];
    private double _time, _phaseTime;
    private int _taps;
    private bool _was;

    public FierljepRun(RunSetup setup)
    {
        _random = new Random(unchecked((int)setup.Seed));
        Jelle = Width + 2.2 + 3.4 + _random.NextDouble() * 1.6;
    }

    public VaultPhase Phase { get; private set; }
    /// <summary>0 to 1; the middle is best.</summary>
    public double Needle { get; private set; }
    public double Jelle { get; }
    public double Best { get; private set; }
    public int Attempt { get; private set; }

    public override void Tick(in RunContext context)
    {
        var dt = context.Delta;
        var press = Holding(Buttons.Primary) && !_was;
        _was = Holding(Buttons.Primary);
        _phaseTime += dt;
        switch (Phase)
        {
            case VaultPhase.Run:
            case VaultPhase.Grab:
                _time += dt * (Phase == VaultPhase.Run ? 0.55 : 0.85);
                Needle = 0.5 + 0.5 * Math.Sin(_time * Math.Tau);
                // whoever does not press gets a poor step after a while
                if (!press && _phaseTime < 8) return;
                _quality[(int)Phase] = press ? Math.Clamp(1 - Math.Abs(Needle - 0.5) / 0.5, 0, 1) : 0;
                Phase++;
                (_phaseTime, _taps) = (0, 0);
                break;
            case VaultPhase.Climb:
                if (press) _taps++;
                if (_phaseTime < ClimbSeconds) return;
                _quality[2] = Math.Clamp(_taps / ClimbTaps, 0, 1);
                Jump();
                break;
            case VaultPhase.Flight:
                if (_phaseTime < 2) return;
                if (Attempt >= Attempts) End();
                else (Phase, _phaseTime) = (VaultPhase.Run, 0);
                break;
        }
    }

    private void Jump()
    {
        var quality = 0.35 * _quality[0] + 0.35 * _quality[1] + 0.3 * _quality[2];
        var wet = _quality[0] < 0.3 || _quality[1] < 0.3 || _quality[2] < 0.25;
        var distance = Width + 2.2 + BonusMax * Math.Pow(quality, 1.25);
        Attempt++;
        if (!wet) Best = Math.Max(Best, distance);
        Cue(wet ? "splash" : "landed", wet ? 0 : distance);
        (Phase, _phaseTime) = (VaultPhase.Flight, 0);
    }

    private int _medal;
    public override int? Medal => _medal;

    private void End()
    {
        _medal = Best <= 0 ? 0 : Best <= Jelle ? 1 : Best - Width - 2.2 >= GoldBonus ? 3 : 2;
        Finish(Math.Round(Best, 2), failed: Best <= 0);
    }
}

/// <summary>
/// Ome Jan's prize cow (game/js/pg_koe.js): she walks away from whoever comes close; drive her back to where you
/// started within seven minutes.
/// </summary>
public sealed class HerdRun : ActivityRun
{
    public const double Limit = 420, Home = 16, Shy = 14, Lost = 140, Distance = 300, MaxSpeed = 9.5, Acceleration = 9;
    private readonly double _fromHome;
    private double _speedX, _speedY, _time, _away;

    public HerdRun(RunSetup setup)
    {
        _fromHome = new Random(unchecked((int)setup.Seed)).NextDouble() * Math.Tau;
        (HomeX, HomeY) = (setup.Position.X, setup.Position.Y);
        (CowX, CowY) = (HomeX + Math.Cos(_fromHome) * Distance, HomeY + Math.Sin(_fromHome) * Distance);
    }

    public double HomeX { get; }
    public double HomeY { get; }
    public double CowX { get; private set; }
    public double CowY { get; private set; }

    public override void Tick(in RunContext context)
    {
        var dt = context.Delta;
        _time += dt;
        var (dx, dy) = (CowX - context.Position.X, CowY - context.Position.Y);
        var near = Math.Sqrt(dx * dx + dy * dy);
        if (near < Shy && near > 0.01)
        {
            _speedX += dx / near * Acceleration * dt;
            _speedY += dy / near * Acceleration * dt;
        }
        else
        {
            var calm = Math.Exp(-2 * dt);
            _speedX *= calm;
            _speedY *= calm;
        }
        var speed = Math.Sqrt(_speedX * _speedX + _speedY * _speedY);
        if (speed > MaxSpeed) (_speedX, _speedY) = (_speedX * MaxSpeed / speed, _speedY * MaxSpeed / speed);
        CowX += _speedX * dt;
        CowY += _speedY * dt;
        // far behind: she wanders off
        _away = near > Lost ? _away + dt : 0;
        var home = Math.Sqrt((CowX - HomeX) * (CowX - HomeX) + (CowY - HomeY) * (CowY - HomeY));
        if (home <= Home) Finish(_time);
        else if (_time >= Limit || _away > 30) Finish(_time, failed: true);
    }

    public override int? Medal => Done && !Failed ? 3 : 0;
}
