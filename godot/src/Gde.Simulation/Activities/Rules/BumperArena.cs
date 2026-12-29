namespace Gde.Activities;

public sealed class BumperCar
{
    public double U, V, Heading, Vu, Vv, Turning, ComboTime = -9, HitTime = -9;
    public int Score, Hits, Combo, Best;
    public ArenaRun? Driver;
    internal readonly double[] HitBy = [-9, -9, -9, -9, -9, -9];
    internal double TargetU, TargetV, Think;
    internal int Chase = -1;
}

/// <summary>
/// The bumper cars on the Grote Markt (game/js/botsautowedstrijd.js): six cars, the free ones drive themselves.
/// Y is the pedal, X steers. Points for driving into another car, more in the flank and in a chain.
/// </summary>
public sealed class BumperArena : ActivityArena
{
    public const double HalfU = 10, HalfV = 6, Radius = 0.92, Intro = 2.2, Ride = 75, ChainWindow = 2.2;
    private readonly double _length;
    public const int CarCount = 6;
    private static readonly double[,] Starts = { { -6, 0, 0 }, { 6, 0, Math.PI }, { -2, -3.5, 0.6 }, { 2, 3.5, -2.4 }, { -2, 3.5, -0.6 }, { 2, -3.5, 2.4 } };

    public const long WinnerBonus = 4;
    private static readonly long[] SoloPrizes = [0, 5, 12, 25], GroupPrizes = [0, 4, 9, 18];

    private readonly Random _random;
    private readonly IActivityWorld _world;
    private double _time, _ride;

    public BumperArena(RunSetup setup)
    {
        _random = new Random(unchecked((int)setup.Seed));
        _world = setup.World;
        _length = Math.Round(Ride * setup.TimeFactor);
        for (var i = 0; i < CarCount; i++)
            Cars[i] = new BumperCar
            {
                U = Starts[i, 0], V = Starts[i, 1], Heading = Starts[i, 2],
                TargetU = Next(HalfU - 2), TargetV = Next(HalfV - 2), Think = 1 + _random.NextDouble() * 2,
            };
    }

    public BumperCar[] Cars { get; } = new BumperCar[CarCount];
    public bool Riding => _time >= Intro;
    public double TimeLeft => Math.Max(0, _length - _ride);

    private double Next(double reach) => (_random.NextDouble() * 2 - 1) * reach;
    protected override void Seated(ArenaRun run) => Cars[run.Seat].Driver = run;
    protected override void Vacated(ArenaRun run) => Cars[run.Seat].Driver = null;

    public override void Tick(double dt)
    {
        _time += dt;
        if (!Riding) return;
        _ride += dt;
        foreach (var car in Cars)
        {
            if (car.Combo > 0 && _ride - car.ComboTime >= ChainWindow) car.Combo = 0;
            if (car.Driver is { } d) Steer(car, d.AxisY > 0 ? d.AxisY : 0.7 * d.AxisY, d.AxisX, dt, 5.2);
            else Drive(car, dt);
        }
        foreach (var car in Cars) { car.U += car.Vu * dt; car.V += car.Vv * dt; }
        Collide();
        foreach (var car in Cars) car.Driver?.Live(car.Score);
        if (_ride < _length) return;
        var riders = 0;
        var best = 0;
        foreach (var car in Cars)
            if (car.Driver is not null) (riders, best) = (riders + 1, Math.Max(best, car.Score));
        foreach (var car in Cars)
        {
            var medal = car.Score >= 160 ? 3 : car.Score >= 110 ? 2 : car.Score >= 60 ? 1 : 0;
            // alone the prize doubles on a fair evening; a group rides for free and the best of them gets a bonus
            var money = riders > 1
                ? GroupPrizes[medal] + (car.Score == best && best > 0 ? WinnerBonus : 0)
                : SoloPrizes[medal] * (FairEvening(_world) ? 2 : 1);
            car.Driver?.Complete(car.Score, medal, money: money);
        }
    }

    /// <summary>The fair is on from seven in the evening, and all day in the week of the summer fair (kermis.js).</summary>
    public static bool FairEvening(IActivityWorld world) => world.Hour >= 19 || world.Hour < 1 || world.Day is >= 8 and <= 17;

    private static void Steer(BumperCar car, double throttle, double turn, double dt, double max)
    {
        car.Turning += (turn * 2.6 - car.Turning) * Math.Min(1, dt * 6);
        car.Heading = Math.IEEERemainder(car.Heading + car.Turning * dt, Math.Tau);
        car.Vu += Math.Cos(car.Heading) * throttle * 7 * dt;
        car.Vv += Math.Sin(car.Heading) * throttle * 7 * dt;
        var speed = Math.Sqrt(car.Vu * car.Vu + car.Vv * car.Vv);
        if (speed > max) { car.Vu *= max / speed; car.Vv *= max / speed; }
        var friction = Math.Exp(-dt * (throttle != 0 ? 0.9 : 1.8));
        car.Vu *= friction;
        car.Vv *= friction;
    }

    private void Drive(BumperCar car, double dt)
    {
        if ((car.Think -= dt) <= 0)
        {
            car.Think = 1.5 + _random.NextDouble() * 2;
            car.Chase = -1;
            var other = _random.Next(CarCount);
            if (Cars[other] != car && _random.NextDouble() < 0.4) car.Chase = other;
            (car.TargetU, car.TargetV) = (Next(HalfU - 2), Next(HalfV - 2));
        }
        var (tu, tv) = car.Chase >= 0 ? (Cars[car.Chase].U + Cars[car.Chase].Vu * 0.4, Cars[car.Chase].V + Cars[car.Chase].Vv * 0.4) : (car.TargetU, car.TargetV);
        var off = Math.IEEERemainder(Math.Atan2(tv - car.V, tu - car.U) - car.Heading, Math.Tau);
        var far = Math.Sqrt((tu - car.U) * (tu - car.U) + (tv - car.V) * (tv - car.V));
        Steer(car, Math.Abs(off) > 2.2 ? -0.4 : far < 1.5 ? 0.2 : 0.85, Math.Clamp(off * 1.6, -1, 1), dt, 4.3);
    }

    private void Collide()
    {
        foreach (var c in Cars)
        {
            if (Math.Abs(c.U) > HalfU - Radius) { c.U = Math.Sign(c.U) * (HalfU - Radius); c.Vu = -c.Vu * 0.55; }
            if (Math.Abs(c.V) > HalfV - Radius) { c.V = Math.Sign(c.V) * (HalfV - Radius); c.Vv = -c.Vv * 0.55; }
        }
        for (var i = 0; i < CarCount; i++)
        for (var j = i + 1; j < CarCount; j++)
        {
            var (a, b) = (Cars[i], Cars[j]);
            var (du, dv) = (b.U - a.U, b.V - a.V);
            var d = Math.Sqrt(du * du + dv * dv);
            if (d >= Radius * 2 || d < 1e-4) continue;
            var (nu, nv) = (du / d, dv / d);
            var push = (Radius * 2 - d) / 2;
            a.U -= nu * push; a.V -= nv * push; b.U += nu * push; b.V += nv * push;
            var relative = (a.Vu - b.Vu) * nu + (a.Vv - b.Vv) * nv;
            if (relative <= 0) continue;
            var intoA = a.Vu * nu + a.Vv * nv;
            var intoB = -(b.Vu * nu + b.Vv * nv);
            var impulse = relative * 0.9;
            a.Vu -= impulse * nu; a.Vv -= impulse * nv; b.Vu += impulse * nu; b.Vv += impulse * nv;
            a.Turning += (_random.NextDouble() - 0.5) * relative;
            b.Turning += (_random.NextDouble() - 0.5) * relative;
            Hit(a, i, b, intoA, intoB, nu, nv);
            Hit(b, j, a, intoB, intoA, -nu, -nv);
        }
    }

    private void Hit(BumperCar me, int index, BumperCar other, double into, double theirs, double n0, double n1)
    {
        if (into < 1.1 || into < theirs * 0.8 || _ride - me.HitTime < 0.35 || _ride - other.HitBy[index] < 1.2) return;
        me.HitTime = other.HitBy[index] = _ride;
        var head = Math.Cos(other.Heading) * n0 + Math.Sin(other.Heading) * n1;
        var side = Math.Abs(head) < 0.55 ? 1.8 : head < 0 ? 0.7 : 1.4;
        me.Combo = _ride - me.ComboTime < ChainWindow ? me.Combo + 1 : 1;
        me.ComboTime = _ride;
        var points = Math.Max(1, (int)Math.Round(into * 1.3 * side * (1 + Math.Min(4, me.Combo - 1) * 0.25)));
        me.Score += points;
        me.Hits++;
        me.Best = Math.Max(me.Best, me.Combo);
        me.Driver?.Say("hit", points);
    }
}
