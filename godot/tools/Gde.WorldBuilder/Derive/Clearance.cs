namespace Gde.WorldBuilder.Derive;

/// <summary>scripts/world/building_clearance.mjs: footprints kept 1.5 m from the centreline of a car road.</summary>
internal static class Clearance
{
    public const double Clear = 1.5;
    private const double Cell = 40;

    private static (double X, double Y) SegPoint(double px, double py, double[] a, double[] b)
    {
        double dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
        var t = Math.Max(0, Math.Min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (l2 != 0 ? l2 : 1)));
        return (a[0] + t * dx, a[1] + t * dy);
    }

    private static int Pass(List<Row> allRoads, List<Row> buildings, double clear)
    {
        var grid = new Dictionary<(double, double), List<(double[] A, double[] B)>>();
        foreach (var r in allRoads)
        {
            if (!WaterDerive.IsCar(r.Str("cat")) || r.Str("type") == "track" || r.Has("bridge") || Geo2.AnyAbsAbove(r.Get("z"), 1)) continue;
            var p = r.Pts();
            for (var i = 0; i < p.Length - 1; i++)
            {
                double[] a = p[i], b = p[i + 1];
                double x0 = Math.Floor((Math.Min(a[0], b[0]) - clear - 2) / Cell), x1 = Math.Floor((Math.Max(a[0], b[0]) + clear + 2) / Cell);
                double y0 = Math.Floor((Math.Min(a[1], b[1]) - clear - 2) / Cell), y1 = Math.Floor((Math.Max(a[1], b[1]) + clear + 2) / Cell);
                for (var x = x0; x <= x1; x++)
                    for (var y = y0; y <= y1; y++)
                    {
                        if (!grid.TryGetValue((x + 0.0, y + 0.0), out var list)) grid[(x + 0.0, y + 0.0)] = list = [];
                        list.Add((a, b));
                    }
            }
        }
        List<(double[] A, double[] B)> Near(double x, double y) => grid.GetValueOrDefault((Math.Floor(x / Cell) + 0.0, Math.Floor(y / Cell) + 0.0)) ?? [];
        (double X, double Y, double Nx, double Ny)? Closest(double x, double y, double limit)
        {
            (double, double, double, double)? best = null;
            var bd = limit;
            foreach (var (a, b) in Near(x, y))
            {
                var p = SegPoint(x, y, a, b);
                var d = JsMath.Hypot(x - p.X, y - p.Y);
                if (d < bd) { bd = d; best = (p.X, p.Y, -(b[1] - a[1]), b[0] - a[0]); }
            }
            return best;
        }
        var fixedCount = 0;
        foreach (var bld in buildings)
        {
            if (bld.Has("landmark") || bld.Has("landmarkKind") || bld.Has("landmarkPart") || bld.Has("helipad") || bld.Has("parts")) continue;
            var p = bld.Pts();
            var ring = p.Length > 1 && p[0][0] == p[^1][0] && p[0][1] == p[^1][1];
            var dense = new List<double[]>();
            for (var i = 0; i < p.Length; i++)
            {
                dense.Add(p[i]);
                if (i == p.Length - 1) break;
                double[] a = p[i], c = p[i + 1];
                var n = Math.Min(60, Math.Ceiling(JsMath.Hypot(c[0] - a[0], c[1] - a[1])));
                for (var k = 1; k < n; k++) dense.Add([a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n]);
            }
            if (!dense.Any(q => Closest(q[0], q[1], clear - 0.02) is not null)) continue;
            var through = false;
            foreach (var q in dense)
            {
                foreach (var (a, c) in Near(q[0], q[1]))
                {
                    var n = Math.Max(1, Math.Ceiling(JsMath.Hypot(c[0] - a[0], c[1] - a[1])));
                    for (var k = 0; k <= n && !through; k++)
                        if (Geo2.InRing(a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n, p)) through = true;
                    if (through) break;
                }
                if (through) break;
            }
            if (through) continue;
            var result = new List<double[]>();
            double sx = 0, sy = 0;
            foreach (var q in p) sx += q[0];
            foreach (var q in p) sy += q[1];
            double midX = sx / p.Length, midY = sy / p.Length;
            foreach (var q in dense)
            {
                if (Closest(q[0], q[1], clear - 0.02) is not { } c) { result.Add(q); continue; }
                double dx = q[0] - c.X, dy = q[1] - c.Y;
                var d = JsMath.Hypot(dx, dy);
                if (d < 1e-6)
                {
                    var nl = JsMath.Hypot(c.Nx, c.Ny);
                    if (nl == 0) nl = 1;
                    dx = c.Nx / nl; dy = c.Ny / nl;
                    if (dx * (midX - q[0]) + dy * (midY - q[1]) < 0) { dx = -dx; dy = -dy; }
                }
                else { dx /= d; dy /= d; }
                result.Add([Js.R2(c.X + dx * clear), Js.R2(c.Y + dy * clear)]);
            }
            if (ring) result[^1] = result[0];
            bld["pts"] = result.ToArray();
            fixedCount++;
        }
        return fixedCount;
    }

    public static void ClearFootprints(List<Row> roads, List<Row> buildings, double clear = Clear)
    {
        for (var i = 0; i < 8; i++)
            if (Pass(roads, buildings, clear) == 0) break;
    }
}
