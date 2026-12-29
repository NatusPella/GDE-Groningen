namespace Gde.Ui;

/// <summary>
/// The ideal line of a closed track for the map (kartline.js): each point moved sideways towards the inside of its bend,
/// never further than a share of the half width. A hint for the eye, not what rivals drive.
/// </summary>
public static class RacingLine
{
    private const int Window = 3;

    public static (double X, double Y)[] Of(IReadOnlyList<(double X, double Y)> points, double halfWidth, double maxShare = 0.6, double bendAt = 0.08)
    {
        var n = points.Count;
        if (n < 4 || halfWidth <= 0) return [.. points];
        (double X, double Y) At(int i) => points[((i % n) + n) % n];
        var side = new double[n];
        for (var i = 0; i < n; i++)
        {
            var (a, b, c) = (At(i - 1), At(i), At(i + 1));
            double inX = b.X - a.X, inY = b.Y - a.Y, outX = c.X - b.X, outY = c.Y - b.Y;
            var turn = Math.Atan2(inX * outY - inY * outX, inX * outX + inY * outY);
            side[i] = Math.Clamp(turn / bendAt, -1, 1) * maxShare * halfWidth;
        }
        var result = new (double X, double Y)[n];
        for (var i = 0; i < n; i++)
        {
            var offset = 0.0;
            for (var k = -Window; k <= Window; k++) offset += side[((i + k) % n + n) % n];
            offset /= 2 * Window + 1;
            var (a, b, c) = (At(i - 1), At(i), At(i + 1));
            double dx = c.X - a.X, dy = c.Y - a.Y, length = Math.Max(1e-6, Math.Sqrt(dx * dx + dy * dy));
            // left of the direction of travel is positive, and a left bend has a positive turn
            result[i] = (b.X - dy / length * offset, b.Y + dx / length * offset);
        }
        return result;
    }
}
