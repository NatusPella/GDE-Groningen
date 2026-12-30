namespace Gde.Baker;

/// <summary>The dressing of the fortress town Bourtange (game/js/monumentdecor.js): fixed spots from data and formulas.</summary>
internal static class MonumentDecor
{
    internal sealed record Item(string Kind, double X, double Y, double A);

    private const double CentreX = 42470, CentreY = 22800, PlazaX = 42470, PlazaY = 22806, Ring = 18.5;
    private const double LampSpacing = 22, LampSide = 2.6;

    private static readonly (double X, double Y)[] Bastions = [(42574, 22729), (42580, 22889), (42375, 22792)];
    private static readonly (double X, double Y)[] Gates = [(42492, 22881), (42499, 22725)];
    private static readonly (double X, double Y) MillBastion = (42442, 22704);

    private static readonly (double Ax, double Ay, double Bx, double By)[] Streets =
    [
        (42401, 22806, 42465, 22806), (42413, 22850, 42468, 22810), (42440, 22898, 42470, 22814), (42494, 22878, 42475, 22813),
        (42480, 22807, 42545, 22809), (42479, 22812, 42546, 22863), (42476, 22801, 42497, 22736), (42471, 22799, 42451, 22735),
    ];

    private static double Tenth(double v) => JsMath.Round(v * 10) / 10;

    public static List<Item> Items()
    {
        var items = new List<Item>();
        void Add(string kind, double x, double y, double a = 0) => items.Add(new(kind, Tenth(x), Tenth(y), Tenth(a)));

        foreach (var (bx, by) in Bastions)
        {
            var o = Math.Atan2(by - CentreY, bx - CentreX);
            double tx = -Math.Sin(o), ty = Math.Cos(o);
            foreach (var k in (int[])[-1, 0, 1]) Add("kanon", bx + Math.Cos(o) * 6 + tx * 4.5 * k, by + Math.Sin(o) * 6 + ty * 4.5 * k, o);
            Add("kogels", bx + Math.Cos(o) * 4 + tx * 9, by + Math.Sin(o) * 4 + ty * 9);
            Add("ton", bx + Math.Cos(o) * 3.5 - tx * 9, by + Math.Sin(o) * 3.5 - ty * 9);
            Add("ton", bx + Math.Cos(o) * 4.4 - tx * 10, by + Math.Sin(o) * 4.4 - ty * 10, 0.5);
        }
        {
            var (mx, my) = MillBastion;
            var o = Math.Atan2(my - CentreY, mx - CentreX);
            Add("kanon", mx + Math.Cos(o) * 9 + 3, my + Math.Sin(o) * 9, o);
            Add("kanon", mx + Math.Cos(o) * 9 - 6, my + Math.Sin(o) * 9, o);
            Add("kogels", mx + Math.Cos(o) * 8, my + Math.Sin(o) * 8 + 4);
        }
        foreach (var (px, py) in Gates)
        {
            var o = Math.Atan2(py - CentreY, px - CentreX);
            double tx = -Math.Sin(o), ty = Math.Cos(o);
            foreach (var k in (int[])[-1, 1]) Add("vaandel", px + tx * 3.6 * k - Math.Cos(o) * 3, py + ty * 3.6 * k - Math.Sin(o) * 3);
        }
        for (var i = 0; i < 14; i++)
        {
            var a = i / 14.0 * Math.PI * 2 + 0.2;
            Add("linde", PlazaX + Math.Cos(a) * Ring, PlazaY + Math.Sin(a) * Ring, a);
        }
        for (var i = 0; i < 4; i++)
        {
            var a = i / 4.0 * Math.PI * 2 + 0.78;
            Add("bank", PlazaX + Math.Cos(a) * 10.5, PlazaY + Math.Sin(a) * 10.5, a + Math.PI / 2);
        }
        Add("ton", PlazaX + 9, PlazaY - 9);
        Add("ton", PlazaX - 9, PlazaY + 9.5, 0.6);
        // lanterns along the streets, left and right in turn
        foreach (var (ax, ay, bx, by) in Streets)
        {
            double dx = bx - ax, dy = by - ay, length = JsMath.Hypot(dx, dy), ux = dx / length, uy = dy / length;
            var side = 1;
            for (double d = 8; d <= length - 6; d += LampSpacing, side = -side)
                Add("lantaarn", ax + ux * d - uy * LampSide * side, ay + uy * d + ux * LampSide * side);
        }
        return items;
    }

    private static double Gap(string kind) => kind switch
    {
        "linde" => 4.5, "kanon" => 2.2, "lantaarn" => 6, "bank" => 2.5, "ton" => 1.1, "kogels" => 1.3, "vaandel" => 2.5, _ => 1.5,
    };

    /// <summary>Every piece on the nearest free spot: dry, not in a building and not on a road; what fits nowhere goes.</summary>
    public static List<Item> Fit(DetailMap map, List<Item> items, double reach = 8, double step = 1.5)
    {
        bool Free(string kind, double x, double y) => !map.InWater(x, y) && !map.InBuilding(x, y, kind == "lantaarn" ? 0.6 : 0.8)
            && !OnRoad(map, x, y, kind == "lantaarn" ? 0.3 : 0.6, kind != "lantaarn");
        var result = new List<Item>();
        bool Taken(string kind, double x, double y) =>
            result.Any(o => JsMath.Hypot(o.X - x, o.Y - y) < Math.Max(Gap(kind), Gap(o.Kind)) * (o.Kind == kind ? 1 : 0.5));
        foreach (var it in items)
        {
            (double X, double Y)? spot = null;
            for (double r = 0; r <= reach && spot is null; r += step)
            {
                var n = r == 0 ? 1 : (int)Math.Ceiling(r * 2 * Math.PI / step);
                for (var k = 0; k < n; k++)
                {
                    var a = (double)k / n * Math.PI * 2 + (it.X + it.Y) * 0.37;
                    double x = it.X + Math.Cos(a) * r, y = it.Y + Math.Sin(a) * r;
                    if (!Free(it.Kind, x, y) || Taken(it.Kind, x, y)) continue;
                    spot = (Tenth(x), Tenth(y));
                    break;
                }
            }
            if (spot is { } s) result.Add(it with { X = s.X, Y = s.Y });
        }
        return result;
    }

    // propfilter.js onGroundRoad, with or without the foot paths
    private static bool OnRoad(DetailMap map, double x, double y, double margin, bool foot)
    {
        foreach (var r in map.RoadsNear(x, y, 12))
        {
            var p = r.Points;
            if (p.Length < 2 || r.Raised || r.Tunnel || (r.Kind == "foot" && !foot)) continue;
            var room = (r.Width != 0 ? r.Width : 4) / 2 + margin;
            for (var i = 0; i + 1 < p.Length; i++)
            {
                if (DetailMap.SegmentDistance2(x, y, p[i], p[i + 1]) > room * room) continue;
                double abx = p[i + 1].X - p[i].X, aby = p[i + 1].Y - p[i].Y, len2 = abx * abx + aby * aby;
                var t = len2 > 1e-9 ? Math.Clamp(((x - p[i].X) * abx + (y - p[i].Y) * aby) / len2, 0, 1) : 0;
                var z = r.Z is null || r.Z.Length < i + 2 ? 0 : r.Z[i] + (r.Z[i + 1] - r.Z[i]) * t;
                if (z <= 0.5) return true;
            }
        }
        return false;
    }
}
