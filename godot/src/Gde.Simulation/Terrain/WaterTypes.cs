using System.Text.RegularExpressions;
using Gde.World;

namespace Gde.Terrain;

/// <summary>Which of the seven fishing waters a polygon is (game/js/hengelplek.js typeVanWater): by name, then kind and width.</summary>
public static partial class WaterTypes
{
    private const double LakeArea = 250000, CanalWidth = 15, PondArea = 4e6;

    [GeneratedRegex("waddenzee|noordzee|dollard|eems(?!kanaal)|\\bwad\\b|lauwerszee|\\bzee\\b|wantij|geul\\b|\\bwatt", RegexOptions.IgnoreCase)]
    private static partial Regex Mudflat();
    [GeneratedRegex("lauwersmeer|zuidlaardermeer|paterswoldsemeer|leekstermeer|schildmeer|oldambtmeer|\\bmeer\\b|dollardmeer|kardingerplas", RegexOptions.IgnoreCase)]
    private static partial Regex Lake();
    [GeneratedRegex("sloot|greppel|wetering|tocht\\b|leidijk|spui|droogmakerij|wijk\\b", RegexOptions.IgnoreCase)]
    private static partial Regex Ditch();
    [GeneratedRegex("plas\\b|vijver|kolk\\b|poel\\b|zwemwater|recreatieplas|waterpartij|\\bput\\b|\\bplas ", RegexOptions.IgnoreCase)]
    private static partial Regex Pond();
    [GeneratedRegex("gra[cf]t|singel|haven|diepenring|kade\\b|binnenstad", RegexOptions.IgnoreCase)]
    private static partial Regex Moat();
    [GeneratedRegex("reitdiep|hunze|\\baa\\b|\\bee\\b|\\bae\\b|rivier|beek\\b|\\bzijl\\b|spaarbekken|kleine aa|drentse aa|oude diep|\\bdiep\\b(?!ering)", RegexOptions.IgnoreCase)]
    private static partial Regex River();
    [GeneratedRegex("kanaal|vaart(?!uig)|boterdiep|winschoterdiep|starkenborgh|hunsingo", RegexOptions.IgnoreCase)]
    private static partial Regex Canal();

    public static string Of(string kind, string name, ReadOnlySpan<Point> ring)
    {
        double area = 0, around = 0;
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
        {
            area += ring[j].X * ring[i].Y - ring[i].X * ring[j].Y;
            double dx = ring[i].X - ring[j].X, dy = ring[i].Y - ring[j].Y;
            around += Math.Sqrt(dx * dx + dy * dy);
        }
        area = Math.Abs(area / 2);
        var width = 2 * area / Math.Max(around, 1);
        if (kind.Length == 0) kind = "diep";

        if (kind == "zee" || Mudflat().IsMatch(name)) return "wad";
        if (Lake().IsMatch(name)) return area > 0 && area < LakeArea / 2 ? "plas" : "meer";
        if (kind == "meer") return area > 0 && area < LakeArea / 5 ? "plas" : "meer";
        if (kind == "sloot" || Ditch().IsMatch(name)) return "sloot";
        if (Pond().IsMatch(name)) return area > PondArea ? "meer" : "plas";
        if (Moat().IsMatch(name)) return "gracht";
        if (River().IsMatch(name)) return "rivier";
        if (Canal().IsMatch(name)) return "kanaal";
        if (name.EndsWith("diep", StringComparison.OrdinalIgnoreCase)) return width < CanalWidth ? "gracht" : "kanaal";
        return kind switch
        {
            "vijver" => area > PondArea ? "meer" : "plas",
            "vaart" => "kanaal",
            "kanaal" => width < CanalWidth ? "gracht" : "kanaal",
            "diep" => width >= 12 && area > 2e4 ? "kanaal" : "gracht",
            _ => "plas",
        };
    }
}
