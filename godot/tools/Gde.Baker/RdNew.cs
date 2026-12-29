namespace Gde.Baker;

/// <summary>WGS84 to the game frame (game/js/rdnew.js): only + and * in the same order, so the same bits.</summary>
internal static class RdNew
{
    private const double OriginX = 233670, OriginY = 582075, Phi0 = 52.15517440, Lam0 = 5.38720621;

    public static (double X, double Y) ToWorld(double lat, double lon)
    {
        double dp = 0.36 * (lat - Phi0), dl = 0.36 * (lon - Lam0);
        double dp2 = dp * dp, dp3 = dp2 * dp, dp4 = dp3 * dp;
        double dl2 = dl * dl, dl3 = dl2 * dl, dl4 = dl3 * dl;
        var x = 155000 + (190094.945 * dl + -11832.228 * dp * dl + -114.221 * dp2 * dl + -32.391 * dl3
            + -0.705 * dp + -2.340 * dp3 * dl + -0.608 * dp * dl3 + -0.008 * dl2 + 0.148 * dp2 * dl3);
        var y = 463000 + (309056.544 * dp + 3638.893 * dl2 + 73.077 * dp2 + -157.984 * dp * dl2
            + 59.788 * dp3 + 0.433 * dl + -6.439 * dp2 * dl2 + -0.032 * dp * dl + 0.092 * dl4 + -0.054 * dp * dl4);
        return (x - OriginX, OriginY - y);
    }
}
