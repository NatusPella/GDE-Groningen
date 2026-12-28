using Gde.Economy;

namespace Gde.Football;

/// <summary>
/// The business premises that goes with a sponsor (game/js/sponsorpanden.js): the nearest one of a fitting kind and
/// size around the own club. A closer match of kind counts as a little less distance, a landmark never.
/// </summary>
public static class SponsorSites
{
    public static readonly double[] Radii = [400, 1200, 4000, 12000];
    private static readonly string[] Shops = ["retail", "commercial", "supermarket", "kiosk"];

    private static (string[] Types, double Small, double Large) Spec(string sort) => sort switch
    {
        "zuivel" => (["industrial", "warehouse", "farm_auxiliary", "commercial"], 150, 4000),
        "bakker" => (Shops, 40, 400),
        "bouwmarkt" => (["retail", "commercial", "warehouse", "industrial"], 500, 8000),
        "auto" => (["retail", "commercial", "industrial", "service", "warehouse"], 250, 5000),
        "snackbar" => (Shops, 30, 250),
        "bank" => (["commercial", "office", "retail"], 100, 2500),
        "supermarkt" => (["supermarket", "retail", "commercial"], 350, 6000),
        "fiets" => (Shops, 60, 600),
        "energie" => (["industrial", "office", "service", "commercial"], 200, 6000),
        _ => ([], 0, 0),
    };

    /// <summary>The OSM id of the best building, or 0. The same for every computer with the same world.</summary>
    public static long Pick(string sort, double x, double y, IEnumerable<HoldingBuilding> near, Func<long, bool> free)
    {
        var (types, small, large) = Spec(sort);
        var best = 0L;
        var score = double.MaxValue;
        foreach (var b in near)
        {
            var rank = Array.IndexOf(types, b.Type);
            if (b.Landmark || rank < 0 || b.M2 < small || b.M2 > large) continue;
            var mine = Math.Sqrt((b.X - x) * (b.X - x) + (b.Y - y) * (b.Y - y)) * (1 + rank * 0.15) + b.Osm * 1e-9;
            if (mine < score && free(b.Osm)) (best, score) = (b.Osm, mine);
        }
        return best;
    }
}
