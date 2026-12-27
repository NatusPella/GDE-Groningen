using Gde.Activities;
using Gde.Core;

namespace Gde.Football;

/// <summary>A finished training drill: the career of this player grows with it. Score is 0.5 to 1.5.</summary>
public sealed record DrillFinished(PlayerId Player, Attribute Attribute, double Score) : IEvent;

/// <summary>A thing on the training field: a cone, hoop, point or target; Done once passed, Hit when it counted.</summary>
public sealed class DrillMark(double x, double z, int side = 0)
{
    public double X = x, Z = z;
    public readonly int Side = side;
    public bool Done, Hit;
}

/// <summary>
/// The five training drills of the career (game/js/voetbaltraining.js), one per ability, in the order of
/// <see cref="Attribute"/>: dribbling slalom, shooting, passing, sprint and one against one.
/// Move with the axes; hold Primary to sprint or to charge, release it to shoot or pass.
/// </summary>
public sealed class DrillRun : ActivityRun
{
    private const double SlalomFirst = 12, SlalomGap = 10, SlalomFinish = 74, SlalomSpeed = 6.5, SlalomSprint = 8.5,
        SlalomLateral = 5.5, Touch = 1, Penalty = 1.5, SlalomPar = 13, SlalomSlow = 12, SlalomCap = 45;
    private const int Cones = 6, Shots = 5, Passes = 6, Points = 8;
    private const double ShotCap = 60, AimSpeed = 1.1, ShotCharge = 0.9, Sweet = 0.8, GoodRadius = 0.9, NetRadius = 0.3;
    private const double PassCap = 60, Hoop = 1.6, PassMax = 32, PassCharge = 1, Turn = 1.4;
    private const double PointGap = 14, Jog = 4.2, Sprint = 8.2, Drain = 0.24, Regain = 0.16, Blown = 2.8, Back = 0.3, CondPar = 18, CondSlow = 22, CondCap = 60, Lane = 3;
    private const double DefendTime = 24, Near = 2, DefendSpeed = 5.6, Goal = 16, Advance = 2.2, Sideways = 4.2, MaxThrough = 4;

    private readonly DeterministicRandom _random;
    private readonly PlayerId _player;
    private bool _held;
    private double _pause, _turn = 0.8, _near, _penalty, _sum;
    private int _direction = 1;

    public DrillRun(RunSetup setup)
    {
        Drill = (Attribute)Math.Clamp(setup.Option, 0, 4);
        _random = new DeterministicRandom(setup.Seed);
        _player = setup.Starter;
        switch (Drill)
        {
            case Attribute.Pace:
                for (var i = 0; i < Cones; i++) Marks.Add(new DrillMark(0, SlalomFirst + i * SlalomGap, i % 2 == 1 ? 1 : -1));
                break;
            case Attribute.Shot:
                (double, double)[] corners = [(-0.8, 0.2), (0.8, 0.2), (-0.8, 0.85), (0.8, 0.85), (0, 0.85)];
                for (var i = 0; i < Shots; i++)
                {
                    var (u, v) = corners[_random.Below(corners.Length)];
                    Marks.Add(new DrillMark(u, v));
                }
                AimY = 0.5;
                break;
            case Attribute.Pass:
                double bx = 0, bz = 0;
                for (var i = 0; i < Passes; i++)
                {
                    bx = Math.Clamp(bx + (i % 2 == 1 ? 1 : -1) * (6 + _random.NextDouble() * 5), -14, 14);
                    bz += 9 + _random.NextDouble() * 9;
                    Marks.Add(new DrillMark(bx, bz));
                }
                break;
            case Attribute.Stamina:
                for (var i = 0; i < Points; i++) Marks.Add(new DrillMark(0, (i + 1) * PointGap));
                break;
            default:
                Z = 6;
                break;
        }
    }

    public Attribute Drill { get; }
    public List<DrillMark> Marks { get; } = [];
    /// <summary>The player (or the ball while passing) on the field, metres; x to the right, z ahead.</summary>
    public double X { get; private set; }
    public double Z { get; private set; }
    /// <summary>The attacker of the one against one drill.</summary>
    public double OtherX { get; private set; }
    public double OtherZ { get; private set; }
    public double AimX { get; private set; }
    public double AimY { get; private set; }
    public double Charge { get; private set; }
    public double Stamina { get; private set; } = 1;
    public bool Exhausted { get; private set; }
    public double Time { get; private set; }
    public int Taken { get; private set; }
    public int Through { get; private set; }

    /// <summary>The result between 0 and 1 to the training score.</summary>
    public static double ScoreFrom(double performance) => Math.Round(0.5 + Math.Clamp(performance, 0, 1), 2);

    public override int? Medal => Score >= 1.3 ? 3 : Score >= 1 ? 2 : Score >= 0.75 ? 1 : 0;

    public override void Tick(in RunContext context)
    {
        if (Done) return;
        var dt = Math.Min(context.Delta, 0.1);
        var act = Holding(Buttons.Primary);
        var released = _held && !act;
        _held = act;
        Time += dt;
        switch (Drill)
        {
            case Attribute.Pace: Slalom(dt, act); break;
            case Attribute.Shot: Shoot(dt, act, released); break;
            case Attribute.Pass: Pass(dt, act, released); break;
            case Attribute.Stamina: Run(dt, act); break;
            default: Defend(dt); break;
        }
    }

    private void Complete(double performance)
    {
        Finish(ScoreFrom(performance));
        Events.Add(new DrillFinished(_player, Drill, Score));
    }

    private void Slalom(double dt, bool sprint)
    {
        var before = Z;
        X = Math.Clamp(X + AxisX * SlalomLateral * dt, -8, 8);
        Z += (sprint ? SlalomSprint : SlalomSpeed) * dt;
        foreach (var c in Marks)
        {
            if (c.Done) continue;
            if (Math.Sqrt((X - c.X) * (X - c.X) + (Z - c.Z) * (Z - c.Z)) < Touch)
            {
                _penalty += Penalty;
                c.Done = true;
                Cue("cone");
            }
            else if (before < c.Z && Z >= c.Z)
            {
                c.Done = true;
                if (Math.Sign(X - c.X) != c.Side) { _penalty += Penalty; Cue("wrongside"); }
                else { c.Hit = true; Cue("pass"); }
            }
        }
        if (Z >= SlalomFinish || Time >= SlalomCap) Complete(1 - (Time + _penalty - SlalomPar) / SlalomSlow);
    }

    private void Shoot(double dt, bool act, bool released)
    {
        // out of time: what was not taken counts as nothing
        if (Time >= ShotCap) { Complete(_sum / Shots); return; }
        if (_pause > 0) { _pause -= dt; return; }
        AimX = Math.Clamp(AimX + AxisX * AimSpeed * dt, -1.1, 1.1);
        AimY = Math.Clamp(AimY + AxisY * AimSpeed * dt, 0, 1.1);
        if (act) Charge = Math.Clamp(Charge + dt / ShotCharge, 0, 1);
        if (!released || Charge <= 0.05) return;
        var miss = Math.Abs(Charge - Sweet);
        var angle = _random.NextDouble() * Math.PI * 2;
        var off = miss * 1.6 * _random.NextDouble();
        double u = AimX + Math.Cos(angle) * off, v = AimY + Math.Sin(angle) * off * 0.6;
        var target = Marks[Taken];
        var d = Math.Sqrt((u - target.X) * (u - target.X) + Math.Pow((v - target.Z) * 0.8, 2));
        var inside = Math.Abs(u) <= 1 && v is >= 0 and <= 1;
        _sum += inside ? Math.Round(Math.Clamp(1 - d / GoodRadius, 0, 1), 2) : 0;
        target.Done = true;
        target.Hit = inside && d <= GoodRadius;
        Cue("kick");
        Cue(inside && d <= NetRadius ? "net" : target.Hit ? "goal" : "miss");
        Taken++;
        Charge = 0;
        _pause = 0.9;
        if (Taken >= Shots) Complete(_sum / Shots);
    }

    private void Pass(double dt, bool act, bool released)
    {
        if (Time >= PassCap) { Complete(_sum / Passes); return; }
        if (_pause > 0) { _pause -= dt; return; }
        // AimX is the angle, 0 straight ahead
        AimX = Math.Clamp(AimX + AxisX * Turn * dt, -1.2, 1.2);
        if (act) Charge = Math.Clamp(Charge + dt / PassCharge, 0, 1);
        if (!released || Charge <= 0.05) return;
        var distance = Charge * PassMax;
        var jitter = (_random.NextDouble() - 0.5) * 0.12 * distance;
        var a = AimX + jitter * 0.05;
        X += Math.Sin(a) * distance;
        Z += Math.Cos(a) * distance + jitter * 0.3;
        var hoop = Marks[Taken];
        var d = Math.Sqrt((X - hoop.X) * (X - hoop.X) + (Z - hoop.Z) * (Z - hoop.Z));
        hoop.Done = true;
        hoop.Hit = d <= Hoop;
        _sum += Math.Round(Math.Clamp(1 - Math.Max(0, d - Hoop) / 5, 0, 1), 2);
        Cue("kick");
        Cue(hoop.Hit ? "net" : "miss");
        Taken++;
        Charge = 0;
        _pause = 0.8;
        if (Taken >= Passes) { Complete(_sum / Passes); return; }
        // the next hoop is always ahead of the ball
        Marks[Taken].Z = Math.Max(Marks[Taken].Z, Z + 7);
        AimX = 0;
    }

    private void Run(double dt, bool act)
    {
        var speed = Jog;
        if (Exhausted)
        {
            speed = Blown;
            Stamina = Math.Clamp(Stamina + Regain * dt, 0, 1);
            if (Stamina >= Back) Exhausted = false;
        }
        else if (act && Stamina > 0)
        {
            speed = Sprint;
            Stamina = Math.Clamp(Stamina - Drain * dt, 0, 1);
            if (Stamina <= 0) { Exhausted = true; Cue("puffed"); }
        }
        else Stamina = Math.Clamp(Stamina + Regain * dt, 0, 1);
        X = Math.Clamp(X + AxisX * 4 * dt, -Lane, Lane);
        Z += speed * dt;
        var all = true;
        foreach (var p in Marks)
        {
            if (!p.Done && Z >= p.Z) { p.Done = p.Hit = true; Cue("point"); }
            all &= p.Done;
        }
        if (all || Time >= CondCap) Complete(1 - (Time - CondPar) / CondSlow);
    }

    private void Defend(double dt)
    {
        X = Math.Clamp(X + AxisX * DefendSpeed * dt, -10, 10);
        Z = Math.Clamp(Z + AxisY * DefendSpeed * dt, -4, Goal + 2);
        if ((_turn -= dt) <= 0)
        {
            _direction = _random.NextDouble() < 0.5 ? -1 : 1;
            _turn = 0.5 + _random.NextDouble() * 0.9;
        }
        var d = Math.Sqrt((X - OtherX) * (X - OtherX) + (Z - OtherZ) * (Z - OtherZ));
        OtherX = Math.Clamp(OtherX + _direction * Sideways * dt, -9, 9);
        // staying close holds him up
        OtherZ = Math.Max(0, OtherZ + (d < 1.6 ? -0.8 : Advance) * dt);
        if (d <= Near) _near += dt;
        if (OtherZ >= Goal)
        {
            Through++;
            OtherX = OtherZ = 0;
            Cue("through");
        }
        if (Time >= DefendTime)
            Complete(Math.Clamp(_near / DefendTime * 1.4, 0, 1) * 0.7 + Math.Clamp(1 - Through / MaxThrough, 0, 1) * 0.3);
    }
}
