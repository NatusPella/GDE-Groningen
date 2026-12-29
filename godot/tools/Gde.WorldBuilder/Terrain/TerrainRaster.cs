namespace Gde.WorldBuilder;

/// <summary>A decoded terrain raster (game/js/terrainraster.js): heights in metres as float, NaN for no data.</summary>
internal sealed record Heights(int W, int H, double Cell, double X0, double Y0, float[] Z);

internal static class TerrainRasters
{
    private const short NoData = -32768;
    public const int Int16Cm = 1;

    public static Raster Encode(double x0, double y0, double cell, int w, int h, ReadOnlySpan<double> values)
    {
        var data = new byte[w * h * 2];
        for (var k = 0; k < w * h; k++)
        {
            var v = values[k];
            var cm = double.IsFinite(v) ? (short)Math.Max(-32767, Math.Min(32767, JsMath.Round(v * 100))) : NoData;
            System.Buffers.Binary.BinaryPrimitives.WriteInt16LittleEndian(data.AsSpan(k * 2), cm);
        }
        return new Raster(w, h, (float)cell, x0, y0, Int16Cm, data);
    }

    // (cell is a float in the tile; the cells are whole metres, so nothing is lost)
    public static Heights Decode(Raster r)
    {
        var z = new float[r.W * r.H];
        for (var k = 0; k < z.Length; k++)
            z[k] = r.Codec switch
            {
                Int16Cm => System.Buffers.Binary.BinaryPrimitives.ReadInt16LittleEndian(r.Data.AsSpan(k * 2)) is var v && v == NoData ? float.NaN : (float)(v / 100.0),
                2 => System.Buffers.Binary.BinaryPrimitives.ReadSingleLittleEndian(r.Data.AsSpan(k * 4)),
                _ => r.Data[k],
            };
        return new Heights(r.W, r.H, r.Cell, r.X0, r.Y0, z);
    }

    public static Raster Shift(Raster r, double m)
    {
        if (m == 0 || double.IsNaN(m) || r.Codec != Int16Cm) return r;
        var data = (byte[])r.Data.Clone();
        var d = JsMath.Round(m * 100);
        for (var k = 0; k < r.W * r.H; k++)
        {
            var span = data.AsSpan(k * 2);
            var v = System.Buffers.Binary.BinaryPrimitives.ReadInt16LittleEndian(span);
            if (v != NoData) System.Buffers.Binary.BinaryPrimitives.WriteInt16LittleEndian(span, (short)Math.Max(-32767, Math.Min(32767, v + d)));
        }
        return r with { Data = data };
    }

    /// <summary>Bilinear height at (x, y), or null outside the raster or on no data.</summary>
    public static double? Sample(Heights r, double x, double y)
    {
        double u = (x - r.X0) / r.Cell - 0.5, v = (y - r.Y0) / r.Cell - 0.5;
        if (u < -0.5 || v < -0.5 || u > r.W - 0.5 || v > r.H - 0.5) return null;
        int i = (int)Math.Max(0, Math.Min(r.W - 2, Math.Floor(u))), j = (int)Math.Max(0, Math.Min(r.H - 2, Math.Floor(v)));
        double fu = Math.Max(0, Math.Min(1, u - i)), fv = Math.Max(0, Math.Min(1, v - j));
        double a = r.Z[j * r.W + i], b = r.Z[j * r.W + i + 1], c = r.Z[(j + 1) * r.W + i], d = r.Z[(j + 1) * r.W + i + 1];
        if (!(double.IsFinite(a) && double.IsFinite(b) && double.IsFinite(c) && double.IsFinite(d))) return null;
        return a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv;
    }

    /// <summary>The AHN rasters of data/world/ahn in m NAP, in the order of its index (scripts/world/terrain.mjs).</summary>
    public static OrderedDictionary<string, Raster> Load(string ahn)
    {
        var result = new OrderedDictionary<string, Raster>(StringComparer.Ordinal);
        var file = Path.Combine(ahn, "index.json");
        if (!File.Exists(file)) return result;
        var index = (Row)Json.Parse(File.ReadAllBytes(file))!;
        foreach (var (key, value) in (Row)index["tiles"]!)
        {
            var t = (Row)value!;
            var bin = Path.Combine(ahn, key + ".bin");
            if (!File.Exists(bin)) continue;
            var raster = new Raster((int)t.Dbl("w")!.Value, (int)t.Dbl("h")!.Value, (float)t.Dbl("cell")!.Value,
                t.Dbl("x0")!.Value, t.Dbl("y0")!.Value, Int16Cm, File.ReadAllBytes(bin));
            result[key] = Shift(raster, t.Get("abs") is false ? t.Dbl("street_nap") ?? 0 : 0);
        }
        return result;
    }
}
