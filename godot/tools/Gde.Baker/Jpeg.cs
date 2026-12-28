namespace Gde.Baker;

/// <summary>
/// A small baseline JPEG decoder (sequential DCT, Huffman, 8 bit) for the aerial photo of the bake. A port of
/// scripts/lib/jpeg_baseline.mjs that gives the same pixels: the same float IDCT and the same colour conversion.
/// </summary>
internal static class Jpeg
{
    private static readonly int[] Zigzag =
    [
        0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21,
        28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61,
        54, 47, 55, 62, 63,
    ];

    private static readonly float[] Cos = Cosines();

    private static float[] Cosines()
    {
        var cos = new float[64];
        for (var x = 0; x < 8; x++)
        for (var u = 0; u < 8; u++)
            cos[x * 8 + u] = (float)((u == 0 ? Math.Sqrt(0.5) : 1) * Math.Cos((2 * x + 1) * u * Math.PI / 16) / 2);
        return cos;
    }

    private sealed record Huffman(int[] MaxCode, int[] ValPtr, int[] MinCode, byte[] Symbols);

    private sealed class Component
    {
        public int Id, H, V, Table, BlocksWide, BlocksHigh, Predictor;
        public Huffman? Dc, Ac;
        public byte[]? Out;
    }

    private static Huffman Build(ReadOnlySpan<byte> counts, byte[] symbols)
    {
        int[] maxcode = new int[18], valptr = new int[17], mincode = new int[17];
        Array.Fill(maxcode, -1);
        int code = 0, k = 0;
        for (var l = 1; l <= 16; l++)
        {
            valptr[l] = k;
            mincode[l] = code;
            code += counts[l - 1];
            k += counts[l - 1];
            maxcode[l] = counts[l - 1] != 0 ? code - 1 : -1;
            code <<= 1;
        }
        return new Huffman(maxcode, valptr, mincode, symbols);
    }

    /// <summary>The picture as width * height * 3 bytes of red, green and blue.</summary>
    public static (int Width, int Height, byte[] Rgb) Decode(byte[] b)
    {
        if (b.Length < 4 || b[0] != 0xff || b[1] != 0xd8) throw new InvalidDataException("not a JPEG");
        var quant = new int[16][];
        var dc = new Huffman[16];
        var ac = new Huffman[16];
        var components = new List<Component>();
        int width = 0, height = 0, restart = 0, p = 2;
        int U16(int o) => (b[o] << 8) | b[o + 1];
        while (p < b.Length)
        {
            if (b[p] != 0xff) { p++; continue; }
            int m = b[p + 1];
            if (m == 0xff) { p++; continue; }
            if (m is 0xd8 or (>= 0xd0 and <= 0xd7) or 0x01) { p += 2; continue; }
            if (m == 0xd9) break;
            int length = U16(p + 2), s = p + 4, e = p + 2 + length;
            if (m == 0xdb)
            {
                for (var o = s; o < e;)
                {
                    int wide = b[o] >> 4, id = b[o] & 15;
                    o++;
                    var table = new int[64];
                    for (var k = 0; k < 64; k++) table[Zigzag[k]] = wide != 0 ? U16(o + 2 * k) : b[o + k];
                    o += wide != 0 ? 128 : 64;
                    quant[id] = table;
                }
            }
            else if (m == 0xc4)
            {
                for (var o = s; o < e;)
                {
                    int cls = b[o] >> 4, id = b[o] & 15;
                    o++;
                    var counts = b.AsSpan(o, 16);
                    o += 16;
                    var n = 0;
                    foreach (var c in counts) n += c;
                    (cls != 0 ? ac : dc)[id] = Build(counts, b.AsSpan(o, n).ToArray());
                    o += n;
                }
            }
            else if (m is 0xc0 or 0xc1)
            {
                if (b[s] != 8) throw new InvalidDataException("JPEG: only 8 bit");
                height = U16(s + 1);
                width = U16(s + 3);
                components = Enumerable.Range(0, b[s + 5]).Select(k => s + 6 + 3 * k)
                    .Select(o => new Component { Id = b[o], H = b[o + 1] >> 4, V = b[o + 1] & 15, Table = b[o + 2] }).ToList();
            }
            else if (m is 0xc2 or 0xc3 or (>= 0xc5 and <= 0xcf and not 0xc8 and not 0xcc))
                throw new InvalidDataException("JPEG: only baseline (sequential, Huffman)");
            else if (m == 0xdd) restart = U16(s);
            else if (m == 0xda)
            {
                if (width == 0) throw new InvalidDataException("JPEG: scan without frame");
                var scan = new List<Component>();
                for (var k = 0; k < b[s]; k++)
                {
                    int id = b[s + 1 + 2 * k], t = b[s + 2 + 2 * k];
                    var c = components.First(q => q.Id == id);
                    c.Dc = dc[t >> 4];
                    c.Ac = ac[t & 15];
                    scan.Add(c);
                }
                p = Scan(b, e, width, height, components, scan, quant, restart);
                continue;
            }
            p = e;
        }
        if (width == 0 || components.Any(c => c.Out is null)) throw new InvalidDataException("JPEG: no picture");
        return (width, height, ToRgb(width, height, components));
    }

    private static int Scan(byte[] b, int start, int width, int height, List<Component> components, List<Component> scan, int[][] quant, int restart)
    {
        int hmax = components.Max(c => c.H), vmax = components.Max(c => c.V);
        int mcuX = (int)Math.Ceiling(width / (8.0 * hmax)), mcuY = (int)Math.Ceiling(height / (8.0 * vmax));
        foreach (var c in scan)
        {
            c.BlocksWide = mcuX * c.H;
            c.BlocksHigh = mcuY * c.V;
            c.Out = new byte[c.BlocksWide * 8 * c.BlocksHigh * 8];
            c.Predictor = 0;
        }
        int p = start, bits = 0, left = 0;
        int Bit()
        {
            if (left == 0)
            {
                int v = p < b.Length ? b[p] : 0;
                p++;
                if (v == 0xff)
                {
                    if (p < b.Length && b[p] == 0) p++;
                    else v = 0; // a marker in the data: pad with zeros
                }
                bits = v;
                left = 8;
            }
            left--;
            return (bits >> left) & 1;
        }
        int Receive(int n)
        {
            var v = 0;
            for (var k = 0; k < n; k++) v = (v << 1) | Bit();
            return v;
        }
        static int Extend(int v, int n) => n == 0 ? 0 : v < 1 << (n - 1) ? v - (1 << n) + 1 : v;
        int Symbol(Huffman t)
        {
            var code = 0;
            for (var l = 1; l <= 16; l++)
            {
                code = (code << 1) | Bit();
                if (t.MaxCode[l] >= 0 && code <= t.MaxCode[l] && code >= t.MinCode[l]) return t.Symbols[t.ValPtr[l] + code - t.MinCode[l]];
            }
            throw new InvalidDataException("JPEG: bad Huffman code");
        }
        var coefficients = new float[64];
        var temporary = new float[64];
        var pixels = new byte[64];
        void Block(Component c, int bx, int by)
        {
            Array.Clear(coefficients);
            var q = quant[c.Table];
            var size = Symbol(c.Dc!);
            c.Predictor += Extend(Receive(size), size);
            coefficients[0] = c.Predictor * q[0];
            for (var k = 1; k < 64;)
            {
                var rs = Symbol(c.Ac!);
                int run = rs >> 4, s = rs & 15;
                if (s == 0)
                {
                    if (run == 15) { k += 16; continue; }
                    break;
                }
                k += run;
                if (k > 63) break;
                coefficients[Zigzag[k]] = Extend(Receive(s), s) * q[Zigzag[k]];
                k++;
            }
            Idct(coefficients, temporary, pixels);
            var wide = c.BlocksWide * 8;
            for (var y = 0; y < 8; y++) pixels.AsSpan(y * 8, 8).CopyTo(c.Out.AsSpan((by * 8 + y) * wide + bx * 8));
        }
        var single = scan.Count == 1;
        var perRow = single ? (int)Math.Ceiling(Math.Ceiling(width * (double)scan[0].H / hmax) / 8) : 0;
        var units = single ? perRow * (int)Math.Ceiling(Math.Ceiling(height * (double)scan[0].V / vmax) / 8) : mcuX * mcuY;
        for (var m = 0; m < units; m++)
        {
            if (restart != 0 && m > 0 && m % restart == 0)
            {
                left = 0;
                while (p < b.Length - 1 && !(b[p] == 0xff && b[p + 1] >= 0xd0 && b[p + 1] <= 0xd7)) p++;
                p += 2;
                foreach (var c in scan) c.Predictor = 0;
            }
            if (single) Block(scan[0], m % perRow, m / perRow);
            else
            {
                int mx = m % mcuX, my = m / mcuX;
                foreach (var c in scan)
                    for (var v = 0; v < c.V; v++)
                    for (var h = 0; h < c.H; h++)
                        Block(c, mx * c.H + h, my * c.V + v);
            }
        }
        while (p < b.Length - 1 && !(b[p] == 0xff && b[p + 1] != 0 && !(b[p + 1] >= 0xd0 && b[p + 1] <= 0xd7))) p++;
        return p;
    }

    private static void Idct(float[] input, float[] temporary, byte[] output)
    {
        for (var y = 0; y < 8; y++)
        for (var u = 0; u < 8; u++)
        {
            double s = 0;
            for (var v = 0; v < 8; v++) s += (double)Cos[y * 8 + v] * input[v * 8 + u];
            temporary[y * 8 + u] = (float)s;
        }
        for (var y = 0; y < 8; y++)
        for (var x = 0; x < 8; x++)
        {
            double s = 0;
            for (var u = 0; u < 8; u++) s += (double)Cos[x * 8 + u] * temporary[y * 8 + u];
            var v = JsMath.Round(s + 128);
            output[y * 8 + x] = (byte)(v < 0 ? 0 : v > 255 ? 255 : v);
        }
    }

    private static byte[] ToRgb(int width, int height, List<Component> components)
    {
        int hmax = components.Max(c => c.H), vmax = components.Max(c => c.V);
        var rgb = new byte[width * height * 3];
        static int At(Component c, int x, int y, int hmax, int vmax) => c.Out![y * c.V / vmax * c.BlocksWide * 8 + x * c.H / hmax];
        static byte Clamp(double v) => (byte)(v < 0 ? 0 : v > 255 ? 255 : JsMath.Round(v));
        for (var y = 0; y < height; y++)
        for (var x = 0; x < width; x++)
        {
            var o = (y * width + x) * 3;
            var luma = At(components[0], x, y, hmax, vmax);
            if (components.Count == 1)
            {
                rgb[o] = rgb[o + 1] = rgb[o + 2] = (byte)luma;
                continue;
            }
            double cb = At(components[1], x, y, hmax, vmax) - 128, cr = At(components[2], x, y, hmax, vmax) - 128;
            rgb[o] = Clamp(luma + 1.402 * cr);
            rgb[o + 1] = Clamp(luma - 0.344136 * cb - 0.714136 * cr);
            rgb[o + 2] = Clamp(luma + 1.772 * cb);
        }
        return rgb;
    }
}
