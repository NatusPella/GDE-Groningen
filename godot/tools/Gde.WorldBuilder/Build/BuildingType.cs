namespace Gde.WorldBuilder;

/// <summary>game/js/buildingtype.js: the kind of a building from the BAG and from the walls it shares.</summary>
internal static class BuildingType
{
    private const int Woon = 1, Winkel = 2, Kantoor = 4, Industrie = 8, Onderwijs = 16, Zorg = 32, Bijeenkomst = 64, Logies = 128,
        Sport = 256, Cel = 512, Overig = 1024;

    public sealed record Kind(string Type, string? Bk = null, bool Single = false);

    private static readonly HashSet<string> KeepOsm = ["church", "cathedral", "chapel", "school", "hospital", "houseboat", "garage", "garages", "carport", "shed", "farm", "farmhouse", "barn", "farm_auxiliary", "cowshed", "stable", "greenhouse",
        "industrial", "warehouse", "retail", "commercial", "office", "hotel", "civic", "public", "sports_centre", "dormitory", "construction", "service", "roof", "water_tower", "guardhouse", "static_caravan", "kindergarten", "university", "train_station", "supermarket"];
    private static readonly HashSet<string> WeakCommercial = ["retail", "commercial", "office", "supermarket"];
    private static readonly HashSet<string> SingleOsm = ["house", "detached", "terrace", "semidetached_house", "residential", "bungalow"];
    private static readonly HashSet<string> LvTypes = ["house", "detached", "terrace", "semidetached_house", "residential", "bungalow", "yes", "apartments", "retail", "office", "dormitory", "hotel"];

    public static double FloorsOf(Row rec, double wall) =>
        rec.Dbl("lv") is { } lv && lv > 0 ? lv : Math.Max(1, JsMath.Round((double.IsNaN(wall) ? 0 : wall) / 3.1));

    public static double? BagLevels(string type, Row rec)
    {
        var lv = rec.Dbl("lv") ?? double.NaN;
        if (double.IsNaN(lv) || lv < 1 || !LvTypes.Contains(type)) return null;
        double max = type is "apartments" or "office" or "retail" or "hotel" or "dormitory" ? 14 : type == "yes" ? 6 : 4;
        return Math.Min(max, JsMath.Round(lv));
    }

    public static Kind? FromBag(string? tag, Row rec, double a, double floors, double urban)
    {
        if (!rec.ContainsKey("ug") && !rec.ContainsKey("vo")) return null;
        var ug = (int)(rec.Dbl("ug") ?? 0);
        var vo = rec.Dbl("vo") ?? 0;
        var t = string.IsNullOrEmpty(tag) ? "yes" : tag;
        var woon = (ug & Woon) != 0;
        var shopOnly = (ug & Winkel) != 0 && (ug & ~(Winkel | Woon | Overig)) == 0;
        var homeOnly = woon && (ug & ~(Woon | Overig)) == 0;
        if (KeepOsm.Contains(t) && !(WeakCommercial.Contains(t) && homeOnly)) return new Kind(t);
        Kind Flat() => new("apartments", floors >= 9 ? "tower" : floors >= 5 ? "gallery" : "portico");
        var isFlat = woon && (vo >= 6 || (vo >= 3 && floors >= 3));
        if (t == "apartments") return woon && !isFlat && vo > 0 ? new Kind("house", null, true) : Flat();
        if (SingleOsm.Contains(t) && !isFlat && woon && (ug & (Winkel | Kantoor)) != 0 && (ug & ~(Woon | Winkel | Kantoor | Overig)) == 0) return new Kind("retail");
        if (SingleOsm.Contains(t) && !isFlat) return new Kind(t == "residential" ? "house" : t, null, t is "house" or "residential");
        if (vo == 0 && ug == 0) return a < 150 ? new Kind("garage") : urban < 0.5 ? new Kind("farm_auxiliary") : null;
        if (ug == Overig) return a < 60 ? new Kind("garage") : null;
        if ((ug & Onderwijs) != 0) return new Kind("school");
        if ((ug & Zorg) != 0) return new Kind("hospital");
        if ((ug & Cel) != 0) return new Kind("public");
        if ((ug & Sport) != 0 && !woon) return new Kind("sports_centre");
        if ((ug & Logies) != 0 && !woon) return new Kind("hotel");
        if ((ug & Bijeenkomst) != 0 && !woon) return new Kind(a > 250 ? "civic" : "public");
        if ((ug & Industrie) != 0 && !woon && (ug & Winkel) == 0) return new Kind(a < 45 ? "garage" : "industrial");
        if ((ug & Kantoor) != 0 && !woon && (ug & Winkel) == 0) return new Kind("office");
        if ((ug & Winkel) != 0 && !woon) return new Kind("retail");
        if (woon && (shopOnly || (ug & (Kantoor | Industrie | Bijeenkomst | Logies)) != 0)) return vo > 8 && floors >= 3 ? Flat() : new Kind("retail");
        if (woon) return isFlat ? Flat() : new Kind("house", null, true);
        return null;
    }

    private const double ShareTol = 0.45, ShareMin = 1.8;

    private sealed class Info
    {
        public required Row Row;
        public double X0 = double.PositiveInfinity, Y0 = double.PositiveInfinity, X1 = double.NegativeInfinity, Y1 = double.NegativeInfinity;
        public readonly List<(double[] A, double[] B, double L)> Edges = [];
        public readonly List<int> Neighbours = [];
    }

    private static double Overlap((double[] A, double[] B, double L) ea, (double[] A, double[] B, double L) eb)
    {
        var (a, b, len) = ea;
        double ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
        double D(double[] p) => Math.Abs((p[0] - a[0]) * -uy + (p[1] - a[1]) * ux);
        if (D(eb.A) > ShareTol || D(eb.B) > ShareTol) return 0;
        double t0 = (eb.A[0] - a[0]) * ux + (eb.A[1] - a[1]) * uy, t1 = (eb.B[0] - a[0]) * ux + (eb.B[1] - a[1]) * uy;
        return Math.Max(0, Math.Min(len, Math.Max(t0, t1)) - Math.Max(0, Math.Min(t0, t1)));
    }

    /// <summary>A row with `single` becomes terrace, semidetached_house or detached.</summary>
    public static int RefineByNeighbours(IReadOnlyList<Row> rows)
    {
        const double cell = 40;
        var info = rows.Select(r =>
        {
            var p = (double[][])r["pts"]!;
            var o = new Info { Row = r };
            foreach (var q in p)
            {
                o.X0 = Math.Min(o.X0, q[0]);
                o.Y0 = Math.Min(o.Y0, q[1]);
                o.X1 = Math.Max(o.X1, q[0]);
                o.Y1 = Math.Max(o.Y1, q[1]);
            }
            for (var i = 0; i < p.Length; i++)
            {
                double[] a = p[i], b = p[(i + 1) % p.Length];
                var len = JsMath.Hypot(b[0] - a[0], b[1] - a[1]);
                if (len > 0.5) o.Edges.Add((a, b, len));
            }
            return o;
        }).ToList();
        IEnumerable<(long, long)> Cells(Info o)
        {
            for (var x = (long)Math.Floor((o.X0 - 1) / cell); x <= (long)Math.Floor((o.X1 + 1) / cell); x++)
                for (var y = (long)Math.Floor((o.Y0 - 1) / cell); y <= (long)Math.Floor((o.Y1 + 1) / cell); y++)
                    yield return (x, y);
        }
        var grid = new Dictionary<(long, long), List<int>>();
        for (var i = 0; i < info.Count; i++)
            foreach (var k in Cells(info[i]))
            {
                if (!grid.TryGetValue(k, out var list)) grid[k] = list = [];
                list.Add(i);
            }
        for (var i = 0; i < info.Count; i++)
        {
            var o = info[i];
            if (!Js.Truthy(o.Row.Get("single"))) continue;
            var seen = new HashSet<int>();
            var candidates = new List<int>();
            foreach (var k in Cells(o))
                foreach (var j in grid.GetValueOrDefault(k) ?? [])
                    if (j != i && seen.Add(j)) candidates.Add(j);
            foreach (var j in candidates)
            {
                var q = info[j];
                if (q.X0 > o.X1 + 1 || q.X1 < o.X0 - 1 || q.Y0 > o.Y1 + 1 || q.Y1 < o.Y0 - 1) continue;
                double total = 0;
                foreach (var ea in o.Edges)
                    foreach (var eb in q.Edges) total += Overlap(ea, eb);
                if (total >= ShareMin) o.Neighbours.Add(j);
            }
        }
        bool Home(int j) => Js.Truthy(info[j].Row.Get("single")) || info[j].Row.Str("type") is "house" or "terrace" or "detached" or "semidetached_house";
        var n = 0;
        foreach (var o in info)
        {
            if (!Js.Truthy(o.Row.Get("single"))) continue;
            var homes = o.Neighbours.Where(Home).ToList();
            o.Row["type"] = homes.Count == 0 ? "detached"
                : homes.Count == 1 ? info[homes[0]].Neighbours.Count(Home) <= 1 ? "semidetached_house" : "terrace"
                : "terrace";
            n++;
        }
        foreach (var o in info) o.Row.Remove("single");
        return n;
    }
}
