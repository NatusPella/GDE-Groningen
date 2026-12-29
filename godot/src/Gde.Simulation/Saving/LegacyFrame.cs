namespace Gde.Saving;

/// <summary>Positions of saves before version 8 used an equirectangular frame (game/js/rdnew.js).</summary>
internal static class LegacyFrame
{
    public static (double X, double Y) ToWorld(double x, double y)
    {
        var lat = 53.2195 - y / 110574.0;
        var lon = 6.5649999999999995 + x / 66652.96616805792;
        double dp = 0.36 * (lat - 52.15517440), dl = 0.36 * (lon - 5.38720621);
        double dp2 = dp * dp, dp3 = dp2 * dp, dp4 = dp3 * dp;
        double dl2 = dl * dl, dl3 = dl2 * dl, dl4 = dl3 * dl;
        var rdX = 155000 + (190094.945 * dl + -11832.228 * dp * dl + -114.221 * dp2 * dl + -32.391 * dl3
            + -0.705 * dp + -2.340 * dp3 * dl + -0.608 * dp * dl3 + -0.008 * dl2 + 0.148 * dp2 * dl3);
        var rdY = 463000 + (309056.544 * dp + 3638.893 * dl2 + 73.077 * dp2 + -157.984 * dp * dl2
            + 59.788 * dp3 + 0.433 * dl + -6.439 * dp2 * dl2 + -0.032 * dp * dl + 0.092 * dl4 + -0.054 * dp * dl4);
        return (rdX - 233670, 582075 - rdY);
    }

    public static double AngleToWorld(double x, double y, double angle)
    {
        var (x0, y0) = ToWorld(x, y);
        var (x1, y1) = ToWorld(x + Math.Cos(angle), y + Math.Sin(angle));
        var turn = Math.Atan2(y1 - y0, x1 - x0) - angle;
        return angle + Math.Atan2(Math.Sin(turn), Math.Cos(turn));
    }
}
