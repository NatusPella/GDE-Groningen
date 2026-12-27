namespace Gde.Trucking;

/// <summary>A town, village, district or harbour of the freight exchange (game/js/vrachtplaces.js).</summary>
public sealed record TruckPlace(string Id, double Lat, double Lon)
{
    /// <summary>The position in the game frame (RD shifted, y south).</summary>
    public (double X, double Y) World => TruckPlaces.ToWorld(Lat, Lon);
}

/// <summary>An invented truck stop at a real place; only a stop with a bed gives a full rest.</summary>
public sealed record TruckStop(string Id, string Place, bool Bed);

public static class TruckPlaces
{
    public static readonly IReadOnlyList<TruckPlace> All =
    [
        new("groningen", 53.2194, 6.5665), new("hoogkerk", 53.2060, 6.4950), new("paddepoel", 53.2400, 6.5500),
        new("lewenborg", 53.2300, 6.6400), new("corpus", 53.1950, 6.5300), new("haren", 53.1739, 6.6050),
        new("bedum", 53.3000, 6.6010), new("zuidhorn", 53.2480, 6.4040), new("winsum", 53.3310, 6.5150),
        new("uithuizen", 53.4090, 6.6720), new("eemshaven", 53.4500, 6.8330), new("delfzijl", 53.3330, 6.9170),
        new("appingedam", 53.3200, 6.8590), new("hoogezand", 53.1600, 6.7600), new("veendam", 53.1070, 6.8770),
        new("winschoten", 53.1440, 7.0350), new("stadskanaal", 52.9900, 6.9500), new("terapel", 52.8760, 7.0600),
        new("zoutkamp", 53.3310, 6.2970), new("lauwersoog", 53.4050, 6.2030), new("leek", 53.1640, 6.3790),
        new("roden", 53.1390, 6.4260), new("assen", 52.9930, 6.5640), new("emmen", 52.7850, 6.8970),
        new("hoogeveen", 52.7230, 6.4770), new("meppel", 52.6960, 6.1950), new("coevorden", 52.6620, 6.7410),
        new("leeuwarden", 53.2010, 5.7990), new("dokkum", 53.3260, 6.0000), new("drachten", 53.1120, 6.0990),
        new("heerenveen", 52.9600, 5.9200), new("sneek", 53.0330, 5.6590),
    ];

    public static readonly IReadOnlyList<TruckStop> Stops =
    [
        new("zwaaikom", "groningen", true), new("hunzepoort", "hoogezand", true), new("wadkant", "eemshaven", false),
        new("veenkade", "stadskanaal", true), new("tweemijl", "assen", false), new("zuidwest", "hoogeveen", true),
        new("oerwoud", "emmen", true), new("fryskpoort", "drachten", true), new("kleibaan", "leeuwarden", false),
        new("noordpunt", "lauwersoog", false),
    ];

    /// <summary>WGS84 to the game frame: the RD approximation of game/js/rdnew.js, origin (233670, 582075), y south.</summary>
    public static (double X, double Y) ToWorld(double lat, double lon)
    {
        double dp = 0.36 * (lat - 52.15517440), dl = 0.36 * (lon - 5.38720621);
        double dp2 = dp * dp, dp3 = dp2 * dp, dp4 = dp3 * dp, dl2 = dl * dl, dl3 = dl2 * dl, dl4 = dl3 * dl;
        var x = 155000 + (190094.945 * dl + -11832.228 * dp * dl + -114.221 * dp2 * dl + -32.391 * dl3
            + -0.705 * dp + -2.340 * dp3 * dl + -0.608 * dp * dl3 + -0.008 * dl2 + 0.148 * dp2 * dl3);
        var y = 463000 + (309056.544 * dp + 3638.893 * dl2 + 73.077 * dp2 + -157.984 * dp * dl2
            + 59.788 * dp3 + 0.433 * dl + -6.439 * dp2 * dl2 + -0.032 * dp * dl + 0.092 * dl4 + -0.054 * dp * dl4);
        return (x - 233670, 582075 - y);
    }
}
