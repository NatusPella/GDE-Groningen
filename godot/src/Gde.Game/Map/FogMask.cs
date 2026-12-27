namespace Gde.Atlas;

/// <summary>
/// Explored map of one player (fogmask.js): a grid of 100 m cells over the province, seen or not. The saved form
/// is the one of the JavaScript game: run lengths as varints, starting with unseen, in base64.
/// </summary>
public sealed class FogMask
{
    public const double Res = 100, X0 = -32000, Y0 = -44000;
    public const int Width = 820, Height = 920;
    public const double TravelRadius = 260, JumpM = 500;

    private readonly byte[] _bits = new byte[Width * Height];

    public int Count { get; private set; }

    /// <summary>Changes whenever a cell is newly seen.</summary>
    public int Stamp { get; private set; }

    public bool Cell(int index) => _bits[index] != 0;

    public bool IsRevealed(double x, double y)
    {
        var i = (int)Math.Floor((x - X0) / Res);
        var j = (int)Math.Floor((y - Y0) / Res);
        return i >= 0 && j >= 0 && i < Width && j < Height && _bits[j * Width + i] != 0;
    }

    /// <summary>Also sees what <paramref name="other"/> saw.</summary>
    public void Add(FogMask other)
    {
        for (var i = 0; i < _bits.Length; i++)
            if (other._bits[i] != 0 && _bits[i] == 0) { _bits[i] = 1; Count++; Stamp++; }
    }

    /// <summary>Reveals the cells whose middle lies in the circle; returns how many were new.</summary>
    public int Reveal(double x, double y, double radius)
    {
        if (!double.IsFinite(x) || !double.IsFinite(y) || radius <= 0) return 0;
        var i0 = Math.Max(0, (int)Math.Floor((x - radius - X0) / Res));
        var i1 = Math.Min(Width - 1, (int)Math.Floor((x + radius - X0) / Res));
        var j0 = Math.Max(0, (int)Math.Floor((y - radius - Y0) / Res));
        var j1 = Math.Min(Height - 1, (int)Math.Floor((y + radius - Y0) / Res));
        var n = 0;
        for (var j = j0; j <= j1; j++)
        {
            var cy = Y0 + (j + 0.5) * Res - y;
            for (var i = i0; i <= i1; i++)
            {
                var cx = X0 + (i + 0.5) * Res - x;
                if (cx * cx + cy * cy > radius * radius || _bits[j * Width + i] != 0) continue;
                _bits[j * Width + i] = 1;
                n++;
            }
        }
        if (n > 0)
        {
            Count += n;
            Stamp++;
        }
        return n;
    }

    /// <summary>How far you see at this speed: on foot, by bike, by car or boat, flying.</summary>
    public static double RadiusFor(double metresPerSecond) => metresPerSecond switch
    {
        < 3.5 => 160,
        < 9 => 190,
        < 55 => 240,
        _ => 750,
    };

    public string Encode()
    {
        var bytes = new List<byte>();
        void Push(int n)
        {
            for (; n >= 128; n >>= 7) bytes.Add((byte)((n & 127) | 128));
            bytes.Add((byte)n);
        }
        var (current, run) = ((byte)0, 0);
        foreach (var bit in _bits)
        {
            if (bit == current)
            {
                run++;
                continue;
            }
            Push(run);
            (current, run) = (bit, 1);
        }
        Push(run);
        return Convert.ToBase64String([.. bytes]);
    }

    /// <summary>Null for damaged data: a save then loads with an empty map instead of failing.</summary>
    public static FogMask? Decode(string text)
    {
        byte[] bytes;
        try { bytes = Convert.FromBase64String(text); }
        catch (FormatException) { return null; }
        var mask = new FogMask();
        long at = 0;
        byte current = 0;
        for (var k = 0; k < bytes.Length && at <= mask._bits.Length;)
        {
            long n = 0;
            var shift = 0;
            byte b;
            do
            {
                b = bytes[k++];
                n |= (long)(b & 127) << shift;
                shift += 7;
            } while (b >= 128 && k < bytes.Length && shift < 35);
            if (current != 0 && at + n <= mask._bits.Length)
            {
                Array.Fill(mask._bits, (byte)1, (int)at, (int)n);
                mask.Count += (int)n;
            }
            at += n;
            current ^= 1;
        }
        if (at != mask._bits.Length) return null;
        mask.Stamp = 1;
        return mask;
    }
}
