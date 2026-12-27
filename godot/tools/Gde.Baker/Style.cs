using System.Globalization;
using Gde.World;

namespace Gde.Baker;

/// <summary>Colours as the meshes hold them, and a deterministic number per place.</summary>
internal static class Style
{
    public static uint Rgb(int hex, byte alpha = Surface.Plain) => (uint)(((hex >> 16) & 255) | (hex & 0xff00) | ((hex & 255) << 16) | (alpha << 24));

    public static uint WithSurface(uint color, int surface) => (color & 0xffffff) | ((uint)surface << 24);

    public static float Unit(double x, double y, int channel)
    {
        var h = 2166136261u;
        foreach (var c in FormattableString.Invariant($"{Math.Floor(x)},{Math.Floor(y)}#{channel}")) h = unchecked((h ^ c) * 16777619u);
        h ^= h >> 15;
        h = unchecked(h * 2246822519u);
        h ^= h >> 13;
        return h % 100000 / 100000f;
    }

    private static readonly Dictionary<string, int> Named = new()
    {
        ["red"] = 0x964634, ["darkred"] = 0x78372d, ["maroon"] = 0x6e2f28, ["brown"] = 0x784b37, ["orange"] = 0xaa643f, ["yellow"] = 0xc0a060, ["beige"] = 0xd6cab0,
        ["white"] = 0xe3ddd0, ["cream"] = 0xd6cab0, ["grey"] = 0x8c8a82, ["gray"] = 0x8c8a82, ["black"] = 0x3c3c3e, ["darkgrey"] = 0x5f6468,
        ["green"] = 0x4c6a48, ["blue"] = 0x45607c, ["silver"] = 0xa8acb0, ["olive"] = 0x72724a,
    };

    public static int? ParseColour(string s)
    {
        if (s.Length == 0) return null;
        var t = s.Trim().ToLowerInvariant();
        if (Named.TryGetValue(t, out var named)) return named;
        t = t.TrimStart('#');
        if (t.Length == 3) t = string.Concat(t.Select(c => $"{c}{c}"));
        return t.Length == 6 && int.TryParse(t, NumberStyles.HexNumber, CultureInfo.InvariantCulture, out var v) ? v : null;
    }
}
