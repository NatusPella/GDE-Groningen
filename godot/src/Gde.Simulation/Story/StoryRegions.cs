using Gde.Trucking;

namespace Gde.Story;

/// <summary>
/// The four story areas (game/js/storyareas.js): coast, high land, the city and the western quarter. Real places, only
/// used to give a spot its mood; nothing is ever closed off by it.
/// </summary>
public static class StoryRegions
{
    /// <summary>Farther than this from every place is open land without an area.</summary>
    public const double Reach = 14000;

    public static readonly (string Region, string Place, double X, double Y)[] Places =
    [
        At("waddenkust", "zoutkamp", 53.3306, 6.2959),
        At("waddenkust", "lauwersoog", 53.4028, 6.2002),
        At("waddenkust", "pieterburen", 53.4, 6.4264),
        At("waddenkust", "lauwersmeer", 53.3675, 6.2325),
        At("waddenkust", "warffum", 53.3903, 6.5667),
        At("waddenkust", "usquert", 53.4036, 6.6),
        At("waddenkust", "eemshaven", 53.4411, 6.8317),
        At("waddenkust", "uithuizen", 53.4094, 6.6764),
        At("waddenkust", "nieuwe-statenzijl", 53.2367, 7.2058),
        At("hogeland", "erfenisboerderij", 53.3395, 6.5403),
        At("hogeland", "winsum", 53.3322, 6.5214),
        At("hogeland", "baflo", 53.3589, 6.5011),
        At("hogeland", "bedum", 53.3, 6.6),
        At("hogeland", "veendam", 53.1056, 6.8794),
        At("hogeland", "stadskanaal", 52.9894, 6.9542),
        At("hogeland", "winschoten", 53.1442, 7.0361),
        At("hogeland", "ter-apel", 52.8764, 7.0619),
        At("hogeland", "kropswolde", 53.1494, 6.7253),
        At("stad", "tammo-flat", 53.22961, 6.54585),
        At("stad", "het-loket", 53.2189, 6.5687),
        At("stad", "grote-markt", 53.2192, 6.5669),
        At("stad", "euroborg", 53.2063, 6.5876),
        At("stad", "oosterhaven", 53.2228, 6.5737),
        At("stad", "noorderhaven", 53.225, 6.561),
        At("stad", "studentenkwartier", 53.2236, 6.559),
        At("stad", "noorderplantsoen", 53.2237, 6.5531),
        At("stad", "hoofdstation", 53.2108, 6.5646),
        At("stad", "kardinge", 53.2342, 6.6178),
        At("westerkwartier", "leek", 53.1667, 6.3833),
        At("westerkwartier", "zuidhorn", 53.2467, 6.4),
        At("westerkwartier", "grijpskerk", 53.2653, 6.3),
        At("westerkwartier", "marum", 53.1383, 6.2407),
        At("westerkwartier", "niekerk", 53.2262, 6.3681),
        At("westerkwartier", "leekstermeer", 53.1545, 6.3283),
        At("westerkwartier", "haren", 53.1722, 6.6056),
        At("westerkwartier", "noordlaren", 53.1267, 6.6651),
    ];

    private static (string, string, double, double) At(string region, string place, double lat, double lon)
    {
        var (x, y) = TruckPlaces.ToWorld(lat, lon);
        return (region, place, x, y);
    }

    public static string? RegionAt(double x, double y)
    {
        string? best = null;
        var nearest = Reach * Reach;
        foreach (var p in Places)
        {
            var d = (p.X - x) * (p.X - x) + (p.Y - y) * (p.Y - y);
            if (d <= nearest) (best, nearest) = (p.Region, d);
        }
        return best;
    }
}
