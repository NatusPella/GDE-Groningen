namespace Gde.Environment;

/// <summary>Colour grade of one picture; tints are multipliers per channel around 1.</summary>
public readonly record struct Grade(double SatMul, double ConMul, (double R, double G, double B) Light, (double R, double G, double B) Shade, double Grain, double Halftone);

/// <summary>Pure picture rules of the sky and the light. Local presentation only, the same on every device.</summary>
public static class Looks
{
    private static double Clamp01(double v) => v < 0 ? 0 : v > 1 ? 1 : v;

    private static double Smooth(double a, double b, double x) => Sun.SmoothStep(a, b, x);

    /// <summary>0 new, 0.5 full (game/js/weerlook.js).</summary>
    public static double MoonPhase(int day) => (day % 29.53 + 29.53) % 29.53 / 29.53;

    /// <summary>How hard headlights burn: at night, and also in rain or mist.</summary>
    public static double Headlights(double night, double rain, double mist) =>
        Math.Max(Smooth(0.04, 0.3, night), Math.Max(Smooth(0.2, 0.5, rain) * 0.8, Smooth(0.25, 0.55, mist) * 0.9));

    /// <summary>Shadows get softer with a low sun (game/js/sunrules.js).</summary>
    public static double ShadowSoftness(double elevation) => 1 + 0.35 * Smooth(35, 6, elevation);

    /// <summary>1 in the golden hour.</summary>
    public static double LowSun(double elevation, double night) => Smooth(22, 4, elevation) * (1 - Clamp01(night));

    /// <summary>Most a landmark tower may vanish into the fog, so it stays readable (game/js/weatherlook.js).</summary>
    public static double SkylineCap(double mist) => 0.55 - 0.15 * Clamp01(mist);

    /// <summary>Density threshold of the cloud shadows for a cover of 0..1, and how dark they are.</summary>
    public static (double Threshold, double Strength) CloudShadow(double cover, double night, double mist)
    {
        var c = Clamp01(cover);
        var k = c * c * (3 - 2 * c) * 0.35 + c * 0.65;
        // under a closed deck the weather has dimmed the sun already
        var strength = 0.28 * (1 - Smooth(0.55, 0.95, c)) * (1 - Clamp01(night)) * (1 - Clamp01(mist));
        return (0.8 - 0.82 * k, strength);
    }

    /// <summary>
    /// The mood of three areas (game/js/areamood.js): tint of fog and horizon, extra haze and the sunset glow.
    /// x east and y south in metres from the city centre.
    /// </summary>
    public static ((double R, double G, double B) Tint, double Haze, double Glow) AreaMood(double x, double y, double elevation)
    {
        var wad = Smooth(-16000, -22000, y);
        var lauwers = Smooth(9500, 4000, Math.Sqrt((x + 23300) * (x + 23300) + (y + 15600) * (y + 15600)));
        var veen = Smooth(12000, 5000, SegmentDistance(x, y, 20800, 10600, 34800, 38100));
        var low = Smooth(25, 4, Math.Abs(elevation));
        var day = 0.35 + 0.65 * Smooth(-12, -2, elevation);
        double r = 1, g = 1, b = 1, haze = 0, glow = 1;
        Add(wad, (0.86, 0.99, 1.15), 0.14, 1.35, 0, 0.4);
        Add(lauwers, (0.88, 1.08, 1.0), 0.09, 1.2, 0.08, 0.4);
        Add(veen, (1.15, 1.0, 0.85), 0.06, 1.15, 0, 0.7);
        return ((r, g, b), Math.Min(0.22, haze), glow);

        void Add(double w, (double R, double G, double B) tint, double h, double gl, double lowHaze, double golden)
        {
            if (w <= 0) return;
            var k = w * day * (1 + golden * low) / (1 + golden);
            r += (tint.R - 1) * k;
            g += (tint.G - 1) * k;
            b += (tint.B - 1) * k;
            haze += w * (h + lowHaze * low);
            glow += (gl - 1) * w;
        }
    }

    private static double SegmentDistance(double x, double y, double x0, double y0, double x1, double y1)
    {
        double dx = x1 - x0, dy = y1 - y0, t = Clamp01(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy));
        double px = x - x0 - dx * t, py = y - y0 - dy * t;
        return Math.Sqrt(px * px + py * py);
    }

    // elevation, paper, ink, desaturation, contrast, halftone, grain (game/js/worldgrade.js)
    private static readonly double[,] Dayparts =
    {
        { 60, 0.34, 0.08, 0.04, 0.015, 1, 1 }, { 30, 0.40, 0.08, 0.04, 0.015, 1, 1 }, { 14, 0.45, 0.06, 0.03, 0.015, 1, 1 },
        { 6, 0.35, 0.04, 0.02, 0.01, 0.8, 1 }, { 1, 0.25, 0.03, 0.02, 0.01, 0.5, 0.9 }, { -3, 0.15, 0.04, 0, 0, 0, 0.8 },
        { -7, 0.10, 0.05, 0, 0, 0, 0.7 }, { -12, 0.05, 0.05, 0, 0, 0, 0.7 }, { -25, 0, 0.05, 0, 0, 0, 0.7 },
    };

    /// <summary>The subtle screen print grade of the world (ADR 0040).</summary>
    public static Grade WorldGrade(double elevation, double overcast, double mist, double storm, double heat, double summerGlow, bool colourBlind)
    {
        var i = 0;
        while (i < Dayparts.GetLength(0) - 2 && elevation < Dayparts[i + 1, 0]) i++;
        var t = Clamp01((elevation - Dayparts[i, 0]) / (Dayparts[i + 1, 0] - Dayparts[i, 0]));
        double At(int column) => Dayparts[i, column] + (Dayparts[i + 1, column] - Dayparts[i, column]) * t;
        // the warm paper belongs to hazy and grey weather; on a clear day it turned the blue sky and the shade beige
        var veil = Math.Max(Clamp01(overcast), Clamp01(mist));
        var paper = At(1) * (0.4 + 0.6 * veil) + 0.25 * Clamp01(overcast) + 0.10 * Clamp01(mist) + 0.05 * Clamp01(heat) + 0.12 * Clamp01(summerGlow);
        var ink = At(2) + 0.04 * Clamp01(storm);
        var sat = At(3) + 0.03 * Clamp01(overcast) - 0.02 * Clamp01(heat);
        return new Grade(colourBlind ? 1 : Math.Clamp(1 - sat, 0.85, 1), Math.Clamp(1 + At(4), 1, 1.06),
            Tint(0xf3, 0xea, 0xd3, Math.Clamp(paper, 0, 0.8)), Tint(0x1f, 0x46, 0x54, Math.Clamp(ink, 0, 0.3)),
            0.02 * At(6) * (1 + 0.3 * Clamp01(storm)), colourBlind ? 0 : 0.04 * At(5));
    }

    // the direction of an ink at the same brightness
    private static (double, double, double) Tint(int r, int g, int b, double amount)
    {
        var l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        return (1 + (r / l - 1) * amount, 1 + (g / l - 1) * amount, 1 + (b / l - 1) * amount);
    }
}
