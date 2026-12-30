using System.Buffers.Binary;
using System.IO.Compression;
using Gde.WorldBuilder.Derive;

namespace Gde.WorldBuilder.Province;

/// <summary>
/// The province's base map (scripts/world/province_map.mjs): the features painted into one raster at 20 m a pixel, then
/// halved three times and cut into 512 px PNG tiles: provmap/z{level}-{tx}_{ty}.png.
/// </summary>
internal sealed class BaseMap(double x0, double y0, int w, int h, double m)
{
    public const double FineM = 20;
    private const int TilePx = 512, Levels = 4;

    // game/js/mapstyle.js MAP_PALETTE and kaartkleuren.js piramideNieuw().building ("zeef-3")
    private const string Palette = "zeef-3";
    private static readonly byte[] Park = [183, 214, 158, 230], Forest = [141, 188, 138, 240], Water = [115, 185, 207, 255],
        WaterEdge = [31, 109, 140, 255], Building = [187, 155, 134, 170], Minor = [114, 99, 78, 200], Normal = [101, 88, 70, 255],
        Major = [244, 162, 97, 255], Cycle = [179, 78, 56, 170], Rail = [29, 27, 23, 255];

    private readonly double _x0 = x0, _y0 = y0, _m = m;
    private readonly int _w = w, _h = h;
    private readonly byte[] _px = new byte[(long)w * h * 4];
    private double[]? _clip;

    // Uint8ClampedArray rounds halves to even, as Math.Round does
    private static byte Clamp(double v) => (byte)Math.Max(0, Math.Min(255, Math.Round(v)));

    private void Blend(int i, byte[] c)
    {
        var o = i * 4;
        double a = c[3] / 255.0, ia = 1 - a, da = _px[o + 3] / 255.0, outA = a + da * ia;
        if (outA <= 0) return;
        for (var k = 0; k < 3; k++) _px[o + k] = Clamp((c[k] * a + _px[o + k] * da * ia) / outA);
        _px[o + 3] = Clamp(outA * 255);
    }

    // even-odd scanline fill of a ring at pixel centres
    private void Fill(double[][] ring, byte[] c)
    {
        double ymin = double.PositiveInfinity, ymax = double.NegativeInfinity;
        foreach (var p in ring) { if (p[1] < ymin) ymin = p[1]; if (p[1] > ymax) ymax = p[1]; }
        var clip = _clip;
        if (clip is not null) { ymin = Math.Max(ymin, clip[1]); ymax = Math.Min(ymax, clip[3]); }
        var j0 = Math.Max(0, Math.Floor((ymin - _y0) / _m - 0.5));
        var j1 = Math.Min(_h - 1, Math.Ceiling((ymax - _y0) / _m - 0.5));
        var xs = new List<double>();
        for (var j = j0; j <= j1; j++)
        {
            var y = _y0 + (j + 0.5) * _m;
            xs.Clear();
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
                if (clip is not null) { xa = Math.Max(xa, clip[0]); xb = Math.Min(xb, clip[2]); }
                var i0 = Math.Max(0, Math.Ceiling((xa - _x0) / _m - 0.5));
                var i1 = Math.Min(_w - 1, Math.Floor((xb - _x0) / _m - 0.5));
                for (var i = i0; i <= i1; i++) Blend((int)j * _w + (int)i, c);
            }
        }
    }

    private void Dot(double x, double y, byte[] c)
    {
        if (_clip is { } clip && (x < clip[0] || x >= clip[2] || y < clip[1] || y >= clip[3])) return;
        double i = Math.Floor((x - _x0) / _m), j = Math.Floor((y - _y0) / _m);
        if (i >= 0 && j >= 0 && i < _w && j < _h) Blend((int)j * _w + (int)i, c);
    }

    // a polyline of width wM (at least one pixel): a quad per segment
    private void Line(double[][] p, double width, byte[] c)
    {
        var hw = Math.Max(width, _m * 0.9) / 2;
        for (var k = 0; k < p.Length - 1; k++)
        {
            double[] a = p[k], b = p[k + 1];
            double dx = b[0] - a[0], dy = b[1] - a[1], length = JsMath.Hypot(dx, dy);
            if (length < 1e-6) continue;
            double ux = dx / length, uy = dy / length, nx = -uy * hw, ny = ux * hw, ex = ux * hw, ey = uy * hw;
            Fill([[a[0] - ex + nx, a[1] - ey + ny], [b[0] + ex + nx, b[1] + ey + ny], [b[0] + ex - nx, b[1] + ey - ny], [a[0] - ex - nx, a[1] - ey - ny]], c);
        }
    }

    /// <summary>The features of one pack painted, clipped to its box.</summary>
    public void Paint(IReadOnlyList<PackFeature> feats, double bx0, double by0, double bx1, double by1)
    {
        _clip = [bx0, by0, bx1, by1];
        List<Row> Of(string kind) => feats.Where(f => f.Kind == kind).Select(f => f.Row).ToList();
        var water = Of("water");
        // meadow and grass are the land itself
        foreach (var g in Of("green"))
            if (g.Str("kind") is not ("meadow" or "grass")) Fill(Js.Points(g["pts"]), g.Str("kind") is "forest" or "wood" ? Forest : Park);
        foreach (var row in water) Fill(Js.Points(row["pts"]), Water);
        // the shore line, only on water wide enough to carry it
        foreach (var row in water)
        {
            var p = Js.Points(row["pts"]);
            if (p.Length < 3) continue;
            var b = Geo2.Bounds(p);
            if (Math.Min(b[2] - b[0], b[3] - b[1]) >= _m * 4) Line([.. p, p[0]], _m * 0.9, WaterEdge);
        }
        foreach (var row in Of("buildings"))
        {
            var p = Js.Points(row["pts"]);
            var b = Geo2.Bounds(p);
            if (b[2] - b[0] < _m && b[3] - b[1] < _m) Dot((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Building);
            else Fill(p, Building);
        }
        static int Order(Row r) => r.Str("cat") switch { "foot" => 0, "cycle" => 1, "minor" => 2, "normal" => 3, "major" => 4, _ => 0 };
        foreach (var row in Of("roads").Where(q => q.Str("cat") != "foot").OrderBy(Order))
        {
            var cat = row.Str("cat");
            var c = cat == "major" ? Major : cat == "normal" ? Normal : cat == "cycle" ? Cycle : Minor;
            var width = row.Dbl("width") ?? 0;
            Line(Js.Points(row["pts"]), cat == "major" ? Math.Max(width, 30) : cat == "normal" ? Math.Max(width, 16) : width, c);
        }
        foreach (var row in Of("rails")) Line(Js.Points(row["pts"]), 10, Rail);
        _clip = null;
    }

    // half the size, averaging 2 x 2 pixels (alpha-weighted)
    private BaseMap Halve()
    {
        int hw = (int)Math.Ceiling(_w / 2.0), hh = (int)Math.Ceiling(_h / 2.0);
        var result = new BaseMap(_x0, _y0, hw, hh, _m * 2);
        var d = result._px;
        for (var j = 0; j < hh; j++)
            for (var i = 0; i < hw; i++)
            {
                double r = 0, g = 0, b = 0, a = 0;
                for (var dj = 0; dj < 2; dj++)
                    for (var di = 0; di < 2; di++)
                    {
                        int x = 2 * i + di, y = 2 * j + dj;
                        if (x >= _w || y >= _h) continue;
                        var from = (y * _w + x) * 4;
                        double alpha = _px[from + 3];
                        r += _px[from] * alpha;
                        g += _px[from + 1] * alpha;
                        b += _px[from + 2] * alpha;
                        a += alpha;
                    }
                var o = (j * hw + i) * 4;
                if (a > 0) { d[o] = Clamp(r / a); d[o + 1] = Clamp(g / a); d[o + 2] = Clamp(b / a); d[o + 3] = Clamp(a / 4); }
            }
        return result;
    }

    // ---------------------------------------------------------------- PNG

    private static uint Crc32(ReadOnlySpan<byte> data, uint c)
    {
        foreach (var v in data)
        {
            c ^= v;
            for (var k = 0; k < 8; k++) c = (c & 1) != 0 ? 0xedb88320 ^ (c >> 1) : c >> 1;
        }
        return c;
    }

    private static void Chunk(Stream output, string type, byte[] data)
    {
        Span<byte> word = stackalloc byte[4];
        BinaryPrimitives.WriteUInt32BigEndian(word, (uint)data.Length);
        output.Write(word);
        var name = System.Text.Encoding.ASCII.GetBytes(type);
        output.Write(name);
        output.Write(data);
        BinaryPrimitives.WriteUInt32BigEndian(word, Crc32(data, Crc32(name, 0xffffffff)) ^ 0xffffffff);
        output.Write(word);
    }

    // RGBA 8-bit, filter "sub" per row
    private static byte[] EncodePng(int w, int h, byte[] px)
    {
        var compressed = new MemoryStream();
        using (var zip = new ZLibStream(compressed, CompressionLevel.SmallestSize, leaveOpen: true))
        {
            var line = new byte[w * 4 + 1];
            line[0] = 1;
            for (var j = 0; j < h; j++)
            {
                for (var i = 0; i < w * 4; i++) line[1 + i] = (byte)(px[j * w * 4 + i] - (i >= 4 ? px[j * w * 4 + i - 4] : 0));
                zip.Write(line);
            }
        }
        var header = new byte[13];
        BinaryPrimitives.WriteUInt32BigEndian(header, (uint)w);
        BinaryPrimitives.WriteUInt32BigEndian(header.AsSpan(4), (uint)h);
        header[8] = 8;
        header[9] = 6;
        var output = new MemoryStream();
        output.Write([137, 80, 78, 71, 13, 10, 26, 10]);
        Chunk(output, "IHDR", header);
        Chunk(output, "IDAT", compressed.ToArray());
        Chunk(output, "IEND", []);
        return output.ToArray();
    }

    /// <summary>The pyramid into dir/provmap/ -> the meta the game reads.</summary>
    public Row WritePyramid(string dir)
    {
        var folder = Path.Combine(dir, "provmap");
        if (Directory.Exists(folder)) Directory.Delete(folder, true);
        Directory.CreateDirectory(folder);
        var levels = new List<object?>();
        var current = this;
        for (var z = Levels - 1; z >= 0; z--)
        {
            var tiles = new List<object?>();
            for (var ty = 0; ty * TilePx < current._h; ty++)
                for (var tx = 0; tx * TilePx < current._w; tx++)
                {
                    int w = Math.Min(TilePx, current._w - tx * TilePx), h = Math.Min(TilePx, current._h - ty * TilePx);
                    var px = new byte[w * h * 4];
                    for (var j = 0; j < h; j++) Array.Copy(current._px, ((long)(ty * TilePx + j) * current._w + tx * TilePx) * 4, px, (long)j * w * 4, w * 4);
                    var any = false;
                    for (var k = 3; k < px.Length && !any; k += 4) any = px[k] != 0;
                    if (!any) continue;
                    File.WriteAllBytes(Path.Combine(folder, $"z{z}-{tx}_{ty}.png"), EncodePng(w, h, px));
                    tiles.Add($"{tx}_{ty}");
                }
            levels.Insert(0, new Row { ["z"] = (double)z, ["m"] = current._m, ["w"] = (double)current._w, ["h"] = (double)current._h, ["tiles"] = tiles });
            if (z > 0) current = current.Halve();
        }
        return new Row { ["x0"] = _x0, ["y0"] = _y0, ["tile"] = (double)TilePx, ["dir"] = "provmap/", ["palet"] = Palette, ["levels"] = levels };
    }
}
