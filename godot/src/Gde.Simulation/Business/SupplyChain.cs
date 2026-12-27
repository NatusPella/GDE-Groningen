using Gde.Core;
using Gde.Economy;

namespace Gde.Business;

public enum LinkRole { Source, Processor, Outlet }

/// <summary>
/// One link of a chain. Yield is kilos out per kilo in, PerDay the kilos in per game day, Cap the buffer.
/// Fits: the kinds of premises that can be this link ("industrie" or a shop type); none means it cannot be owned.
/// </summary>
public sealed record SupplyLink(string Id, LinkRole Role, double Yield, double PerDay, double Cap, bool Internal = false, params string[] Fits)
{
    public bool Ownable => Fits.Length > 0;
    public TextKey Name => new($"supply.link.{Id}");
}

public sealed record SupplyDef(string Id, string Raw, SupplyLink[] Links)
{
    public TextKey Name => new($"supply.chain.{Id}");
}

/// <summary>What one day of one chain did. Stuck: the links that could not pass on, and whether trucks were the reason.</summary>
public sealed record SupplyDay(double Blocked, double Sold, double Margin, double Revenue, long Wages, long Diesel, double[] Moved,
    (int Link, bool Transport)[] Stuck);

/// <summary>
/// The production chains (game/js/supplychain.js): raw goods from the own land, a processor, a point of sale, each with
/// a buffer and a capacity per day, trucks between links that are apart, extra margin for the own links. Pure.
/// </summary>
public static class SupplyChain
{
    public const double TruckKg = 8000, TruckSpeed = 15, LoadSeconds = 300, ShiftSeconds = 36000, DieselPerKm = 0.9;
    public const double MarginOne = 0.15, MarginBoth = 0.35, EggKg = 0.125, YardMetres = 500;
    public const long DriverWage = 95;
    public const int MaxTrucks = 10;

    private static readonly string[] General = ["supermarkt", "winkel", "kiosk", "souvenir"];

    public static readonly IReadOnlyList<SupplyDef> All =
    [
        new("kaas", "melk",
        [
            new("melk", LinkRole.Source, 1, 6000, 20000),
            new("kaasmakerij", LinkRole.Processor, 0.1, 5000, 10000, false, "industrie"),
            new("kaasverkoop", LinkRole.Outlet, 1, 400, 1500, false, [.. General, "bakker", "slager"]),
        ]),
        new("friet", "aardappelen",
        [
            new("aardappelen", LinkRole.Source, 1, 12000, 40000),
            new("frietfabriek", LinkRole.Processor, 0.65, 9000, 20000, false, "industrie"),
            new("snackbar", LinkRole.Outlet, 1, 3500, 8000, false, "snackbar", "kiosk"),
        ]),
        new("brood", "graan",
        [
            new("graan", LinkRole.Source, 1, 12000, 40000),
            new("meelmolen", LinkRole.Processor, 0.8, 9000, 20000, false, "industrie"),
            new("bakkerij", LinkRole.Processor, 1.3, 5000, 8000, false, "industrie", "bakker"),
            new("broodverkoop", LinkRole.Outlet, 1, 5000, 9000, false, "bakker", "supermarkt", "winkel"),
        ]),
        new("eieren", "eieren",
        [
            new("kippen", LinkRole.Source, 1, 1500, 4000),
            new("eierverkoop", LinkRole.Outlet, 1, 1200, 3000, false, [.. General, "snackbar"]),
        ]),
        new("hooi", "gras",
        [
            new("gras", LinkRole.Source, 1, 15000, 40000),
            new("hooiberg", LinkRole.Processor, 0.4, 12000, 20000),
            new("vee", LinkRole.Outlet, 1, 2500, 6000, true),
        ]),
        new("bieten", "bieten",
        [
            new("bieten", LinkRole.Source, 1, 25000, 80000),
            new("suikerhal", LinkRole.Outlet, 1, 20000, 60000),
        ]),
    ];

    public static SupplyDef? Find(string id) => All.FirstOrDefault(c => c.Id == id);

    public static SupplyLink? Link(string chain, string link) => Find(chain)?.Links.FirstOrDefault(l => l.Id == link);

    /// <summary>Value per kilo of the raw good; crops at their own price.</summary>
    public static double RawPrice(EconomyCatalog economy, string raw) => raw switch
    {
        "melk" => 0.45,
        "eieren" => 1.6,
        _ => economy.Farm.Crops.FirstOrDefault(c => c.Id == raw)?.PricePerKg ?? 0,
    };

    public static double TripSeconds(double distance) => Math.Floor(2 * Math.Max(0, distance) / TruckSpeed + LoadSeconds + 0.5);

    /// <summary>What the trucks of a link carry per day; without a distance it is the same yard.</summary>
    public static double Transport(double distance, int trucks) =>
        distance <= 0 ? double.PositiveInfinity : trucks * Math.Floor(ShiftSeconds / TripSeconds(distance)) * TruckKg;

    public static double ExtraMargin(SupplyDef chain, Func<string, bool> owned)
    {
        var processor = chain.Links.Any(l => l.Role == LinkRole.Processor && l.Ownable && owned(l.Id));
        var outlet = chain.Links.Any(l => l.Role == LinkRole.Outlet && l.Ownable && owned(l.Id));
        return processor && outlet ? MarginBoth : processor || outlet ? MarginOne : 0;
    }

    /// <summary>
    /// One game day. <paramref name="stock"/> (one number per link) is changed. Distance i is from link i to the next.
    /// </summary>
    public static SupplyDay Step(SupplyDef chain, double[] stock, double[] distance, int[] trucks, Func<string, bool> owned,
        double produced, double rawPrice)
    {
        var links = chain.Links;
        var n = links.Length;
        var moved = new double[n];
        var stuck = new List<(int, bool)>();
        double sold = 0;
        long diesel = 0, wages = 0;

        var intake = Math.Min(Math.Max(0, produced), Math.Max(0, links[0].Cap - stock[0]));
        stock[0] += intake;
        // from the back, so the room of the next link comes free on the same day
        for (var i = n - 1; i >= 0; i--)
        {
            var l = links[i];
            var had = stock[i];
            var a = Math.Min(had, l.PerDay);
            if (l.Role == LinkRole.Outlet)
            {
                stock[i] -= a;
                moved[i] = a;
                if (!l.Internal) sold += a;
                continue;
            }
            var space = Math.Max(0, links[i + 1].Cap - stock[i + 1]);
            var capacity = Transport(distance[i], trucks[i]);
            if (a * l.Yield > space) a = space / l.Yield;
            if (a * l.Yield > capacity) a = capacity / l.Yield;
            a = Math.Max(0, a);
            var output = a * l.Yield;
            stock[i] -= a;
            stock[i + 1] += output;
            moved[i] = a;
            if (a < Math.Min(had, l.PerDay) - 1e-9)
                stuck.Add((i, !(Math.Min(had, l.PerDay) * l.Yield > space + 1e-9 && space <= capacity + 1e-9)));
            if (distance[i] > 0 && output > 0) diesel += EconomyMath.Round(Math.Ceiling(output / TruckKg) * (2 * distance[i] / 1000) * DieselPerKm);
        }
        foreach (var t in trucks) wages += t * DriverWage;

        double perRaw = 1;
        for (var i = 0; i < n - 1; i++) perRaw *= links[i].Yield;
        var margin = ExtraMargin(chain, owned);
        var revenue = sold / perRaw * rawPrice * (1 + margin);
        return new SupplyDay(Math.Max(0, produced) - intake, sold, margin, revenue, wages, diesel, moved, [.. stuck]);
    }

    /// <summary>
    /// What a day adds on top: the harvest itself is already sold at the normal price, so the chain only pays the
    /// margin, less trucks and diesel. Without an own link there is nothing extra and nothing to pay.
    /// </summary>
    public static long Bonus(SupplyDef chain, SupplyDay day, double rawPrice)
    {
        if (day.Margin <= 0) return 0;
        double perRaw = 1;
        for (var i = 0; i < chain.Links.Length - 1; i++) perRaw *= chain.Links[i].Yield;
        return EconomyMath.Round(day.Revenue - day.Sold / perRaw * rawPrice - day.Wages - day.Diesel);
    }

    /// <summary>The link that holds the chain up, with the reason ("transport", "full", "harvest", "empty"), or null.</summary>
    public static (int Link, string Why)? Weakest(SupplyDef chain, double[] stock, SupplyDay day)
    {
        foreach (var (link, transport) in day.Stuck)
            if (transport) return (link, "transport");
        foreach (var (link, _) in day.Stuck) return (Math.Min(chain.Links.Length - 1, link + 1), "full");
        if (day.Blocked > 0) return (0, "harvest");
        for (var i = 1; i < chain.Links.Length; i++)
            if (stock[i] <= 0 && day.Moved[i] < chain.Links[i].PerDay * 0.5) return (i, "empty");
        return null;
    }
}
