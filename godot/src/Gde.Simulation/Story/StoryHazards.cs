using Gde.Core;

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

/// <summary>The numbers of the mission hazards, from the JavaScript game.</summary>
public static class HazardRules
{
    // pursuerpace.js, the standard difficulty
    public const double PursuerMargin = 3, PursuerFloor = 1, PursuerTopShare = 0.88, PursuerGiveUp = 12, PursuerFarShare = 0.6;

    public static double PursuerCruise(double baseSpeed, double refSpeed, double refTop, double distance)
    {
        var catchUp = Math.Clamp((distance - 30) * 0.05, 0, 4);
        var margin = PursuerMargin * Math.Clamp((distance - 8) / 20, 0, 1);
        var wanted = Math.Max(baseSpeed * PursuerFloor, Math.Abs(refSpeed) + margin + catchUp);
        return refTop > 0 ? Math.Min(wanted, Math.Max(refTop * PursuerTopShare, 8)) : wanted;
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
