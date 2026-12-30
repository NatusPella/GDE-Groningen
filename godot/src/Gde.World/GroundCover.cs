using System.IO.Compression;

namespace Gde.World;

/// <summary>
/// The ground of a tile in cells of 8 m: the soft contact shadow round the buildings (game/js/bakedao.js) and the colour of
/// the aerial photo (game/js/groundcolor.js, the 'gk1' blob of the tile). The baker writes one file per tile, the game puts
/// the tiles round the player in one wrapping window that the ground shaders read.
/// Four bytes per cell: the light (255 = open), then the colour (0, 0, 0 = none). Rows run with y, as the tile does.
/// </summary>
public static class GroundCover
{
    public const string PhotoBlob = "gk1";
    public const int CellMetres = 8, Cells = 1000 / CellMetres;
    /// <summary>Cells along a side of the window: four tiles fit without touching each other.</summary>
    public const int Window = 512, WindowTiles = 4;
    public const byte Open = 255;
    private const byte NoColour = 255, Sand = 3, Water = 10, Darkest = 140; // 0.55 of the light in a narrow street
    private const int FillSteps = 4;
    /// <summary>The photo a little lighter than it was taken (owner, 27-12): everything that uses the colour takes it from here.</summary>
    private const float Lighter = 1.12f;

    private static byte Bright(float v) => (byte)Math.Clamp((int)MathF.Round(v * Lighter), 4, 255);

    // round the runway the photo's dry ground and concrete both came out as sand: the grass there is dry summer grass and
    // the greyer apron is concrete, not the pale cream of a beach
    private static (float, float, float) Airfield(float r, float g, float b)
    {
        var max = Math.Max(r, Math.Max(g, b));
        var saturation = max > 0 ? (max - Math.Min(r, Math.Min(g, b))) / max : 0;
        var (tr, tg, tb, k) = saturation < 0.18f ? (160f, 160f, 156f, 0.6f) : (132f, 148f, 78f, 0.65f);
        return (r + (tr - r) * k, g + (tg - g) * k, b + (tb - b) * k);
    }

    /// <summary>
    /// The colour per cell (3 bytes) of a 'gk1' blob, or null when it is of another version. Empty cells lie under a building,
    /// road or water: the colour of the neighbours grows into them, so filtering does not pull the edge of a field to black.
    /// </summary>
    public static byte[]? Colour(ReadOnlySpan<byte> gk1, bool airfield = false)
    {
        if (gk1.Length < 2 || gk1[0] != 1 || gk1[1] > 32 || gk1.Length != 2 + gk1[1] * 4 + Cells * Cells) return null;
        int colours = gk1[1];
        var cells = gk1[(2 + colours * 4)..];
        var result = new byte[Cells * Cells * 3];
        for (var k = 0; k < cells.Length; k++)
        {
            int v = cells[k];
            if (v == NoColour || v >= colours) continue;
            var p = gk1.Slice(2 + v * 4, 4);
            if (p[3] == Water) continue;
            float r0 = p[0], g0 = p[1], b0 = p[2];
            if (airfield && p[3] == Sand) (r0, g0, b0) = Airfield(r0, g0, b0);
            // never fully black: black means "no colour"
            result[k * 3] = Bright(r0);
            result[k * 3 + 1] = Bright(g0);
            result[k * 3 + 2] = Bright(b0);
        }
        var previous = new byte[result.Length];
        for (var step = 0; step < FillSteps; step++)
        {
            result.CopyTo(previous, 0);
            var grew = false;
            for (var y = 0; y < Cells; y++)
            for (var x = 0; x < Cells; x++)
            {
                var k = y * Cells + x;
                if (previous[k * 3] != 0) continue;
                int r = 0, g = 0, b = 0, n = 0;
                foreach (var (u, v) in (ReadOnlySpan<(int, int)>)[(x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)])
                {
                    if (u < 0 || v < 0 || u >= Cells || v >= Cells) continue;
                    var q = (v * Cells + u) * 3;
                    if (previous[q] == 0) continue;
                    (r, g, b, n) = (r + previous[q], g + previous[q + 1], b + previous[q + 2], n + 1);
                }
                if (n == 0) continue;
                (result[k * 3], result[k * 3 + 1], result[k * 3 + 2]) = ((byte)((r + n / 2) / n), (byte)((g + n / 2) / n), (byte)((b + n / 2) / n));
                grew = true;
            }
            if (!grew) break;
        }
        return result;
    }

    private const int Pad = 28, Raster = 4, Steps = 8, Directions = 8;

    /// <summary>How far outside a tile a building can still shade it.</summary>
    public const int ShadeReach = Pad;

    /// <summary>
    /// The light per cell (one byte) from the outlines (world metres) and heights of the buildings in and round the tile:
    /// the mean horizon angle over eight directions up to 32 m. Null when nothing in the tile is shaded.
    /// </summary>
    public static byte[]? Occlusion(IEnumerable<(Point[] Ring, double Height)> buildings, int i, int j)
    {
        const int size = (1000 + 2 * Pad) / Raster;
        double x0 = 330 + 1000.0 * i - Pad, y0 = 75 + 1000.0 * j - Pad;
        float[]? heights = null;
        var crossings = new List<double>();
        foreach (var (ring, height) in buildings)
        {
            if (ring.Length < 3) continue;
            double left = double.MaxValue, bottom = double.MaxValue, right = double.MinValue, top = double.MinValue;
            foreach (var p in ring) (left, bottom, right, top) = (Math.Min(left, p.X), Math.Min(bottom, p.Y), Math.Max(right, p.X), Math.Max(top, p.Y));
            if (right < x0 || left > x0 + size * Raster || top < y0 || bottom > y0 + size * Raster) continue;
            var last = Math.Min(size - 1, (int)Math.Ceiling((top - y0) / Raster));
            for (var row = Math.Max(0, (int)Math.Floor((bottom - y0) / Raster)); row <= last; row++)
            {
                var y = y0 + (row + 0.5) * Raster;
                crossings.Clear();
                for (var k = 0; k < ring.Length; k++)
                {
                    Point p = ring[k], q = ring[(k + 1) % ring.Length];
                    if (p.Y <= y != q.Y <= y) crossings.Add(p.X + (y - p.Y) / (q.Y - p.Y) * (q.X - p.X));
                }
                crossings.Sort();
                for (var k = 0; k + 1 < crossings.Count; k += 2)
                {
                    var end = Math.Min(size - 1, (int)Math.Floor((crossings[k + 1] - x0) / Raster - 0.5));
                    for (var c = Math.Max(0, (int)Math.Ceiling((crossings[k] - x0) / Raster - 0.5)); c <= end; c++)
                    {
                        heights ??= new float[size * size];
                        heights[row * size + c] = Math.Max(heights[row * size + c], (float)height);
                    }
                }
            }
        }
        if (heights is null) return null;
        var result = new byte[Cells * Cells];
        Array.Fill(result, Open);
        var dark = false;
        for (var y = 0; y < Cells; y++)
        for (var x = 0; x < Cells; x++)
        {
            double cx = (Pad + (x + 0.5) * CellMetres) / Raster, cy = (Pad + (y + 0.5) * CellMetres) / Raster;
            if (heights[(int)cy * size + (int)cx] > 0) continue; // under a roof
            double shade = 0;
            for (var d = 0; d < Directions; d++)
            {
                var (sin, cos) = Math.SinCos(d * Math.Tau / Directions);
                double best = 0;
                for (var s = 1; s <= Steps; s++)
                {
                    int u = (int)Math.Floor(cx + cos * s), v = (int)Math.Floor(cy + sin * s);
                    if (u < 0 || v < 0 || u >= size || v >= size) break;
                    var h = heights[v * size + u];
                    if (h > 0) best = Math.Max(best, h / (double)(s * Raster));
                }
                shade += best / Math.Sqrt(1 + best * best);
            }
            var light = Math.Max(Darkest, (int)Math.Round((1 - 0.6 * (shade / Directions) * 1.6) * 255));
            if (light >= Open - 2) continue;
            result[y * Cells + x] = (byte)light;
            dark = true;
        }
        return dark ? result : null;
    }

    /// <summary>Both layers as the four bytes per cell of the file and the window; null when there is neither.</summary>
    public static byte[]? Combine(byte[]? light, byte[]? colour)
    {
        if (light is null && colour is null) return null;
        var cover = new byte[Cells * Cells * 4];
        for (var k = 0; k < Cells * Cells; k++)
        {
            cover[k * 4] = light?[k] ?? Open;
            if (colour is not null) colour.AsSpan(k * 3, 3).CopyTo(cover.AsSpan(k * 4 + 1));
        }
        return cover;
    }

    public static void Write(string path, byte[] cover)
    {
        using var file = new DeflateStream(File.Create(path), CompressionLevel.Optimal);
        file.Write(cover);
    }

    /// <summary>The cells of a written file, or null when it is not there.</summary>
    public static byte[]? Read(string path)
    {
        if (!File.Exists(path)) return null;
        var cover = new byte[Cells * Cells * 4];
        using var file = new DeflateStream(File.OpenRead(path), CompressionMode.Decompress);
        file.ReadExactly(cover);
        return cover;
    }

    /// <summary>An empty window: open and without colour.</summary>
    public static byte[] EmptyWindow()
    {
        var window = new byte[Window * Window * 4];
        for (var k = 0; k < window.Length; k += 4) window[k] = Open;
        return window;
    }

    /// <summary>Puts a tile on its place in the wrapping window; null empties the place.</summary>
    public static void Place(byte[] window, int i, int j, byte[]? cover)
    {
        static int Wrap(int v) => (v % Window + Window) % Window;
        for (var y = 0; y < Cells; y++)
        for (var x = 0; x < Cells; x++)
        {
            var to = window.AsSpan((Wrap(j * Cells + y) * Window + Wrap(i * Cells + x)) * 4, 4);
            if (cover is not null) cover.AsSpan((y * Cells + x) * 4, 4).CopyTo(to);
            else
            {
                to.Clear();
                to[0] = Open;
            }
        }
    }
}
