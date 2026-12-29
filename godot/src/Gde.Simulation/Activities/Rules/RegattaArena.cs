namespace Gde.Activities;

/// <summary>A summer breeze: From is where it blows from, Speed in m/s (game/js/zeilrules.js windOp).</summary>
public readonly record struct Wind(double From, double Speed)
{
    public const double Min = 2, Max = 9;

    private static double Hash(int n)
    {
        var h = unchecked((uint)n * 0x9e3779b1u) ^ 0x85ebca6bu;
        h = unchecked((h ^ (h >> 15)) * 0x2c1b3c6du);
        return (h ^ (h >> 13)) / 4294967296.0;
    }

    /// <summary>Glides softly between random values every three hours.</summary>
    public static Wind At(int day, double hour)
    {
        var slot = day * 8 + (int)Math.Floor(hour / 3);
        var t = hour / 3 % 1;
        t = t * t * (3 - 2 * t);
        double V(int k, int salt) => Hash(k * 31 + salt);
        var a = V(slot, 1) * Math.Tau;
        var from = Math.IEEERemainder(a + Math.IEEERemainder(V(slot + 1, 1) * Math.Tau - a, Math.Tau) * t, Math.Tau);
        return new Wind(from, Min + (Max - Min) * (V(slot, 2) * (1 - t) + V(slot + 1, 2) * t));
    }
}

public sealed class Sailboat
{
    public double X, Y, Heading, Speed, Trim = 0.6, Heel, Capsized;
    public int Next, Lap, Rounded;
    public double? Time;
    public ArenaRun? Skipper;
    public double Skill = 1;
    internal double Tack, TackTime, Along;
    /// <summary>The closed bridge this boat is heading for, in the canal sprint.</summary>
    public BridgeAhead? Bridge;
    /// <summary>Over the line before the gun (game/js/zeilwedstrijd.js): seconds added to the time.</summary>
    public double Penalty;
}

public static class Sailing
{
    private const double MaxSpeed = 6.5, Accel = 0.7, BrakeForce = 0.9, TurnRate = 0.9;

    /// <summary>Share of the top speed for a wind angle: nothing under 35 degrees, best at a beam reach.</summary>
    public static double Polar(double angle)
    {
        var a = Math.Abs(angle) * 180 / Math.PI;
        if (a < 35) return 0;
        if (a < 60) return 0.45 * ((a - 35) / 25);
        if (a < 90) return 0.45 + 0.55 * ((a - 60) / 30);
        if (a < 115) return 1;
        if (a < 150) return 1 - 0.25 * ((a - 115) / 35);
        return 0.75 - 0.15 * ((a - 150) / 30);
    }

    /// <summary>The canal leaves no room to tack: even close to the wind a skûtsje keeps way (pg_skutsje.js sailPolar).</summary>
    public static double CanalPolar(double angle)
    {
        var t = Math.Abs(angle) * 180 / Math.PI;
        if (t < 30) return 0.45;
        if (t < 50) return 0.45 + (t - 30) / 20 * 0.3;
        if (t < 100) return 0.75 + (t - 50) / 50 * 0.25;
        if (t < 150) return 1 - (t - 100) / 50 * 0.08;
        return 0.92 - (t - 150) / 30 * 0.14;
    }

    public static double BestTrim(double angle) => Math.Clamp(1 - (Math.Abs(angle) * 180 / Math.PI - 30) / 150 * 0.85, 0.15, 1);

    public static void Step(Sailboat boat, double rudder, double trim, Wind wind, double dt, double skill = 1, bool canal = false)
    {
        if (boat.Capsized > 0)
        {
            boat.Capsized = Math.Max(0, boat.Capsized - dt);
            boat.Speed *= Math.Max(0, 1 - 2 * dt);
            boat.Heel *= Math.Max(0, 1 - 2 * dt);
            return;
        }
        boat.Trim = Math.Clamp(boat.Trim + trim * 0.5 * dt, 0, 1);
        var angle = Math.IEEERemainder(wind.From - boat.Heading, Math.Tau);
        var trimming = Math.Clamp(1 - Math.Abs(boat.Trim - BestTrim(angle)) * 1.1, 0.35, 1);
        var target = canal ? (2.4 + 7 * CanalPolar(angle) * trimming) * skill
            : MaxSpeed * skill * (wind.Speed / Wind.Max) * Polar(angle) * trimming;
        var rate = target > boat.Speed ? Accel : BrakeForce * 0.6;
        boat.Speed += Math.Clamp(target - boat.Speed, -rate * dt, rate * dt);
        boat.Heading += rudder * TurnRate * Math.Clamp(boat.Speed / 1.5, 0.5, 1) * dt;
        // in irons the boat falls off by itself
        if (!canal && Polar(angle) == 0) boat.Heading -= (angle < 0 ? -1 : 1) * 0.35 * dt;
        boat.Heading = Math.IEEERemainder(boat.Heading, Math.Tau);
        boat.X += Math.Cos(boat.Heading) * boat.Speed * dt;
        boat.Y += Math.Sin(boat.Heading) * boat.Speed * dt;
        var force = wind.Speed / Wind.Max * Math.Sin(Math.Abs(angle)) * boat.Trim;
        boat.Heel += (force * 0.6 * (angle < 0 ? -1 : 1) - boat.Heel) * Math.Min(1, 3 * dt);
        if (Math.Abs(boat.Heel) > 0.55 && wind.Speed > 7.5 && boat.Trim > 0.85) boat.Capsized = 3;
    }
}

/// <summary>
/// Two laps round four buoys (game/js/regattabaan.js and regattabots.js). X is the rudder, Y the sheet.
/// Three computer sailors beat upwind like a person would. The buoys are chosen in open water near the starter.
/// </summary>
public sealed class RegattaArena : ActivityArena
{
    public const double BuoyReach = 20, TimeLimit = 900, AverageSpeed = 2.6;
    public const int Laps = 2;
    public const double Countdown = 12, EarlyPenalty = 5;
    private static readonly double[] BotSkill = [0.62, 0.74, 0.86];

    private readonly IActivityWorld _world;
    private readonly double _skill, _factor;
    private readonly List<Sailboat> _boats = new(8);
    private double _time;

    public RegattaArena(RunSetup setup)
    {
        _world = setup.World;
        _skill = setup.RaceAi;
        _factor = setup.TargetFactor;
        var (dx, dy) = (setup.Position.X - PlasX, setup.Position.Y - PlasY);
        var onPlas = setup.Definition.Id == "regatta" && dx * dx + dy * dy <= PlasReach * PlasReach;
        if (setup.Definition.Id == "skutsje" && setup.World.Waterway(SprintFrom, SprintTo) is { Count: > 1 } way) Lay(way);
        Buoys = _path.Length > 0 ? Gates() : (onPlas ? PlasCourse() : Course(setup.World, setup.Position.X, setup.Position.Y)) ?? [];
        if (setup.Definition.Id == "regatta") _solo = onPlas ? [0, 105, 180, 300] : [0, 45, 75, 120];
        double length = 0;
        for (var i = 0; i < Buoys.Length; i++)
        {
            var (a, b) = (Buoys[i], Buoys[(i + 1) % Buoys.Length]);
            length += Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y));
        }
        TargetTime = _path.Length > 0 ? Math.Round(_along[^1] / SprintSpeed) : Math.Round(length * Laps / AverageSpeed);
    }

    // the canal sprint of pg_skutsje.js: from the Oosterhaven to the Hoge der A, a gate every 160 m and the bridges in between
    private static readonly (double X, double Y) SprintFrom = (751.16, 380.57), SprintTo = (-373.03, 288.27);
    private const double GateEvery = 160, BridgeHold = 24, SprintSpeed = 4.5;
    private (double X, double Y)[] _path = [];
    private double[] _along = [];
    private double[] _gates = [];

    public bool Sprint => _path.Length > 0;

    private void Lay(IReadOnlyList<(double X, double Y)> way)
    {
        _path = [.. way];
        _along = new double[_path.Length];
        for (var i = 1; i < _path.Length; i++)
            _along[i] = _along[i - 1] + Math.Sqrt(Math.Pow(_path[i].X - _path[i - 1].X, 2) + Math.Pow(_path[i].Y - _path[i - 1].Y, 2));
    }

    private Spot[] Gates()
    {
        var gates = new List<double>();
        for (var s = GateEvery; s < _along[^1] - 40; s += GateEvery) gates.Add(s);
        gates.Add(_along[^1]);
        _gates = [.. gates];
        return gates.Select(At).ToArray();
    }

    private Spot At(double s)
    {
        var i = 1;
        while (i < _along.Length - 1 && _along[i] < s) i++;
        var piece = _along[i] - _along[i - 1];
        var t = piece > 0 ? Math.Clamp((s - _along[i - 1]) / piece, 0, 1) : 0;
        return new Spot(_path[i - 1].X + (_path[i].X - _path[i - 1].X) * t, _path[i - 1].Y + (_path[i].Y - _path[i - 1].Y) * t);
    }

    // how far along the way a boat is, looking only around where it was so a bend back cannot skip a gate
    private double Progress(double x, double y, double was)
    {
        var (best, found) = (double.MaxValue, was);
        for (var i = 1; i < _path.Length; i++)
        {
            if (_along[i] < was - 40 || _along[i - 1] > was + 60) continue;
            double dx = _path[i].X - _path[i - 1].X, dy = _path[i].Y - _path[i - 1].Y, l2 = dx * dx + dy * dy;
            var t = l2 > 0 ? Math.Clamp(((x - _path[i - 1].X) * dx + (y - _path[i - 1].Y) * dy) / l2, 0, 1) : 0;
            double px = _path[i - 1].X + dx * t - x, py = _path[i - 1].Y + dy * t - y, d = px * px + py * py;
            if (d < best) (best, found) = (d, _along[i - 1] + (_along[i] - _along[i - 1]) * t);
        }
        return best < 40 * 40 ? found : was;
    }

    private void SailCanal(Sailboat boat, int number, Wind wind, double dt)
    {
        var (x, y) = (boat.X, boat.Y);
        if (boat.Skipper is { } s) Sailing.Step(boat, s.AxisX, s.AxisY, wind, dt, canal: true);
        else
        {
            var aim = At(boat.Along + 14);
            var course = Math.Atan2(aim.Y - boat.Y, aim.X - boat.X);
            boat.Trim = Sailing.BestTrim(Math.IEEERemainder(wind.From - boat.Heading, Math.Tau));
            Sailing.Step(boat, Math.Clamp(Math.IEEERemainder(course - boat.Heading, Math.Tau) * 3, -1, 1), 0, wind, dt, boat.Skill, canal: true);
        }
        boat.Bridge = _world.Bridge(number, boat.X, boat.Y, boat.Heading, boat.Speed);
        // the quay stops a boat, and so does a deck that is not up yet
        var quay = !_world.IsWater(boat.X, boat.Y) && _world.IsWater(x, y);
        if (quay || boat.Bridge is { Open: false, Metres: < BridgeHold } && Progress(boat.X, boat.Y, boat.Along) > boat.Along)
        {
            (boat.X, boat.Y) = (x, y);
            boat.Speed *= quay ? 0.4 : 0;
        }
        boat.Along = Progress(boat.X, boat.Y, boat.Along);
    }

    // regatta.js REGATTA_PRIJS and regattaplas.js: the long course on the Hoornse Plas pays more
    private const double PlasX = -300, PlasY = 4360, PlasReach = 330;
    private readonly long[]? _solo;

    // the long race on the open water of the Hoornse Plas: five buoys on a pentagon, the first one at the south side
    private static Spot[] PlasCourse() => Enumerable.Range(0, 5).Select(i =>
    {
        var angle = -Math.PI / 2 + i * Math.Tau / 5;
        return new Spot(Math.Round(PlasX + Math.Cos(angle) * 130, 1), Math.Round(PlasY + Math.Sin(angle) * 130, 1));
    }).ToArray();

    public Spot[] Buoys { get; }
    public double TargetTime { get; }
    public IReadOnlyList<Sailboat> Boats => _boats;
    public Wind Wind => Wind.At(_world.Day, _world.Hour);

    protected override void Seated(ArenaRun run) => _boats.Add(new Sailboat { Skipper = run });

    protected override void Vacated(ArenaRun run)
    {
        foreach (var b in _boats)
            if (b.Skipper == run) { b.Skipper = null; b.Skill = BotSkill[1]; }
    }

    /// <summary>A ring of four buoys in open water, else a line along narrow water, or null.</summary>
    public static Spot[]? Course(IActivityWorld world, double x, double y)
    {
        bool Room(double px, double py)
        {
            if (!world.IsWater(px, py)) return false;
            for (var k = 0; k < 8; k++)
                if (!world.IsWater(px + Math.Cos(k * Math.PI / 4) * 9, py + Math.Sin(k * Math.PI / 4) * 9)) return false;
            return true;
        }
        bool Clear(Spot[] course, bool closed)
        {
            foreach (var b in course)
                if (!Room(b.X, b.Y)) return false;
            for (var i = 0; i < course.Length - (closed ? 0 : 1); i++)
            {
                var (a, b) = (course[i], course[(i + 1) % course.Length]);
                var n = (int)Math.Max(2, Math.Ceiling(Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y)) / 12));
                for (var k = 0; k <= n; k++)
                    if (!world.IsWater(a.X + (b.X - a.X) * k / n, a.Y + (b.Y - a.Y) * k / n)) return false;
            }
            return true;
        }
        foreach (var radius in (ReadOnlySpan<double>)[55, 42, 30])
        foreach (var distance in (ReadOnlySpan<double>)[80, 130, 190, 260, 340])
            for (var k = 0; k < 16; k++)
            {
                var a = k * Math.PI / 8;
                var (cx, cy) = (x + Math.Cos(a) * distance, y + Math.Sin(a) * distance);
                var ring = new Spot[4];
                for (var i = 0; i < 4; i++) ring[i] = new Spot(cx + Math.Cos(a + Math.PI + i * Math.PI / 2) * radius, cy + Math.Sin(a + Math.PI + i * Math.PI / 2) * radius);
                if (Clear(ring, true)) return ring;
            }
        for (var distance = 0; distance <= 400; distance += 20)
            for (var k = 0; k < 16; k++)
            {
                var a = k * Math.PI / 8;
                var (px, py) = (x + Math.Cos(a) * distance, y + Math.Sin(a) * distance);
                if (!world.IsWater(px, py)) continue;
                for (var d = 0; d < 32; d++)
                {
                    var (c, s) = (Math.Cos(d * Math.PI / 16), Math.Sin(d * Math.PI / 16));
                    var line = new Spot[4];
                    for (var i = 0; i < 4; i++) line[i] = new Spot(px + c * 55 * i, py + s * 55 * i);
                    if (Clear(line, false)) return line;
                }
            }
        return null;
    }

    private void Start()
    {
        var (a, b) = (Buoys[0], Buoys[1]);
        var heading = Math.Atan2(b.Y - a.Y, b.X - a.X);
        for (var i = 0; i < 3; i++) _boats.Add(new Sailboat { Skill = BotSkill[i] * _skill });
        for (var i = 0; Sprint && i < _boats.Count; i++)
        {
            var (at, ahead) = (At(4 + i * 9), At(14 + i * 9));
            (_boats[i].X, _boats[i].Y, _boats[i].Along) = (at.X, at.Y, 4 + i * 9);
            _boats[i].Heading = Math.Atan2(ahead.Y - at.Y, ahead.X - at.X);
        }
        for (var i = 0; !Sprint && i < _boats.Count; i++)
        {
            var side = (i - (_boats.Count - 1) / 2.0) * 12;
            _boats[i].X = a.X - Math.Cos(heading) * 25 - Math.Sin(heading) * side;
            _boats[i].Y = a.Y - Math.Sin(heading) * 25 + Math.Cos(heading) * side;
            _boats[i].Heading = heading;
        }
    }

    // the start line runs through the first buoy, across the first leg
    private bool Over(Sailboat boat) =>
        (boat.X - Buoys[0].X) * (Buoys[1].X - Buoys[0].X) + (boat.Y - Buoys[0].Y) * (Buoys[1].Y - Buoys[0].Y) > 0;

    private static void Sail(Sailboat boat, Spot buoy, Wind wind, double dt)
    {
        const double tackAngle = Math.PI / 3;
        var course = Math.Atan2(buoy.Y - boat.Y, buoy.X - boat.X);
        if (Sailing.Polar(Math.IEEERemainder(wind.From - course, Math.Tau)) < 0.45)
        {
            boat.TackTime += dt;
            var best = Math.Abs(Math.IEEERemainder(wind.From - tackAngle - course, Math.Tau)) <= Math.Abs(Math.IEEERemainder(wind.From + tackAngle - course, Math.Tau)) ? 1 : -1;
            // going about needs speed: keep the tack for a while
            if (boat.Tack == 0) (boat.Tack, boat.TackTime) = (Math.IEEERemainder(wind.From - boat.Heading, Math.Tau) < 0 ? -1 : 1, 0);
            else if (boat.Tack != best && boat.TackTime > 12 && boat.Speed > 2) (boat.Tack, boat.TackTime) = (best, 0);
            course = wind.From - boat.Tack * tackAngle;
        }
        else (boat.Tack, boat.TackTime) = (0, 0);
        boat.Trim = Sailing.BestTrim(Math.IEEERemainder(wind.From - boat.Heading, Math.Tau));
        Sailing.Step(boat, Math.Clamp(Math.IEEERemainder(course - boat.Heading, Math.Tau) * 2, -1, 1), 0, wind, dt, boat.Skill);
    }

    public override void Tick(double dt)
    {
        if (Buoys.Length == 0)
        {
            foreach (var seat in Seats)
            {
                seat.Say("no_water");
                seat.Complete(0, failed: true);
            }
            return;
        }
        if (_time == 0) Start();
        _time += dt;
        var breeze = Wind;
        foreach (var boat in _boats)
        {
            if (boat.Time is not null) continue;
            var buoy = Buoys[boat.Next];
            var wind = breeze with { Speed = breeze.Speed * Gust.Factor(boat.X, boat.Y, _time, breeze) };
            if (Sprint)
            {
                // the canal sprint starts on the gun for everybody
                if (_time >= Countdown) SailCanal(boat, _boats.IndexOf(boat), wind, dt);
            }
            else if (boat.Skipper is { } s)
            {
                Sailing.Step(boat, s.AxisX, s.AxisY, wind, dt);
                if (_time < Countdown && boat.Penalty == 0 && Over(boat))
                {
                    boat.Penalty = EarlyPenalty;
                    s.Say("falsestart", EarlyPenalty);
                }
            }
            // the computer sailors wait for the gun
            else if (_time >= Countdown) Sail(boat, buoy, wind, dt);
            boat.Skipper?.Live(_time);
            if (Sprint ? boat.Along < _gates[boat.Next] - 4
                : (buoy.X - boat.X) * (buoy.X - boat.X) + (buoy.Y - boat.Y) * (buoy.Y - boat.Y) > BuoyReach * BuoyReach) continue;
            boat.Rounded++;
            boat.Skipper?.Say("buoy", boat.Rounded);
            if (++boat.Next < Buoys.Length) continue;
            boat.Next = 0;
            if (++boat.Lap < (Sprint ? 1 : Laps)) continue;
            var time = Math.Max(0, _time - Countdown) + boat.Penalty;
            boat.Time = time;
            var f = time / TargetTime;
            // the factor already follows the difficulty
            var medal = f <= 1.0 * _factor ? 3 : f <= 1.25 * _factor ? 2 : f <= 1.6 * _factor ? 1 : 0;
            // alone the prize goes by medal, a contest pays per place
            boat.Skipper?.Complete(time, medal, money: _solo is not null && Seats.Count == 1 ? _solo[medal] : null);
        }
        if (_time < TimeLimit) return;
        foreach (var seat in Seats) seat.Complete(_time, 0, failed: true);
    }
}
