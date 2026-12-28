using Gde.Core;

namespace Gde.Interiors;

/// <summary>What the desk of a shop or café without a menu of its own sells (interiorbuy.js): one small invented product per kind.</summary>
public sealed record CounterGood(TextKey Name, int Price, int Health);

public static class Counters
{
    private static readonly HashSet<string> Buying = ["kopen", "bestellen", "balie", "kaartje", "inchecken"];

    private static readonly Dictionary<string, CounterGood> Goods = new (string Variant, int Price, int Health)[]
    {
        ("supermarkt", 18, 12), ("bakker", 3, 8), ("slager", 6, 10), ("snackbar", 6, 10), ("kleding", 15, 0), ("fietsen", 5, 0),
        ("bloemist", 12, 3), ("kapper", 9, 0), ("elektronica", 11, 0), ("tweedehands", 7, 0), ("souvenir", 4, 0), ("kiosk", 5, 4),
        ("cafe", 4, 8), ("kroeg", 4, 5), ("restaurant", 16, 20), ("sportschool", 8, 6), ("museum", 7, 0), ("bioscoop", 12, 4),
        ("werkplaats", 6, 0), ("magazijn", 4, 0), ("apotheek", 5, 6), ("hotel", 14, 15),
    }.ToDictionary(g => g.Variant, g => new CounterGood(new TextKey("interiors.counter." + g.Variant), g.Price, g.Health), StringComparer.Ordinal);

    /// <summary>The desk within reach at a spot of the drawn floor (local metres), with what it sells; null elsewhere.</summary>
    public static CounterGood? At(InteriorPlan plan, Layout layout, double u, double v)
    {
        if (plan.IsHome || plan.Variant is null || !Goods.TryGetValue(plan.Variant, out var good)) return null;
        foreach (var spot in layout.Use)
            if (Buying.Contains(spot.Id) && Math.Abs(spot.U - u) <= spot.Reach && Math.Abs(spot.V - v) <= spot.Reach) return good;
        return null;
    }
}
