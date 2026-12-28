namespace Gde.Baker.Models;

/// <summary>landmarks/stationkit.js: the shared parts of the station models. +z is the track side.</summary>
internal static class StationKit
{
    public const int CastGreen = 0x2f4a3a, SteelGrey = 0x6b7279, SteelLight = 0x9aa1a7, Concrete = 0xb4b2ac, ConcreteDark = 0x8d8b86,
        Stucco = 0xe8e4d8, StuccoWarm = 0xd9c9a8, Render = 0xd9894c, RoofGrey = 0x4a4f55, RoofTile = 0x7d3f2f, NoordTeal = 0x1f6f78,
        SignWhite = 0xefece4, Timber = 0x6b5139, BikeBlue = 0x2c5d8a;

    private const int Plain = HeroBuilder.Plain, Glass = HeroBuilder.Glass, Metal = HeroBuilder.Metal, Lit = HeroBuilder.Lit;

    public static void CastColumn(HeroBuilder b, double x, double z, double y0, double y1, int colour = CastGreen)
    {
        var n = b.Sides(12);
        b.Frus(x, y0, z, 0.2, 0.2, 0.3, n, colour, Metal);
        b.Frus(x, y0 + 0.3, z, 0.12, 0.09, 0.15, n, colour, Metal);
        b.Frus(x, y0 + 0.45, z, 0.09, 0.09, Math.Max(0.2, y1 - y0 - 1.0), n, colour, Metal);
        b.Frus(x, y1 - 0.55, z, 0.09, 0.17, 0.4, n, colour, Metal);
        b.Blk(x, y1 - 0.15, z, 0.46, 0.15, 0.46, 0, colour, Metal);
    }

    public static void SteelPost(HeroBuilder b, double x, double z, double y0, double y1, double s = 0.16, int colour = SteelGrey)
    {
        b.Blk(x, y0, z, s * 2.2, 0.12, s * 2.2, 0, ConcreteDark, Plain);
        b.Blk(x, y0 + 0.12, z, s, y1 - y0 - 0.12, s, 0, colour, Metal);
    }

    /// <summary>A sloped deck over x0..x1 with rafters under it and glass strips on top.</summary>
    public static void CanopyDeck(HeroBuilder b, double x0, double x1, double za0, double zb0, double ya, double yb, double t = 0.14,
        double pitch = 1.2, double glass = 0.7, int colour = SteelGrey, int rafter = CastGreen, double strip = 2.4)
    {
        var f = Frame.Of(new(x1, 0, 0), new(0, 0, 1), new(0, 1, 0));
        var len = x1 - x0;
        double zlo = Math.Min(za0, zb0), zhi = Math.Max(za0, zb0);
        double LerpY(double z) => ya + (z - za0) / (zb0 - za0) * (yb - ya);
        b.Ext([new(za0, ya), new(zb0, yb), new(zb0, yb + t), new(za0, ya + t)], f, 0, len, colour, Metal);
        double gz0 = zlo + (zhi - zlo) * (1 - glass) / 2, gz1 = zhi - (zhi - zlo) * (1 - glass) / 2;
        double za = za0 < zb0 ? gz0 : gz1, zb = za0 < zb0 ? gz1 : gz0;
        void Pane(double d0, double d1) => b.Ext(
            [new(za, LerpY(za) + t + 0.02), new(zb, LerpY(zb) + t + 0.02), new(zb, LerpY(zb) + t + 0.06), new(za, LerpY(za) + t + 0.06)],
            f, d0, d1, HeroKit.GlassLight, Glass);
        if (!b.Hero)
        {
            Pane(0.1, len - 0.1);
            return;
        }
        var n = (int)Math.Max(2, Jm.Round(len / pitch));
        for (var i = 0; i <= n; i++)
        {
            var d = Math.Min(len - 0.08, Math.Max(0.0, (double)i / n * len - 0.04));
            b.Ext([new(za0, ya - 0.22), new(zb0, yb - 0.22), new(zb0, yb), new(za0, ya)], f, d, d + 0.08, rafter, Metal);
        }
        var m = (int)Math.Max(1, Jm.Round(len / strip));
        for (var i = 0; i < m; i++) Pane((double)i / m * len + 0.1, (double)(i + 1) / m * len - 0.1);
    }

    /// <summary>A Warren truss in the plane z = z0.</summary>
    public static void Truss(HeroBuilder b, double x0, double x1, double z0, double y0, double y1, double step = 1.5, double w = 0.07,
        int colour = CastGreen, double depth = 0.08)
    {
        var f = Frame.Of(new(x0, 0, z0 - depth / 2), new(1, 0, 0), new(0, 1, 0));
        b.Fbox(f, 0, x1 - x0, y0, y0 + w, 0, depth, colour, Metal);
        b.Fbox(f, 0, x1 - x0, y1 - w, y1, 0, depth, colour, Metal);
        var n = (int)Math.Max(1, Jm.Round((x1 - x0) / step));
        var dx = (x1 - x0) / n;
        for (var i = 0; i < n; i++)
        {
            double xa = i * dx, xb = xa + dx;
            var up = i % 2 == 0;
            V2 pa = new(xa, up ? y0 + w : y1 - w), pb = new(xb, up ? y1 - w : y0 + w);
            var len = Jm.Hypot(pb.X - pa.X, pb.Y - pa.Y);
            double nx = -(pb.Y - pa.Y) / len * w / 2, ny = (pb.X - pa.X) / len * w / 2;
            b.Ext([new(pa.X - nx, pa.Y - ny), new(pb.X - nx, pb.Y - ny), new(pb.X + nx, pb.Y + ny), new(pa.X + nx, pa.Y + ny)], f, 0, depth, colour, Metal);
        }
    }

    public static void Bench(HeroBuilder b, double x, double z, double len = 1.8, double yaw = 0, double y0 = 0)
    {
        double c = Jm.Cos(yaw), s = Jm.Sin(yaw);
        V2 At(double u, double v) => new(x + u * c - v * s, z + u * s + v * c);
        foreach (var u in (ReadOnlySpan<double>)[-len / 2 + 0.15, len / 2 - 0.15])
        {
            var p = At(u, 0);
            b.Blk(p.X, y0, p.Y, 0.06, 0.45, 0.45, yaw, SteelGrey, Metal);
        }
        var slats = b.Hero ? 4 : 1;
        for (var i = 0; i < slats; i++)
        {
            var v = slats > 1 ? -0.17 + i * (0.34 / (slats - 1)) : 0;
            var p = At(0, v);
            b.Blk(p.X, y0 + 0.45, p.Y, len, 0.04, slats > 1 ? 0.07 : 0.4, yaw, Timber, Plain, 0.1);
        }
        var back = At(0, -0.22);
        b.Blk(back.X, y0 + 0.62, back.Y, len, 0.28, 0.04, yaw, Timber, Plain, 0.1);
    }

    public static void Bin(HeroBuilder b, double x, double z, double y0 = 0)
    {
        b.Frus(x, y0, z, 0.22, 0.22, 0.9, b.Sides(12), SteelGrey, Metal);
        b.Frus(x, y0 + 0.9, z, 0.24, 0.0, 0.1, b.Sides(12), SteelLight, Metal);
    }

    public static void LampPost(HeroBuilder b, double x, double z, double h = 4.6, double arm = 0.8, double armYaw = 0, double y0 = 0, int colour = CastGreen)
    {
        b.Frus(x, y0, z, 0.16, 0.12, 0.35, b.Sides(10), colour, Metal);
        b.Frus(x, y0 + 0.35, z, 0.09, 0.06, h - 0.35, b.Sides(10), colour, Metal);
        double c = Jm.Cos(armYaw), s = Jm.Sin(armYaw);
        b.Blk(x + c * arm * 0.5, y0 + h - 0.05, z + s * arm * 0.5, arm, 0.06, 0.06, armYaw, colour, Metal);
        b.Blk(x + c * arm, y0 + h - 0.16, z + s * arm, 0.5, 0.1, 0.22, armYaw, SteelLight, Metal);
    }

    public static void Timetable(HeroBuilder b, double x, double z, double y0 = 0)
    {
        b.Blk(x, y0, z, 0.1, 1.1, 0.1, 0, SteelGrey, Metal);
        b.Blk(x, y0 + 1.1, z, 0.95, 1.25, 0.12, 0, SteelGrey, Metal);
        b.Blk(x, y0 + 1.2, z + 0.075, 0.8, 1.05, 0.03, 0, HeroKit.GlassLight, Lit);
    }

    public static void SignBoard(HeroBuilder b, double x, double z, double y0, double w = 1.4, double h = 0.7)
    {
        b.Blk(x, y0, z, 0.08, 2.2, 0.08, 0, SteelGrey, Metal);
        b.Blk(x, y0 + 2.2, z, w, h, 0.07, 0, NoordTeal, Plain);
        b.Blk(x, y0 + 2.2 + h - 0.14, z + 0.045, w - 0.12, 0.06, 0.02, 0, SignWhite, Plain);
    }

    public static void BikeRack(HeroBuilder b, double x0, double x1, double z, double pitch = 0.45, double y0 = 0, int colour = SteelLight)
    {
        b.Blk((x0 + x1) / 2, y0 + 0.03, z + 0.12, x1 - x0, 0.05, 0.3, 0, colour, Metal);
        var n = (int)Math.Max(2, Math.Floor((x1 - x0) / pitch));
        for (var i = 0; i <= n; i++)
        {
            var x = x0 + (double)i / n * (x1 - x0);
            b.Blk(x, y0 + 0.08, z, 0.03, 0.55, 0.03, 0, colour, Metal);
            b.Blk(x, y0 + 0.62, z, 0.03, 0.04, 0.5, 0, colour, Metal);
            b.Blk(x, y0 + 0.08, z + 0.24, 0.03, 0.55, 0.03, 0, colour, Metal);
        }
    }
}
