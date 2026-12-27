using Gde.Core;

namespace Gde.Business;

/// <summary>A kind of party the wagon can cater: what it wants, how much, how long and per kilo (data-src/business/catering.json).</summary>
public sealed record FeastDef(string Id, string Good, double[] Kg, double[] Days, double[] PerKg);

public sealed record CateringRules(int MaxActive, int RecipeSales, FeastDef[] Feasts);

public sealed record CateringOffer(string Id, string Feast, string Good, int Kg, int Days, long Pay);

public sealed record CateringOrder(string Id, string Feast, string Good, int Kg, long Pay, int Until);

/// <summary>game/js/snackcatering.js and snackrang.js, one to one. The offers follow from the day, so a restart gives the same ones.</summary>
public static class SnackCatering
{
    private static uint Mix(uint h)
    {
        unchecked
        {
            h ^= h >> 16;
            h *= 0x7feb352du;
            h ^= h >> 15;
            h *= 0x846ca68bu;
            h ^= h >> 16;
            return h;
        }
    }

    private static double Noise(string feast, int day, int salt)
    {
        unchecked
        {
            var h = 0x811c9dc5u;
            foreach (var c in feast) h = (h ^ c) * 0x01000193u;
            h = Mix(h ^ (uint)(day + 1) * 0x9e3779b1u);
            h = Mix(h ^ (uint)(salt + 1) * 0x85ebca6bu);
            return h / 4294967296.0;
        }
    }

    private static double Between(double[] range, double t) => range[0] + (range[1] - range[0]) * t;
    private static long Whole(double v) => (long)Math.Floor(v + 0.5);

    /// <summary>At most two of the three kinds per day.</summary>
    public static IEnumerable<CateringOffer> Offers(CateringRules rules, int day)
    {
        var given = 0;
        foreach (var f in rules.Feasts)
        {
            if (given == 2) yield break;
            if (!(Noise(f.Id, day, 9) > 0.34)) continue;
            given++;
            var kg = (int)Whole(Between(f.Kg, Noise(f.Id, day, 0)) / 5) * 5;
            yield return new CateringOffer($"feest-{day}-{f.Id}", f.Id, f.Good, kg,
                (int)Whole(Between(f.Days, Noise(f.Id, day, 1))), Whole(kg * Between(f.PerKg, Noise(f.Id, day, 2))));
        }
    }
}
