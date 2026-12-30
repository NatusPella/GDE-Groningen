namespace Gde.World;

/// <summary>
/// Where the view will be in a few seconds (#1722), so that tiles are read before they are needed: along the planned
/// route when one is being followed, else straight on. Fed with the focus every frame.
/// </summary>
public sealed class LookAhead
{
    public const double Seconds = 4;

    /// <summary>
    /// No further than the streamer keeps a tile past the distance it loads it at (1900 - 1600 m): a tile read for what
    /// lies ahead is then never thrown away again at once, and no more is in memory than driving back and forth holds.
    /// </summary>
    public const double Most = 300;

    private const double Teleport = 150, Still = 3, OnRoute = 40, Smoothing = 0.5;

    private double _x, _y, _vx, _vy;
    private bool _started;

    /// <summary>Forgets the way so far: after a jump the move to the new place says nothing about where it goes.</summary>
    public void Reset() => (_vx, _vy, _started) = (0, 0, false);

    /// <summary>Takes the focus of this frame and answers with the spot to read for.</summary>
    public Point Update(double x, double y, double delta, IReadOnlyList<Point>? route = null, int segment = 0)
    {
        if (delta > 0 && _started)
        {
            double vx = (x - _x) / delta, vy = (y - _y) / delta;
            // taken somewhere else: nothing is known about where that goes
            if (vx * vx + vy * vy > Teleport * Teleport) (_vx, _vy) = (0, 0);
            else
            {
                var k = 1 - Math.Exp(-delta / Smoothing);
                (_vx, _vy) = (_vx + (vx - _vx) * k, _vy + (vy - _vy) * k);
            }
        }
        if (delta > 0 || !_started) (_x, _y, _started) = (x, y, true);

        var speed = Math.Sqrt(_vx * _vx + _vy * _vy);
        if (speed < Still) return new Point(x, y);
        var far = Math.Min(Most, speed * Seconds);
        return Along(x, y, far, route, segment) ?? new Point(x + _vx / speed * far, y + _vy / speed * far);
    }

    // so far along the route, for somebody who is on it and drives it the right way
    private Point? Along(double x, double y, double far, IReadOnlyList<Point>? route, int segment)
    {
        if (route is null || segment < 0 || segment >= route.Count - 1) return null;
        Point a = route[segment], b = route[segment + 1];
        double dx = b.X - a.X, dy = b.Y - a.Y, l2 = dx * dx + dy * dy;
        var t = l2 > 1e-9 ? Math.Clamp(((x - a.X) * dx + (y - a.Y) * dy) / l2, 0, 1) : 0;
        double px = a.X + dx * t, py = a.Y + dy * t;
        if ((px - x) * (px - x) + (py - y) * (py - y) > OnRoute * OnRoute || dx * _vx + dy * _vy < 0) return null;
        var from = new Point(px, py);
        for (var i = segment + 1; i < route.Count; i++)
        {
            var to = route[i];
            var length = Math.Sqrt((to.X - from.X) * (to.X - from.X) + (to.Y - from.Y) * (to.Y - from.Y));
            if (length >= far)
                return length > 0 ? new Point(from.X + (to.X - from.X) * far / length, from.Y + (to.Y - from.Y) * far / length) : from;
            far -= length;
            from = to;
        }
        return from;
    }

    /// <summary>
    /// In which order something is read, or null when it is not wanted yet: <paramref name="here"/> and
    /// <paramref name="ahead"/> are its distances to the focus and to the spot ahead. Wanted within
    /// <paramref name="load"/> of either, but for the spot ahead only when it is within <paramref name="keep"/> of the
    /// focus, where the streamer would keep it anyway. Smallest first.
    /// </summary>
    public static double? Order(double here, double ahead, double load, double keep) =>
        // the +1 keeps the ground under the player before the ground it is heading for
        here < load ? Math.Min(here, ahead + 1) : ahead < load && here < keep ? ahead + 1 : null;
}
