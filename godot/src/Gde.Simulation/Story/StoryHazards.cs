using Gde.Combat;
using Gde.Core;
using Gde.Police;
using Gde.World;

namespace Gde.Story;

/// <summary>Where somebody has been, as far back as a follower or a column needs it.</summary>
public sealed class Trail
{
    private const int Size = 512;
    private const double Step = 4;
    // only reserved once something is followed: every stage has its hazards, few have a trail
    private double[] _x = [], _y = [], _at = [];
    private int _count, _head;

    /// <summary>Metres travelled along the whole trail, including what fell off the end.</summary>
    public double Length { get; private set; }
    public bool Empty => _count == 0;

    public void Clear() => (_count, _head, Length) = (0, 0, 0);

    public void Push(double x, double y)
    {
        if (_x.Length == 0) (_x, _y, _at) = (new double[Size], new double[Size], new double[Size]);
        if (_count > 0)
        {
            var last = (_head + Size - 1) % Size;
            double dx = x - _x[last], dy = y - _y[last], d = Math.Sqrt(dx * dx + dy * dy);
            if (d < Step) return;
            Length += d;
        }
        (_x[_head], _y[_head], _at[_head]) = (x, y, Length);
        _head = (_head + 1) % Size;
        if (_count < Size) _count++;
    }

    /// <summary>The point at this distance along the trail, clamped to what is still remembered.</summary>
    public (double X, double Y) At(double along)
    {
        var last = (_head + Size - 1) % Size;
        for (var i = 1; i < _count; i++)
        {
            var b = (_head + Size - i) % Size;
            var a = (b + Size - 1) % Size;
            if (along < _at[a]) continue;
            var k = Math.Clamp((along - _at[a]) / Math.Max(_at[b] - _at[a], 0.001), 0, 1);
            return (_x[a] + (_x[b] - _x[a]) * k, _y[a] + (_y[b] - _y[a]) * k);
        }
        var first = (last + Size - _count + 1) % Size;
        return (_x[first], _y[first]);
    }
}

/// <summary>What a difficulty changes about missions (difficulty.js, pursuerpace.js).</summary>
public readonly record struct MissionPace(double Time, double Target, double PursuerMargin, double PursuerFloor, double PursuerTopShare, double PursuerGiveUp, double RaceSkill)
{
    public static MissionPace Of(Difficulty level) => level switch
    {
        Difficulty.Ontspannen => new(1.35, 1.25, 1, 0.85, 0.78, 8, 0.95),
        Difficulty.Uitdagend => new(0.85, 0.8, 5, 1.1, 0.97, 16, 1.05),
        _ => new(1, 1, 3, 1, 0.88, 12, 1),
    };
}

/// <summary>Tipsy (drunk.js): it wears off after a while, the feet wander and the wheel sways.</summary>
public static class DrunkRules
{
    public const double HoldSeconds = 25, DecayPerSecond = 1.0 / 150;

    /// <summary>What to add to the heading on foot, radians.</summary>
    public static double Wander(double level, double seconds) => (Math.Sin(seconds * 0.8) * 0.6 + Math.Sin(seconds * 2.3 + 1) * 0.25) * 0.55 * level;

    /// <summary>What to add to the steering, -1 to 1.</summary>
    public static double Sway(double level, double seconds) => (Math.Sin(seconds * 0.7) * 0.16 + Math.Sin(seconds * 1.9 + 2) * 0.06) * level;
}

/// <summary>The timing meter's zone: wider on a standard or relaxed difficulty (timingassist.js).</summary>
public static class TimingRules
{
    public static (double From, double To) Zone(double from, double to, Difficulty level)
    {
        var (mid, half) = ((from + to) / 2, (to - from) / 2);
        half = Math.Clamp(half * 2 * Math.Clamp(1.3 * MissionPace.Of(level).Time, 1, 2.1), 0.14, 0.82) / 2;
        return (Math.Max(0, mid - half), Math.Min(1, mid + half));
    }
}

/// <summary>A car that keeps to the roads on its way to whoever it is after, so that a short cut really shakes it.</summary>
public sealed class RoadChaser
{
    /// <summary>This close it leaves the road and comes straight on.</summary>
    public const double Direct = 25;
    private const double Repath = 0.5;

    private readonly int[] _route = new int[64];
    private RoadRouter? _roads;
    private int _count, _next;
    private double _wait;

    public double X { get; private set; }
    public double Y { get; private set; }
    public double Heading { get; private set; }

    public void Put(double x, double y) => (X, Y, _count, _next, _wait) = (x, y, 0, 0, 0);

    public void Step(RoadRouter? roads, double tx, double ty, double metres, double delta)
    {
        // the streamed network was rebuilt: the old node numbers mean nothing
        if (roads != _roads) (_roads, _count, _next, _wait) = (roads, 0, 0, 0);
        var straight = roads is null || Distance(tx, ty) <= Direct;
        if (!straight && ((_wait -= delta) <= 0 || _count == 0))
        {
            var from = _next < _count ? _route[_next] : roads!.Nearest(X, Y, Access.Car);
            var goal = roads!.Nearest(tx, ty, Access.Car);
            if (from < 0 || goal < 0) straight = true;
            else (_count, _next, _wait) = (roads.Route(from, goal, Access.Car, _route), 0, Repath);
        }
        if (straight)
        {
            Toward(tx, ty, ref metres);
            return;
        }
        while (metres > 0 && _next < _count)
        {
            var node = roads!.Node(_route[_next]);
            if (Toward(node.X, node.Y, ref metres)) _next++;
        }
    }

    private double Distance(double x, double y) => Math.Sqrt((x - X) * (x - X) + (y - Y) * (y - Y));

    private bool Toward(double x, double y, ref double metres)
    {
        var d = Distance(x, y);
        if (d > 0.01) Heading = Math.Atan2(y - Y, x - X);
        if (d <= metres)
        {
            (X, Y) = (x, y);
            metres -= d;
            return true;
        }
        (X, Y) = (X + (x - X) * metres / d, Y + (y - Y) * metres / d);
        metres = 0;
        return false;
    }
}

/// <summary>The numbers of the mission hazards, from the JavaScript game.</summary>
public static class HazardRules
{
    // pursuerpace.js
    public const double PursuerFarShare = 0.6;

    public static double PursuerCruise(double baseSpeed, double refSpeed, double refTop, double distance, Difficulty level = Difficulty.Standaard)
    {
        var pace = MissionPace.Of(level);
        var catchUp = Math.Clamp((distance - 30) * 0.05, 0, 4);
        var margin = pace.PursuerMargin * Math.Clamp((distance - 8) / 20, 0, 1);
        var wanted = Math.Max(baseSpeed * pace.PursuerFloor, Math.Abs(refSpeed) + margin + catchUp);
        return refTop > 0 ? Math.Min(wanted, Math.Max(refTop * pace.PursuerTopShare, 8)) : wanted;
    }

    public static double PursuerFar(double far, double distance, double shake, double delta) =>
        distance > shake * PursuerFarShare ? far + delta : Math.Max(0, far - delta * 2);

    // searchlightlogic.js
    public static double SweepAngle(LightDef light, double seconds)
    {
        var (mid, amp) = ((light.From + light.To) / 2, Math.Abs(light.To - light.From) / 2);
        return amp < 0.01 ? mid : mid + amp * Math.Sin(seconds * light.Speed / amp);
    }

    public static bool InBeam(LightDef light, double angle, double x, double y, double widen = 1)
    {
        double dx = x - light.X, dy = y - light.Y, d = Math.Sqrt(dx * dx + dy * dy);
        if (d > light.Range || d < 4) return false;
        return Math.Abs(Math.IEEERemainder(Math.Atan2(dy, dx) - angle, Math.PI * 2)) <= light.Half * widen;
    }

    public static double Exposure(double meter, double delta, bool inside, bool crouching, LightDef light) =>
        Math.Clamp(inside ? meter + delta * (crouching ? light.CrouchRate : light.Rate) : meter - delta * light.Decay, 0, 1);

    /// <summary>What one tick costs a load of eggs, in percent (missions.js updateEggs).</summary>
    public static double EggLoss(EggsDef eggs, double previousSpeed, double speed, double healthLost, double delta)
    {
        var braking = (previousSpeed - speed) / delta;
        var loss = braking > 13 ? (braking - 13) * delta * 1.4 : 0;
        loss += Math.Max(0, speed - eggs.RoughSpeed) * eggs.RoughPer * delta;
        return loss + Math.Max(0, healthLost) * 1.2;
    }

    /// <summary>Whether a stack of the lowest layer lies between the two points (containerplan.js m13SightBlocked).</summary>
    public static bool Blocked(BlockDef[] blocks, double ax, double ay, double bx, double by)
    {
        foreach (var c in blocks)
        {
            if (c.Level > 0) continue;
            double from = 0, to = 1;
            if (Slab(ax, bx - ax, c.X - c.Length / 2, c.X + c.Length / 2, ref from, ref to)
                && Slab(ay, by - ay, c.Y - BlockDef.HalfWidth, c.Y + BlockDef.HalfWidth, ref from, ref to)) return true;
        }
        return false;
    }

    private static bool Slab(double p, double d, double low, double high, ref double from, ref double to)
    {
        if (Math.Abs(d) < 1e-9) return p >= low && p <= high;
        var (a, b) = ((low - p) / d, (high - p) / d);
        (from, to) = (Math.Max(from, Math.Min(a, b)), Math.Min(to, Math.Max(a, b)));
        return from <= to;
    }

    // convoyrules.js
    public const double SkipRest = 500, SkipSpeed = 2, LimoSpeed = 17, CutReach = 7, CutEvery = 5, CutSlow = 1.5;

    /// <summary>The point <paramref name="keep"/> metres before the end of a path, or null when there is nothing worth skipping.</summary>
    public static (double X, double Y, double Angle)? BeforeEnd(IReadOnlyList<PointDef> path, double keep)
    {
        var total = 0.0;
        for (var i = 1; i < path.Count; i++) total += Math.Sqrt(Math.Pow(path[i].X - path[i - 1].X, 2) + Math.Pow(path[i].Y - path[i - 1].Y, 2));
        if (keep <= 0 || total < keep + SkipRest) return null;
        for (var i = path.Count - 1; i > 0; i--)
        {
            double dx = path[i].X - path[i - 1].X, dy = path[i].Y - path[i - 1].Y, length = Math.Sqrt(dx * dx + dy * dy);
            if (length >= keep && length > 0)
                return (path[i].X - dx / length * keep, path[i].Y - dy / length * keep, Math.Atan2(dy, dx));
            keep -= length;
        }
        return null;
    }

    // convoyrules.js
    public const double ConvoyLinkGap = 24, ConvoyWarnGap = 100, ConvoyMaxGap = 160, ConvoyLagSeconds = 12, ConvoyWarnEvery = 20;
    public const double ConvoyMinCruise = 3, ConvoyCatchUp = 0.3, ConvoyHold = 0.5, ConvoyNear = 35, ConvoyBoost = 5, ConvoyBoostMax = 20;
    public const double ConvoyTogether = 0.7;

    public static double ConvoyTop(double ownTop, double leadSpeed, double behindLeader) =>
        behindLeader > ConvoyNear ? Math.Max(ownTop, Math.Min(ConvoyBoostMax, Math.Abs(leadSpeed) + ConvoyBoost)) : ownTop;

    public static double ConvoyCruise(double aheadSpeed, double link, double top, bool mayHold)
    {
        var wanted = Math.Abs(aheadSpeed) + (link - ConvoyLinkGap) * ConvoyCatchUp;
        return wanted <= 0 && mayHold ? ConvoyHold : Math.Max(ConvoyMinCruise, Math.Min(top, wanted));
    }

    // racers.js, the Kiezelweek race
    public static readonly (double Top, double Skill)[] Students = [(6.85, 1), (6.75, 0.98), (6.6, 0.97), (6.4, 0.95)];
    public const double StudentBand = 260, StudentMargin = 0.35;

    /// <summary>Gap = rival minus player in metres along the route.</summary>
    public static double RubberBand(double gap) => gap > 0
        ? 1 - Math.Clamp((gap - StudentBand * 0.1) / StudentBand, 0, 1) * (1 - 0.72)
        : 1 + Math.Clamp((-gap - StudentBand * 0.15) / (StudentBand * 1.5), 0, 1) * 0.08;

    public static bool MedalTime(double elapsed, double hurt, int wanted, MedalDef medal, out int result)
    {
        result = elapsed <= medal.Gold && hurt <= GoldDamage && wanted <= medal.Wanted ? 3 : elapsed <= medal.Silver && hurt <= SilverDamage ? 2 : 1;
        return result == 3;
    }

    public const double GoldDamage = 25, SilverDamage = 60;
    /// <summary>One-time bonus per medal tier, as a share of the reward (economy.js).</summary>
    public static long MedalBonus(long reward, int from, int to)
    {
        ReadOnlySpan<double> share = [0, 0.15, 0.25, 0.4];
        long sum = 0;
        for (var m = from + 1; m <= to; m++) sum += (long)Math.Round(reward * share[m] / 5, MidpointRounding.AwayFromZero) * 5;
        return sum;
    }
}
