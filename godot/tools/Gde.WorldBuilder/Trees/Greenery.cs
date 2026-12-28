namespace Gde.WorldBuilder;

/// <summary>What speciesFor knows about the spot of a tree; a null is JavaScript's undefined.</summary>
internal record struct TreeSpot(double? Water, bool Church, string? Place, string? Road, bool Needle, double? RowSeed, bool Rural, bool Farm, string? Leaf);

/// <summary>The build half of game/js/greenery.js: species, heights, the jittered fill and the rows. Shapes and colours stay in the game.</summary>
internal static class Greenery
{
    public const int Fill = 1, InRow = 2, Ahn = 4;

    // id and height range, in the order of SPECIES: the index is what a tile holds
    private static readonly (string Id, double Lo, double Hi)[] Species =
    [
        ("linde", 14, 20), ("plataan", 16, 22), ("eik", 14, 20), ("beuk", 16, 22), ("es", 16, 22), ("esdoorn", 12, 18),
        ("kastanje", 14, 20), ("populier", 22, 30), ("wilg", 8, 14), ("berk", 12, 18), ("den", 12, 20), ("kers", 6, 9),
        ("els", 10, 16), ("knotwilg", 4, 6), ("fruitboom", 3.5, 5.5),
    ];

    private static readonly Dictionary<string, int> Index = Species.Select((s, i) => (s.Id, i)).ToDictionary(s => s.Id, s => s.i, StringComparer.Ordinal);

    public static int IndexOf(string id) => Index[id];

    private static readonly Dictionary<string, string> Genus = new(StringComparer.Ordinal)
    {
        ["tilia"] = "linde", ["linde"] = "linde", ["platanus"] = "plataan", ["plataan"] = "plataan", ["quercus"] = "eik", ["eik"] = "eik",
        ["fagus"] = "beuk", ["beuk"] = "beuk", ["fraxinus"] = "es", ["es"] = "es", ["acer"] = "esdoorn", ["esdoorn"] = "esdoorn",
        ["aesculus"] = "kastanje", ["paardenkastanje"] = "kastanje", ["populus"] = "populier", ["populier"] = "populier",
        ["salix"] = "wilg", ["wilg"] = "wilg", ["betula"] = "berk", ["berk"] = "berk", ["pinus"] = "den", ["picea"] = "den", ["larix"] = "den", ["den"] = "den",
        ["prunus"] = "kers", ["kers"] = "kers", ["sierkers"] = "kers",
        ["alnus"] = "els", ["els"] = "els", ["malus"] = "fruitboom", ["pyrus"] = "fruitboom", ["appel"] = "fruitboom", ["peer"] = "fruitboom", ["knotwilg"] = "knotwilg",
    };

    public static int SpeciesFromTags(Row? tags)
    {
        foreach (var k in (ReadOnlySpan<string>)["species", "genus", "species:nl", "taxon"])
        {
            var v = (tags.Str(k) ?? "").ToLowerInvariant();
            var end = 0;
            while (end < v.Length && v[end] != ';' && !Js.IsSpace(v[end])) end++;
            if (Genus.TryGetValue(v[..end], out var id)) return Index[id];
        }
        return tags.Str("leaf_type") == "needleleaved" ? Index["den"] : -1;
    }

    private static int Pick(double h, params ReadOnlySpan<(string Id, double W)> list)
    {
        double s = 0;
        foreach (var (_, w) in list) s += w;
        var t = h * s;
        foreach (var (id, w) in list)
        {
            t -= w;
            if (t <= 0) return Index[id];
        }
        return Index[list[^1].Id];
    }

    public static int SpeciesFor(in TreeSpot c, double h)
    {
        if (c.Needle) return Index["den"];
        var r = c.RowSeed ?? h;
        if (c.Place == "orchard") return Index["fruitboom"];
        if (c.Leaf == "needleleaved") return r < 0.85 ? Index["den"] : Index["berk"];
        if (c.Leaf == "mixed" && r < 0.4) return Index["den"];
        // open country
        if (c.Rural && !c.Church)
        {
            if (c.Water < 5)
                return c.Farm ? Pick(r, ("knotwilg", 5), ("els", 2), ("wilg", 1)) : Pick(r, ("knotwilg", 3), ("els", 3), ("wilg", 2), ("populier", 1));
            if (c.Place == "scrub") return Pick(r, ("els", 3), ("wilg", 2), ("berk", 3), ("eik", 1));
            if (c.Place == "belt" || c.Farm) return Pick(r, ("es", 3), ("eik", 3), ("esdoorn", 1.5), ("els", 1.5), ("knotwilg", 1), ("populier", 1));
            if (!string.IsNullOrEmpty(c.Road) && c.Place is not ("forest" or "park" or "cemetery"))
                return Pick(r, ("populier", 3), ("es", 2.5), ("eik", 2.5), ("linde", 1.5), ("esdoorn", 1));
        }
        if (c.Place == "scrub") return Pick(r, ("els", 3), ("wilg", 2), ("berk", 3), ("eik", 1));
        if (c.Place is "yard" or "garden") return Pick(r, ("berk", 2), ("esdoorn", 2), ("kers", 1), ("fruitboom", 1.5), ("els", 1), ("linde", 1), ("den", 0.6));
        if (c.Water < 5) return r < 0.65 ? Index["wilg"] : Index["populier"];
        if (c.Water < 14 && r < 0.5) return r < 0.3 ? Index["populier"] : Index["wilg"];
        if (c.Church) return r < 0.8 ? Index["linde"] : Index["kastanje"];
        switch (c.Place)
        {
            case "forest": return Pick(r, ("beuk", 4), ("eik", 4), ("berk", 2), ("es", 2), ("den", 1.5), ("esdoorn", 1));
            case "cemetery": return Pick(r, ("linde", 4), ("beuk", 2), ("den", 1.5), ("kastanje", 1), ("berk", 1));
            case "park": return Pick(r, ("linde", 3), ("beuk", 2), ("eik", 2), ("kastanje", 2), ("plataan", 1.5), ("esdoorn", 1.5), ("berk", 1), ("kers", 0.8), ("wilg", 0.5));
        }
        if (c.Road == "major") return Pick(r, ("plataan", 3), ("linde", 3), ("esdoorn", 2), ("es", 1.5), ("eik", 1));
        return Pick(r, ("linde", 3), ("esdoorn", 2.5), ("berk", 1.5), ("es", 1), ("kastanje", 1), ("kers", 0.45), ("plataan", 0.8));
    }

    /// <summary>A mature height in decimetres.</summary>
    public static double HeightFor(int species, double h)
    {
        var s = species >= 0 && species < Species.Length ? Species[species] : Species[0];
        return JsMath.Round((s.Lo + (s.Hi - s.Lo) * h) * 10);
    }

    private static double Hash2(double a, double b) => OsmAdapter.Hash2(a, b);

    private static double SmoothNoise(double x, double y, double salt)
    {
        double ix = Math.Floor(x), iy = Math.Floor(y), fx = x - ix, fy = y - iy;
        static double S(double t) => t * t * (3 - 2 * t);
        double V(double a, double b) => Hash2(a + salt * 0.37, b - salt * 0.11);
        double a = V(ix, iy), b = V(ix + 1, iy), c = V(ix, iy + 1), d = V(ix + 1, iy + 1);
        return a + (b - a) * S(fx) + (c - a) * S(fy) + (a - b - c + d) * S(fx) * S(fy);
    }

    /// <summary>Trees in a polygon on a jittered grid; open: the share left open as glades.</summary>
    public static List<double[]> FillPolygon(double[][] p, double spacing = 9, double open = 0, Func<double, double, bool>? keep = null, double salt = 0)
    {
        double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
        foreach (var q in p) { x0 = Math.Min(x0, q[0]); y0 = Math.Min(y0, q[1]); x1 = Math.Max(x1, q[0]); y1 = Math.Max(y1, q[1]); }
        var result = new List<double[]>();
        for (var gx = Math.Floor(x0 / spacing); gx <= Math.Floor(x1 / spacing); gx++)
            for (var gy = Math.Floor(y0 / spacing); gy <= Math.Floor(y1 / spacing); gy++)
            {
                var x = (gx + 0.1 + 0.8 * Hash2(gx + salt, gy * 1.3)) * spacing;
                var y = (gy + 0.1 + 0.8 * Hash2(gy - salt, gx * 0.7 + 3)) * spacing;
                if (!Geometry.InRing(x, y, p)) continue;
                if (open > 0 && SmoothNoise(x / 60, y / 60, salt) < open) continue;
                if (keep is not null && !keep(x, y)) continue;
                result.Add([JsMath.Round(x * 100) / 100, JsMath.Round(y * 100) / 100]);
            }
        return result;
    }

    /// <summary>Per tree the index of its row (-1: none): rows of five or more get one species.</summary>
    public static int[] FindRows(IReadOnlyList<(double X, double Y)> trees, double maxGap = 12)
    {
        var n = trees.Count;
        const double G = 16;
        var grid = new Dictionary<double, List<int>>();
        for (var i = 0; i < n; i++)
        {
            var k = Math.Floor(trees[i].X / G) * 65536 + Math.Floor(trees[i].Y / G);
            if (!grid.TryGetValue(k, out var l)) grid[k] = l = [];
            l.Add(i);
        }
        var parent = new int[n];
        for (var i = 0; i < n; i++) parent[i] = i;
        int Find(int i)
        {
            while (parent[i] != i) i = parent[i] = parent[parent[i]];
            return i;
        }
        var nb = new List<int>[n];
        for (var i = 0; i < n; i++) nb[i] = [];
        for (var i = 0; i < n; i++)
        {
            var (x, y) = trees[i];
            for (var gx = -1; gx <= 1; gx++)
                for (var gy = -1; gy <= 1; gy++)
                {
                    if (!grid.TryGetValue((Math.Floor(x / G) + gx) * 65536 + Math.Floor(y / G) + gy, out var l)) continue;
                    foreach (var j in l)
                    {
                        if (j <= i) continue;
                        var d = JsMath.Hypot(trees[j].X - x, trees[j].Y - y);
                        if (d >= 3 && d <= maxGap) { nb[i].Add(j); nb[j].Add(i); }
                    }
                }
        }
        // a tree with at most two neighbours roughly opposite each other is on a line
        for (var i = 0; i < n; i++)
        {
            if (nb[i].Count is < 1 or > 2) continue;
            if (nb[i].Count == 2)
            {
                int a = nb[i][0], b = nb[i][1];
                double ax = trees[a].X - trees[i].X, ay = trees[a].Y - trees[i].Y, bx = trees[b].X - trees[i].X, by = trees[b].Y - trees[i].Y;
                if ((ax * bx + ay * by) / (JsMath.Hypot(ax, ay) * JsMath.Hypot(bx, by)) > -0.9) continue;
            }
            foreach (var j in nb[i])
            {
                if (nb[j].Count > 2) continue;
                int x = Find(i), y = Find(j);
                if (x != y) parent[x] = y;
            }
        }
        var size = new Dictionary<int, int>();
        for (var i = 0; i < n; i++)
        {
            var r = Find(i);
            size[r] = size.GetValueOrDefault(r) + 1;
        }
        var result = new int[n];
        for (var i = 0; i < n; i++) result[i] = size[Find(i)] >= 5 ? Find(i) : -1;
        return result;
    }
}
