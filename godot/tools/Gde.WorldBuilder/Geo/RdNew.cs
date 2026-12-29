namespace Gde.WorldBuilder;

/// <summary>game/js/rdnew.js: RD New and the game frame. Only + and * in the order of the source, so the doubles are the same.</summary>
internal static class RdNew
{
    public const double OriginX = 233670, OriginY = 582075;
    private const double Phi0 = 52.15517440, Lam0 = 5.38720621;

    public static (double X, double Y) WgsToRd(double lat, double lon)
    {
        double dp = 0.36 * (lat - Phi0), dl = 0.36 * (lon - Lam0);
        double dp2 = dp * dp, dp3 = dp2 * dp, dp4 = dp3 * dp;
        double dl2 = dl * dl, dl3 = dl2 * dl, dl4 = dl3 * dl;
        var x = 155000 + (190094.945 * dl + -11832.228 * dp * dl + -114.221 * dp2 * dl + -32.391 * dl3
            + -0.705 * dp + -2.340 * dp3 * dl + -0.608 * dp * dl3 + -0.008 * dl2 + 0.148 * dp2 * dl3);
        var y = 463000 + (309056.544 * dp + 3638.893 * dl2 + 73.077 * dp2 + -157.984 * dp * dl2
            + 59.788 * dp3 + 0.433 * dl + -6.439 * dp2 * dl2 + -0.032 * dp * dl + 0.092 * dl4 + -0.054 * dp * dl4);
        return (x, y);
    }

    private static (double Lat, double Lon) Approx(double x, double y)
    {
        double dx = (x - 155000) * 1e-5, dy = (y - 463000) * 1e-5;
        double dx2 = dx * dx, dx3 = dx2 * dx, dx4 = dx3 * dx, dx5 = dx4 * dx;
        double dy2 = dy * dy, dy3 = dy2 * dy, dy4 = dy3 * dy;
        var lat = Phi0 + (3235.65389 * dy + -32.58297 * dx2 + -0.24750 * dy2 + -0.84978 * dx2 * dy
            + -0.06550 * dy3 + -0.01709 * dx2 * dy2 + -0.00738 * dx + 0.00530 * dx4 + -0.00039 * dx2 * dy3
            + 0.00033 * dx4 * dy + -0.00012 * dx * dy) / 3600;
        var lon = Lam0 + (5260.52916 * dx + 105.94684 * dx * dy + 2.45656 * dx * dy2 + -0.81885 * dx3
            + 0.05594 * dx * dy3 + -0.05607 * dx3 * dy + 0.01199 * dy + -0.00256 * dx3 * dy2
            + 0.00128 * dx * dy4 + 0.00022 * dy2 + -0.00022 * dx2 + 0.00026 * dx5) / 3600;
        return (lat, lon);
    }

    public static (double Lat, double Lon) RdToWgs(double x, double y)
    {
        var (lat, lon) = Approx(x, y);
        for (var i = 0; i < 2; i++)
        {
            var (fx, fy) = WgsToRd(lat, lon);
            var (la, lo) = Approx(fx, fy);
            var (ta, to) = Approx(x, y);
            lat += ta - la;
            lon += to - lo;
        }
        return (lat, lon);
    }

    public static (double X, double Y) WgsToWorld(double lat, double lon)
    {
        var (rx, ry) = WgsToRd(lat, lon);
        return (rx - OriginX, OriginY - ry);
    }

    public static (double Lat, double Lon) WorldToWgs(double x, double y) => RdToWgs(x + OriginX, OriginY - y);

    /// <summary>A point in the world frame on whole centimetres.</summary>
    public static double[] WorldCm(double lat, double lon)
    {
        var (x, y) = WgsToWorld(lat, lon);
        return [Js.R2(x), Js.R2(y)];
    }
}
