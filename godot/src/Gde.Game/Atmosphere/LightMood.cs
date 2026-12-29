using Godot;

namespace Gde.Game.Atmosphere;

/// <summary>
/// The lighting mood by sun elevation: the nine keys of game/js/daynight.js, blended with the monotone cubic of
/// game/js/lightcurve.js. Colours are blended in linear space and handed out as sRGB. No allocations after start.
/// </summary>
public sealed class LightMood
{
    public Color Sun, AmbientSky, AmbientGround, Zenith, Horizon, Fog, Glow;
    public float SunEnergy, AmbientEnergy, GlowStrength, Exposure, BloomThreshold, Bloom, Saturation, Contrast, Vignette;

    private const int Keys = 9, Colors = 7, Numbers = 9;
    private static readonly double[] Elevation = [60, 30, 14, 6, 1, -3, -7, -12, -25];

    // sun, ambient sky, ambient ground, zenith, horizon, fog, glow
    private static readonly uint[,] Hex =
    {
        { 0xfff4e2, 0xbcd3ec, 0x74695a, 0x3a78c4, 0xc8d9e2, 0xc6d4dc, 0xffe6c0 },
        { 0xffeaca, 0xb6cce6, 0x74685a, 0x3f7cc4, 0xcfdadf, 0xcbd5d8, 0xffd9a8 },
        { 0xffd197, 0xa9bdd6, 0x735f4a, 0x4679bb, 0xe6d3b8, 0xdacbb4, 0xffb46a },
        { 0xffa75c, 0x9aa6c2, 0x6d5646, 0x3e619e, 0xf1ae74, 0xd9a67e, 0xff8a3c },
        { 0xff7d40, 0x8088aa, 0x5a483c, 0x2f4a82, 0xe5895a, 0xbf8062, 0xff6a30 },
        { 0xc86a4a, 0x5e6a94, 0x4c4644, 0x24428c, 0x8a76a0, 0x625c80, 0xd8604a },
        { 0xa4b6e0, 0x4c5d96, 0x4a4b58, 0x16306e, 0x4a64a0, 0x3c5088, 0x6a4a6a },
        { 0x93aadc, 0x40548e, 0x444654, 0x0b1a45, 0x2a3d6e, 0x232e50, 0x000000 },
        { 0x8ea6d8, 0x3c5088, 0x424452, 0x080e22, 0x1e2840, 0x1b2233, 0x000000 },
    };

    // sunI, hemiI, glowI, exp, bloomThr, bloomStr, sat, con, vig
    private static readonly double[,] Value =
    {
        { 3.1, 0.95, 0.0, 1.00, 3.2, 0.12, 1.05, 1.04, 0.18 },
        { 3.0, 0.90, 0.1, 1.02, 3.0, 0.12, 1.05, 1.04, 0.18 },
        { 2.9, 0.85, 0.35, 1.06, 2.6, 0.16, 1.08, 1.05, 0.20 },
        { 2.6, 0.78, 0.65, 1.10, 2.2, 0.22, 1.12, 1.06, 0.24 },
        { 1.6, 0.72, 0.8, 1.14, 1.8, 0.30, 1.10, 1.06, 0.26 },
        { 0.08, 0.95, 0.5, 1.20, 1.4, 0.30, 1.00, 1.05, 0.28 },
        { 0.30, 1.35, 0.15, 1.30, 1.25, 0.36, 0.94, 1.04, 0.30 },
        { 0.55, 1.60, 0.0, 1.45, 1.2, 0.40, 0.92, 1.04, 0.32 },
        { 0.52, 1.60, 0.0, 1.48, 1.2, 0.40, 0.90, 1.04, 0.33 },
    };

    private const int Channels = Colors * 3 + Numbers;
    private static readonly double[][] Series = BuildSeries();
    private static readonly double[][] Tangent = Series.Select(Tangents).ToArray();

    private static double[][] BuildSeries()
    {
        var series = new double[Channels][];
        for (var c = 0; c < Channels; c++) series[c] = new double[Keys];
        for (var k = 0; k < Keys; k++)
        {
            for (var c = 0; c < Colors; c++)
            {
                var hex = Hex[k, c];
                var linear = Color.Color8((byte)(hex >> 16), (byte)(hex >> 8), (byte)hex).SrgbToLinear();
                (series[c * 3][k], series[c * 3 + 1][k], series[c * 3 + 2][k]) = (linear.R, linear.G, linear.B);
            }
            for (var n = 0; n < Numbers; n++) series[Colors * 3 + n][k] = Value[k, n];
        }
        return series;
    }

    // Fritsch-Carlson: no overshoot between two keys, no kink at a key
    private static double[] Tangents(double[] y)
    {
        var x = Elevation;
        var m = new double[Keys];
        var previous = (y[1] - y[0]) / (x[1] - x[0]);
        m[0] = previous;
        for (var i = 1; i < Keys - 1; i++)
        {
            double h0 = x[i] - x[i - 1], h1 = x[i + 1] - x[i];
            var next = (y[i + 1] - y[i]) / h1;
            m[i] = previous * next <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / previous + (h1 + 2 * h0) / next);
            previous = next;
        }
        m[Keys - 1] = previous;
        return m;
    }

    public void At(double elevation)
    {
        var i = 0;
        while (i < Keys - 2 && elevation < Elevation[i + 1]) i++;
        var h = Elevation[i + 1] - Elevation[i];
        var t = Math.Clamp((elevation - Elevation[i]) / h, 0, 1);
        double t2 = t * t, t3 = t2 * t;
        Span<float> v = stackalloc float[Channels];
        for (var c = 0; c < Channels; c++)
            v[c] = (float)((2 * t3 - 3 * t2 + 1) * Series[c][i] + (t3 - 2 * t2 + t) * h * Tangent[c][i]
                + (-2 * t3 + 3 * t2) * Series[c][i + 1] + (t3 - t2) * h * Tangent[c][i + 1]);
        Sun = Srgb(v, 0);
        AmbientSky = Srgb(v, 1);
        AmbientGround = Srgb(v, 2);
        Zenith = Srgb(v, 3);
        Horizon = Srgb(v, 4);
        Fog = Srgb(v, 5);
        Glow = Srgb(v, 6);
        const int n = Colors * 3;
        (SunEnergy, AmbientEnergy, GlowStrength, Exposure, BloomThreshold, Bloom, Saturation, Contrast, Vignette) =
            (v[n], v[n + 1], v[n + 2], v[n + 3], v[n + 4], v[n + 5], v[n + 6], v[n + 7], v[n + 8]);
    }

    private static Color Srgb(Span<float> v, int c) => new Color(v[c * 3], v[c * 3 + 1], v[c * 3 + 2]).LinearToSrgb();
}
