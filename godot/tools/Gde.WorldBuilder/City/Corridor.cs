namespace Gde.WorldBuilder.City;

/// <summary>
/// The F1 test strip Stad - Delfzijl - Eemshaven (scripts/world/corridor.mjs): its lines and towns, its tiles and which
/// local source has data for a tile. The province build uses Lines and PackOf.
/// </summary>
internal static class Corridor
{
    /// <summary>A line through its places; R is the half width of the strip in metres.</summary>
    public sealed record Route(string Id, string Kind, string Name, double R, string[] Via);

    public static readonly Route[] Lines =
    [
        new("spoor-delfzijl", "rail", "Groningen - Delfzijl", 2500, ["Groningen", "Bedum", "Stedum", "Loppersum", "Appingedam", "Delfzijl"]),
        new("spoor-eemshaven", "rail", "Groningen - Roodeschool - Eemshaven", 1800,
            ["Groningen", "Sauwerd", "Winsum", "Baflo", "Warffum", "Usquert", "Uithuizen", "Uithuizermeeden", "Roodeschool", "Oudeschip", "Eemshaven"]),
        new("n360", "road", "N360 Groningen - Ten Boer - Appingedam - Delfzijl", 2000, ["Groningen", "Ten Boer", "Garrelsweer", "Wirdum", "Appingedam", "Delfzijl"]),
        new("a7", "road", "A7 Groningen - Hoogezand - Zuidbroek", 1500, ["Groningen", "Hoogezand", "Sappemeer", "Zuidbroek"]),
        new("n33", "road", "N33 Zuidbroek - Appingedam - Eemshaven", 1500,
            ["Zuidbroek", "Siddeburen", "Tjuchem", "Appingedam", "Oosterwijtwerd", "Holwierde", "Bierum", "Spijk", "Eemshaven"]),
        new("n362", "road", "Delfzijl - Farmsum - Termunterzijl (Eemskust)", 1500, ["Delfzijl", "Farmsum", "Weiwerd", "Borgsweer", "Termunterzijl"]),
    ];

    public static readonly (string Name, double R)[] Towns =
        [("Appingedam", 3000), ("Delfzijl", 3500), ("Winsum", 2000), ("Uithuizen", 2000), ("Eemshaven", 3500)];

    /// <summary>One cache file per 8 x 8 km pack: c&lt;pi&gt;_&lt;pj&gt;.json.gz.</summary>
    public static string PackOf(int i, int j) => $"{(int)Math.Floor(i / 8.0)}_{(int)Math.Floor(j / 8.0)}";

    private static Row ReadGzip(string file) => (Row)Json.ReadGzip(file)!;

    /// <summary>name -> x, y from the cached place nodes of data/facilities_raw.json.gz.</summary>
    public static Dictionary<string, (double X, double Y)> LoadPlaces(string root)
    {
        var result = new Dictionary<string, (double, double)>(StringComparer.Ordinal);
        var harbour = new List<(double Lat, double Lon)>();
        foreach (var e in ((List<object?>)ReadGzip(Path.Combine(root, "data", "facilities_raw.json.gz"))["elements"]!).Cast<Row>())
        {
            var tags = e.Get("tags") as Row;
            var name = tags.Str("name");
            if (e.Str("type") == "node" && tags is not null && Js.Truthy(tags.Get("place")) && !string.IsNullOrEmpty(name)
                && e.Dbl("lon") < 7.15 && e.Dbl("lat") < 53.6 && !result.ContainsKey(name))
                result[name] = RdNew.WgsToWorld(e.Dbl("lat")!.Value, e.Dbl("lon")!.Value);
            if (tags.Str("addr:city") != "Eemshaven") continue;
            var bounds = e.Get("bounds") as Row;
            var lat = e.Dbl("lat") ?? (bounds is null ? null : (bounds.Dbl("minlat") + bounds.Dbl("maxlat")) / 2);
            var lon = e.Dbl("lon") ?? (bounds is null ? null : (bounds.Dbl("minlon") + bounds.Dbl("maxlon")) / 2);
            if (lat is { } la && la != 0) harbour.Add((la, lon ?? double.NaN));
        }
        if (harbour.Count > 0 && !result.ContainsKey("Eemshaven"))
        {
            double la = 0, lo = 0;
            foreach (var p in harbour) { la += p.Lat; lo += p.Lon; }
            result["Eemshaven"] = RdNew.WgsToWorld(la / harbour.Count, lo / harbour.Count);
        }
        return result;
    }

    /// <summary>The keys of the tiles whose square comes within a line's strip or a town's disc, sorted.</summary>
    public static List<string> Tiles(IReadOnlyDictionary<string, (double X, double Y)> places)
    {
        var keys = new HashSet<string>(StringComparer.Ordinal);
        var half = TileGrid.TileM * Math.Sqrt(0.5);
        void Scan(double x0, double y0, double x1, double y1, Func<double, double, bool> test)
        {
            var (i0, j0) = TileGrid.IndexOf(x0, y0);
            var (i1, j1) = TileGrid.IndexOf(x1, y1);
            for (var i = i0; i <= i1; i++)
                for (var j = j0; j <= j1; j++)
                {
                    var (ox, oy) = TileGrid.Origin(i, j);
                    if (test(ox + TileGrid.TileM / 2, oy + TileGrid.TileM / 2)) keys.Add(TileGrid.Key(i, j));
                }
        }
        foreach (var line in Lines)
        {
            var p = line.Via.Where(places.ContainsKey).Select(n => places[n]).ToList();
            for (var k = 0; k < p.Count - 1; k++)
            {
                (double X, double Y) a = p[k], b = p[k + 1];
                Scan(Math.Min(a.X, b.X) - line.R - TileGrid.TileM, Math.Min(a.Y, b.Y) - line.R - TileGrid.TileM,
                    Math.Max(a.X, b.X) + line.R + TileGrid.TileM, Math.Max(a.Y, b.Y) + line.R + TileGrid.TileM, (cx, cy) =>
                    {
                        double dx = b.X - a.X, dy = b.Y - a.Y, l2 = dx * dx + dy * dy;
                        var t = l2 != 0 ? Math.Max(0, Math.Min(1, ((cx - a.X) * dx + (cy - a.Y) * dy) / l2)) : 0;
                        return JsMath.Hypot(cx - a.X - dx * t, cy - a.Y - dy * t) <= line.R + half * 0.5;
                    });
            }
        }
        foreach (var (name, r) in Towns)
        {
            if (!places.TryGetValue(name, out var p)) continue;
            Scan(p.X - r - TileGrid.TileM, p.Y - r - TileGrid.TileM, p.X + r + TileGrid.TileM, p.Y + r + TileGrid.TileM,
                (cx, cy) => JsMath.Hypot(cx - p.X, cy - p.Y) <= r + half * 0.5);
        }
        return keys.Order(StringComparer.Ordinal).ToList();
    }

    /// <summary>"city", "corridor", "ommeland", "ommeland-part" or null per tile.</summary>
    public static Func<int, int, IReadOnlySet<string>, string?> Sources(string root)
    {
        var box = ((List<object?>)ReadGzip(Path.Combine(root, "data", "ommeland_raw.json.gz"))["bbox"]!).Select(v => (double)v!).ToArray(); // s, w, n, e
        var dir = Path.Combine(root, "data", "world", "corridor");
        var packs = new HashSet<string>(StringComparer.Ordinal);
        if (Directory.Exists(dir))
            foreach (var file in Directory.GetFiles(dir, "*.json.gz"))
                if (System.Text.RegularExpressions.Regex.Match(Path.GetFileName(file), @"^c(-?\d+)_(-?\d+)") is { Success: true } m)
                    packs.Add($"{m.Groups[1].Value}_{m.Groups[2].Value}");
        bool In((double Lat, double Lon) p) => p.Lat >= box[0] && p.Lat <= box[2] && p.Lon >= box[1] && p.Lon <= box[3];
        return (i, j, cityKeys) =>
        {
            if (cityKeys.Contains(TileGrid.Key(i, j))) return "city";
            if (packs.Contains(PackOf(i, j))) return "corridor";
            var (ox, oy) = TileGrid.Origin(i, j);
            const double t = TileGrid.TileM;
            var corners = new[] { (ox, oy), (ox + t, oy), (ox, oy + t), (ox + t, oy + t) }.Select(c => RdNew.WorldToWgs(c.Item1, c.Item2)).ToList();
            if (corners.All(In)) return "ommeland";
            return corners.Any(In) ? "ommeland-part" : null;
        };
    }

    /// <summary>Against reference/corridor.mjs: the tiles and their source.</summary>
    public static int Verify(string reference, string root)
    {
        var sources = Sources(root);
        var mine = new List<string>();
        foreach (var key in Tiles(LoadPlaces(root)))
        {
            var parts = key.Split('_');
            int i = int.Parse(parts[0]) - TileGrid.RdTileX0, j = TileGrid.RdTileY0 - int.Parse(parts[1]);
            mine.Add($"{key} {PackOf(i, j)} {sources(i, j, new HashSet<string>()) ?? "none"}");
        }
        var theirs = File.ReadAllLines(reference).Where(l => l.Length > 0).ToList();
        var same = mine.SequenceEqual(theirs);
        Console.WriteLine($"corridor: {theirs.Count} tiles, {(same ? "identical" : $"differ ({mine.Count} in C#)")}");
        return same && mine.Count > 0 ? 0 : 1;
    }
}
