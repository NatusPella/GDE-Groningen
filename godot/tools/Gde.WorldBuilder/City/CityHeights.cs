using System.IO.Compression;
using Gde.WorldBuilder.Derive;

namespace Gde.WorldBuilder.City;

/// <summary>
/// The extra fields of the city's building rows: pack_tiles.mjs joinAttrs with game/js/buildingheights.js and as much of
/// game/js/roofwings.js as the height chain asks (whether wings carry a pitched roof; the faces are the renderer's).
/// </summary>
internal static class CityHeights
{
    private const double LevelM = 3.1, AttrCell = 16;

    private static readonly Dictionary<string, string> OsmRoof = new(StringComparer.Ordinal)
    {
        ["gabled"] = "gable", ["double_saltbox"] = "gable", ["saltbox"] = "gable", ["gambrel"] = "mansard", ["mansard"] = "mansard",
        ["hipped"] = "hip", ["half-hipped"] = "hip", ["pyramidal"] = "hip", ["side_hipped"] = "hip", ["flat"] = "flat", ["skillion"] = "shed",
        ["sawtooth"] = "sawtooth", ["round"] = "flat", ["dome"] = "flat", ["onion"] = "flat",
    };
    private static readonly string[] DakShapes = ["flat", "gable", "hip", "mansard", "shed"];

    private static double Round2(double v) => JsMath.Round(v * 100) / 100;

    private static string? RoofOf(Row? attrs)
    {
        if (attrs?.Get("roof") is not string { Length: > 0 } r) return null;
        if (OsmRoof.TryGetValue(r, out var shape)) return shape;
        if (r == "slanted") return "gable";
        return r is "horizontal" or "multiple horizontal" ? "flat" : null;
    }

    private sealed record Height(double Hm, double Eave, string Src, string? Roof);

    private static bool BigLowBulk(double hm, double median, double area) =>
        double.IsFinite(area) && area >= 600 && double.IsFinite(median) && median < hm / 2 && hm < 0.6 * Math.Sqrt(area);

    private static Height HeightOf(Row? osm, Row? bag, double? levels, bool fits, double area)
    {
        if (bag?.N("hmax") is { } hmax && double.IsFinite(hmax) && bag.N("hg") is { } hg && double.IsFinite(hg))
        {
            var top = Math.Max(2, hmax - hg);
            var h50 = bag.N("h50") is { } m && double.IsFinite(m) ? m : (double?)null;
            Height Bulk() => new(Round2(Math.Max(2.4, h50!.Value - hg)), Round2(Math.Max(2.4, h50!.Value - hg)), "3dbag", "flat");
            if (bag.N("rs") is { } rs && rs == Math.Floor(rs) && rs >= 0 && rs < DakShapes.Length)
            {
                var shape = DakShapes[(int)rs];
                if (shape != "flat" && h50 is { } bulk && BigLowBulk(top, bulk - hg, area)) return Bulk();
                var walls = shape == "flat" || bag.N("eave") is not { } e || !double.IsFinite(e) ? top : Math.Min(top, Math.Max(2.4, e));
                if (shape != "flat" && top - walls < 0.4) { shape = "flat"; walls = top; }
                if (shape != "flat" && !fits) { walls = (walls + top) / 2; shape = "flat"; }
                return new(Round2(top), Round2(walls), "3dbag", shape);
            }
            var roof = RoofOf(osm is not null && osm.Has("roof") ? osm : bag) ?? RoofOf(bag);
            var eave = top;
            if (roof is not null && roof != "flat" && h50 is { } median)
            {
                var half = top - (median - hg);
                if (half >= 0.4 && half <= Math.Min(5, 0.35 * top))
                {
                    eave = Math.Max(2.4, top - 2 * half);
                    if (!fits) { eave = (eave + top) / 2; roof = "flat"; }
                }
                else if (BigLowBulk(top, median - hg, area)) return Bulk();
                else roof = "flat";
            }
            return new(Round2(top), Round2(eave), "3dbag", roof);
        }
        if (osm is not null && osm.Has("h")) { var h = osm.N("h")!.Value; return new(h, h, "osm_height", RoofOf(osm)); }
        if (osm is not null && osm.Has("lv"))
        {
            var lv = osm.N("lv")!.Value;
            var rl = osm.N("rl") is { } r && r != 0 && !double.IsNaN(r) ? r : 0;
            return new(Round2(lv * LevelM + rl * LevelM), Round2(lv * LevelM), "osm_levels", RoofOf(osm));
        }
        var guess = Round2((levels is { } l && l != 0 && !double.IsNaN(l) ? l : 1) * LevelM);
        return new(guess, guess, "default", RoofOf(osm));
    }

    // ---------------------------------------------------------------- can the renderer put a pitched roof on it

    internal static bool PitchedFits(double[][] pts)
    {
        double area2 = 0;
        for (int i = 0, j = pts.Length - 1; i < pts.Length; j = i++) area2 += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
        (double Area, double Short)? best = null;
        for (var i = 0; i < pts.Length; i++)
        {
            double[] a = pts[i], b = pts[(i + 1) % pts.Length];
            var length = JsMath.Hypot(b[0] - a[0], b[1] - a[1]);
            if (length < 0.05) continue;
            double ux = (b[0] - a[0]) / length, uy = (b[1] - a[1]) / length;
            double u0 = double.PositiveInfinity, u1 = double.NegativeInfinity, v0 = double.PositiveInfinity, v1 = double.NegativeInfinity;
            foreach (var p in pts)
            {
                double u = p[0] * ux + p[1] * uy, v = -p[0] * uy + p[1] * ux;
                u0 = Math.Min(u0, u); u1 = Math.Max(u1, u); v0 = Math.Min(v0, v); v1 = Math.Max(v1, v);
            }
            var area = (u1 - u0) * (v1 - v0);
            if (best is null || area < best.Value.Area) best = (area, Math.Min(u1 - u0, v1 - v0));
        }
        if (best is { } r && Math.Abs(area2) / 2 / r.Area >= 0.85 && r.Short <= 16) return true;
        return WingCover(pts) is { } cover && cover >= 0.6;
    }

    private const double Snap = 0.3, EdgeTol = 0.15, MinShort = 3.5, MinArea = 15, MaxSpan = 16;
    private const int MaxLines = 12, MaxWings = 4;

    private sealed class Rect
    {
        public double U0, U1, V0, V1, Area;
        public bool Snug;
    }

    private static double DistToPoly(double x, double y, List<double[]> p)
    {
        var d = double.PositiveInfinity;
        for (int i = 0, j = p.Count - 1; i < p.Count; j = i++)
        {
            double ax = p[j][0], ay = p[j][1], dx = p[i][0] - ax, dy = p[i][1] - ay, l2 = dx * dx + dy * dy;
            var t = l2 > 0 ? Math.Max(0, Math.Min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
            d = Math.Min(d, JsMath.Hypot(ax + dx * t - x, ay + dy * t - y));
        }
        return d;
    }

    private static double SegDist2(double x, double y, double ax, double ay, double bx, double by)
    {
        double dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
        var t = l2 > 0 ? Math.Max(0, Math.Min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
        double ex = ax + dx * t - x, ey = ay + dy * t - y;
        return ex * ex + ey * ey;
    }

    private static bool NearOutline(double x, double y, List<double[]> p)
    {
        for (int i = 0, j = p.Count - 1; i < p.Count; j = i++)
            if (SegDist2(x, y, p[j][0], p[j][1], p[i][0], p[i][1]) <= EdgeTol * EdgeTol) return true;
        return false;
    }

    private static bool InPoly(double x, double y, List<double[]> p)
    {
        var inside = false;
        for (int i = 0, j = p.Count - 1; i < p.Count; j = i++)
        {
            double xi = p[i][0], yi = p[i][1], xj = p[j][0], yj = p[j][1];
            if (yi > y != yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
        }
        return inside;
    }

    private static List<double> Crossings(List<double[]> p, double u)
    {
        var result = new List<double>();
        for (int i = 0, j = p.Count - 1; i < p.Count; j = i++)
        {
            double xi = p[i][0], yi = p[i][1], xj = p[j][0], yj = p[j][1];
            if (xi > u != xj > u) result.Add(yi + (u - xi) * (yj - yi) / (xj - xi));
        }
        result.Sort();
        return result;
    }

    private static bool Parity(List<double> crossings, double v)
    {
        var n = 0;
        while (n < crossings.Count && crossings[n] < v) n++;
        return n % 2 == 1;
    }

    private static List<double> Cluster(IEnumerable<double> values)
    {
        var sorted = values.Order().ToList();
        var result = new List<double>();
        double sum = sorted[0], last = sorted[0];
        var count = 1;
        for (var i = 1; i < sorted.Count; i++)
        {
            if (sorted[i] - last <= Snap) { sum += sorted[i]; count++; }
            else { result.Add(sum / count); sum = sorted[i]; count = 1; }
            last = sorted[i];
        }
        result.Add(sum / count);
        return result;
    }

    /// <summary>roofPlan of roofwings.js down to what planCarries reads: the share of the footprint under wings, or null.</summary>
    private static double? WingCover(double[][] pts)
    {
        if (pts.Length < 4) return null;
        var p = pts.ToList();
        if (p.Count > 3 && p[0][0] == p[^1][0] && p[0][1] == p[^1][1]) p.RemoveAt(p.Count - 1);
        double area2 = 0, sx = 0, sy = 0;
        for (int i = 0, j = p.Count - 1; i < p.Count; j = i++)
        {
            area2 += p[j][0] * p[i][1] - p[i][0] * p[j][1];
            double dx = p[i][0] - p[j][0], dy = p[i][1] - p[j][1], length = JsMath.Hypot(dx, dy), a4 = 4 * FdLibm.Atan2(dy, dx);
            sx += length * FdLibm.Cos(a4);
            sy += length * FdLibm.Sin(a4);
        }
        var area = Math.Abs(area2) / 2;
        if (area < MinArea) return null;
        double th = FdLibm.Atan2(sy, sx) / 4, ux = FdLibm.Cos(th), uy = FdLibm.Sin(th);
        var poly = p.Select(q => new[] { q[0] * ux + q[1] * uy, -q[0] * uy + q[1] * ux }).ToList();
        for (var changed = true; changed && poly.Count > 4;)
        {
            changed = false;
            for (var i = 0; i < poly.Count && poly.Count > 4; i++)
            {
                double[] a = poly[(i + poly.Count - 1) % poly.Count], b = poly[(i + 1) % poly.Count];
                if (SegDist2(poly[i][0], poly[i][1], a[0], a[1], b[0], b[1]) < 0.01) { poly.RemoveAt(i); changed = true; i--; }
            }
        }
        List<double> us = Cluster(poly.Select(q => q[0])), vs = Cluster(poly.Select(q => q[1]));
        int nu = us.Count, nv = vs.Count;
        if (nu > MaxLines || nv > MaxLines || nu < 2 || nv < 2) return null;
        var corner = new byte[nu * nv];
        for (var i = 0; i < nu; i++)
        {
            var cr = Crossings(poly, us[i]);
            for (var j = 0; j < nv; j++) corner[i * nv + j] = (byte)(Parity(cr, vs[j]) ? 2 : NearOutline(us[i], vs[j], poly) ? 1 : 0);
        }
        int cu = nu - 1, cv = nv - 1;
        var free = new bool[cu * cv];
        for (var i = 0; i < cu; i++)
        {
            var cr = Crossings(poly, (us[i] + us[i + 1]) / 2);
            for (var j = 0; j < cv; j++)
                free[i * cv + j] = corner[i * nv + j] != 0 && corner[(i + 1) * nv + j] != 0 && corner[i * nv + j + 1] != 0
                    && corner[(i + 1) * nv + j + 1] != 0 && Parity(cr, (vs[j] + vs[j + 1]) / 2);
        }
        var rects = new List<Rect>();
        for (var k = 0; k < MaxWings; k++)
        {
            (double A, int I0, int I1, int J0, int J1)? best = null;
            for (var i0 = 0; i0 < cu; i0++)
                for (var j0 = 0; j0 < cv; j0++)
                {
                    if (!free[i0 * cv + j0]) continue;
                    var jMax = cv;
                    for (var i1 = i0; i1 < cu && free[i1 * cv + j0]; i1++)
                    {
                        var j1 = j0;
                        while (j1 + 1 < jMax && free[i1 * cv + j1 + 1]) j1++;
                        jMax = j1 + 1;
                        double w = us[i1 + 1] - us[i0], h = vs[jMax] - vs[j0], a = w * h;
                        if (Math.Min(w, h) >= (k > 0 ? MinShort : 3) && a >= MinArea && (best is null || a > best.Value.A)) best = (a, i0, i1, j0, jMax - 1);
                    }
                }
            if (best is not { } found) break;
            for (var i = found.I0; i <= found.I1; i++)
                for (var j = found.J0; j <= found.J1; j++) free[i * cv + j] = false;
            bool Inside(int i, int j) => corner[i * nv + j] == 2;
            var snug = Inside(found.I0, found.J0) && Inside(found.I1 + 1, found.J0) && Inside(found.I0, found.J1 + 1) && Inside(found.I1 + 1, found.J1 + 1);
            rects.Add(new Rect { U0 = us[found.I0], U1 = us[found.I1 + 1], V0 = vs[found.J0], V1 = vs[found.J1 + 1], Area = found.A, Snug = snug });
        }
        if (rects.Count == 0) return null;
        double Out(params double[][] at)
        {
            double d = 0;
            foreach (var q in at) d = Math.Max(d, InPoly(q[0], q[1], poly) ? 0 : DistToPoly(q[0], q[1], poly));
            return d;
        }
        foreach (var r in rects)
        {
            for (var it = 0; it < 2 && !r.Snug; it++)
            {
                double um = (r.U0 + r.U1) / 2, vm = (r.V0 + r.V1) / 2;
                r.U0 += Out([r.U0, r.V0], [r.U0, vm], [r.U0, r.V1]);
                r.U1 -= Out([r.U1, r.V0], [r.U1, vm], [r.U1, r.V1]);
                r.V0 += Out([r.U0, r.V0], [um, r.V0], [r.U1, r.V0]);
                r.V1 -= Out([r.U0, r.V1], [um, r.V1], [r.U1, r.V1]);
            }
            r.Area = (r.U1 - r.U0) * (r.V1 - r.V0);
        }
        var main = rects[0];
        double mw = main.U1 - main.U0, mh = main.V1 - main.V0;
        var mainU = mw >= mh;
        if ((mainU ? mh : mw) > MaxSpan) return null;
        static bool Near(double a, double b) => Math.Abs(a - b) < 0.15;
        static bool Overlap(double a0, double a1, double b0, double b1) => Math.Min(a1, b1) - Math.Max(a0, b0) > 0.5;
        static bool Within(double a0, double a1, double b0, double b1) => a0 >= b0 - 0.05 && a1 <= b1 + 0.05;
        var covered = main.Area;
        foreach (var r in rects.Skip(1))
        {
            double rw = r.U1 - r.U0, rh = r.V1 - r.V0;
            var touchV = (Near(r.V0, main.V1) || Near(r.V1, main.V0)) && Overlap(r.U0, r.U1, main.U0, main.U1);
            var touchU = (Near(r.U0, main.U1) || Near(r.U1, main.U0)) && Overlap(r.V0, r.V1, main.V0, main.V1);
            if (touchV && mainU && Within(r.U0, r.U1, main.U0, main.U1))
            {
                if (rw > MaxSpan || rw > rh * 2.2) continue;
            }
            else if (touchU && !mainU && Within(r.V0, r.V1, main.V0, main.V1))
            {
                if (rh > MaxSpan || rh > rw * 2.2) continue;
            }
            else if ((touchU && mainU) || (touchV && !mainU))
            {
                if ((mainU ? rh : rw) > MaxSpan) continue;
            }
            else if ((rw >= rh ? rh : rw) > MaxSpan) continue;
            covered += r.Area;
        }
        return Math.Min(1, covered / area);
    }

    // ---------------------------------------------------------------- the attribute records

    /// <summary>The records of data/world (loadAttrs): OSM tags per building, 3D BAG heights with roofs, roof colours.</summary>
    internal sealed record Attributes(List<Row> Osm, List<Row> Bag, Func<double[][], double> Dakkleur);

    private static List<Row> GzipList(string file)
    {
        if (!File.Exists(file)) return [];
        using var source = new GZipStream(File.OpenRead(file), CompressionMode.Decompress);
        var all = new MemoryStream();
        source.CopyTo(all);
        return ((List<object?>)Json.Parse(all.ToArray())!).Cast<Row>().ToList();
    }

    public static Attributes Load(string world)
    {
        var bag = GzipList(Path.Combine(world, "3dbag.json.gz"));
        var roofs = Path.Combine(world, "3dbag_dak.json.gz");
        if (File.Exists(roofs)) Bag.JoinRoofs(bag, roofs);
        return new(GzipList(Path.Combine(world, "building_attrs.json.gz")), bag, Bag.RoofColours(Path.Combine(world, "dakkleur.json.gz")));
    }

    private static string BagKey(object? id)
    {
        var text = id as string ?? Js.Num(Convert.ToDouble(id));
        if (text.StartsWith("NL.IMBAG.Pand.", StringComparison.Ordinal)) text = text[14..];
        return text.TrimStart('0');
    }

    private static Dictionary<(double, double), List<Row>> Grid(List<Row> records)
    {
        var grid = new Dictionary<(double, double), List<Row>>();
        foreach (var r in records)
        {
            var c = Centre(r);
            var key = (Math.Floor(c[0] / AttrCell), Math.Floor(c[1] / AttrCell));
            if (!grid.TryGetValue(key, out var list)) grid[key] = list = [];
            list.Add(r);
        }
        return grid;
    }

    private static double[] Centre(Row r) => r["c"] as double[] ?? ((List<object?>)r["c"]!).Select(v => (double)v!).ToArray();

    private static double PolyArea(double[][] p)
    {
        double a = 0;
        for (var i = 0; i < p.Length; i++)
        {
            var q = p[(i + 1) % p.Length];
            a += p[i][0] * q[1] - q[0] * p[i][1];
        }
        return Math.Abs(a / 2);
    }

    /// <summary>joinAttrs: per building row the extra fields of its tile rows.</summary>
    public static Dictionary<Row, Row> Join(IReadOnlyList<Row> buildings, Attributes attrs)
    {
        var osmGrid = Grid(attrs.Osm);
        var bagGrid = Grid(attrs.Bag);
        var byBag = new Dictionary<string, Row>(StringComparer.Ordinal);
        foreach (var r in attrs.Bag) byBag[BagKey(r["id"])] = r;
        var result = new Dictionary<Row, Row>(ReferenceEqualityComparer.Instance);
        foreach (var b in buildings)
        {
            var pts = b.Pts();
            var box = b.Get("bounds") as double[] ?? Geo2.Bounds(pts);
            var area = PolyArea(pts) is var a && a != 0 && !double.IsNaN(a) ? a : 1;
            Row? Pick(Dictionary<(double, double), List<Row>> grid)
            {
                Row? best = null;
                var distance = double.PositiveInfinity;
                for (var i = Math.Floor(box[0] / AttrCell); i <= Math.Floor(box[2] / AttrCell); i++)
                    for (var j = Math.Floor(box[1] / AttrCell); j <= Math.Floor(box[3] / AttrCell); j++)
                    {
                        if (!grid.TryGetValue((i, j), out var list)) continue;
                        foreach (var r in list)
                        {
                            var c = Centre(r);
                            if (!InPoly(c[0], c[1], [.. pts])) continue;
                            var ratio = (r.N("a") ?? double.NaN) / area;
                            if (ratio < 0.75 || ratio > 1.34) continue;
                            var d = Math.Abs(Math.Log(ratio));
                            if (d < distance) { distance = d; best = r; }
                        }
                    }
                return best;
            }
            var osm = Pick(osmGrid);
            var fields = new Row();
            if (osm is not null)
                foreach (var key in (string[])["roof", "colour", "rcolour", "mat", "rmat", "year", "bag"])
                    if (osm.TryGetValue(key, out var value)) fields[key] = value;
            var measured = (osm is not null && osm.Has("bag") ? byBag.GetValueOrDefault(BagKey(osm["bag"])) : null) ?? Pick(bagGrid);
            var height = HeightOf(osm, measured is not null && measured.ContainsKey("hmax") && measured.ContainsKey("hg") ? measured : null,
                b.N("h"), PitchedFits(pts), area);
            fields["hm"] = height.Hm;
            fields["hsrc"] = height.Src;
            fields["eave"] = height.Eave;
            if (height.Roof is not null) fields["rk"] = height.Roof;
            if (height.Src == "3dbag")
            {
                fields["hmax"] = measured!["hmax"];
                fields["hg"] = measured["hg"];
                if (measured.TryGetValue("h50", out var h50)) fields["h50"] = h50;
                if (measured.Has("roof") && !fields.Has("roof")) fields["roof"] = measured["roof"];
                if (measured.Has("year") && !fields.Has("year")) fields["year"] = JsMath.Round(measured.N("year")!.Value);
                if (measured.N("rd") is { } rd && double.IsFinite(rd) && fields.Has("rk") && fields.Str("rk") != "flat") fields["rd"] = measured["rd"];
            }
            var colour = attrs.Dakkleur(pts);
            if (colour > 0) fields["dk"] = colour;
            result[b] = fields;
        }
        return result;
    }
}
