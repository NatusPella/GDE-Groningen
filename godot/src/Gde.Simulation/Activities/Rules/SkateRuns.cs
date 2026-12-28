namespace Gde.Activities;

/// <summary>A park feature in park coordinates. Quarter: U0 start of the transition, U1 the lip.</summary>
public sealed record SkateFeature(string Type, double U0, double U1, double V0, double V1, double H, double R = 0);

public sealed class SkateBoard
{
    public double U, V, Heading, Speed, Z, Vz, Spin, FlipTime, Grab, Stun, Air, MaxZ, TakeoffZ, Rise;
    public bool Grounded = true, Grabbed, BailAir;
    public string? Flip;
    public readonly List<string> Flips = [];
    // grinding: the segment, how far along and the balance
    public bool Grinding;
    public double G0, G1, G2, G3, GLength, GAlong, GTime, Balance, BalanceSpeed, GHeight;
    public int GDirection, Lean;
}

/// <summary>
/// Skateboard in a small park with quarters, kickers, a box and rails (game/js/skatetricks.js).
/// Controls: Y push (up) and brake, X steer and spin, Jump ollie, Left/Right flips, Grab. The score is the banked
/// combo total after 90 seconds.
/// </summary>
public sealed class SkateRun : ActivityRun
{
    public const double HalfLength = 25, HalfWidth = 13;
    private const double Gravity = 9.81, MaxPush = 8.4, Accel = 5.2, Friction = 0.32, Brake = 9, Turn = 2.5, Ollie = 3.5,
        SpinRate = 7.2, FlipDuration = 0.55, SpinSlack = 0.75, Grace = 1.3, MaxMultiplier = 6, GrindRange = 0.55,
        BalanceRate = 2.6, BalanceKick = 6.5, StunTime = 1.1, Deck = 1.2;

    public static readonly IReadOnlyList<SkateFeature> Features =
    [
        new("quarter", -21.5, -24.2, -9.5, 9.5, 1.6, 2.9), new("quarter", 21.5, 24.2, -9.5, 9.5, 1.6, 2.9),
        new("kicker", 5, 8.2, 6.5, 10.5, 0.62), new("kicker", -5, -8.2, -10.5, -6.5, 0.62),
        new("box", -3.2, 3.2, -1.6, 1.6, 0.55),
        new("rail", 9, 17, -4.5, -4.5, 0.5), new("rail", -17, -9, 4.5, 4.5, 0.5),
    ];

    public const double BaseDuration = 90;
    public double Duration { get; }
    private readonly HashSet<string> _names = [];
    private Buttons _last;
    private double _time, _gap, _chain;
    private readonly Random _random;

    public SkateRun(RunSetup setup)
    {
        _random = new Random(unchecked((int)setup.Seed));
        Duration = Math.Round(BaseDuration * setup.TimeFactor);
    }

    public SkateBoard Board { get; } = new();
    public double Banked { get; private set; }
    public double Chain => _chain;
    /// <summary>The best single chain of this round.</summary>
    public double BestChain { get; private set; }
    public int Multiplier => (int)Math.Min(MaxMultiplier, Math.Max(1, _names.Count));
    public double TimeLeft => Math.Max(0, Duration - _time);

    public static double Surface(double u, double v)
    {
        var z = 0.0;
        foreach (var f in Features)
        {
            if (f.Type == "rail" || v < f.V0 || v > f.V1) continue;
            if (f.Type == "box") { if (u >= f.U0 && u <= f.U1) z = Math.Max(z, f.H); }
            else if (f.Type == "kicker")
            {
                if (u < Math.Min(f.U0, f.U1) || u > Math.Max(f.U0, f.U1)) continue;
                var k = (u - f.U0) / (f.U1 - f.U0);
                z = Math.Max(z, f.H * k * k * (0.6 + 0.4 * k));
            }
            else
            {
                var d = (u - f.U0) * Math.Sign(f.U1 - f.U0);
                if (d < 0 || d > Math.Abs(f.U1 - f.U0) + Deck) continue;
                var run = Math.Min(d, Math.Sqrt(f.R * f.R - (f.R - f.H) * (f.R - f.H)));
                z = Math.Max(z, f.R - Math.Sqrt(Math.Max(0, f.R * f.R - run * run)));
            }
        }
        return z;
    }

private const double BigChain = 2000;
    private Gde.Core.PlayerId _skater;

        public override void Tick(in RunContext context)
    {
        _skater = context.Player;
        var dt = context.Delta;
        var pressed = Held & ~_last;
        _last = Held;
        _time += dt;
        Step(dt, pressed);
        if (_chain > 0)
        {
            if (!Board.Grounded || Board.Grinding) _gap = 0;
            else if ((_gap += dt) >= Grace) Bank();
        }
        if (_time < Duration) return;
        Bank();
        Finish(Banked);
    }

    private void Bank()
    {
        Banked += Math.Round(_chain);
        BestChain = Math.Max(BestChain, Math.Round(_chain));
        if (_chain > 0) Cue("bank", Math.Round(_chain));
        if (_chain >= BigChain) Events.Add(new Gde.Progress.AchievementEarned(_skater, "skate_combo"));
        Score = Banked;
        Drop();
    }

    private void Drop()
    {
        _chain = _gap = 0;
        _names.Clear();
    }

    private void Trick(string name, double points)
    {
        var fresh = _names.Add(name);
        _chain += Math.Round(points * (fresh ? 1 : 0.4) * Multiplier);
        _gap = 0;
        Cue("trick." + name, points);
    }

    private void StartAir(double vz, double z)
    {
        var b = Board;
        b.Grounded = false;
        (b.Vz, b.Spin, b.Flip, b.FlipTime, b.Grab, b.Grabbed, b.Air, b.TakeoffZ, b.MaxZ, b.Rise) = (vz, 0, null, 0, 0, false, 0, z, b.Z, 0);
        b.Flips.Clear();
    }

    private void Step(double dt, Buttons pressed)
    {
        var b = Board;
        var stunned = b.Stun > 0;
        if (stunned)
        {
            b.Stun = Math.Max(0, b.Stun - dt);
            b.Speed *= Math.Exp(-dt * 3);
        }
        var push = stunned ? 0 : Math.Max(0, AxisY);
        var brake = stunned ? 0 : Math.Max(0, -AxisY);
        var steer = stunned ? 0 : AxisX;
        var ollie = !stunned && (pressed & Buttons.Jump) != 0;
        if (b.Grinding) Grind(dt, steer, ollie);
        else if (b.Grounded) Roll(dt, push, brake, steer, ollie);
        else Fly(dt, steer, pressed);
    }

    private void Grind(double dt, double steer, bool ollie)
    {
        var b = Board;
        b.GTime += dt;
        var (dx, dy) = (b.G2 - b.G0, b.G3 - b.G1);
        b.GAlong += b.GDirection * Math.Max(3, Math.Abs(b.Speed)) * dt / b.GLength;
        (b.U, b.V, b.Z) = (b.G0 + dx * b.GAlong, b.G1 + dy * b.GAlong, b.GHeight);
        var side = b.Balance != 0 ? Math.Sign(b.Balance) : b.Lean;
        b.BalanceSpeed += side * BalanceRate * dt + steer * BalanceKick * dt;
        b.Balance = Math.Clamp(b.Balance + b.BalanceSpeed * dt, -1.2, 1.2);
        if (Math.Abs(b.Balance) >= 1)
        {
            b.Grinding = false;
            StartAir(0.5, b.Z);
            b.BailAir = true;
            Cue("grindfall", b.GTime);
        }
        else if (b.GAlong >= 1 || b.GAlong <= 0 || ollie)
        {
            Trick("grind", Math.Round(60 + 110 * b.GTime));
            b.Grinding = false;
            StartAir(ollie ? 3.4 : 1.6, b.Z);
            b.Speed = Math.Max(3.5, Math.Abs(b.Speed));
            b.Heading = Math.Atan2(dy, dx) + (b.GDirection > 0 ? 0 : Math.PI);
        }
    }

    private void Roll(double dt, double push, double brake, double steer, bool ollie)
    {
        var b = Board;
        b.Speed = push > 0 ? Math.Min(MaxPush, b.Speed + Accel * push * dt) : b.Speed * Math.Exp(-Friction * dt);
        if (brake > 0) b.Speed = b.Speed > 0 ? Math.Max(0, b.Speed - Brake * brake * dt) : Math.Min(0, b.Speed + Brake * brake * dt);
        b.Heading += steer * Turn * Math.Min(1, Math.Abs(b.Speed) / 3.2) * (b.Speed < 0 ? -1 : 1) * dt;
        var (ca, sa) = (Math.Cos(b.Heading), Math.Sin(b.Heading));
        var z0 = Surface(b.U, b.V);
        var slope = (Surface(b.U + ca * 0.2, b.V + sa * 0.2) - Surface(b.U - ca * 0.2, b.V - sa * 0.2)) / 0.4;
        var norm = Math.Sqrt(1 + slope * slope);
        b.Speed -= Gravity * (slope / norm) * dt;
        if (ollie)
        {
            var lift = Ollie + 0.06 * Math.Abs(b.Speed) + Math.Max(0, b.Rise) * 0.35;
            b.Speed /= norm;
            StartAir(lift, z0);
            return;
        }
        var planar = b.Speed / norm * dt;
        var (nu, nv) = (b.U + ca * planar, b.V + sa * planar);
        var zn = Surface(nu, nv);
        if (zn > z0 + 0.22 && zn > b.Z + 0.22) b.Speed *= 0.15; // the side of the box
        else
        {
            (b.U, b.V) = (nu, nv);
            var rate = Math.Clamp((zn - b.Z) / dt, -9, 7);
            var before = b.Rise;
            b.Rise = b.Rise * 0.6 + rate * 0.4;
            var lip = before > 1 && rate < before * 0.45 - 0.2;
            if ((lip || zn < b.Z - 0.04) && Math.Abs(b.Speed) > 2.2 && b.Z > 0.12)
            {
                b.Speed /= norm;
                StartAir(lip ? Math.Min(7, before) : Math.Max(-9, rate), b.Z);
                return;
            }
            b.Z = zn;
        }
        if (Math.Abs(b.U) > HalfLength) { b.U = Math.Sign(b.U) * HalfLength; b.Speed *= -0.25; }
        if (Math.Abs(b.V) > HalfWidth) { b.V = Math.Sign(b.V) * HalfWidth; b.Heading = -b.Heading; b.Speed *= 0.5; }
        b.Z = Surface(b.U, b.V);
    }

    private void Fly(double dt, double steer, Buttons pressed)
    {
        var b = Board;
        b.Air += dt;
        b.Vz -= Gravity * dt;
        b.Z += b.Vz * dt;
        b.MaxZ = Math.Max(b.MaxZ, b.Z);
        b.U += Math.Cos(b.Heading) * b.Speed * dt;
        b.V += Math.Sin(b.Heading) * b.Speed * dt;
        b.Speed *= Math.Exp(-0.02 * dt);
        if (Math.Abs(b.U) > HalfLength) { b.U = Math.Sign(b.U) * HalfLength; b.Speed *= -0.2; }
        if (Math.Abs(b.V) > HalfWidth) { b.V = Math.Sign(b.V) * HalfWidth; b.Speed *= 0.6; }
        if (!b.BailAir)
        {
            b.Spin += steer * SpinRate * dt;
            if (b.Flip is { } flip)
            {
                if ((b.FlipTime += dt) >= FlipDuration) { b.Flips.Add(flip); b.Flip = null; b.FlipTime = 0; }
            }
            else if (b.Z > 0.22 && (pressed & (Buttons.Left | Buttons.Right)) != 0)
                (b.Flip, b.FlipTime) = ((pressed & Buttons.Left) != 0 ? "kickflip" : "heelflip", 0);
            if (Holding(Buttons.Grab))
            {
                b.Grab += dt;
                if (b.Grab > 0.28 && !b.Grabbed) { b.Grabbed = true; Trick("grab", 70); }
            }
            else b.Grab = 0;
            if (TryGrind()) return;
        }
        var ground = Surface(b.U, b.V);
        if (b.Z <= ground && b.Vz <= 0) Land(ground);
    }

    private bool TryGrind()
    {
        var b = Board;
        foreach (var f in Features)
        {
            if (f.Type == "rail")
            {
                if (TryEdge(f.U0, f.V0, f.U1, f.V1, f.H)) return true;
            }
            else if (f.Type == "box" && (TryEdge(f.U0, f.V0, f.U1, f.V0, f.H) || TryEdge(f.U0, f.V1, f.U1, f.V1, f.H))) return true;
        }
        return false;
    }

    private bool TryEdge(double x0, double y0, double x1, double y1, double height)
    {
        var b = Board;
        var (dx, dy) = (x1 - x0, y1 - y0);
        var length = Math.Sqrt(dx * dx + dy * dy);
        var t = ((b.U - x0) * dx + (b.V - y0) * dy) / (length * length);
        if (t < 0.02 || t > 0.98) return false;
        if (Math.Sqrt(Math.Pow(b.U - x0 - dx * t, 2) + Math.Pow(b.V - y0 - dy * t, 2)) > GrindRange) return false;
        if (b.Z < height - 0.18 || b.Z > height + 0.5 || b.Vz > 3.2) return false;
        var along = (Math.Cos(b.Heading) * dx + Math.Sin(b.Heading) * dy) / length;
        if (Math.Abs(along) < 0.82) return false;
        (b.Grinding, b.G0, b.G1, b.G2, b.G3, b.GLength, b.GHeight) = (true, x0, y0, x1, y1, length, height);
        (b.GDirection, b.GAlong, b.GTime) = (along > 0 ? 1 : -1, t, 0);
        (b.Balance, b.BalanceSpeed, b.Lean) = ((_random.NextDouble() - 0.5) * 0.3, 0, _random.Next(2) == 0 ? -1 : 1);
        (b.Z, b.Vz, b.Spin) = (height, 0, 0);
        b.Speed = Math.Max(3.4, Math.Abs(b.Speed));
        b.Heading = Math.Atan2(dy, dx) + (along > 0 ? 0 : Math.PI);
        return true;
    }

    private void Land(double ground)
    {
        var b = Board;
        b.Z = ground;
        var turns = b.Spin / Math.PI;
        var off = Math.Abs(turns - Math.Round(turns)) * Math.PI;
        var bad = b.BailAir || b.Flip is not null || off > SpinSlack;
        b.Grounded = true;
        b.Vz = 0;
        if (bad)
        {
            b.Stun = StunTime;
            b.Speed *= 0.3;
            Cue("bail", Math.Round(_chain));
            Drop();
        }
        else
        {
            var half = (int)Math.Min(3, Math.Abs(Math.Round(turns)));
            if (b.Air > 0.18 || b.MaxZ - b.TakeoffZ > 0.2) Trick("ollie", 40);
            foreach (var flip in b.Flips) Trick(flip, 150);
            if (half > 0) Trick(half == 1 ? "spin180" : half == 2 ? "spin360" : "spin540", half == 1 ? 120 : half == 2 ? 300 : 560);
            var height = b.MaxZ - Math.Max(b.TakeoffZ, ground);
            if (height > 0.7) _chain += Math.Round(70 * (height - 0.7)) * Multiplier;
        }
        (b.Spin, b.Flip, b.FlipTime, b.BailAir) = (0, null, 0, false);
        b.Flips.Clear();
    }
}

/// <summary>
/// A minute on the bike in the skate park (game/js/skatefietsrules.js): wheelie (Primary), hop (Jump) and
/// stoppie (brake hard with Grab).
/// </summary>
public sealed class SkateBikeRun : ActivityRun
{
    public const double BaseDuration = 60;
    public double Duration { get; }
    public SkateBikeRun(RunSetup setup) => Duration = Math.Round(BaseDuration * setup.TimeFactor);
    private double _time, _hop, _meters;
    private int _hops, _stoppies;
    private bool _wasHop, _wasStoppie;

    public double U { get; private set; }
    public double V { get; private set; }
    public double Heading { get; private set; }
    public double Speed { get; private set; }
    public bool Wheelie { get; private set; }
    public bool Stoppie { get; private set; }
    public double Height => _hop <= 0 ? 0 : Math.Sin(Math.PI * _hop / 0.5) * 0.4;
    public double TimeLeft => Math.Max(0, Duration - _time);

    public override void Tick(in RunContext context)
    {
        var dt = context.Delta;
        _time += dt;
        Speed = AxisY > 0 ? Math.Min(7, Speed + 3 * AxisY * dt)
            : Math.Max(0, Speed - (AxisY < 0 ? 8 * -AxisY : 0.6) * dt);
        Heading += AxisX * 2 * Math.Min(1, Speed / 2.5) * dt;
        U += Math.Cos(Heading) * Speed * dt;
        V += Math.Sin(Heading) * Speed * dt;
        if (Math.Abs(U) > SkateRun.HalfLength) { U = Math.Sign(U) * SkateRun.HalfLength; Heading = Math.PI - Heading; Speed *= 0.5; }
        if (Math.Abs(V) > SkateRun.HalfWidth) { V = Math.Sign(V) * SkateRun.HalfWidth; Heading = -Heading; Speed *= 0.5; }
        if (_hop > 0) _hop = _hop + dt >= 0.5 ? 0 : _hop + dt;
        var hop = Holding(Buttons.Jump);
        if (hop && !_wasHop && _hop == 0) { _hop = dt; _hops++; Cue("hop"); }
        _wasHop = hop;
        Wheelie = Holding(Buttons.Primary) && Speed > 1 && _hop == 0;
        if (Wheelie) _meters += Speed * dt;
        Stoppie = Holding(Buttons.Grab) && AxisY < 0 && Speed > 2;
        if (Stoppie && !_wasStoppie) { _stoppies++; Cue("stoppie"); }
        _wasStoppie = Stoppie;
        Score = Math.Round(_meters * 10 + _hops * 40 + _stoppies * 20);
        if (_time >= Duration) Finish(Score);
    }
}
