namespace Gde.World;

/// <summary>
/// The earth wall of the fortress (game/js/rampartsynth.js): the map has heights for a few of its paths only, so a long
/// footpath that runs as a ring around the centre gets the full height, with a ramp at both ends. A path that crosses the
/// square stays on the ground. Baker and rules use the same.
/// </summary>
public static class Rampart
{
    private const double Height = 2.8, RingMin = 95, RingMax = 175, MinLength = 40, Ramp = 14;

    /// <summary>The heights above the street of a path without its own, or null.</summary>
    public static double[]? Profile(Point[] points, string category)
    {
        if (points.Length < 2 || category is not ("foot" or "cycle" or "path")) return null;
        double sx = 0, sy = 0;
        foreach (var p in points) (sx, sy) = (sx + p.X, sy + p.Y);
        if (Monuments.At(sx / points.Length, sy / points.Length) is not { Fortress: true } area) return null;
        var along = new double[points.Length];
        double tangent = 0;
        for (var i = 0; i < points.Length; i++)
        {
            var radius = Math.Sqrt(Square(points[i].X - area.X) + Square(points[i].Y - area.Y));
            if (radius < RingMin || radius > RingMax) return null;
            if (i == 0) continue;
            double dx = points[i].X - points[i - 1].X, dy = points[i].Y - points[i - 1].Y;
            var length = Math.Sqrt(dx * dx + dy * dy);
            along[i] = along[i - 1] + length;
            double mx = (points[i].X + points[i - 1].X) / 2 - area.X, my = (points[i].Y + points[i - 1].Y) / 2 - area.Y;
            var outward = Math.Sqrt(mx * mx + my * my);
            // the sine of the angle with the radius: 1 runs along the ring
            if (length > 1e-6 && outward > 1e-6) tangent += Math.Abs(dx * my - dy * mx) / outward;
        }
        var total = along[^1];
        if (total < MinLength || tangent / total < 0.82) return null;
        var ramp = Math.Min(Ramp, total / 2);
        return Array.ConvertAll(along, at =>
        {
            var t = Math.Clamp(Math.Min(at, total - at) / ramp, 0, 1);
            return Height * t * t * (3 - 2 * t);
        });
    }

    private static double Square(double v) => v * v;
}
