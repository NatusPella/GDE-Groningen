using System.Numerics;

namespace Gde.Game.Audit;

/// <summary>A piece of text on screen: its box in pixels and whether it fits in it.</summary>
/// <param name="Layer">Texts on different layers cover each other on purpose.</param>
public readonly record struct AuditText(string Text, float X, float Y, float Width, float Height, int Layer, bool Clipped);

/// <summary>The checks on the picture and on what is written over it, without any engine.</summary>
public static class AuditScreen
{
    /// <summary>Black, white and missing-material screens. Pixels are RGB, three bytes each.</summary>
    public static string? Blank(ReadOnlySpan<byte> rgb)
    {
        int count = rgb.Length / 3, dark = 0, light = 0, magenta = 0;
        if (count == 0) return null;
        for (var i = 0; i < count; i++)
        {
            int r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
            var luma = (r * 3 + g * 6 + b) / 10;
            if (luma < 8) dark++;
            else if (luma > 247) light++;
            if (r > 220 && b > 220 && g < 40) magenta++;
        }
        if (dark > count * 0.97) return "black";
        if (light > count * 0.9) return "white";
        return magenta > count * 0.01 ? "material" : null;
    }

    /// <summary>A difference hash of 64 bits: near-identical pictures differ in a few of them.</summary>
    public static ulong Hash(ReadOnlySpan<byte> rgb, int width, int height)
    {
        Span<long> cells = stackalloc long[9 * 8];
        Span<int> counts = stackalloc int[9 * 8];
        for (var y = 0; y < height; y++)
        for (var x = 0; x < width; x++)
        {
            var i = (y * width + x) * 3;
            var cell = y * 8 / height * 9 + x * 9 / width;
            cells[cell] += rgb[i] * 3 + rgb[i + 1] * 6 + rgb[i + 2];
            counts[cell]++;
        }
        var hash = 0UL;
        for (var y = 0; y < 8; y++)
        for (var x = 0; x < 8; x++)
        {
            var left = y * 9 + x;
            if (cells[left] * Math.Max(1, counts[left + 1]) > cells[left + 1] * Math.Max(1, counts[left])) hash |= 1UL << (y * 8 + x);
        }
        return hash;
    }

    public static int Distance(ulong a, ulong b) => BitOperations.PopCount(a ^ b);

    /// <summary>
    /// Surfaces that flicker: of three frames in a row from a still camera, the share of pixels that change and change
    /// back. Movement goes one way, z-fighting goes to and fro.
    /// </summary>
    public static double Flicker(ReadOnlySpan<byte> first, ReadOnlySpan<byte> second, ReadOnlySpan<byte> third)
    {
        var count = Math.Min(first.Length, Math.Min(second.Length, third.Length)) / 3;
        if (count == 0) return 0;
        var flips = 0;
        for (var i = 0; i < count; i++)
        {
            int there = 0, back = 0;
            for (var c = i * 3; c < i * 3 + 3; c++)
            {
                there += Math.Abs(second[c] - first[c]);
                back += Math.Abs(third[c] - first[c]);
            }
            if (there > 45 && back < there / 4) flips++;
        }
        return flips / (double)count;
    }

    public const double FlickerLimit = 0.002;

    /// <summary>Text that is cut off, falls off the screen or lies over other text of the same layer.</summary>
    public static void Texts(IReadOnlyList<AuditText> texts, float width, float height, List<AuditHit> into)
    {
        for (var i = 0; i < texts.Count; i++)
        {
            var a = texts[i];
            if (a.Clipped || a.X < -2 || a.Y < -2 || a.X + a.Width > width + 2 || a.Y + a.Height > height + 2)
                into.Add(new("clipped", 0, 0, 0, Short(a.Text)));
            for (var j = i + 1; j < texts.Count; j++)
            {
                var b = texts[j];
                if (a.Layer != b.Layer) continue;
                var over = Math.Max(0, Math.Min(a.X + a.Width, b.X + b.Width) - Math.Max(a.X, b.X))
                    * Math.Max(0, Math.Min(a.Y + a.Height, b.Y + b.Height) - Math.Max(a.Y, b.Y));
                var smaller = Math.Min(a.Width * a.Height, b.Width * b.Height);
                if (smaller > 0 && over > smaller * 0.25f) into.Add(new("uioverlap", 0, 0, 0, $"{Short(a.Text)} / {Short(b.Text)}"));
            }
        }
    }

    private static string Short(string text)
    {
        var line = text.ReplaceLineEndings(" ").Trim();
        return line.Length > 40 ? line[..40] + "…" : line;
    }
}
