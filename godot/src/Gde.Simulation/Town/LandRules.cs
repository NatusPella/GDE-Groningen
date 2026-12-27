namespace Gde.Town;

/// <summary>A happening in a district that lasts some days (game/js/bezitevents.js).</summary>
public enum LandEvent { Drought, Storm, Ants, Wasps, Strike, Auction, Inspection, Neighbor }

/// <summary>
/// The weather, pests and market of the land. Everything follows from the day and the district, so every player sees the
/// same, and nothing is stored.
/// </summary>
public static class LandRules
{
    private static readonly Dictionary<LandEvent, (double Chance, int Least, int Most)> Events = new()
    {
        [LandEvent.Drought] = (0.03, 3, 6), [LandEvent.Storm] = (0.015, 1, 1), [LandEvent.Ants] = (0.02, 4, 8), [LandEvent.Wasps] = (0.02, 3, 5),
        [LandEvent.Strike] = (0.01, 1, 1), [LandEvent.Auction] = (0.04, 1, 1), [LandEvent.Inspection] = (0.015, 1, 1), [LandEvent.Neighbor] = (0.02, 1, 1),
    };

    private static readonly string[] Sandy = ["veenkolonien", "westerwolde", "westerkwartier"];

    /// <summary>A number from 0 to 1 that only depends on its parts.</summary>
    public static double Unit(string what, string key, int day)
    {
        unchecked
        {
            var h = 14695981039346656037UL;
            foreach (var c in what) h = (h ^ c) * 1099511628211UL;
            foreach (var c in key) h = (h ^ c) * 1099511628211UL;
            h = (h ^ (uint)day) * 1099511628211UL;
            h ^= h >> 33;
            h *= 0xff51afd7ed558ccdUL;
            h ^= h >> 33;
            return (h >> 11) * (1.0 / (1UL << 53));
        }
    }

    /// <summary>The first day and weight (0 to 1) of the happening that runs on this day, or null.</summary>
    public static (int Start, double Severity)? Active(LandEvent what, string key, int day)
    {
        var (chance, least, most) = Events[what];
        var name = what.ToString();
        for (var start = day; start > day - most && start >= 1; start--)
        {
            if (Unit(name, key, start) >= chance) continue;
            var length = least + (int)(Unit(name + "length", key, start) * (most - least + 1));
            if (day < start + length) return (start, Unit(name + "weight", key, start));
        }
        return null;
    }

    public static bool On(LandEvent what, string key, int day) => Active(what, key, day) is not null;

    /// <summary>A festival: three days out of twelve, shifted per district.</summary>
    public static bool Festival(string district, int day) => day >= 1 && (day + (int)(Unit("festival", district, 0) * 12)) % 12 < 3;

    /// <summary>The agricultural fair: two days every fortnight from day ten.</summary>
    public static bool Fair(int day) => day >= 10 && (day - 10) % 14 < 2;

    /// <summary>The share of a harvest that is left: drought (worse on sand), a shower, ants and wasps.</summary>
    public static double Yield(string district, string kind, int day)
    {
        var keep = 1.0;
        if (Active(LandEvent.Drought, district, day) is { } drought)
        {
            var (low, high) = Sandy.Contains(district) ? (0.25, 0.35) : (0.15, 0.25);
            keep *= 1 - (low + (high - low) * drought.Severity);
        }
        if (On(LandEvent.Storm, district, day)) keep *= 0.7;
        if (kind != "boomgaard" && On(LandEvent.Ants, district, day)) keep *= 0.9;
        if (kind == "boomgaard" && On(LandEvent.Wasps, district, day)) keep *= 0.8;
        return Math.Max(0.4, keep);
    }

    public static double ParcelDiscount(string district, int day) =>
        Active(LandEvent.Auction, district, day) is { } a ? 1 - (0.2 + 0.15 * a.Severity) : 1;

    // --- the regional market (game/js/areamarket.js) ---
    public const double LowestPrice = 0.7, HighestPrice = 1.4, Sensitivity = 0.2, DropPerTonne = 0.03, Recovery = 0.25, MostDepressed = 0.6;

    /// <summary>What a district takes of a product on a normal day, in kilos.</summary>
    public static double Reference(string product) => product switch
    {
        "aardappelen" => 12000, "bieten" or "suikerbieten" => 20000, "graan" or "tarwe" => 10000, "gras" => 15000, "uien" => 6000, "fruit" => 3000,
        "melk" => 8000, "kaas" => 800, _ => 5000,
    };

    /// <summary>The factor on the list price of a product in a district: demand of the day, what players brought, and a floor.</summary>
    public static double PriceFactor(string district, string product, int day, double today, double depression)
    {
        var reference = Reference(product);
        var demand = reference * (0.3 + 1.9 * Unit("demand", district + ":" + product, day));
        var pressure = (demand - reference - today) / reference;
        return Math.Clamp((1 + Sensitivity * pressure) * (1 - Math.Clamp(depression, 0, MostDepressed)), LowestPrice, HighestPrice);
    }
}

/// <summary>Customer satisfaction of a shop (game/js/businesssatisfaction.js): a score that moves to what the customers see.</summary>
public static class Satisfaction
{
    public const double Start = 80;
    private const double Step = 0.12;

    /// <summary>Where the score is heading: queue and shelves weigh most, then price, staff skill and upkeep.</summary>
    public static double Target(double queue, double shelves, double skill, double price, double upkeep)
    {
        static double Part(double v, double low, double high) => Math.Clamp((v - low) / (high - low), 0, 1);
        return 100 * (0.25 * Part(queue, 0.25, 1) + 0.25 * Part(shelves, 0.3, 1) + 0.15 * Math.Clamp(skill, 0, 1)
            + 0.2 * Part(price, 0.2, 1) + 0.15 * Part(upkeep, 0.6, 1));
    }

    public static double Next(double score, double target) => Math.Clamp(Math.Round(score + (target - score) * Step, 1), 0, 100);

    /// <summary>At most 6% more takings at 100 and 15% less at 0.</summary>
    public static double Factor(double score) => Math.Round(score >= Start ? 1 + 0.06 * (score - Start) / (100 - Start) : 1 - 0.15 * (Start - score) / Start, 3);
}
