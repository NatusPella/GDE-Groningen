using Gde.WorldBuilder.Derive;
namespace Gde.WorldBuilder.City;

/// <summary>
/// The municipality's trees and street furniture (scripts/world/gemeente_meubilair.mjs): decoding the tile file,
/// merging with what the city has and the placement filter (not in a building, carriageway or water).
/// </summary>
internal static class Municipal
{
    // species the game may not know yet and what they fall back to
    private static readonly Dictionary<string, string> Fallback = new(StringComparer.Ordinal) { ["els"] = "berk", ["knotwilg"] = "wilg", ["fruitboom"] = "kers" };
    private static readonly string[] Fraction = ["restafval", "glas", "papier", "textiel"];
    private const double DedupM = 2, FillClearM = 4;

    private static double R1(double v) => JsMath.Round(v * 10) / 10;

    /// <summary>Trees as [x, y, species, height in dm, 0, year], then the furniture rows of the other layers.</summary>
    internal sealed record Decoded(List<double[]> Trees, List<Row> Furniture);

    public static Decoded Decode(Row data, Func<string, int?> species)
    {
        var sp = (data.Get("soorten") as List<object?> ?? [])
            .Select(id => species((string)id!) ?? species(Fallback.GetValueOrDefault((string)id!, "linde")) ?? 0).ToArray();
        var trees = new List<double[]>();
        List<Row> lamps = [], shelters = [], containers = [], play = [], charge = [];
        foreach (var (key, value) in data.Get("tegels") as Row ?? [])
        {
            var tile = (Row)value!;
            var cut = key.IndexOf('_');
            var (ox, oy) = TileGrid.Origin((int)Js.ParseInt(key[..cut]) - TileGrid.RdTileX0, TileGrid.RdTileY0 - (int)Js.ParseInt(key[(cut + 1)..]));
            double[] Numbers(string name) => tile.Get(name) switch
            {
                double[] d => d,
                List<object?> l => l.Select(q => (double)q!).ToArray(),
                _ => [],
            };
            double[] At(double[] a, int k) => [R1(ox + a[k] / 10), R1(oy + a[k + 1] / 10)];
            var b = Numbers("b");
            for (var k = 0; k < b.Length; k += 5)
            {
                var p = At(b, k);
                trees.Add([p[0], p[1], sp[(int)b[k + 2]], b[k + 3], 0, b[k + 4] != 0 ? 1900 + b[k + 4] : 0]);
            }
            Row Item(string kind, double[] p, string? variant = null)
            {
                var row = new Row { ["k"] = kind, ["pts"] = new[] { p } };
                if (variant is not null) row["v"] = variant;
                row["gem"] = 1.0;
                return row;
            }
            var l = Numbers("l");
            for (var k = 0; k < l.Length; k += 3) lamps.Add(Item("lamp", At(l, k), l[k + 2] == 1 ? "brug" : null));
            var a = Numbers("a");
            for (var k = 0; k < a.Length; k += 2) shelters.Add(Item("shelter", At(a, k)));
            var c = Numbers("c");
            for (var k = 0; k < c.Length; k += 3) containers.Add(Item("bin", At(c, k), Fraction.ElementAtOrDefault((int)c[k + 2])));
            var s = Numbers("s");
            // 0 is a bench, 1 a playground thing; the other kinds are not drawn
            for (var k = 0; k < s.Length; k += 3)
                if (s[k + 2] is 0 or 1) play.Add(Item(s[k + 2] == 0 ? "bench" : "speeltoestel", At(s, k)));
            var pp = Numbers("p");
            for (var k = 0; k < pp.Length; k += 2) charge.Add(Item("laadpaal", At(pp, k)));
        }
        return new Decoded(trees, [.. lamps, .. shelters, .. containers, .. play, .. charge]);
    }

    private static double Flag(double[] tree) => tree.Length > 4 ? tree[4] : 0;

    private static Dictionary<(double, double), List<T>> Points<T>(IEnumerable<T> list, Func<T, double[]> at)
    {
        var g = new Dictionary<(double, double), List<T>>();
        foreach (var o in list)
        {
            var p = at(o);
            var key = (Math.Floor(p[0] / 2) + 0.0, Math.Floor(p[1] / 2) + 0.0);
            if (!g.TryGetValue(key, out var cell)) g[key] = cell = [];
            cell.Add(o);
        }
        return g;
    }

    private static bool Near<T>(Dictionary<(double, double), List<T>> g, double x, double y, double r, Func<T, double[]> at, Func<T, bool>? match = null)
    {
        var bd = r;
        var found = false;
        var n = (int)Math.Ceiling(r / 2);
        double cx = Math.Floor(x / 2), cy = Math.Floor(y / 2);
        for (var dx = -n; dx <= n; dx++)
            for (var dy = -n; dy <= n; dy++)
                if (g.TryGetValue((cx + dx + 0.0, cy + dy + 0.0), out var cell))
                    foreach (var o in cell)
                    {
                        if (match is not null && !match(o)) continue;
                        var p = at(o);
                        var d = JsMath.Hypot(p[0] - x, p[1] - y);
                        if (d <= bd) { bd = d; found = true; }
                    }
        return found;
    }

    /// <summary>Adds the municipal rows to the city's trees and furniture (changes both).</summary>
    public static Row Merge(List<double[]> trees, List<Row> furniture, Decoded gem, Func<double, double, string, bool> ok, int fillFlag = 1)
    {
        int rejected = 0, dupOsm = 0, fillDropped = 0, added = 0, dup = 0, noPlace = 0;
        var keep = new List<double[]>();
        foreach (var t in gem.Trees) if (ok(t[0], t[1], "tree")) keep.Add(t); else rejected++;
        var tg = Points(keep, t => t);
        trees.RemoveAll(t =>
        {
            var fill = ((int)Flag(t) & fillFlag) != 0;
            if (!Near(tg, t[0], t[1], fill ? FillClearM : DedupM, o => o)) return false;
            if (fill) fillDropped++;
            else dupOsm++;
            return true;
        });
        foreach (var t in keep) trees.Add([t[0], t[1], t[2], t[3], 0]);
        static double[] First(Row m) => ((double[][])m["pts"]!)[0];
        var fg = Points(furniture.Where(m => m.Get("pts") is double[][] { Length: 1 }).ToList(), First);
        foreach (var row in gem.Furniture)
        {
            var p = First(row);
            var kind = (string)row["k"]!;
            if (Near(fg, p[0], p[1], DedupM, First, m => m.Str("k") == kind)) { dup++; continue; }
            if (!ok(p[0], p[1], kind)) { noPlace++; continue; }
            furniture.Add(row);
            added++;
        }
        return new Row
        {
            ["trees"] = (double)keep.Count, ["treesDupOsm"] = (double)dupOsm, ["treesRejected"] = (double)rejected, ["fillDropped"] = (double)fillDropped,
            ["furniture"] = (double)added, ["furnitureDup"] = (double)dup, ["furnitureRejected"] = (double)noPlace,
        };
    }

    private static double SegD(double x, double y, double[] a, double[] b)
    {
        double dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
        if (l2 == 0) l2 = 1e-9;
        var t = Math.Max(0, Math.Min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2));
        return JsMath.Hypot(a[0] + dx * t - x, a[1] + dy * t - y);
    }

    // does the road at (x, y) lie more than 3 m above or below the ground (a viaduct over the post)?
    private static bool High(double x, double y, Row road, int i)
    {
        if (road.Get("z") is not double[] z) return false;
        var p = (double[][])road["pts"]!;
        double[] a = p[i], b = p[i + 1];
        double dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
        if (l2 == 0) l2 = 1e-9;
        var t = Math.Max(0, Math.Min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2));
        return Math.Abs(z[i] + (z[i + 1] - z[i]) * t) > 3;
    }

    /// <summary>The placement filter: ok(x, y, kind) is false in water, a building or a carriageway.</summary>
    public static Func<double, double, string, bool> Filter(IEnumerable<Row> roads, IEnumerable<Row> buildings, Func<double, double, bool> inWater, double margin = 1)
    {
        var rg = new BoxGrid<Row>(roads, r => Geo2.Bounds((double[][])r["pts"]!), 8);
        var bg = new BoxGrid<Row>(buildings, b => Geo2.Bounds((double[][])b["pts"]!), 1);
        return (x, y, kind) =>
        {
            if (inWater(x, y)) return false;
            foreach (var b in bg.At(x, y)) if (Geo2.InRing(x, y, (double[][])b["pts"]!)) return false;
            // posts, bins and benches (#463): nothing fixed on a carriageway or cycle path, not on a bridge deck either
            var post = kind.Length > 0 && kind != "tree";
            foreach (var r in rg.At(x, y))
            {
                var cat = r.Str("cat");
                var strict = post && cat != "foot";
                var path = cat is "foot" or "cycle" or "track";
                if ((r.Has("tunnel") || r.Has("bridge")) && !strict) continue;
                var width = r.Dbl("width") is { } w && w != 0 ? w : 4;
                var hw = strict ? width / 2 - 0.1 : path ? 0.5 : Math.Max(0.8, width / 2 - margin);
                var p = (double[][])r["pts"]!;
                for (var i = 0; i < p.Length - 1; i++)
                    if (SegD(x, y, p[i], p[i + 1]) < hw && !(strict && High(x, y, r, i))) return false;
            }
            return true;
        };
    }
}

/// <summary>Things by the 32 m cells their bounds (with a margin) touch; At gives the cell of a point.</summary>
internal sealed class BoxGrid<T>
{
    private const double Cell = 32;
    private readonly Dictionary<(double, double), List<T>> cells = [];

    public BoxGrid(IEnumerable<T> list, Func<T, double[]> bounds, double margin = 0)
    {
        foreach (var o in list)
        {
            var b = bounds(o);
            for (var i = Math.Floor((b[0] - margin) / Cell); i <= Math.Floor((b[2] + margin) / Cell); i++)
                for (var j = Math.Floor((b[1] - margin) / Cell); j <= Math.Floor((b[3] + margin) / Cell); j++)
                {
                    if (!cells.TryGetValue((i + 0.0, j + 0.0), out var cell)) cells[(i + 0.0, j + 0.0)] = cell = [];
                    cell.Add(o);
                }
        }
    }

    public IReadOnlyList<T> At(double x, double y) =>
        cells.TryGetValue((Math.Floor(x / Cell) + 0.0, Math.Floor(y / Cell) + 0.0), out var cell) ? cell : [];
}
