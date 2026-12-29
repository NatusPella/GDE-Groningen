namespace Gde.Baker.Models;

/// <summary>A colour in linear light, as three.js keeps a vertex colour.</summary>
internal readonly record struct Lin(double R, double G, double B)
{
    public Lin Times(double f) => new(R * f, G * f, B * f);
}

/// <summary>
/// From a hex colour of a builder to the colour in the frozen file: the world palette (game/js/worldpalette.js, strength
/// 0.4: what the export ran with), sRGB to linear (three.js Color), and back to bytes (hero_export.mjs colour).
/// </summary>
internal static class Colour
{
    private const double Strength = 0.4;

    // Surface codes of Gde.World.Surface per material group (plain, brick, glass, metal, tile, lit glass)
    private static readonly uint[] Surface = [0, 12, 15, 0, 5, 15];

    private static readonly System.Collections.Concurrent.ConcurrentDictionary<int, Lin> Cache = new();

    /// <summary>pixelart3d.js linearRGB: what every GeoBuilder does with a hex colour.</summary>
    public static Lin Linear(int hex) => Cache.GetOrAdd(hex, static h => Raw(World(h)));

    /// <summary>new THREE.Color(hex), without the world palette.</summary>
    public static Lin Raw(int hex) => new(ToLinear(((hex >> 16) & 255) / 255.0), ToLinear(((hex >> 8) & 255) / 255.0), ToLinear((hex & 255) / 255.0));

    private static double ToLinear(double c) => c < 0.04045 ? c * 0.0773993808 : Math.Pow(c * 0.9478672986 + 0.0521327014, 2.4);

    private static int ToByte(double c) =>
        (int)Math.Max(0, Math.Min(255, Jm.Round((c <= 0.0031308 ? c * 12.92 : 1.055 * Math.Pow(c, 1 / 2.4) - 0.055) * 255)));

    public static uint Pack(Lin c, int group) => (uint)(ToByte(c.R) | (ToByte(c.G) << 8) | (ToByte(c.B) << 16)) | (Surface[group] << 24);

    /// <summary>A colour after a game geometry kept it as linear bytes (GeoBuilder.build), as hero_export.mjs read it back.</summary>
    public static Lin Stored(Lin c) => new(Jm.Round(c.R * 255) / 255, Jm.Round(c.G * 255) / 255, Jm.Round(c.B * 255) / 255);

    // --- worldpalette.js -------------------------------------------------------------------------------------------------

    private const int Paper = 0xf3ead3, Ink = 0x1d1b17, Yellow = 0xf9c80e, Pink = 0xe8505b, BoardSoft = 0x5e9771, Water = 0x1f4654;

    private sealed record Role(int Target, double Weight, bool Luma, double Max = 1);

    private static readonly Role Building = new(Paper, 0.8, true), Stone = new(Paper, 0.6, true), Dark = new(Ink, 0.9, true),
        Green = new(BoardSoft, 0.7, true), Blue = new(Water, 0.6, true), YellowRole = new(Yellow, 0.5, true, 0.25), PinkRole = new(Pink, 0.5, true, 0.3);

    private static Role? RoleOf(int hex)
    {
        double r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
        double mx = Math.Max(r, Math.Max(g, b)), mn = Math.Min(r, Math.Min(g, b)), c = mx - mn;
        var l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        var s = mx != 0 ? c / mx : 0;
        double h = 0;
        if (c != 0)
        {
            if (mx == r) h = (g - b) / c % 6;
            else if (mx == g) h = (b - r) / c + 2;
            else h = (r - g) / c + 4;
            h = (h * 60 + 360) % 360;
        }
        if (s > 0.55 && l > 50) return h is >= 35 and <= 70 ? YellowRole : h is <= 20 or >= 335 ? PinkRole : null;
        if (l < 40 && s < 0.45) return Dark;
        if (h >= 70 && h < 170 && s > 0.12) return Green;
        if (h >= 170 && h < 260 && s > 0.08) return Blue;
        return s < 0.1 ? Stone : Building;
    }

    private static double ToLin(double v)
    {
        var c = v / 255;
        return c <= 0.04045 ? c / 12.92 : Math.Pow((c + 0.055) / 1.055, 2.4);
    }

    private static double FromLin(double v)
    {
        var c = Math.Max(0, Math.Min(1, v));
        return 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.Pow(c, 1 / 2.4) - 0.055);
    }

    private static double LinY(double r, double g, double b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

    /// <summary>dsWereld of worldpalette.js with the role derived from the colour.</summary>
    public static int World(int hex)
    {
        var role = RoleOf(hex);
        if (role is null) return hex;
        double[] s = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
        double[] t = [(role.Target >> 16) & 255, (role.Target >> 8) & 255, role.Target & 255];
        if (role.Luma)
        {
            var y = LinY(ToLin(s[0]), ToLin(s[1]), ToLin(s[2]));
            double[] lt = [ToLin(t[0]), ToLin(t[1]), ToLin(t[2])];
            var yt = LinY(lt[0], lt[1], lt[2]);
            if (yt == 0) yt = 1e-6;
            var o = new double[3];
            for (var i = 0; i < 3; i++) o[i] = lt[i] * y / yt;
            for (var n = 0; n < 4; n++)
            {
                for (var i = 0; i < 3; i++) o[i] = Math.Max(0, Math.Min(1, o[i]));
                var d = y - LinY(o[0], o[1], o[2]);
                if (Math.Abs(d) < 0.0005) break;
                for (var i = 0; i < 3; i++) o[i] += d;
            }
            for (var i = 0; i < 3; i++) t[i] = FromLin(o[i]);
        }
        var k = Math.Min(role.Max, Strength * role.Weight);
        int Mix(int i) => (int)Jm.Round(Math.Max(0, Math.Min(255, s[i] + (t[i] - s[i]) * k)));
        return (Mix(0) << 16) | (Mix(1) << 8) | Mix(2);
    }
}
