using Gde.WorldBuilder.Derive;
using Gde.WorldBuilder.Profile;

namespace Gde.WorldBuilder.Province;

/// <summary>The geometry of scripts/world/build_province.mjs: the province outline, its tiles and what lies outside the city.</summary>
internal static class Outline
{
    public static double[][] Simplify(double[][] p, double tolerance) =>
        [.. Nets.Outlines.Simplify([.. p.Select(q => (q[0], q[1]))], tolerance).Select(q => new[] { q.X, q.Y })];

    private static bool InRings(double x, double y, List<double[][]> rings)
    {
        var inside = false;
        foreach (var r in rings)
            for (int i = 0, j = r.Length - 1; i < r.Length; j = i++)
                if (r[i][1] > y != r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) inside = !inside;
        return inside;
    }

    private static double DistanceToRings(double x, double y, List<double[][]> rings)
    {
        var best = double.PositiveInfinity;
        foreach (var r in rings)
            for (var i = 0; i < r.Length - 1; i++)
            {
                double[] a = r[i], b = r[i + 1];
                double dx = b[0] - a[0], dy = b[1] - a[1], square = dx * dx + dy * dy;
                if (square == 0) square = 1;
                var t = Math.Max(0, Math.Min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / square));
                var d = JsMath.Hypot(x - a[0] - dx * t, y - a[1] - dy * t);
                if (d < best) best = d;
            }
        return best;
    }

    /// <summary>The province outline ([[[lat, lon], ...], ...]) in the world frame, simplified.</summary>
    public static List<double[][]> Rings(List<object?> boundary, double tolerance = 25) =>
        [.. boundary.Cast<List<object?>>().Select(ring => Simplify([.. ring.Cast<List<object?>>().Select(p =>
        {
            var (x, y) = RdNew.WgsToWorld((double)p[0]!, (double)p[1]!);
            return new[] { JsMath.Round(x * 10) / 10, JsMath.Round(y * 10) / 10 };
        })], tolerance))];

    /// <summary>Every tile whose square touches the province or lies within the buffer of it.</summary>
    public static Dictionary<string, ProvinceTile> Tiles(List<double[][]> rings, double buffer)
    {
        var tiles = new Dictionary<string, ProvinceTile>(StringComparer.Ordinal);
        if (rings.Count == 0) return tiles;
        double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
        foreach (var ring in rings)
            foreach (var p in ring) { x0 = Math.Min(x0, p[0]); y0 = Math.Min(y0, p[1]); x1 = Math.Max(x1, p[0]); y1 = Math.Max(y1, p[1]); }
        var (i0, j0) = TileGrid.IndexOf(x0 - buffer, y0 - buffer);
        var (i1, j1) = TileGrid.IndexOf(x1 + buffer, y1 + buffer);
        var half = TileGrid.TileM / 2 * Math.Sqrt(2);
        for (var i = i0; i <= i1; i++)
            for (var j = j0; j <= j1; j++)
            {
                var (ox, oy) = TileGrid.Origin(i, j);
                double cx = ox + TileGrid.TileM / 2, cy = oy + TileGrid.TileM / 2;
                var inside = InRings(cx, cy, rings);
                var d = inside ? 0 : DistanceToRings(cx, cy, rings);
                if (!inside && d > buffer + half) continue;
                tiles[TileGrid.Key(i, j)] = new ProvinceTile(i, j, !inside && d > half);
            }
        return tiles;
    }

    /// <summary>The built-up weight from the extract's building-density grid.</summary>
    public static Func<double, double, double> Urban(Row? urban)
    {
        var cell = urban.Dbl("cell") is { } c && c != 0 ? c : 120;
        var count = new Dictionary<double, double>();
        foreach (List<object?> q in (urban.Get("cells") as List<object?> ?? []).Cast<List<object?>>())
            count[(double)q[0]! * 100003 + (double)q[1]!] = (double)q[2]!;
        return (x, y) =>
        {
            var s = 0.0;
            double cx = Math.Floor(x / cell), cy = Math.Floor(y / cell);
            for (var i = -1; i <= 1; i++)
                for (var j = -1; j <= 1; j++) s += count.GetValueOrDefault((cx + i) * 100003 + cy + j);
            return Math.Min(1, s / 45);
        };
    }

    /// <summary>The tiles a footprint reaches into besides the tile of its middle.</summary>
    public static IEnumerable<string> EdgeTiles(double[][] p, double middleX, double middleY)
    {
        var b = Geo2.Bounds(p);
        var (i0, j0) = TileGrid.IndexOf(b[0], b[1]);
        var (i1, j1) = TileGrid.IndexOf(b[2], b[3]);
        var (hi, hj) = TileGrid.IndexOf(middleX, middleY);
        var home = TileGrid.Key(hi, hj);
        for (var i = i0; i <= i1; i++)
            for (var j = j0; j <= j1; j++)
                if (TileGrid.Key(i, j) is var key && key != home) yield return key;
    }

    /// <summary>
    /// What of a tile's features lies outside the city's data: buildings, trees, furniture and areas by their middle, roads
    /// and rails cut into the runs that lie outside (sampled every 10 m).
    /// </summary>
    public static List<PackFeature> OutsideCover(IReadOnlyList<PackFeature> list, Func<double, double, bool> inside)
    {
        var result = new List<PackFeature>();
        bool Keep(double x, double y) => !inside(x, y);
        foreach (var f in list)
        {
            var r = f.Row;
            if (f.Kind == "trees") { if (Keep(r.Dbl("x")!.Value, r.Dbl("y")!.Value)) result.Add(f); continue; }
            var points = Js.Points(r["pts"]);
            if (f.Kind is "buildings" or "canopies" or "water" or "green" or "parcels" or "groves" or "edgeBuildings")
            {
                var b = Geo2.Bounds(points);
                double mx = 0, my = 0;
                foreach (var p in points) { mx += p[0]; my += p[1]; }
                if (Keep((b[0] + b[2]) / 2, (b[1] + b[3]) / 2) && Keep(mx / points.Length, my / points.Length)) result.Add(f);
                continue;
            }
            if (f.Kind == "furniture") { if (Keep(points[0][0], points[0][1])) result.Add(f); continue; }
            List<double[]>? run = null;
            void Flush()
            {
                if (run is { Count: > 1 })
                {
                    var row = new Row();
                    foreach (var (k, v) in r) row[k] = v;
                    var piece = run.ToArray();
                    row["pts"] = piece;
                    if (r.Get("z") is not null)
                    {
                        if (ProvinceProfile.CutZ(r, piece) is { } z) row["z"] = z; else row["z"] = null;
                    }
                    result.Add(new PackFeature(f.Kind, row, f.Line));
                }
                run = null;
            }
            for (var i = 0; i < points.Length - 1; i++)
            {
                double ax = points[i][0], ay = points[i][1], bx = points[i + 1][0], by = points[i + 1][1];
                var n = Math.Max(1, Math.Ceiling(JsMath.Hypot(bx - ax, by - ay) / 10));
                for (var t = i == 0 ? 0 : 1; t <= n; t++)
                {
                    double x = ax + (bx - ax) * t / n, y = ay + (by - ay) * t / n;
                    if (Keep(x, y)) (run ??= []).Add(t == n ? points[i + 1] : t == 0 ? points[i] : [JsMath.Round(x * 100) / 100, JsMath.Round(y * 100) / 100]);
                    else Flush();
                }
            }
            Flush();
        }
        return result;
    }
}

internal sealed record ProvinceTile(int I, int J, bool Buffer);

/// <summary>cityCoverFromMask of scripts/world/citycover.mjs: where the city map has data of its own.</summary>
internal sealed class CityCover
{
    private readonly double _x0, _y0, _cell;
    private readonly int _w, _h;
    private readonly bool[] _occupied;

    public CityCover(Row mask)
    {
        _x0 = (double)mask["x0"]!;
        _y0 = (double)mask["y0"]!;
        _cell = (double)mask["cell"]!;
        _w = (int)(double)mask["w"]!;
        _h = (int)(double)mask["h"]!;
        _occupied = new bool[_w * _h];
        var at = 0;
        var on = false;
        foreach (var n in Js.Numbers(mask["rle"])!)
        {
            if (on) Array.Fill(_occupied, true, at, (int)n);
            at += (int)n;
            on = !on;
        }
    }

    public bool Inside(double x, double y)
    {
        double i = Math.Floor((x - _x0) / _cell), j = Math.Floor((y - _y0) / _cell);
        return i >= 0 && j >= 0 && i < _w && j < _h && _occupied[(int)j * _w + (int)i];
    }

    public double TileShare(int i, int j)
    {
        var (ox, oy) = TileGrid.Origin(i, j);
        var n = 0;
        for (var a = 0; a < 25; a++)
            for (var b = 0; b < 25; b++)
                if (Inside(ox + (a + 0.5) * 40, oy + (b + 0.5) * 40)) n++;
        return n / 625.0;
    }
}
