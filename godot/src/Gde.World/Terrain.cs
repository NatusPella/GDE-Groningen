namespace Gde.World;

/// <summary>Terrain heights of one tile (section RASTER, game/js/terrainraster.js), in metres, row by row from (X0, Y0).</summary>
public sealed record TerrainRaster(int Width, int Height, double Cell, double X0, double Y0, float[] Values)
{
    /// <summary>Bilinear height in metres; 0 outside the raster and where it has no data.</summary>
    public float Sample(double x, double y)
    {
        double u = (x - X0) / Cell - 0.5, v = (y - Y0) / Cell - 0.5;
        if (u < -0.5 || v < -0.5 || u > Width - 0.5 || v > Height - 0.5) return 0;
        u = Math.Clamp(u, 0, Width - 1);
        v = Math.Clamp(v, 0, Height - 1);
        int i = Math.Min((int)u, Math.Max(0, Width - 2)), j = Math.Min((int)v, Math.Max(0, Height - 2));
        int i1 = Math.Min(i + 1, Width - 1), j1 = Math.Min(j + 1, Height - 1);
        double fx = u - i, fy = v - j;
        double top = At(i, j) * (1 - fx) + At(i1, j) * fx, bottom = At(i, j1) * (1 - fx) + At(i1, j1) * fx;
        return (float)(top * (1 - fy) + bottom * fy);
    }

    private float At(int i, int j) => float.IsNaN(Values[j * Width + i]) ? 0 : Values[j * Width + i];

    internal static TerrainRaster Parse(byte[] b, int p)
    {
        int w = BitConverter.ToUInt16(b, p), h = BitConverter.ToUInt16(b, p + 2);
        double cell = BitConverter.ToSingle(b, p + 4), x0 = BitConverter.ToDouble(b, p + 8), y0 = BitConverter.ToDouble(b, p + 16);
        var codec = b[p + 24];
        p += 25;
        var values = new float[w * h];
        for (var k = 0; k < values.Length; k++)
            values[k] = codec switch
            {
                0 => b[p + k],
                1 => BitConverter.ToInt16(b, p + 2 * k) is var v && v == short.MinValue ? float.NaN : v / 100f,
                2 => BitConverter.ToSingle(b, p + 4 * k),
                _ => throw new InvalidDataException($"unknown raster codec {codec}"),
            };
        return new TerrainRaster(w, h, cell, x0, y0, values);
    }
}
