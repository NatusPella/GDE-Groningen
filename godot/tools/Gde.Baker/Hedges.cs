using Gde.World;
using Jm = Gde.Baker.JsMath;

namespace Gde.Baker;

/// <summary>game/js/tilegreenery.js: the parts of a mapped hedge that stay beside the ways.</summary>
internal static class Hedges
{
    private const double Room = 0.3, Reach = 12, Sample = 1, High = 0.5;

    private static bool OnWay(IStreetMap map, double x, double y)
    {
        foreach (var r in map.RoadsNear(x, y, Reach))
        {
            var p = r.Points;
            if (p.Length < 2 || r.Bridge || r.Tunnel) continue;
            var room = r.Cat == "foot" ? Math.Max(0.6, (r.Width != 0 ? r.Width : 1.5) / 2) : (r.Width != 0 ? r.Width : 4) / 2 + Room;
            var (x0, y0, x1, y1) = r.Box;
            if (x < x0 - room || x > x1 + room || y < y0 - room || y > y1 + room) continue;
            for (var i = 0; i + 1 < p.Length; i++)
            {
                Point a = p[i], b = p[i + 1];
                double abx = b.X - a.X, aby = b.Y - a.Y, len2 = abx * abx + aby * aby;
                var t = len2 > 1e-9 ? ((x - a.X) * abx + (y - a.Y) * aby) / len2 : 0;
                t = t <= 0 ? 0 : t >= 1 ? 1 : t;
                double cx = a.X + abx * t, cy = a.Y + aby * t;
                if ((x - cx) * (x - cx) + (y - cy) * (y - cy) > room * room) continue;
                if (r.Z is { } z && z.Length >= i + 2 && z[i] + (z[i + 1] - z[i]) * t > High) continue; // a deck over the hedge
                return true;
            }
        }
        return false;
    }

    private static IEnumerable<Point> Walk(Point[] p, int i)
    {
        Point a = p[i], b = p[i + 1];
        var n = (int)Math.Max(1, Math.Ceiling(Jm.Hypot(b.X - a.X, b.Y - a.Y) / Sample));
        for (var s = i == 0 ? 0 : 1; s <= n; s++) yield return new Point(a.X + (b.X - a.X) * s / n, a.Y + (b.Y - a.Y) * s / n);
    }

    /// <summary>The line itself when it is clear, else the pieces that stay (none: it lay on a way whole).</summary>
    public static List<Point[]> Trim(IStreetMap map, Point[] line)
    {
        var dirty = Enumerable.Range(0, line.Length - 1).Any(i => Walk(line, i).Any(q => OnWay(map, q.X, q.Y)));
        if (!dirty) return [line];
        var pieces = new List<Point[]>();
        var run = new List<Point>();
        void Flush()
        {
            if (run.Count > 1) pieces.Add([.. run]);
            run.Clear();
        }
        for (var i = 0; i + 1 < line.Length; i++)
            foreach (var q in Walk(line, i))
            {
                if (OnWay(map, q.X, q.Y)) Flush();
                else run.Add(new Point(Jm.Round(q.X * 100) / 100, Jm.Round(q.Y * 100) / 100));
            }
        Flush();
        return pieces;
    }
}
