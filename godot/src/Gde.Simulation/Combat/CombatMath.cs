namespace Gde.Combat;

public enum HungerLevel { Full, Fine, Peckish, Starving }

public enum HitTier { None, Bump, Fling, Overrun }

public enum RiderTier { Scrape, Hurt, Heavy, Dead }

public readonly record struct GorePlan(bool Gib, bool Bleed, double Spray, bool BloodOnCar);

public readonly record struct RiderInjury(RiderTier Tier, double Damage, double LieSeconds, double Blood, double Spray, double LimpSeconds);

/// <summary>Pure rules. Numbers from game/js (blockregels, hunger, lowhealthrules, vehiclehit, bikerider, combatfeel).</summary>
public static class CombatMath
{
    public const double HitMinSpeed = 4, FlingSpeed = 7, OverrunSpeed = 12.5;

    /// <summary>How hard a walker or cyclist is thrown by a vehicle (ADR 0057).</summary>
    public static HitTier Tier(double speed)
    {
        var s = Math.Abs(speed);
        return !(s >= HitMinSpeed) ? HitTier.None : s < FlingSpeed ? HitTier.Bump : s < OverrunSpeed ? HitTier.Fling : HitTier.Overrun;
    }

    /// <summary>What blood a hit shows. Gore off: nothing, the ragdoll stays.</summary>
    public static GorePlan Gore(HitTier tier, bool dead, bool light, bool goreOn)
    {
        if (!goreOn || tier is HitTier.None or HitTier.Bump) return default;
        return tier == HitTier.Fling
            ? new GorePlan(false, dead, dead ? 0.5 : 0.3, dead && !light)
            : new GorePlan(dead && !light, dead, 1, !light);
    }

    /// <summary>A cyclist knocked over (ADR 0065): injury by impact speed; blood only with gore on.</summary>
    public static RiderInjury Rider(double bikeSpeed, double closing, bool melee, bool goreOn)
    {
        static double F(double v) => double.IsFinite(v) ? Math.Abs(v) : 0;
        var impact = F(bikeSpeed) + F(closing) * (melee ? 0.9 : 0.6);
        var tier = impact >= OverrunSpeed ? RiderTier.Dead : impact >= FlingSpeed ? RiderTier.Heavy : impact >= HitMinSpeed ? RiderTier.Hurt : RiderTier.Scrape;
        var (damage, lie, blood, spray, limp) = tier switch
        {
            RiderTier.Scrape => (3 + impact * 0.8, 1.0, 0.0, 0.0, 0.0),
            RiderTier.Hurt => (8 + impact * 1.4, 2.2, 0.5, 0.0, 6.0),
            RiderTier.Heavy => (Math.Min(27, 17 + impact * 0.9), 3.4, 1.0, 0.45, 12.0),
            _ => (100.0, 4.0, 1.3, 0.7, 0.0),
        };
        var shown = goreOn;
        return new RiderInjury(tier, Math.Round(damage), lie, shown ? blood : 0, shown ? spray : 0, limp);
    }

    /// <summary>How hard the view kicks for a shot of this gun, next to a pistol.</summary>
    public static double Recoil(WeaponDef weapon) => Math.Clamp(0.4 + weapon.Damage * weapon.Pellets / 40, 0.5, 2.5);

    /// <summary>Spread factor of the shooter's stance: crouched and still is steadiest, a sprint the wildest.</summary>
    public static double Steadiness(double speed, bool crouching, bool inVehicle)
    {
        if (inVehicle) return 1;
        var s = Math.Abs(speed);
        if (!(s > 0.5)) return crouching ? 0.5 : 0.75;
        if (crouching) return 0.75;
        return s <= 3.2 ? 0.75 + 0.25 * (s - 0.5) / 2.7 : 1 + 0.7 * Math.Clamp((s - 3.2) / 3.2, 0, 1);
    }

    public static HungerLevel Hunger(HungerRules r, double hours, double bonus, bool enabled) =>
        bonus > 0 ? HungerLevel.Full
        : !enabled || hours < r.HungryAfter ? HungerLevel.Fine
        : hours >= r.StarvingAt ? HungerLevel.Starving : HungerLevel.Peckish;

    public static double HungerWalk(HungerRules r, double hours, double bonus, bool enabled)
    {
        if (bonus > 0) return r.Bonus;
        if (!enabled || hours <= r.HungryAfter) return 1;
        var t = Math.Min(1, (hours - r.HungryAfter) / (r.StarvingAt - r.HungryAfter));
        return 1 - t * (1 - r.Slowest);
    }

    /// <summary>Badly hurt walks slower.</summary>
    public static double HurtWalk(CombatRulesData r, double health)
    {
        var hurt = health <= 0 ? 1 : health >= r.LowHealth ? 0 : 1 - health / r.LowHealth;
        return 1 - (1 - r.LowHealthSlowest) * hurt;
    }

    /// <summary>Distance from a point to a segment; t is the place along the segment.</summary>
    internal static double SegmentDistance(double px, double py, double ax, double ay, double bx, double by, out double t)
    {
        double dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
        t = len > 0 ? Math.Clamp(((px - ax) * dx + (py - ay) * dy) / len, 0, 1) : 0;
        double ex = px - ax - dx * t, ey = py - ay - dy * t;
        return Math.Sqrt(ex * ex + ey * ey);
    }

    internal static double AngleBetween(double a, double b) => Math.Abs(Math.IEEERemainder(a - b, Math.PI * 2));
}
