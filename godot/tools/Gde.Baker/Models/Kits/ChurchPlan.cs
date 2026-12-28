namespace Gde.Baker.Models.Kits;

/// <summary>The narrower end of a church plan: tower or choir.</summary>
internal sealed record PlanPart(double Len, double Wid, double V, double Aspect, int End);

internal sealed record PlanFromOutline(bool Flip, double Nave, PlanPart? Tower, PlanPart? Choir, string Shape);

/// <summary>A rectangle of a church plan in the frame of the outline box; Area in cells while searching.</summary>
internal sealed class ChurchRect
{
    public string Role = "wing";
    public double X0, X1, Z0, Z1, Area;
}

/// <summary>The church plan from the building outline (game/js/churchplan.js).</summary>
internal static class ChurchPlan
{
    private static List<V2> ToLocal(IReadOnlyList<double> o, double x, double y, double angle)
    {
        double c = Jm.Cos(angle), s = Jm.Sin(angle);
        var result = new List<V2>();
        for (var i = 0; i + 1 < o.Count; i += 2)
        {
            double dx = o[i] - x, dy = o[i + 1] - y;
            result.Add(new(dx * c + dy * s, -dx * s + dy * c));
        }
        return result;
    }

    // v extent of the polygon on the line u = u0
    private static (double Low, double High)? ExtentAt(List<V2> p, double u0)
    {
        double low = double.PositiveInfinity, high = double.NegativeInfinity;
        for (var i = 0; i < p.Count; i++)
        {
            V2 a = p[i], b = p[(i + 1) % p.Count];
            if ((a.X - u0) * (b.X - u0) > 0 || a.X == b.X) continue;
            var t = (u0 - a.X) / (b.X - a.X);
            var v = a.Y + (b.Y - a.Y) * t;
            if (v < low) low = v;
            if (v > high) high = v;
        }
        return high > low ? (low, high) : null;
    }

    private static double Median(IEnumerable<double> values)
    {
        var sorted = values.Order().ToList();
        return sorted[sorted.Count / 2];
    }

    public static PlanFromOutline? From(IReadOnlyList<double> o, (double X, double Y, double Len, double Wid, double Angle) box)
    {
        if (o.Count < 8) return null;
        var p = ToLocal(o, box.X, box.Y, box.Angle);
        var length = box.Len;
        const double step = 0.5;
        var n = (int)Math.Max(8, Math.Floor(length / step));
        double[] us = new double[n], ws = new double[n], vs = new double[n];
        for (var i = 0; i < n; i++)
        {
            var u = -length / 2 + (i + 0.5) * (length / n);
            var e = ExtentAt(p, u);
            us[i] = u;
            ws[i] = e is { } x ? x.High - x.Low : 0;
            vs[i] = e is { } y ? (y.Low + y.High) / 2 : 0;
        }
        var from = (int)Math.Floor(n * 0.3);
        var mid = ws.Skip(from).Take((int)Math.Ceiling(n * 0.7) - from).Where(w => w > 0).ToList();
        if (mid.Count == 0) return null;
        var wide = Median(mid);
        PlanPart? Appendage(int dir)
        {
            var k = 0;
            while (k < n * 0.5)
            {
                var i = dir < 0 ? k : n - 1 - k;
                if (ws[i] >= 0.85 * wide) break;
                k++;
            }
            if (k * (length / n) < 2.5) return null;
            var idx = Enumerable.Range(0, k).Select(j => dir < 0 ? j : n - 1 - j).Where(i => ws[i] > 0).ToList();
            if (idx.Count == 0) return null;
            double len = k * (length / n), wid = Median(idx.Select(i => ws[i])), v = Median(idx.Select(i => vs[i]));
            return new(len, wid, v, len / Math.Max(wid, 0.1), dir < 0 ? 0 : n - 1);
        }
        PlanPart? a = Appendage(-1), b = Appendage(1), tower = null, choir = null;
        var flip = false;
        static bool Squarish(PlanPart? q) => q is not null && q.Aspect <= 1.35 && q.Wid >= 3.2 && q.Len >= 3.2;
        if (Squarish(a) && Squarish(b))
        {
            if (a!.Aspect <= b!.Aspect) (tower, choir) = (a, b);
            else (tower, choir, flip) = (b, a, true);
        }
        else if (Squarish(a)) (tower, choir) = (a, b);
        else if (Squarish(b)) (tower, choir, flip) = (b, a, true);
        else if (a is not null && b is not null)
        {
            choir = a.Aspect > b.Aspect ? a : b;
            flip = ReferenceEquals(choir, a);
        }
        else if (a is not null || b is not null) (choir, flip) = (a ?? b, a is not null);
        if (choir is not null && choir.Len < 3) choir = null;
        var shape = "";
        if (choir is not null)
        {
            var isA = ReferenceEquals(choir, a);
            var endU = flip ? (isA ? length / 2 : -length / 2) : ReferenceEquals(choir, b) ? length / 2 : -length / 2;
            var lastLen = Math.Min(choir.Len * 0.5, 4);
            var tail = p.Count(q => Math.Abs(q.X - endU) < lastLen);
            var wEnd = ws[Math.Max(0, Math.Min(n - 1, choir.End + (isA ? 2 : -2)))];
            var taper = wEnd < choir.Wid * 0.72;
            shape = !taper ? "flat" : tail >= 5 ? "apse" : "poly";
        }
        return new(flip, wide, tower, choir, shape);
    }

    private static bool Inside(List<V2> p, double x, double y)
    {
        var c = false;
        for (int i = 0, j = p.Count - 1; i < p.Count; j = i++)
        {
            V2 a = p[i], b = p[j];
            if (a.Y > y != b.Y > y && x < (b.X - a.X) * (y - a.Y) / (b.Y - a.Y) + a.X) c = !c;
        }
        return c;
    }

    private static (int Area, int X0, int X1, int Y0, int Y1)? LargestRect(byte[] grid, int nx, int ny)
    {
        var h = new int[nx];
        (int Area, int X0, int X1, int Y0, int Y1)? best = null;
        for (var y = 0; y < ny; y++)
        {
            for (var x = 0; x < nx; x++) h[x] = grid[y * nx + x] != 0 ? h[x] + 1 : 0;
            var stack = new Stack<(int X, int H)>();
            for (var x = 0; x <= nx; x++)
            {
                var current = x == nx ? 0 : h[x];
                var start = x;
                while (stack.Count > 0 && stack.Peek().H >= current)
                {
                    var (sx, sh) = stack.Pop();
                    var area = sh * (x - sx);
                    if (best is null || area > best.Value.Area) best = (area, sx, x, y - sh + 1, y + 1);
                    start = sx;
                }
                stack.Push((start, current));
            }
        }
        return best;
    }

    /// <summary>rectsFromOutline: the plan as a union of rectangles, and how much of the outline they cover.</summary>
    public static (List<ChurchRect> Rects, double Coverage)? Rects(IReadOnlyList<double> o, (double X, double Y, double Len, double Wid, double Angle) box)
    {
        const double cell = 0.5, minArea = 10;
        const int maxRects = 7;
        if (o.Count < 8) return null;
        var p = ToLocal(o, box.X, box.Y, box.Angle);
        double length = box.Len, width = box.Wid;
        int nx = (int)Math.Ceiling((length + 2) / cell), ny = (int)Math.Ceiling((width + 2) / cell);
        double ox = -length / 2 - 1, oz = -width / 2 - 1;
        var grid = new byte[nx * ny];
        for (var y = 0; y < ny; y++)
            for (var x = 0; x < nx; x++)
                grid[y * nx + x] = Inside(p, ox + (x + 0.5) * cell, oz + (y + 0.5) * cell) ? (byte)1 : (byte)0;
        var total = grid.Sum(v => (int)v);
        var rects = new List<ChurchRect>();
        int covered = 0, guard = 0;
        for (var k = 0; k < maxRects; k++)
        {
            if (LargestRect(grid, nx, ny) is not { } r || r.Area * cell * cell < minArea) break;
            for (var y = r.Y0; y < r.Y1; y++)
                for (var x = r.X0; x < r.X1; x++)
                    grid[y * nx + x] = 0;
            if (Math.Min(r.X1 - r.X0, r.Y1 - r.Y0) * cell < 2.5)
            {
                k--;
                if (++guard > 40) break;
                continue;
            }
            covered += r.Area;
            rects.Add(new() { X0 = ox + r.X0 * cell, X1 = ox + r.X1 * cell, Z0 = oz + r.Y0 * cell, Z1 = oz + r.Y1 * cell, Area = r.Area * cell * cell });
        }
        if (rects.Count == 0) return null;
        var nave = rects.Aggregate((a, b) => b.Area > a.Area ? b : a);
        nave.Role = "nave";
        ChurchRect? tower = null;
        foreach (var r in rects)
        {
            if (r == nave) continue;
            double w = r.X1 - r.X0, d = r.Z1 - r.Z0, aspect = Math.Max(w, d) / Math.Min(w, d);
            var atEnd = r.X0 < -length / 2 + 1.5 || r.X1 > length / 2 - 1.5;
            if (aspect <= 1.5 && Math.Min(w, d) >= 3.2 && r.Area <= nave.Area * 0.4 && atEnd && (tower is null || r.Area > tower.Area)) tower = r;
        }
        if (tower is not null) tower.Role = "tower";
        return (rects, covered / (double)Math.Max(1, total));
    }

    /// <summary>endShape: how an end of a plan rectangle closes.</summary>
    public static string EndShape(IReadOnlyList<double> o, (double X, double Y, double Len, double Wid, double Angle) box, ChurchRect rect, int dir)
    {
        var p = ToLocal(o, box.X, box.Y, box.Angle);
        double u = dir > 0 ? rect.X1 : rect.X0, w = rect.Z1 - rect.Z0;
        if (ExtentAt(p, u - dir * 0.9) is not { } e || e.High - e.Low > w * 0.7) return "flat";
        var near = p.Count(q => Math.Abs(q.X - u) < Math.Min(4, w * 0.8) && (dir > 0 ? q.X >= u - 4 : q.X <= u + 4));
        return near >= 5 ? "apse" : "poly";
    }
}
