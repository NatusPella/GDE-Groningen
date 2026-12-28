using System.Globalization;
using System.IO.Compression;

namespace Gde.WorldBuilder;

/// <summary>The comparison harness: the C# port against a built world and against the output of the JavaScript modules.</summary>
internal static class Verify
{
    /// <summary>Every tile of a built world is read and written again; the bytes and the hash must be the same.</summary>
    public static int Tiles(string world)
    {
        var bad = 0;
        var count = 0;
        long size = 0;
        foreach (var name in new[] { "index.json", "index-provincie.json" })
        {
            var file = Path.Combine(world, name);
            if (!File.Exists(file)) continue;
            var index = (Row)Json.Parse(File.ReadAllBytes(file))!;
            var packs = (Row)index["packs"]!;
            var entries = ((Row)index["tiles"]!).Select(t => (t.Key, Tile: (Row)t.Value!)).ToList();
            if (index.Get("global") is Row global && global.ContainsKey("pack")) entries.Add(("global", global));
            var open = new Dictionary<string, byte[]>();
            foreach (var (key, t) in entries)
            {
                if (!t.ContainsKey("pack") || Js.Truthy(t.Get("in"))) continue;
                var pack = (string)t["pack"]!;
                if (!open.TryGetValue(pack, out var bytes))
                {
                    open.Clear();
                    open[pack] = bytes = File.ReadAllBytes(Path.Combine(world, (string)((Row)packs[pack]!)["file"]!));
                }
                using var inflate = new DeflateStream(new MemoryStream(bytes, (int)(double)t["off"]!, (int)(double)t["len"]!), CompressionMode.Decompress);
                var raw = new MemoryStream();
                inflate.CopyTo(raw);
                var source = raw.ToArray();
                var written = Gdt.Encode(Gdt.Decode(source));
                count++;
                size += source.Length;
                if (written.AsSpan().SequenceEqual(source) && JsMath.Hash64(written) == (string)t["hash"]!) continue;
                if (bad++ < 5)
                {
                    var at = 0;
                    while (at < Math.Min(written.Length, source.Length) && written[at] == source[at]) at++;
                    Console.WriteLine($"  {name} {key}: {source.Length} -> {written.Length} bytes, first difference at {at}");
                }
            }
        }
        Console.WriteLine($"tiles: {count} read and written again ({size / 1e6:F1} MB), {bad} differ");
        return bad == 0 && count > 0 ? 0 : 1;
    }

    /// <summary>Sine, cosine, atan2, hypot, the projection and number printing against Node, bit for bit.</summary>
    public static int Math_(string reference)
    {
        var names = new[] { "sin", "cos", "atan2", "hypot", "x", "y", "lat", "lon", "json" };
        var bad = new int[names.Length];
        var n = 0;
        static double D(string hex) => BitConverter.Int64BitsToDouble(long.Parse(hex, NumberStyles.HexNumber, CultureInfo.InvariantCulture));
        static bool Same(double a, double b) => BitConverter.DoubleToInt64Bits(a) == BitConverter.DoubleToInt64Bits(b);
        foreach (var line in File.ReadLines(reference))
        {
            var p = line.Split(' ', 13);
            var v = p[..12].Select(D).ToArray();
            double a = v[0], b = v[1];
            var (x, y) = RdNew.WgsToWorld(v[6], v[7]);
            var (la, lo) = RdNew.WorldToWgs(x, y);
            double[] got = [FdLibm.Sin(a), FdLibm.Cos(a), FdLibm.Atan2(a, b), JsMath.Hypot(a, b), x, y, la, lo];
            double[] want = [v[2], v[3], v[4], v[5], v[8], v[9], v[10], v[11]];
            for (var i = 0; i < got.Length; i++)
                if (!Same(got[i], want[i])) bad[i]++;
            if (Js.Stringify(new[] { a, b * 1e-9, a * 1e18, b / 3 }) != p[12]) bad[8]++;
            n++;
        }
        Console.WriteLine($"math: {n} inputs; differ: " + string.Join(", ", names.Select((s, i) => $"{s} {bad[i]}")));
        return bad.All(b => b == 0) && n > 0 ? 0 : 1;
    }

    /// <summary>fromOsm and the passes after it over one pack of the province caches.</summary>
    public static int Features(string province, string pack, string reference, bool plain, (string World, string Brp)? sources = null)
    {
        var lines = BuildFeatures(province, pack, plain, sources);
        var want = File.ReadAllLines(reference);
        var bad = 0;
        for (var i = 0; i < Math.Max(lines.Count, want.Length); i++)
        {
            var a = i < lines.Count ? lines[i] : "<missing>";
            var b = i < want.Length ? want[i] : "<missing>";
            if (a == b) continue;
            if (bad++ < 3)
            {
                var at = 0;
                while (at < Math.Min(a.Length, b.Length) && a[at] == b[at]) at++;
                string Cut(string s) => s.Substring(Math.Max(0, at - 80), Math.Min(200, s.Length - Math.Max(0, at - 80)));
                Console.WriteLine($"  line {i + 1}\n    c#: {Cut(a)}\n    js: {Cut(b)}");
            }
        }
        Console.WriteLine($"features {Path.GetFileName(pack)}{(plain ? " (plain)" : "")}{(sources is not null ? " (real sources)" : "")}: {want.Length - 1} rows, {bad} differ; {lines[0]}");
        return bad == 0 ? 0 : 1;
    }

    /// <summary>The AHN rasters, their relief and the mask of one pack, as a hash per raster.</summary>
    public static int Terrain(string ahn, string pack, string reference)
    {
        var nap = TerrainRasters.Load(ahn);
        var relief = Relief.Of(nap);
        var ctx = new OsmContext { Signs = true };
        var features = ((List<object?>)Json.ReadGzip(pack)["elements"]!).Cast<Row>().SelectMany(el => OsmAdapter.FromOsm(el, ctx)).ToList();
        List<Row> Rows(string kind) => features.Where(f => f.Kind == kind).Select(f => f.Row!).ToList();
        List<Row> roads = Rows("roads"), rails = Rows("rails"), water = Rows("water");
        for (var n = 0; n < roads.Count; n += 10)
            roads[n]["z"] = ((double[][])roads[n]["pts"]!).Select((_, i) => i % 3 == 0 ? 0 : 1.5).ToArray();
        var perrons = rails.Where((_, n) => n % 50 == 0)
            .Select(r => new Row { ["p"] = ((double[][])r["pts"]!).Select(p => new[] { p[0] + 6, p[1], 3 }).ToArray() }).ToList();
        var crossings = roads.Where((_, n) => n % 40 == 0)
            .Select(r => new Row { ["x"] = ((double[][])r["pts"]!)[0][0], ["y"] = ((double[][])r["pts"]!)[0][1] }).ToList();
        var own = new OrderedDictionary<string, Raster>(StringComparer.Ordinal);
        for (var i = 0; i < 8; i++)
            for (var j = 0; j < 8; j++)
                if (relief.TryGetValue(TileGrid.Key(i, j), out var r)) own[TileGrid.Key(i, j)] = r;
        var masked = ReliefMask.Apply(own, ReliefMask.Segments(roads, rails, water, perrons, crossings), relief.Keys.ToHashSet());
        var lines = new List<string>();
        foreach (var (name, set) in new[] { ("nap", nap), ("relief", relief), ("mask", masked) })
            lines.AddRange(set.Select(p => $"{name} {p.Key} {JsMath.Hash64(p.Value.Data)}"));
        var want = File.ReadAllLines(reference);
        var bad = Math.Abs(want.Length - lines.Count) + want.Zip(lines).Count(p => p.First != p.Second);
        var changed = masked.Count(p => !p.Value.Data.AsSpan().SequenceEqual(relief[p.Key].Data));
        Console.WriteLine($"terrain: {nap.Count} rasters, {relief.Count} relief, {masked.Count} masked ({changed} lowered by the mask), {bad} differ");
        return bad == 0 && nap.Count > 0 ? 0 : 1;
    }

    private static List<string> BuildFeatures(string province, string pack, bool plain, (string World, string Brp)? sources)
    {
        var urban = Json.ReadGzip(province).Get("urban") as Row;
        var cell = urban.Dbl("cell") is { } c && c != 0 ? c : 120;
        var grid = new Dictionary<double, double>();
        foreach (List<object?> q in (urban.Get("cells") as List<object?> ?? []).Cast<List<object?>>())
            grid[(double)q[0]! * 100003 + (double)q[1]!] = (double)q[2]!;
        double UrbanAt(double x, double y)
        {
            double sum = 0, cx = Math.Floor(x / cell), cy = Math.Floor(y / cell);
            for (var i = -1; i <= 1; i++)
                for (var j = -1; j <= 1; j++) sum += grid.GetValueOrDefault((cx + i) * 100003 + cy + j);
            return Math.Min(1, sum / 45);
        }
        var ctx = new OsmContext { UrbanAt = UrbanAt, Village = (x, y) => UrbanAt(x, y) >= 0.5, Signs = true };
        if (sources is { } s)
        {
            string At(string f) => Path.Combine(s.World, f);
            ctx.Bag3d = Bag.Matcher(Bag.Load(At("3dbag_province.json.gz"), At("bag_pand.json.gz"), At("3dbag_dak.json.gz")));
            ctx.Monument = Bag.Monuments(At("rijksmonumenten.json.gz"));
            ctx.Dakkleur = Bag.RoofColours(At("dakkleur.json.gz"));
            ctx.Grassland = Brp.Grassland(s.Brp);
        }
        else if (!plain)
        {
            static double Key(double[][] p) => Math.Floor(Math.Abs(p[0][0] * 7 + p[0][1] * 13));
            ctx.Bag3d = (p, _) =>
            {
                var k = (long)Key(p);
                if (k % 5 == 0) return null;
                int[] use = [1, 1, 1, 3, 5, 1024, 8, 16, 2, 64, 0];
                var rec = new Row
                {
                    ["a"] = (double)(k % 3000 + 5), ["year"] = (double)(1800 + k % 220), ["ug"] = (double)use[k % 11],
                    ["vo"] = (double)(k % 11), ["lv"] = (double)(k % 7), ["rd"] = k % 360 / 57.3,
                };
                if (k % 7 != 1)
                {
                    rec["hg"] = 1.0;
                    rec["hmax"] = 3 + k % 300 / 10.0;
                    rec["h50"] = 2 + k % 180 / 10.0;
                    if (k % 4 < 3) rec["roof"] = new[] { "slanted", "horizontal", "multiple horizontal" }[k % 4];
                }
                if (k % 13 == 0) { rec["rs"] = (double)(k % 5); rec["eave"] = k % 100 / 10.0; }
                return rec;
            };
            ctx.Monument = p => (long)Key(p) % 97 == 0 ? Key(p) : 0;
            ctx.Dakkleur = p => (long)Key(p) % 5;
            ctx.Grassland = p => (long)Key(p) % 2 == 0;
        }
        var features = new List<(object? Type, object? Id, Feature F)>();
        foreach (Row el in ((List<object?>)Json.ReadGzip(pack)["elements"]!).Cast<Row>())
            foreach (var f in OsmAdapter.FromOsm(el, ctx)) features.Add((el.Get("type"), el.Get("id"), f));
        List<Row> Rows(string kind) => features.Where(q => q.F.Kind == kind).Select(q => q.F.Row!).ToList();
        BuildingType.RefineByNeighbours(Rows("buildings"));
        var roads = features.Where(q => q.F.Road is not null).Select(q => q.F.Road!).ToList();
        var duals = Roads.ApplyDuals(roads);
        var bitten = JunctionWater.Clear(Rows("roads"), Rows("water"));
        var lines = new List<string> { Js.Stringify(new object?[] { "stats", features.Count, duals, bitten }) };
        foreach (var (type, id, f) in features)
        {
            object? row = f.Tree is { } t ? new object?[] { t.X, t.Y, t.RowSeed, t.Tags } : f.Row;
            lines.Add(Js.Stringify(new[] { type, id, f.Kind, row }));
        }
        return lines;
    }
}
