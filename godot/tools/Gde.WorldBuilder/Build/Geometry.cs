namespace Gde.WorldBuilder;

internal static class Geometry
{
    public static double SegDist(double px, double py, double ax, double ay, double bx, double by)
    {
        double dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
        var t = l2 != 0 ? Math.Max(0, Math.Min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
        return JsMath.Hypot(px - ax - dx * t, py - ay - dy * t);
    }

    public static double Area(double[][] p)
    {
        double a = 0;
        for (var i = 0; i < p.Length; i++)
        {
            double[] u = p[i], v = p[(i + 1) % p.Length];
            a += u[0] * v[1] - v[0] * u[1];
        }
        return Math.Abs(a / 2);
    }

    public static bool InRing(double x, double y, double[][] p)
    {
        var inside = false;
        for (int i = 0, j = p.Length - 1; i < p.Length; j = i++)
        {
            double xi = p[i][0], yi = p[i][1], xj = p[j][0], yj = p[j][1];
            if (yi > y != yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
        }
        return inside;
    }
}
