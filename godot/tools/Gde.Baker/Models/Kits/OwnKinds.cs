using static Gde.Baker.Models.Kits.KitBuilder;

namespace Gde.Baker.Models.Kits;

/// <summary>The pub, the pumping station and the sports hall of provincekits.js.</summary>
internal sealed partial class RegionKits
{
    private static void Pub(KitBuilder b, KitParams p)
    {
        double length = p.Len, w = p.Wid, he = 3.4, hr = he + Math.Min(4.5, w * 0.45);
        var wall = Brick(p.Str("wall"), "mop");
        var roof = p.Str("roof") == "tile" ? Tile : Slate;
        b.Box(0, he / 2, 0, length, he, w, wall);
        b.Gable(-length / 2, length / 2, w / 2, he, hr, roof, wall);
        if (!b.Full) return;
        var n = (int)Math.Max(2, Math.Floor(length / 3));
        for (var i = 0; i < n; i++)
            foreach (var s in (ReadOnlySpan<double>)[-1, 1])
            {
                var x = -length / 2 + length * (i + 0.5) / n;
                if (s > 0 && i == n / 2) continue;
                b.Win(x, 1.9, s * w / 2, s, 1.2, 1.4, White, 0x7f8a92);
                b.Box(x, 1.9, s * (w / 2 + 0.2), 1.3, 0.6, 0.05, 0xf2d6a0, Glow);
            }
        b.Box(0, 1.2, w / 2 + 0.06, 1.2, 2.3, 0.1, 0x2f4a3a);
        b.Box(0, 3.0, w / 2 + 0.7, 2.6, 0.12, 1.4, Slate);
        foreach (var s in (ReadOnlySpan<double>)[-1, 1]) b.Box(s * 1.2, 1.4, w / 2 + 1.3, 0.12, 2.8, 0.12, 0x4a3e30);
        b.Box(length / 2 - 1.2, he + 1.4, 0, 1.0, 2.6, 1.0, Shade(wall, 0.85));
        b.Box(length / 2 - 1.2, he + 2.8, 0, 1.3, 0.2, 1.3, Stone);
        b.Box(-length / 2 + 1.0, 3.2, w / 2 + 0.6, 0.06, 0.06, 1.2, 0x2a2d30);
        b.Box(-length / 2 + 1.0, 2.7, w / 2 + 1.2, 0.08, 0.9, 1.3, 0xf2ead4, Glow);
        ReadOnlySpan<int> parasols = [0xd8a24a, 0xc23f3f, 0x3a78b8];
        for (var i = 0; i < 3; i++)
        {
            var x = -length * 0.25 + i * 2.6;
            b.Cyl(0.05, 0.05, 2.3, 5, x, 1.15, w / 2 + 3.4, 0x6e6a60);
            b.Cone(1.4, 0.5, 8, x, 2.45, w / 2 + 3.4, parasols[i], false);
            b.Box(x - 0.6, 0.22, w / 2 + 3.4, 0.5, 0.44, 1.0, WoodLight);
            b.Box(x + 0.6, 0.22, w / 2 + 3.4, 0.5, 0.44, 1.0, WoodLight);
        }
    }

    private static void PumpingStation(KitBuilder b, KitParams p)
    {
        double length = p.Len, w = p.Wid;
        const int wall = 0xa5523a;
        var type = p.Str("gtype");
        var he = type == "toren" ? 4.2 : 3.6;
        b.Box(0, he / 2, 0, length, he, w, wall);
        b.Box(0, 0.3, 0, length + 0.3, 0.6, w + 0.3, 0x6e6a60);
        if (type == "klinker") b.Hipped(-length / 2, length / 2, -w / 2, w / 2, he, he + Math.Min(3, w * 0.5), Slate);
        else if (type == "lang")
        {
            b.Gable(-length / 2, length / 2, w / 2, he, he + w * 0.32, Slate, wall);
            b.Box(0, he + w * 0.32 + 0.6, 0, length * 0.5, 1.0, w * 0.2, 0x4a4d50);
        }
        else
        {
            b.Box(0, he + 0.15, 0, length + 0.3, 0.3, w + 0.3, 0x6e6a60);
            b.Box(-length / 2 + 1.6, he + 2.2, 0, 3.2, 4.4, 3.2, wall);
            b.Hipped(-length / 2, -length / 2 + 3.2, -1.6, 1.6, he + 4.4, he + 6.6, Slate, 0.3);
        }
        if (!b.Full) return;
        var n = (int)Math.Max(1, Math.Floor(length / 3.2));
        for (var i = 0; i < n; i++)
        {
            var x = -length / 2 + length * (i + 0.5) / n;
            foreach (var s in (ReadOnlySpan<double>)[-1, 1])
            {
                b.Box(x, 1.9, s * (w / 2 + 0.05), 0.9, 2.2, 0.08, Lead, Glass);
                b.Box(x, 3.1, s * (w / 2 + 0.05), 1.1, 0.14, 0.1, Stone);
                b.Box(x, 0.78, s * (w / 2 + 0.07), 1.2, 0.14, 0.1, Stone);
            }
        }
        b.Box(length / 2 + 0.05, 1.2, 0, 0.1, 2.3, 1.1, 0x4a4d50);
        b.Box(length / 2 + 0.3, 3.0, 0, 0.3, 0.3, 0.3, 0xf2ead4, Glow);
        b.Box(length / 2 + 0.1, 3.0, 0, 0.2, 0.08, 0.08, 0x2a2d30);
        foreach (var s in (ReadOnlySpan<double>)[-1, 1]) b.Cyl(0.42, 0.42, 3.2, 8, 0, 1.0, s * (w / 2 + 1.7), 0x4a6a70, Body, false, Math.PI / 2);
        b.Box(0, 0.2, -(w / 2 + 3.4), 3.0, 0.4, 1.4, 0x6e6a60);
    }

    /// <summary>A barrel roof over x0..x1: chord width w, rise above the wall top, closed with two ends.</summary>
    private static void Barrel(KitBuilder b, double x0, double x1, double w, double top, double rise, int colour)
    {
        double r = (w * w / 4 + rise * rise) / (2 * rise), yc = top + rise - r, a = Jm.Asin(Math.Min(1, w / 2 / r));
        const int n = 8;
        V3 At(double x, int i)
        {
            var g = -a + 2 * a * i / n;
            return P(x, yc + r * Jm.Cos(g), r * Jm.Sin(g));
        }
        for (var i = 0; i < n; i++)
        {
            var g = -a + 2 * a * (i + 0.5) / n;
            b.QuadOut(At(x0, i), At(x1, i), At(x1, i + 1), At(x0, i + 1), P(0, Jm.Cos(g), Jm.Sin(g)), colour);
        }
        foreach (var (x, sign) in new (double, double)[] { (x0, -1), (x1, 1) })
            for (var i = 1; i < n; i++) b.TriOut(At(x, 0), At(x, i), At(x, i + 1), P(sign, 0, 0), colour);
    }

    private static void SportsHall(KitBuilder b, KitParams p)
    {
        double length = p.Len, w = p.Wid;
        const double h = 8.5;
        b.Box(0, h / 2, 0, length, h, w, 0xb8b8b0);
        Barrel(b, -length / 2 - 0.3, length / 2 + 0.3, w + 0.6, h, Math.Min(5, w * 0.14), 0x7a8a96);
        b.Cyl(0.8, 1.1, 24, 6, length * 0.4, 12, -w * 0.3, 0xb8b8b0);
        var pool = p.Flag("pool");
        if (pool) b.Box(-length * 0.55, 3.2, 0, length * 0.3, 6.4, w * 0.7, 0xc8d4d8);
        if (!b.Full) return;
        for (var i = 0; i < Math.Floor(length / 3); i++)
            foreach (var s in (ReadOnlySpan<double>)[-1, 1]) b.Box(-length / 2 + 2 + i * 3, h - 1.6, s * (w / 2 + 0.05), 2.2, 1.2, 0.08, 0x9fc0cc, Glass);
        b.Box(0, 2.0, w / 2 + 0.1, 8, 3.8, 0.2, 0x8fb4c2, Glass);
        b.Box(0, 4.2, w / 2 + 1.4, 9, 0.3, 3.0, 0x3a4a56);
        foreach (var s in (ReadOnlySpan<double>)[-1, 1]) b.Cyl(0.2, 0.2, 4.2, 6, s * 4.2, 2.1, w / 2 + 2.6, 0x3a4a56);
        b.Box(-length * 0.25, h + 1.4, w / 2 + 0.1, 10, 2.2, 0.3, 0xf2ead4, Glow);
        if (pool)
            for (var i = 0; i < 8; i++)
                b.Put(Shapes.Torus(2.2, 0.3, 5, 8, Math.PI), -length * 0.55 - 8 + i * 1.8, 6 + Jm.Sin(i * 0.5) * 1.4, w * 0.42 + 2, 0xd8423a, Body, 0, 0, i * 0.12);
        for (var i = 0; i < 12; i++) b.Box(-length / 2 + 3 + i * (length - 6) / 12, 0.05, w / 2 + 6, 0.12, 0.05, 4, 0xe6e0d4);
    }
}
