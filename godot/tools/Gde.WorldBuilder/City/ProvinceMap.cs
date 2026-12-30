using System.Buffers.Binary;
using System.IO.Compression;
using Gde.WorldBuilder.Derive;

namespace Gde.WorldBuilder.City;

/// <summary>
/// The province's base map (scripts/world/province_map.mjs): the features painted into one raster, halved and cut into
/// PNG tiles under provmap/.
/// </summary>
internal static class ProvinceMap
{
    public const int TilePx = 512, Levels = 4;
    public const double FineM = 20;
    private const string Palette = "zeef-3";

    // mapstyle.js MAP_PALETTE as the map uses it: [r, g, b, a 0..255]
    private static readonly double[] Green = [183, 214, 158, 230], Forest = [141, 188, 138, 240], Water = [115, 185, 207, 255],
        WaterEdge = [31, 109, 140, 255], Building = [187, 155, 134, 170], Minor = [114, 99, 78, 200], Normal = [101, 88, 70, 255],
        Major = [244, 162, 97, 255], Cycle = [179, 78, 56, 170], Rail = [29, 27, 23, 255];

    // the assignment into a Uint8ClampedArray
    private static byte Clamp(double v) => (byte)Math.Round(Math.Clamp(v, 0, 255), MidpointRounding.ToEven);

    public sealed class Raster(double x0, double y0, int w, int h, double m)
    {
        public readonly double X0 = x0, Y0 = y0, M = m;
        public readonly int W = w, H = h;
        public readonly byte[] Px = new byte[w * h * 4];
        /// <summary>x0, y0, x1, y1 that limits every fill.</summary>
        public double[]? Clip;

        private void Blend(int i, double[] c)
        {
            var o = i * 4;
            double a = c[3] / 255, ia = 1 - a, da = Px[o + 3] / 255.0, outA = a + da * ia;
            if (outA <= 0) return;
            for (var k = 0; k < 3; k++) Px[o + k] = Clamp((c[k] * a + Px[o + k] * da * ia) / outA);
            Px[o + 3] = Clamp(outA * 255);
        }

        // even-odd scanline fill of rings at pixel centres
        public void Fill(IReadOnlyList<double[][]> rings, double[] c)
        {
            double ymin = double.PositiveInfinity, ymax = double.NegativeInfinity;
            foreach (var ring in rings)
                foreach (var p in ring)
                {
                    if (p[1] < ymin) ymin = p[1];
                    if (p[1] > ymax) ymax = p[1];
                }
            var cl = Clip;
            if (cl is not null) { ymin = Math.Max(ymin, cl[1]); ymax = Math.Min(ymax, cl[3]); }
            double j0 = Math.Max(0, Math.Floor((ymin - Y0) / M - 0.5)), j1 = Math.Min(H - 1, Math.Ceiling((ymax - Y0) / M - 0.5));
            var xs = new List<double>();
            for (var j = j0; j <= j1; j++)
            {
                var y = Y0 + (j + 0.5) * M;
                xs.Clear();
                foreach (var ring in rings)
                    for (int k = 0, n = ring.Length; k < n; k++)
                    {
                        double[] a = ring[k], b = ring[(k + 1) % n];
                        if (a[1] > y != b[1] > y) xs.Add(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
                    }
                if (xs.Count < 2) continue;
                xs.Sort();
                for (var k = 0; k + 1 < xs.Count; k += 2)
                {
                    double xa = xs[k], xb = xs[k + 1];
                    if (cl is not null) { xa = Math.Max(xa, cl[0]); xb = Math.Min(xb, cl[2]); }
                    double i0 = Math.Max(0, Math.Ceiling((xa - X0) / M - 0.5)), i1 = Math.Min(W - 1, Math.Floor((xb - X0) / M - 0.5));
                    for (var i = i0; i <= i1; i++) Blend((int)(j * W + i), c);
                }
            }
        }

        public void Dot(double x, double y, double[] c)
        {
            var cl = Clip;
            if (cl is not null && (x < cl[0] || x >= cl[2] || y < cl[1] || y >= cl[3])) return;
            double i = Math.Floor((x - X0) / M), j = Math.Floor((y - Y0) / M);
            if (i >= 0 && j >= 0 && i < W && j < H) Blend((int)(j * W + i), c);
        }

        // a polyline of width wm (at least one pixel): a quad per segment
        public void Line(IReadOnlyList<double[]> points, double wm, double[] c)
        {
            var hw = Math.Max(wm, M * 0.9) / 2;
            for (var k = 0; k < points.Count - 1; k++)
            {
                double[] a = points[k], b = points[k + 1];
                double dx = b[0] - a[0], dy = b[1] - a[1], l = JsMath.Hypot(dx, dy);
                if (l < 1e-6) continue;
                double ux = dx / l, uy = dy / l, nx = -uy * hw, ny = ux * hw, ex = ux * hw, ey = uy * hw;
                Fill([[[a[0] - ex + nx, a[1] - ey + ny], [b[0] + ex + nx, b[1] + ey + ny], [b[0] + ex - nx, b[1] + ey - ny], [a[0] - ex - nx, a[1] - ey - ny]]], c);
            }
        }
    }

    /// <summary>The features of one pack painted, clipped to its box.</summary>
    public static void Paint(Raster r, IEnumerable<PackFeature> features, double[]? box)
    {
        r.Clip = box;
        var all = features.ToList();
        IEnumerable<Row> Of(string kind) => all.Where(f => f.Kind == kind).Select(f => f.Row);
        // meadow and grass are the land itself
        foreach (var g in Of("green"))
            if (g.Str("kind") is not ("meadow" or "grass")) r.Fill([g.Pts()], g.Str("kind") is "forest" or "wood" ? Forest : Green);
        foreach (var w in Of("water")) r.Fill([w.Pts()], Water);
        // the shore line, only on water wide enough to carry it
        foreach (var w in Of("water"))
        {
            var p = w.Pts();
            if (p.Length < 3) continue;
            var b = Geo2.Bounds(p);
            if (Math.Min(b[2] - b[0], b[3] - b[1]) >= r.M * 4) r.Line([.. p, p[0]], r.M * 0.9, WaterEdge);
        }
        foreach (var building in Of("buildings"))
        {
            var p = building.Pts();
            var b = Geo2.Bounds(p);
            if (b[2] - b[0] < r.M && b[3] - b[1] < r.M) r.Dot((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Building);
            else r.Fill([p], Building);
        }
        static int Order(string? cat) => cat switch { "foot" => 0, "cycle" => 1, "minor" => 2, "normal" => 3, "major" => 4, _ => 0 };
        foreach (var road in Of("roads").Where(q => q.Str("cat") != "foot").OrderBy(q => Order(q.Str("cat"))))
        {
            var cat = road.Str("cat");
            var width = road.N("width") ?? 0;
            var c = cat == "major" ? Major : cat == "normal" ? Normal : cat == "cycle" ? Cycle : Minor;
            r.Line(road.Pts(), cat == "major" ? Math.Max(width, 30) : cat == "normal" ? Math.Max(width, 16) : width, c);
        }
        foreach (var rail in Of("rails")) r.Line(rail.Pts(), 10, Rail);
        r.Clip = null;
    }

    /// <summary>Half the size, averaging 2 x 2 pixels (alpha-weighted).</summary>
    public static Raster Halve(Raster r)
    {
        int w = (r.W + 1) / 2, h = (r.H + 1) / 2;
        var result = new Raster(r.X0, r.Y0, w, h, r.M * 2);
        byte[] s = r.Px, d = result.Px;
        for (var j = 0; j < h; j++)
            for (var i = 0; i < w; i++)
            {
                double red = 0, green = 0, blue = 0, alpha = 0;
                for (var dj = 0; dj < 2; dj++)
                    for (var di = 0; di < 2; di++)
                    {
                        int x = 2 * i + di, y = 2 * j + dj;
                        if (x >= r.W || y >= r.H) continue;
                        var from = (y * r.W + x) * 4;
                        double al = s[from + 3];
                        red += s[from] * al; green += s[from + 1] * al; blue += s[from + 2] * al; alpha += al;
                    }
                if (!(alpha > 0)) continue;
                var o = (j * w + i) * 4;
                d[o] = Clamp(red / alpha); d[o + 1] = Clamp(green / alpha); d[o + 2] = Clamp(blue / alpha); d[o + 3] = Clamp(alpha / 4);
            }
        return result;
    }

    private static uint Crc(ReadOnlySpan<byte> data)
    {
        var c = 0xffffffffu;
        foreach (var value in data)
        {
            c ^= value;
            for (var k = 0; k < 8; k++) c = (c & 1) != 0 ? 0xedb88320u ^ (c >> 1) : c >> 1;
        }
        return c ^ 0xffffffffu;
    }

    private static void Chunk(Stream output, string type, byte[] data)
    {
        var all = new byte[data.Length + 12];
        BinaryPrimitives.WriteInt32BigEndian(all, data.Length);
        System.Text.Encoding.ASCII.GetBytes(type, all.AsSpan(4, 4));
        data.CopyTo(all, 8);
        BinaryPrimitives.WriteUInt32BigEndian(all.AsSpan(data.Length + 8), Crc(all.AsSpan(4, data.Length + 4)));
        output.Write(all);
    }

    /// <summary>RGBA 8-bit, filter "sub" per row. The deflate bytes differ from zlib's; the pixels do not.</summary>
    public static byte[] Png(int w, int h, byte[] px)
    {
        var raw = new byte[(w * 4 + 1) * h];
        for (var j = 0; j < h; j++)
        {
            var o = j * (w * 4 + 1);
            raw[o] = 1;
            for (var i = 0; i < w * 4; i++) raw[o + 1 + i] = (byte)(px[j * w * 4 + i] - (i >= 4 ? px[j * w * 4 + i - 4] : 0));
        }
        var packed = new MemoryStream();
        using (var z = new ZLibStream(packed, CompressionLevel.SmallestSize, true)) z.Write(raw);
        var header = new byte[13];
        BinaryPrimitives.WriteInt32BigEndian(header, w);
        BinaryPrimitives.WriteInt32BigEndian(header.AsSpan(4), h);
        header[8] = 8;
        header[9] = 6;
        var png = new MemoryStream();
        png.Write([137, 80, 78, 71, 13, 10, 26, 10]);
        Chunk(png, "IHDR", header);
        Chunk(png, "IDAT", packed.ToArray());
        Chunk(png, "IEND", []);
        return png.ToArray();
    }

    /// <summary>The pyramid of the finest raster into dir/provmap/; gives the meta the game reads.</summary>
    public static Row WritePyramid(Raster finest, string dir)
    {
        var output = Path.Combine(dir, "provmap");
        if (Directory.Exists(output)) Directory.Delete(output, true);
        Directory.CreateDirectory(output);
        var levels = new List<object?>();
        var current = finest;
        for (var z = Levels - 1; z >= 0; z--)
        {
            var tiles = new List<object?>();
            for (var ty = 0; ty * TilePx < current.H; ty++)
                for (var tx = 0; tx * TilePx < current.W; tx++)
                {
                    int w = Math.Min(TilePx, current.W - tx * TilePx), h = Math.Min(TilePx, current.H - ty * TilePx);
                    var px = new byte[w * h * 4];
                    for (var j = 0; j < h; j++) Array.Copy(current.Px, ((ty * TilePx + j) * current.W + tx * TilePx) * 4, px, j * w * 4, w * 4);
                    var any = false;
                    for (var k = 3; k < px.Length && !any; k += 4) any = px[k] != 0;
                    if (!any) continue;
                    File.WriteAllBytes(Path.Combine(output, $"z{z}-{tx}_{ty}.png"), Png(w, h, px));
                    tiles.Add($"{tx}_{ty}");
                }
            levels.Insert(0, new Row { ["z"] = (double)z, ["m"] = current.M, ["w"] = (double)current.W, ["h"] = (double)current.H, ["tiles"] = tiles });
            if (z > 0) current = Halve(current);
        }
        return new Row { ["x0"] = finest.X0, ["y0"] = finest.Y0, ["tile"] = (double)TilePx, ["dir"] = "provmap/", ["palet"] = Palette, ["levels"] = levels };
    }

    /// <summary>Against reference/province_map.mjs: the city's rows of city.txt painted and cut on both sides.</summary>
    public static int Verify(string cityText, string reference, string output)
    {
        var rows = new Dictionary<string, List<Row>>();
        Row? data = null, ways = null;
        foreach (var line in File.ReadLines(cityText))
        {
            var tab = line.IndexOf('\t');
            var tag = line[..tab];
            if (tag is "data" or "wegen")
            {
                var row = (Row)Json.Parse(System.Text.Encoding.UTF8.GetBytes(line[(tab + 1)..]))!;
                if (tag == "data") data = row; else ways = row;
            }
            if (data is not null && ways is not null) break;
        }
        static IEnumerable<PackFeature> Features(string kind, object? list) => ((List<object?>)list!).Cast<Row>().Select(r =>
        {
            var copy = new Row(r, StringComparer.Ordinal)
            {
                ["pts"] = ((List<object?>)r["pts"]!).Select(p => ((List<object?>)p!).Select(v => (double)v!).ToArray()).ToArray(),
            };
            return new PackFeature(kind, copy);
        });
        var features = Features("green", data!.Get("green")).Concat(Features("water", data.Get("water"))).Concat(Features("buildings", data.Get("buildings")))
            .Concat(Features("roads", ways!.Get("roads"))).ToList();
        // the same frame as the script: the city's bounds at 8 m a pixel, clipped to a box inside it
        var bounds = ((List<object?>)((Row)data!["meta"]!)["bounds"]!).Select(v => (double)v!).ToArray();
        var raster = new Raster(bounds[0], bounds[1], (int)Math.Ceiling((bounds[2] - bounds[0]) / 8), (int)Math.Ceiling((bounds[3] - bounds[1]) / 8), 8);
        Paint(raster, features, [bounds[0] + 100, bounds[1] + 100, bounds[2] - 100, bounds[3] - 100]);
        var meta = WritePyramid(raster, output);
        var differ = new List<string>();
        if (Js.Stringify(meta) != File.ReadAllText(Path.Combine(reference, "meta.json"))) differ.Add("meta");
        static byte[] Pixels(string file)
        {
            var png = File.ReadAllBytes(file);
            var at = 8;
            var all = new MemoryStream();
            while (at < png.Length)
            {
                var length = BinaryPrimitives.ReadInt32BigEndian(png.AsSpan(at));
                var type = System.Text.Encoding.ASCII.GetString(png, at + 4, 4);
                if (type == "IDAT") all.Write(png, at + 8, length);
                else all.Write(png, at + 4, length + 4);
                at += length + 12;
                if (type == "IDAT") continue;
            }
            // the header as it is, the pixel data unpacked
            var bytes = all.ToArray();
            var start = 4 + 13;
            using var z = new ZLibStream(new MemoryStream(bytes, start, bytes.Length - start - 4), CompressionMode.Decompress);
            var raw = new MemoryStream();
            raw.Write(bytes, 0, start);
            z.CopyTo(raw);
            return raw.ToArray();
        }
        var names = Directory.GetFiles(Path.Combine(reference, "provmap")).Select(Path.GetFileName).Order(StringComparer.Ordinal).ToList();
        var mine = Directory.GetFiles(Path.Combine(output, "provmap")).Select(Path.GetFileName).Order(StringComparer.Ordinal).ToList();
        if (!names.SequenceEqual(mine)) differ.Add($"tiles ({mine.Count} against {names.Count})");
        foreach (var name in names.Intersect(mine))
            if (!Pixels(Path.Combine(reference, "provmap", name!)).SequenceEqual(Pixels(Path.Combine(output, "provmap", name!)))) differ.Add(name!);
        Console.WriteLine($"province map: {features.Count} features, {names.Count} tiles, {(differ.Count == 0 ? "identical" : "differ: " + string.Join(", ", differ.Take(10)))}");
        return differ.Count == 0 && names.Count > 0 ? 0 : 1;
    }
}
