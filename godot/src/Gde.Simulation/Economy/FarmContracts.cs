namespace Gde.Economy;

/// <summary>A delivery contract. On offer Deadline is the time it gives, once taken the tick it ends.</summary>
public sealed record FarmContract(string Id, string Crop, long Kg, long Delivered, long Bonus, long Deadline);

/// <summary>Each game day one contract per crop, fixed by day and player (game/js/boerderijcontracten.js).</summary>
public static class FarmContracts
{
    public const int MaxActive = 3;
    private const int MinHours = 48, MaxHours = 120;
    private const double MinMargin = 0.24, MaxMargin = 0.60;

    // fruit has no contracts
    private static (int Low, int High)? Load(string crop) => crop switch
    {
        "aardappelen" => (600, 1400),
        "bieten" => (1200, 3000),
        "graan" => (800, 2000),
        "gras" => (1500, 3800),
        "uien" => (800, 2000),
        _ => null,
    };

    public static List<FarmContract> Offer(long day, int seed, IEnumerable<CropDef> crops)
    {
        var offers = new List<FarmContract>();
        foreach (var crop in crops)
        {
            if (Load(crop.Id) is not var (low, high)) continue;
            var share = Noise(crop.Id, day, seed, 0);
            var kg = EconomyMath.Round((low + (high - low) * share) / 10) * 10;
            var hours = MinHours + EconomyMath.Round((MaxHours - MinHours) * share);
            var margin = MinMargin + (MaxMargin - MinMargin) * Noise(crop.Id, day, seed, 1);
            var perKg = Math.Max(0.01, Math.Round(crop.PricePerKg * margin, 2, MidpointRounding.AwayFromZero));
            offers.Add(new FarmContract($"contract-{day}-{crop.Id}", crop.Id, kg, 0, EconomyMath.Round(kg * perKg), hours * EconomyMath.HourTicks));
        }
        return offers;
    }

    private static double Noise(string crop, long day, int seed, int salt)
    {
        static uint Mix(uint h)
        {
            h = (h ^ (h >> 16)) * 0x7feb352du;
            h = (h ^ (h >> 15)) * 0x846ca68bu;
            return h ^ (h >> 16);
        }
        var h = 0x811c9dc5u;
        foreach (var c in crop) h = (h ^ c) * 0x01000193u;
        h = Mix(h ^ (uint)(day + 1) * 0x9e3779b1u);
        h = Mix(h ^ (uint)(seed + 1) * 0x85ebca6bu);
        h = Mix(h ^ (uint)(salt + 1) * 0xc2b2ae35u);
        return h / 4294967296.0;
    }
}
