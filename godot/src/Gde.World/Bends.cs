namespace Gde.World;

/// <summary>
/// Turns a polyline into what a vehicle can drive: the mean of the line over a window of distance. A corner of 90
/// degrees becomes a curve with a radius of 0.7 times the half window, however short the pieces of the line are.
/// A pure function of the distance, so every player of a session sees the same.
/// </summary>
public static class Bends
{
    /// <summary>
    /// Position and direction at distance <paramref name="s"/>. <paramref name="at"/> holds the distance of every
    /// point; before the first and after the last point the line goes straight on. The direction is the chord over
    /// the window, the exact derivative of the mean.
    /// </summary>
    public static (double X, double Y, double Dx, double Dy) Smooth(ReadOnlySpan<double> at, ReadOnlySpan<double> x, ReadOnlySpan<double> y, double s, double half)
    {
        double from = s - half, to = s + half;
        var last = at.Length - 2;
        var i = Segment(at, from);
        double sumX = 0, sumY = 0;
        var (ax, ay) = Point(at, x, y, i, from);
        for (var t = from; ; i++)
        {
            var end = i >= last ? to : Math.Min(to, at[i + 1]);
            if (end > t)
            {
                var (mx, my) = Point(at, x, y, i, (t + end) / 2);
                sumX += mx * (end - t);
                sumY += my * (end - t);
                t = end;
            }
            if (end >= to) break;
        }
        var (bx, by) = Point(at, x, y, i, to);
        var (dx, dy) = (bx - ax, by - ay);
        var length = Math.Sqrt(dx * dx + dy * dy);
        if (length < 1e-6)
        {
            // there and back in one window: take the piece itself
            var j = Segment(at, s);
            (dx, dy) = (x[j + 1] - x[j], y[j + 1] - y[j]);
            length = Math.Max(1e-9, Math.Sqrt(dx * dx + dy * dy));
        }
        return (sumX / (2 * half), sumY / (2 * half), dx / length, dy / length);
    }

    private static int Segment(ReadOnlySpan<double> at, double s)
    {
        int low = 0, high = at.Length - 1;
        while (high - low > 1)
        {
            var mid = (low + high) >> 1;
            if (at[mid] <= s) low = mid;
            else high = mid;
        }
        return low;
    }

    private static (double X, double Y) Point(ReadOnlySpan<double> at, ReadOnlySpan<double> x, ReadOnlySpan<double> y, int i, double s)
    {
        var span = at[i + 1] - at[i];
        var f = span > 1e-9 ? (s - at[i]) / span : 0;
        return (x[i] + (x[i + 1] - x[i]) * f, y[i] + (y[i + 1] - y[i]) * f);
    }

    /// <summary>
    /// The corner of a lane that runs <paramref name="side"/> metres right of the road (y south): where the two
    /// lane lines meet. Directions are of length one; give the same twice at the end of a road.
    /// </summary>
    public static (double X, double Y) Miter(double nodeX, double nodeY, double inX, double inY, double outX, double outY, double side)
    {
        var k = side / Math.Max(0.5, 1 + inX * outX + inY * outY);
        return (nodeX - (inY + outY) * k, nodeY + (inX + outX) * k);
    }

    /// <summary>
    /// Turns a heading towards another no faster than a turning circle of <paramref name="radius"/> allows at this
    /// speed; <c>Ahead</c> is how much of the step still goes forward, so a sharp turn is taken slowly.
    /// </summary>
    public static (double Heading, double Ahead) Turn(double heading, double wanted, double speed, double radius, double dt)
    {
        var off = Math.IEEERemainder(wanted - heading, Math.Tau);
        var most = Math.Max(1.2, speed / radius) * dt;
        return (heading + Math.Clamp(off, -most, most), Math.Clamp(Math.Cos(off), 0.35, 1));
    }
}
