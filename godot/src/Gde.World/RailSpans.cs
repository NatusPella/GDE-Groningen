namespace Gde.World;

/// <summary>
/// Where a raised track lies on a bridge instead of on its bank: over every street and path that runs lower. The baker
/// draws by it and the simulation walks by it, so both ask here.
/// </summary>
public static class RailSpans
{
    /// <summary>From where a track has a bank, and how much lower than the rails a way runs under it, in metres.</summary>
    public const float Raised = 0.52f, Clearance = 1.92f;

    /// <summary>Half the width of the bank on top.</summary>
    public const float Half = 2;

    // the abutments stand this far from the way, and a bit of bank shorter than the gap between two ways is bridge as well
    private const double Step = 0.75, Margin = 1.2, Gap = 8, Snap = 0.4;

    /// <summary>The line with a vertex at both ends of every bridge, and per segment whether it is one.</summary>
    /// <param name="lower">Whether a way lies at a point, under a height.</param>
    public static (DrapedLine Line, bool[] Bridge) Of(DrapedLine line, Func<Point, float, bool> lower)
    {
        var points = line.Points;
        var at = new double[points.Length];
        var bridges = new List<(double From, double To)>();
        for (var i = 0; i < points.Length - 1; i++)
        {
            double dx = points[i + 1].X - points[i].X, dy = points[i + 1].Y - points[i].Y, length = Math.Sqrt(dx * dx + dy * dy);
            at[i + 1] = at[i] + length;
            if (length < 1e-6 || MathF.Max(line.Above[i], line.Above[i + 1]) <= Raised) continue;
            var steps = (int)Math.Ceiling(length / Step);
            for (var k = 0; k <= steps; k++)
            {
                var t = (double)k / steps;
                var under = (float)(line.Height[i] + (line.Height[i + 1] - line.Height[i]) * t) - Clearance;
                var found = false;
                for (var side = -1; side <= 1 && !found; side++)
                    found = lower(new Point(points[i].X + dx * t - dy / length * Half * side, points[i].Y + dy * t + dx / length * Half * side), under);
                if (!found) continue;
                double from = at[i] + length * t - Margin, to = at[i] + length * t + Margin;
                if (bridges.Count > 0 && from - bridges[^1].To < Gap) bridges[^1] = (bridges[^1].From, to);
                else bridges.Add((from, to));
            }
        }
        if (bridges.Count == 0) return (line, new bool[points.Length - 1]);

        var spots = new List<Point>();
        List<float> height = [], above = [];
        List<int> structure = [];
        var original = new int[points.Length];
        for (var i = 0; i < points.Length; i++)
        {
            original[i] = spots.Count;
            (Point p, float h, float up) = (points[i], line.Height[i], line.Above[i]);
            spots.Add(p);
            height.Add(h);
            above.Add(up);
            if (i == points.Length - 1) break;
            structure.Add(line.Structure[i]);
            var length = at[i + 1] - at[i];
            foreach (var (from, to) in bridges)
                foreach (var end in (ReadOnlySpan<double>)[from, to])
                {
                    if (end < at[i] + Snap || end > at[i + 1] - Snap) continue;
                    var t = (end - at[i]) / length;
                    spots.Add(new Point(p.X + (points[i + 1].X - p.X) * t, p.Y + (points[i + 1].Y - p.Y) * t));
                    height.Add(h + (line.Height[i + 1] - h) * (float)t);
                    above.Add(up + (line.Above[i + 1] - up) * (float)t);
                    structure.Add(line.Structure[i]);
                }
        }
        var bridge = new bool[spots.Count - 1];
        var along = 0.0;
        for (var i = 0; i < bridge.Length; i++)
        {
            var length = Math.Sqrt((spots[i + 1].X - spots[i].X) * (spots[i + 1].X - spots[i].X) + (spots[i + 1].Y - spots[i].Y) * (spots[i + 1].Y - spots[i].Y));
            var middle = along + length / 2;
            along += length;
            if (MathF.Max(above[i], above[i + 1]) <= Raised) continue;
            foreach (var (from, to) in bridges) bridge[i] |= middle > from && middle < to;
        }
        return (new DrapedLine([.. spots], [.. height], [.. above], [.. structure], original), bridge);
    }
}
