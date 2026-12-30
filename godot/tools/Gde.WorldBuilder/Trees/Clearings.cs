namespace Gde.WorldBuilder;

/// <summary>
/// Places new trees keep clear of (scripts/world/greenery.mjs gameplayClearings): the minigame courses, the flight
/// strips and the points of the city map. The coordinates are copied from the game modules named at each block;
/// `verify-trees` compares the outcome with those modules.
/// </summary>
internal sealed class Clearings
{
    public readonly List<double[]> Lines = [];   // ax, ay, bx, by, r
    public readonly List<double[]> Circles = []; // x, y, r

    public bool Contains(double x, double y)
    {
        foreach (var c in Circles)
            if (Math.Abs(c[0] - x) < c[2] && Math.Abs(c[1] - y) < c[2] && JsMath.Hypot(c[0] - x, c[1] - y) < c[2]) return true;
        foreach (var l in Lines)
            if (Geometry.SegDist(x, y, l[0], l[1], l[2], l[3]) < l[4]) return true;
        return false;
    }

    // discgolfrules.js DISC_HOLES: tee and basket as lat, lon
    private static readonly double[][] DiscHoles =
    [
        [53.204662, 6.548154, 53.204707, 6.547043], [53.204950, 6.545774, 53.204392, 6.545232], [53.204386, 6.544264, 53.204800, 6.545204],
        [53.205246, 6.544954, 53.204867, 6.543811], [53.205438, 6.543346, 53.204719, 6.542845], [53.205871, 6.544208, 53.205238, 6.543604],
        [53.205542, 6.544462, 53.206245, 6.545149], [53.205998, 6.545353, 53.205505, 6.545235], [53.206325, 6.542732, 53.206637, 6.543770],
    ];

    // puttinglogic.js PP_HOLES: tee and green
    private static readonly double[][] PuttingHoles =
    [
        [53.202608, 6.550551, 53.203227, 6.550300], [53.203331, 6.549950, 53.202819, 6.549104], [53.202605, 6.548339, 53.202197, 6.548294],
        [53.201788, 6.548401, 53.202179, 6.547448], [53.201976, 6.547133, 53.202026, 6.545940], [53.202308, 6.546775, 53.202607, 6.547898],
    ];

    /// <param name="vliegplekken">The landing fields (vliegplekken.json).</param>
    /// <param name="stad">The city data (stad.json), of which only the points of its meta are used.</param>
    public static Clearings Load(string vliegplekken, string stad)
    {
        var result = new Clearings();
        foreach (var h in DiscHoles.Concat(PuttingHoles))
        {
            var a = RdNew.WgsToWorld(h[0], h[1]);
            var b = RdNew.WgsToWorld(h[2], h[3]);
            result.Lines.Add([a.X, a.Y, b.X, b.Y, 25]);
        }
        // skatepark.js, kartbaan.js ORIGIN
        foreach (var (lat, lon, r) in new[] { (53.204169, 6.547889, 70.0), (53.240572, 6.600072, 170.0) })
        {
            var (x, y) = RdNew.WgsToWorld(lat, lon);
            result.Circles.Add([x, y, r]);
        }
        void Strip(double x, double y, double heading, double length, double width)
        {
            double c = FdLibm.Cos(heading), s = FdLibm.Sin(heading);
            double[] At(double along) => [x + c * along - s * 0, y + s * along + c * 0];
            double[] p = At(-20), q = At(length + 20);
            result.Lines.Add([p[0], p[1], q[0], q[1], width / 2 + 6]);
        }
        // missions_nieuw.js AIRSTRIP_SPEC (M15)
        var from = RdNew.WgsToWorld(53.1990, 7.0150);
        var to = RdNew.WgsToWorld(53.1444, 7.0356);
        var head = FdLibm.Atan2(to.Y - from.Y, to.X - from.X);
        const double Runup = 200;
        Strip(from.X - FdLibm.Cos(head) * Runup, from.Y - FdLibm.Sin(head) * Runup, head, 520 + Runup, 34);
        // planeclear.js EELDE_STRIP
        Strip(1764.51 + FdLibm.Cos(1.2) * 70, 9959.94 + FdLibm.Sin(1.2) * 70, 0, 520, 34);
        // vliegplekken.json, each field both ways (arcadeplane.js veldBaan)
        var fields = ((Row)Json.Parse(File.ReadAllBytes(vliegplekken))!).Get("velden") as List<object?> ?? [];
        foreach (var f in fields.Cast<Row>())
        {
            double x = (double)f["x"]!, y = (double)f["y"]!;
            var length = Math.Max(60, f.Dbl("lengte") ?? 420);
            var width = Math.Max(20, f.Dbl("breedte") ?? 80);
            var heading = f.Dbl("heading") ?? 0;
            double sx = x - FdLibm.Cos(heading) * length / 2, sy = y - FdLibm.Sin(heading) * length / 2;
            Strip(sx, sy, heading, length, width);
            Strip(sx, sy, heading, length, width);
        }
        var meta = File.Exists(stad) ? (Json.Parse(File.ReadAllBytes(stad)) as Row).Get("meta") as Row : null;
        foreach (var k in new[] { "pois", "shops", "horeca", "garages", "landmarks" })
        {
            var points = meta.Get(k) switch
            {
                List<object?> list => list,
                Row groups => groups.Values.SelectMany(v => v as IEnumerable<object?> ?? [v]),
                _ => Enumerable.Empty<object?>(),
            };
            foreach (var p in points)
                if (p is Row row && row.Dbl("x") is { } x && double.IsFinite(x))
                    result.Circles.Add([x, row.Dbl("y") ?? double.NaN, 25]);
        }
        return result;
    }
}
