namespace Gde.Places;

/// <summary>A view behind the main menu: the point looked at, how far and how high the camera stands.</summary>
public sealed record MenuSpot(string Id, string Region, double X, double Y, double Radius, double Height, double LookHeight);

/// <summary>Viewpoints from the whole province for the title screen (game/js/menuplekken.js); generated from that list.</summary>
public static class MenuSpots
{
    public static readonly MenuSpot[] All =
    [
        new("menkemaborg", "hogeland", 7566, -20771, 85, 20, 7),
        new("uithuizen-jacobikerk", "hogeland", 6886, -21030, 105, 17, 15),
        new("usquert-kerk", "hogeland", 2770, -20431, 100, 16, 14),
        new("warffum-kerk-molen", "hogeland", -500, -19190, 120, 18, 12),
        new("pieterburen-kerk", "wad", -7906, -19938, 105, 17, 14),
        new("hornhuizen-kerk", "wad", -13985, -18534, 95, 16, 13),
        new("zeerijp-jacobskerk", "fivelingo", 12564, -14320, 130, 20, 16),
        new("loppersum-petruskerk", "fivelingo", 11991, -12735, 100, 16, 14),
        new("westeremden-kerk", "fivelingo", 9530, -13979, 100, 16, 14),
        new("stedum-kerk", "fivelingo", 8395, -11586, 100, 16, 14),
        new("godlinze-kerk", "fivelingo", 16328, -17325, 100, 16, 13),
        new("bedum-kerk", "fivelingo", 2407, -9173, 100, 17, 15),
        new("baflo-kerk", "fivelingo", -3688, -15891, 100, 17, 14),
        new("middelstum-kerk", "fivelingo", 4844, -14363, 100, 17, 14),
        new("zeldenrust-molen", "fivelingo", 5122, -12681, 75, 13, 10),
        new("ceres-molen", "fivelingo", 17724, -19343, 75, 13, 10),
        new("appingedam-nicolaikerk", "fivelingo", 19328, -11524, 100, 20, 8),
        new("delfzijl-molen", "eemsdelta", 23844, -12840, 95, 16, 10),
        new("zoutkamp-haven", "lauwers", -17791, -12815, 130, 22, 3),
        new("verhildersum", "lauwers", -11707, -15744, 80, 16, 7),
        new("oldehove-molens", "lauwers", -11380, -9220, 110, 18, 12),
        new("garnwerd-molen", "lauwers", -4878, -9417, 85, 13, 10),
        new("allersmaborg", "lauwers", -7651, -10970, 100, 24, 6),
        new("aduard-abdijkerk", "lauwers", -7065, -4005, 105, 17, 14),
        new("ezinge-kerk", "lauwers", -8533, -10084, 100, 17, 14),
        new("piloersemaborg", "westerkwartier", -9975, -6165, 105, 26, 6),
        new("noordhorn-fortuna", "westerkwartier", -11360, -4233, 65, 11, 10),
        new("thesinge-molen", "ommeland", 5767, -5626, 80, 12, 10),
        new("garmerwolde-kerk", "ommeland", 5460, -3283, 100, 17, 14),
        new("zuidwolde-kerk", "ommeland", 1788, -4676, 100, 17, 14),
        new("fraeylemaborg", "ommeland", 16345, 153, 85, 16, 7),
        new("noordlaren-molen", "ommeland", 6807, 10902, 70, 11, 10),
        new("termunten-ursuskerk", "dollard", 31955, -9376, 100, 16, 14),
        new("ennemaborg", "oldambt", 29082, 2454, 80, 15, 7),
        new("winschoten-molens", "oldambt", 31115, 7375, 110, 17, 11),
        new("oudeschans", "dollard", 38669, 8239, 125, 24, 4),
        new("bourtange-vesting", "westerwolde", 42442, 22704, 170, 44, 1),
        new("oude-pekela-molen", "veenkolonien", 29993, 12276, 95, 20, 10),
    ];

    /// <summary>A spot not seen lately and, when possible, from another region than the last one.</summary>
    public static MenuSpot Pick(IReadOnlyList<string> recent, int roll)
    {
        var last = recent.Count > 0 ? All.FirstOrDefault(s => s.Id == recent[^1]) : null;
        var fresh = All.Where(s => !recent.Contains(s.Id) && s.Region != last?.Region).ToArray();
        if (fresh.Length == 0) fresh = All;
        return fresh[(int)((uint)roll % (uint)fresh.Length)];
    }
}
