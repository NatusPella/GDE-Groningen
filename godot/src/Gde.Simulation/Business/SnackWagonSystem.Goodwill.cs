using Gde.Economy;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;

namespace Gde.Business;

/// <summary>A free portion, a clean-up or an evening for the neighbourhood of a spot you hold.</summary>
public sealed record HelpNeighbourhoodCommand(PlayerId Player, string Spot, string Kind) : ICommand;

public sealed record NeighbourhoodHelp(string Id, long Cost, int Goodwill, int Loyal, int Rest);

public sealed partial class SnackBusiness
{
    /// <summary>Customer satisfaction, 0..100, a running mean of the days.</summary>
    public double Satisfaction { get; internal set; } = 60;
    public double Goodwill { get; internal set; }
    internal readonly Dictionary<string, double> Loyal = new(StringComparer.Ordinal);
    internal readonly Dictionary<string, int> Helps = new(StringComparer.Ordinal);
    internal readonly Dictionary<string, int> HelpedOn = new(StringComparer.Ordinal);
    public double LoyalAt(string spot) => Loyal.GetValueOrDefault(spot);
}

/// <summary>
/// The positive levers against Jelle's tricks (game/js/goodwill.js): happy customers, regulars per spot and help for
/// the neighbourhood. Per player, like the rest of the business.
/// </summary>
public sealed partial class SnackWagonSystem
{
    public const double LoyalCap = 40, LoyalPerHelp = 10, GoodwillDecay = 0.4;

    public static readonly NeighbourhoodHelp[] Help =
        [new("buurthuis", 250, 6, 8, 5), new("schoonmaak", 150, 4, 4, 4), new("avond", 600, 10, 10, 10)];

    // 0.9..1.1 for satisfaction, up to 15% more for regulars
    private static double GoodwillFactor(SnackBusiness b, string spot) =>
        (0.9 + 0.2 * b.Satisfaction / 100) * (1 + 0.15 * b.LoyalAt(spot) / 100);

    private void HelpNeighbourhood(HelpNeighbourhoodCommand c, SimContext context)
    {
        var help = Array.Find(Help, h => h.Id == c.Kind);
        if (help is null || !_all.TryGetValue(c.Player, out var b) || !b.Permits.ContainsKey(c.Spot)) return;
        var key = $"{c.Kind}:{c.Spot}";
        if (b.HelpedOn.TryGetValue(key, out var day) && b.Day - day < help.Rest) return;
        if (!Pay(c.Player, help.Cost, Texts.Wagon, context)) return;
        var allies = AlliesOf(b).Count;
        b.HelpedOn[key] = b.Day;
        b.Helps[c.Spot] = Math.Min(50, b.Helps.GetValueOrDefault(c.Spot) + 1);
        b.Goodwill = Math.Min(100, b.Goodwill + help.Goodwill);
        b.Loyal[c.Spot] = Math.Min(CapAt(b, c.Spot), b.LoyalAt(c.Spot) + help.Loyal);
        context.Publish(new BusinessNotice(c.Player, new TextKey("business.snack.help." + help.Id)));
        if (AlliesOf(b).Count > allies) context.Publish(new BusinessNotice(c.Player, new TextKey("business.rival.ally." + _spots[c.Spot].Cluster)));
    }

    private static double CapAt(SnackBusiness b, string spot) => Math.Min(100, LoyalCap + LoyalPerHelp * b.Helps.GetValueOrDefault(spot));

    // one day of what the customers noticed: stock, the queue, the menu and the price
    private void SettleGoodwill(SnackBusiness b)
    {
        double total = 0;
        foreach (var report in b.LastDay)
        {
            var spot = b.Own?.Id == report.Wagon ? b.Own.Spot : b.Fleet.Find(w => w.Id == report.Wagon)?.Spot;
            if (spot is null || report.Demand == 0) continue;
            var own = b.Own?.Id == report.Wagon;
            double price = own ? b.PriceLevel : 1;
            var wait = report.Demand > 0 ? (double)Math.Max(0, report.Demand - report.Sold) / report.Demand : 0;
            var sat = Math.Clamp(72 - (own && b.StockDays < 1 ? 40 : 0) - Math.Min(30, wait * 80)
                + Math.Min(8, Math.Max(0, b.Menu.Count - 4) * 3) + (b.Upgrades.Contains("koeling") ? 4 : 0)
                + (price > 1 ? -(price - 1) * 50 : (1 - price) * 20), 0, 100);
            total += sat;
            var loyal = b.LoyalAt(spot);
            b.Loyal[spot] = Math.Clamp(sat >= 60 ? Math.Min(CapAt(b, spot), loyal + 1.2) : loyal - 0.6, 0, 100);
        }
        if (b.LastDay.Count > 0) b.Satisfaction = 0.9 * b.Satisfaction + 0.1 * total / b.LastDay.Count;
        b.Goodwill = Math.Max(0, b.Goodwill - GoodwillDecay);
    }

    private static JsonObject WriteGoodwill(SnackBusiness b)
    {
        JsonObject Map<T>(Dictionary<string, T> map) =>
            new(map.OrderBy(x => x.Key, StringComparer.Ordinal).Select(x => KeyValuePair.Create(x.Key, (JsonNode?)JsonValue.Create(x.Value))));
        return new JsonObject
        {
            ["sat"] = b.Satisfaction, ["goodwill"] = b.Goodwill, ["loyal"] = Map(b.Loyal), ["helps"] = Map(b.Helps), ["on"] = Map(b.HelpedOn),
        };
    }

    private void ReadGoodwill(SnackBusiness b, JsonNode? node)
    {
        if (node is not JsonObject data) return;
        b.Satisfaction = Math.Clamp(SaveJson.Double(data["sat"], 60), 0, 100);
        b.Goodwill = Math.Clamp(SaveJson.Double(data["goodwill"], 0), 0, 100);
        foreach (var (spot, value) in data["loyal"] as JsonObject ?? [])
            if (_spots.ContainsKey(spot)) b.Loyal[spot] = Math.Clamp(SaveJson.Double(value, 0), 0, 100);
        foreach (var (spot, value) in data["helps"] as JsonObject ?? [])
            if (_spots.ContainsKey(spot)) b.Helps[spot] = Math.Clamp(SaveJson.Int(value), 0, 50);
        foreach (var (key, value) in data["on"] as JsonObject ?? [])
            b.HelpedOn[key] = SaveJson.Int(value);
    }
}
