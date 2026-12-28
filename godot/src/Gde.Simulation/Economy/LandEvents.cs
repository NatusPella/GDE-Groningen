using Gde.Core;

namespace Gde.Economy;

public enum LandEvent { Drought, Storm, Ants, Wasps }

/// <summary>
/// Weather and pests on land (bezitevents.js), and the market price of a crop (gewasmarkt.js). Pure: everything
/// follows from the district and the game day, so every player and a guest see the same without any traffic.
/// </summary>
public static class LandEvents
{
    public const double StormLoss = 0.3, StormCovered = 0.8, AntLoss = 0.1, WaspLoss = 0.2, MaxLoss = 0.6, PriceSwing = 0.2;
    public const int PremiumPerHaDay = 3, AntCostPerHa = 15, WaspNestCost = 40, TreatDays = 10, InsuranceDelay = 1;

    private static readonly string[] Sandy = ["veenkolonien", "westerwolde", "westerkwartier"];

    // chance per day that it starts, shortest and longest span in days
    private static (double Chance, int Min, int Max) Def(LandEvent e) => e switch
    {
        LandEvent.Drought => (0.03, 3, 6),
        LandEvent.Storm => (0.015, 1, 1),
        LandEvent.Ants => (0.02, 4, 8),
        _ => (0.02, 3, 5),
    };

    /// <summary>A stable number in [0, 1) for this text and day.</summary>
    public static double Hash(string key, int day, int salt)
    {
        var h = 2166136261u;
        foreach (var c in key) h = unchecked((h ^ c) * 16777619u);
        h = unchecked((h ^ ((uint)day * 0x85ebca6bu)) * 16777619u);
        h = unchecked((h ^ (uint)salt) * 0x7feb352du);
        h ^= h >> 15;
        h = unchecked(h * 0x846ca68bu);
        return (h ^ (h >> 16)) / 4294967296.0;
    }

    /// <summary>Whether it goes on in this district today: how bad (0 to 1) and whether this is the first day; null when it does not.</summary>
    public static (double Severity, bool First)? Active(LandEvent e, string district, int day)
    {
        var (chance, min, max) = Def(e);
        (double, bool)? best = null;
        for (var start = day; start > day - max && start >= 1; start--)
        {
            if (Hash(district, start, (int)e * 3 + 1) >= chance) continue;
            if (day >= start + min + (int)(Hash(district, start, (int)e * 3 + 2) * (max - min + 1))) continue;
            var severity = Hash(district, start, (int)e * 3 + 3);
            if (best is null || severity > best.Value.Item1) best = (severity, day == start);
        }
        return best;
    }

    public static bool Hits(LandEvent e, string kind) => e switch
    {
        LandEvent.Ants => kind is "a" or "w",
        LandEvent.Wasps => kind == "b",
        _ => true,
    };

    /// <summary>The share of the yield lost on a parcel of this district and kind (w, a, b) today.</summary>
    public static double Loss(string district, string kind, int day, bool insured = false, bool noAnts = false, bool noWasps = false)
    {
        var keep = 1.0;
        if (Active(LandEvent.Drought, district, day) is { } dry)
        {
            var (low, high) = Sandy.Contains(district) ? (0.25, 0.35) : (0.15, 0.25);
            keep *= 1 - (low + (high - low) * dry.Severity);
        }
        if (Active(LandEvent.Storm, district, day) is not null) keep *= 1 - StormLoss * (insured ? 1 - StormCovered : 1);
        if (!noAnts && Hits(LandEvent.Ants, kind) && Active(LandEvent.Ants, district, day) is not null) keep *= 1 - AntLoss;
        if (!noWasps && Hits(LandEvent.Wasps, kind) && Active(LandEvent.Wasps, district, day) is not null) keep *= 1 - WaspLoss;
        return Math.Clamp(1 - keep, 0, MaxLoss);
    }

    /// <summary>The price per kilo on a game day: at most twenty percent around the base, day zero is the base.</summary>
    public static double DayPrice(string crop, double basePrice, int day) =>
        day <= 0 ? basePrice : Math.Max(0.01, Math.Round(basePrice * (1 + (Hash(crop, day, 17) * 2 - 1) * PriceSwing), 2));
}
