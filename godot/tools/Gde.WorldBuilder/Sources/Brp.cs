using System.Text.RegularExpressions;

namespace Gde.WorldBuilder;

/// <summary>The BRP crop parcels: which mapped lawns are farmed grass (scripts/world/brp_gewas.mjs).</summary>
internal static partial class Brp
{
    private const double Cell = 250, MinHit = 0.3;

    private sealed record Parcel(string? Look, double M2, double[][] Ring, double X0, double Y0, double X1, double Y1);

    [GeneratedRegex("aardappel", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)] private static partial Regex Potato();
    [GeneratedRegex("biet", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)] private static partial Regex Beet();
    [GeneratedRegex("ma[i\u00ef]s", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)] private static partial Regex Maize();
    [GeneratedRegex("koolzaad|raapzaad", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)] private static partial Regex Rape();
    [GeneratedRegex("tarwe|gerst|rogge|haver|triticale|spelt|granen|graan|boekweit", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)] private static partial Regex Grain();
    [GeneratedRegex(@"(?<![A-Za-z0-9_])uien(?![A-Za-z0-9_])|zaaiui|plantui|pootui|sjalot", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)] private static partial Regex Onion();
    [GeneratedRegex("fruit|appel|peren|kersen|pruim|noten|walnoot", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)] private static partial Regex Fruit();
    [GeneratedRegex("gras|raaigras|klaver|luzerne|groene braak", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)] private static partial Regex Grass();

    private static readonly (Func<Regex> Pattern, string Look)[] Rules =
        [(Potato, "aardappelen"), (Beet, "bieten"), (Maize, "mais"), (Rape, "koolzaad"), (Grain, "graan"), (Onion, "uien"), (Fruit, "fruit"), (Grass, "gras")];

    private static string? LookOf(string name, string category)
    {
        foreach (var (pattern, look) in Rules)
            if (pattern().IsMatch(name)) return look;
        return category.Equals("grasland", StringComparison.OrdinalIgnoreCase) ? "gras" : null;
    }

    private static List<object?> List(object? v) => v as List<object?> ?? (v is double[] d ? d.Select(x => (object?)x).ToList() : []);

    private static List<Parcel> Decode(Row file)
    {
        var result = new List<Parcel>();
        var crops = file.Get("gewassen") as Row;
        foreach (var raw in List(file.Get("rows")))
        {
            var r = List(raw);
            var d = List(r[2]).Select(v => (double)v!).ToArray();
            if (d.Length < 6) continue;
            double x = d[0], y = d[1], x0 = x, y0 = y, x1 = x, y1 = y;
            var ring = new List<double[]> { new[] { x, y } };
            for (var i = 2; i + 1 < d.Length; i += 2)
            {
                x += d[i];
                y += d[i + 1];
                ring.Add([x, y]);
                if (x < x0) x0 = x;
                if (x > x1) x1 = x;
                if (y < y0) y0 = y;
                if (y > y1) y1 = y;
            }
            var code = r[0] as string ?? Js.Num((double)r[0]!);
            var g = List(crops.Get(code));
            result.Add(new Parcel(LookOf(g.Count > 0 ? g[0] as string ?? "" : "", g.Count > 1 ? g[1] as string ?? "" : ""),
                r[1] as double? ?? 0, [.. ring], x0, y0, x1, y1));
        }
        return result;
    }

    // parcelambience.js insideInset with an inset of 0: inside the ring (the distance is always at least 0)
    private static bool Inside(double x, double y, double[][] ring) => Geometry.InRing(x, y, ring);

    public static List<double[]> Samples(double[][] ring, int n = 36)
    {
        double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
        foreach (var p in ring)
        {
            if (p[0] < x0) x0 = p[0];
            if (p[0] > x1) x1 = p[0];
            if (p[1] < y0) y0 = p[1];
            if (p[1] > y1) y1 = p[1];
        }
        var step = Math.Max(5, Math.Sqrt((x1 - x0) * (y1 - y0) / n));
        var result = new List<double[]>();
        for (var x = x0 + step / 2; x < x1; x += step)
            for (var y = y0 + step / 2; y < y1; y += step)
                if (Inside(x, y, ring)) result.Add([x, y]);
        return result;
    }

    /// <summary>Is this outline farmed grass? null without the BRP file (the builder then has no such test).</summary>
    public static Func<double[][], bool>? Grassland(string file) =>
        Crops(file) is not { } crop ? null : ring => crop(Samples(ring)) is (_, "gras");

    /// <summary>cropOfParcel: the crop most of the sample points stand on; null when too few stand on a BRP parcel. null without the file.</summary>
    public static Func<List<double[]>, (bool Found, string? Look)?>? Crops(string file)
    {
        if (!File.Exists(file)) return null;
        var parcels = Decode(Json.ReadGzip(file));
        var grid = new Dictionary<(double, double), List<Parcel>>();
        foreach (var p in parcels)
            for (var cx = Math.Floor(p.X0 / Cell); cx <= Math.Floor(p.X1 / Cell); cx++)
                for (var cy = Math.Floor(p.Y0 / Cell); cy <= Math.Floor(p.Y1 / Cell); cy++)
                {
                    if (!grid.TryGetValue((cx + 0.0, cy + 0.0), out var list)) grid[(cx + 0.0, cy + 0.0)] = list = [];
                    list.Add(p);
                }
        Parcel? At(double x, double y)
        {
            Parcel? best = null;
            if (!grid.TryGetValue((Math.Floor(x / Cell) + 0.0, Math.Floor(y / Cell) + 0.0), out var list)) return null;
            foreach (var p in list)
            {
                if (x < p.X0 || x > p.X1 || y < p.Y0 || y > p.Y1) continue;
                if (Inside(x, y, p.Ring) && (best is null || p.M2 < best.M2)) best = p;
            }
            return best;
        }
        return samples =>
        {
            if (samples.Count == 0) return null;
            var votes = new OrderedDictionary<string, int>(StringComparer.Ordinal);
            var hit = 0;
            foreach (var s in samples)
            {
                if (At(s[0], s[1]) is not { } parcel) continue;
                hit++;
                var key = parcel.Look ?? "";
                votes[key] = votes.GetValueOrDefault(key) + 1;
            }
            if ((double)hit / samples.Count < MinHit) return null;
            string? best = null;
            var most = 0;
            foreach (var (key, count) in votes.OrderBy(v => v.Key, StringComparer.Ordinal))
                if (count > most) { most = count; best = key; }
            return (true, best == "" ? null : best);
        };
    }
}
