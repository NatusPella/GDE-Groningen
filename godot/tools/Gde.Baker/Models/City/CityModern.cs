using static Gde.Baker.Models.HeroKit;
using static Gde.Baker.Models.OutlineKit;

namespace Gde.Baker.Models;

/// <summary>The station, the stadium, the museum and the Forum (railterminal.js, euroborg.js, museum.js, forum.js).</summary>
internal sealed class CityModern : IModelPackage
{
    private const int PlainG = HeroBuilder.Plain, BrickG = HeroBuilder.Brick, GlassG = HeroBuilder.Glass, MetalG = HeroBuilder.Metal,
        LitG = HeroBuilder.Lit;

    public void Register(ModelRegistry models)
    {
        models.Hero("hero:hoofdstation", Station, FarStation);
        models.Hero("hero:euroborg", Stand, FarStand);
        models.Hero("hero:museum", Museum, FarMuseum);
        models.Hero("hero:forum", Forum, FarForum);
    }

    private static readonly int[] Signs = [-1, 1];

    // --- Hoofdstation ------------------------------------------------------------------------------------------------------

    // where the line x = const cuts the outline: the first and last z
    private static (double Front, double Back) Depth(List<V2> ring, double x)
    {
        var zs = new List<double>();
        for (var i = 0; i < ring.Count; i++)
        {
            V2 a = ring[i], b = ring[(i + 1) % ring.Count];
            if (a.X > x != b.X > x) zs.Add(a.Y + (x - a.X) / (b.X - a.X) * (b.Y - a.Y));
        }
        zs.Sort();
        return zs.Count >= 2 ? (zs[0], zs[^1]) : (0, 0);
    }

    // the central hall: the deepest stretch of the plan round x = 0
    private static (double X0, double X1, double Z0, double Z1) HallOf(List<V2> ring)
    {
        var (front, back) = Depth(ring, 0);
        double x0 = 0, x1 = 0;
        while (x0 > -40 && Math.Abs(Depth(ring, x0 - 0.5).Front - front) < 0.4) x0 -= 0.5;
        while (x1 < 40 && Math.Abs(Depth(ring, x1 + 0.5).Front - front) < 0.4) x1 += 0.5;
        return (x0, x1, front, back);
    }

    private static void Station(HeroBuilder b, HeroInput p)
    {
        double k = p.H / 32, hx = p.Len / 2;
        var ring = Simplify(Outline("hoofdstation", p), 0.4);
        double wing = 11 * k, hallH = 17 * k;
        Slab(b, ring, 0.12, 0, 1.0, Sandstone);
        Prism(b, ring, 0.5, wing - 0.3, BrickColour, BrickG);
        Slab(b, ring, 0.08, wing / 2 - 0.12, wing / 2 + 0.12, Sandstone);
        Slab(b, ring, 0.4, wing - 0.7, wing + 0.05, Sandstone);
        RoofOn(b, Simplify(ring, 1.0), wing, new() { Over = 0.55, Inset = 6, Pitch = 0.75, Colour = TileColour });
        var (x0, x1, z0, z1) = HallOf(ring);
        WindowsOn(b, ring, 1.0, wing - 0.8, new()
        {
            Floors = 2, W = 1.5, H = 3.4 * k, Pitch = 4.2, Kind = Opening.Round, Surround = Sandstone, MinEdge = 3.5,
            Skip = (_, a, _, f) =>
            {
                var x = f.O.X + f.U.X * a;
                return x > x0 && x < x1 && f.N.Z < -0.8;
            },
        });
        for (var i = 0; i < ring.Count; i++)
        {
            var f = EdgeFrame(ring, i);
            if (f.N.Z > -0.8 || f.Len < 12) continue;
            for (var a = 4.2; a < f.Len - 3; a += 8.4)
            {
                var x = f.O.X + f.U.X * a;
                if (x > x0 - 1 && x < x1 + 1) continue;
                StepGable(b, f, a, 3.6, wing, 3, 0.9, BrickColour, 0.5, Sandstone);
            }
        }
        List<V2> hall = [new(x0 + 0.3, z0 + 0.3), new(x1 - 0.3, z0 + 0.3), new(x1 - 0.3, z1 - 0.3), new(x0 + 0.3, z1 - 0.3)];
        Prism(b, hall, 0.5, hallH, BrickColour, BrickG);
        Slab(b, hall, 0.35, hallH - 0.6, hallH + 0.05, Sandstone);
        b.Gable(x0 + 0.3, x1 - 0.3, z0 + 0.3, z1 - 0.3, hallH, 5 * k, TileColour, alongZ: false, over: 0.45, ribStep: 0.4);
        {
            double za = z0 + 0.3, zb = z1 - 0.3;
            var ff = WallFrame(x0 + 0.3, za, x1 - 0.3, za, new((x0 + x1) / 2, (za + zb) / 2));
            var ft = WallFrame(x1 - 0.3, zb, x0 + 0.3, zb, new((x0 + x1) / 2, (za + zb) / 2));
            foreach (var f in (Frame[])[ff, ft])
            {
                StepGable(b, f, f.Len / 2, f.Len * 0.78, hallH, 6, 0.9, BrickColour, 0.5, Sandstone);
                Disc(b, f, f.Len / 2, hallH + 2.7, 1.5, 0, 0.15, White, PlainG, b.Sides(24));
                Disc(b, f, f.Len / 2, hallH + 2.7, 1.8, -0.02, 0.08, Sandstone, PlainG, b.Sides(24));
                Courses(b, f, 0.2, f.Len - 0.2, wing + 0.6, hallH - 0.6, step: 0.8);
                for (var c = 0; c < 3; c++)
                {
                    var a = f.Len * (c + 1) / 4 - 1.3;
                    b.Ext([new(a, 2.5), new(a + 2.6, 2.5), new(a + 2.6, 2.5 + 9 * k - 1.3), new(a + 1.3, 2.5 + 9 * k), new(a, 2.5 + 9 * k - 1.3)],
                        f, 0.02, 0.08, GlassColour, GlassG);
                    b.Fbox(f, a - 0.2, a + 2.8, 2.3, 2.5, 0, 0.18, Sandstone);
                }
            }
            var s = ff;
            b.Fbox(s, s.Len / 2 - 6, s.Len / 2 + 6, 4.2, 4.5, -0.33, 2.6, Steel, MetalG);
            b.Fbox(s, s.Len / 2 - 3.2, s.Len / 2 + 3.2, 4.6, 5.6, -0.33, 0.35, Charcoal);
            if (b.Hero)
                for (var a = -5.8; a <= 5.8; a += 1.45) b.Fbox(s, s.Len / 2 + a - 0.06, s.Len / 2 + a + 0.06, 0, 4.2, 2.4, 2.6, Steel, MetalG);
            for (var d = 0; d < 3; d++) b.Fbox(s, s.Len / 2 - 3.6 + d * 2.6, s.Len / 2 - 2.0 + d * 2.6, 0, 3.6, 0, 0.08, Door);
        }
        double cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sy = hallH + 5 * k - 0.6;
        b.Frus(cx, sy, cz, 0.9, 0.9, 1.6, 8, BrickColour, BrickG);
        b.Frus(cx, sy + 1.6, cz, 1.3, 0.1, p.H - sy - 2.0, b.Sides(8), Copper, MetalG, Jm.Pi / 8);
        b.Frus(cx, p.H - 0.4, cz, 0.1, 0, 0.4, 6, Gold, MetalG);
        foreach (var side in Signs)
        {
            var tx = side * (hx - 11);
            var (front, back) = Depth(ring, tx);
            var tz = (front + back) / 2;
            if (back - front < 8) continue;
            b.Blk(tx, wing - 0.5, tz, 6, 5 * k + 0.5, 6.4, 0, BrickColour, BrickG, 0.05);
            b.Frus(tx, wing + 5 * k, tz, 4.7, 0.3, 9 * k, b.Sides(4), SlateDark, PlainG, Jm.Pi / 4);
            if (b.Hero)
                foreach (var dx in Signs)
                    foreach (var dz in Signs)
                        Turret(b, tx + dx * 2.9, tz + dz * 3.0, wing, wing + 5 * k, 0.5, roofH: 2.6);
        }
    }

    private static void FarStation(HeroBuilder b, HeroInput p)
    {
        var ring = Simplify(Outline("hoofdstation", p), 2);
        var k = p.H / 32;
        var (x0, x1, z0, z1) = HallOf(ring);
        Prism(b, ring, 0, 13 * k, BrickColour, BrickG);
        b.Blk((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0 - 0.6, 21 * k, z1 - z0 - 0.6, 0, BrickColour, BrickG);
        b.Frus((x0 + x1) / 2, 21 * k, (z0 + z1) / 2, 1.3, 0, p.H - 21 * k, 6, Copper, MetalG);
    }

    // --- Euroborg: one of the four stands ------------------------------------------------------------------------------------

    private static readonly int[] Seat = [0x2f7a45, 0xe9e5dc, 0x2f7a45, 0x1d1c1a];

    private static void Stand(HeroBuilder b, HeroInput p)
    {
        const int facade = 0xb19b7c;
        double len = p.Len, wid = p.Wid, hx = len / 2, hz = wid / 2, k = p.H / 36;
        var fh = 17 * k;
        var back = WallFrame(-hx, -hz, hx, -hz);
        b.Fbox(back, 0, back.Len, 0, 1.2, -0.8, 0.2, Stone, PlainG, 0.04);
        b.Fbox(back, 0, back.Len, 1.2, fh + 2.6, -0.9, -0.5, facade, PlainG, 0.03);
        var step = b.Hero ? 2.25 : 4.5;
        var i = 0;
        for (var a = step / 2; a < back.Len; a += step, i++)
        {
            b.Fbox(back, a - 0.35, a + 0.35, 1.2, fh, -0.5, 0.15, i % 3 == 2 ? White : 0x2f7a45, PlainG, 0.04);
            if (b.Hero) b.Fbox(back, a - step / 2 + 0.4, a + step / 2 - 0.4, 1.4, fh - 0.2, -0.55, -0.5 + 0.02, GlassLight, i * 7 % 5 == 0 ? LitG : GlassG);
        }
        if (b.Hero)
            for (var y = 4.5; y < fh; y += 4.5) b.Fbox(back, 0, back.Len, y, y + 0.14, -0.55, 0.2, Steel, MetalG);
        var rows = b.Hero ? 14 : 7;
        double z0 = -hz + 5, z1 = hz - 1.2, dz = (z1 - z0) / rows;
        double RowY(int r) => 3.0 * k + 11 * k * (rows - 1 - r) / (rows - 1);
        for (var r = 0; r < rows; r++)
        {
            double z = z0 + dz * r, y = RowY(r);
            b.Blk(0, 0, z + dz / 2, len - 2, y, dz, 0, Stone, PlainG, 0.04);
            if (b.Hero)
                for (var a = -hx + 2.5; a < hx - 2; a += 2.4) b.Blk(a, y, z + dz - 0.2, 0.06, 1.45, 0.06, 0, Steel, MetalG);
            if (b.Hero) b.Blk(0, y + 1.4, z + dz - 0.2, len - 4.2, 0.06, 0.08, 0, Steel, MetalG);
            if (b.Hero)
                for (var a = -hx + 9; a < hx - 6; a += 18) b.Blk(a, y, z + dz / 2, 1.2, 0.05, dz, 0, Charcoal);
            var seg = b.Hero ? 6 : 24;
            for (var a = -hx + 2; a < hx - 2 - seg + 0.01; a += seg)
            {
                var c = Seat[(int)Math.Abs(Jm.Round(a * 0.37 + r * 1.3)) % Seat.Length];
                b.Blk(a + seg / 2.0 - 0.1, y, z + 0.5, seg - 0.2, 0.55, 0.6, 0, c, PlainG, 0.06);
                if (b.Hero) b.Blk(a + seg / 2.0 - 0.1, y + 0.4, z + 0.18, seg - 0.2, 0.7, 0.14, 0, c, PlainG, 0.06);
            }
        }
        b.Blk(0, 0, (-hz + 0.2 + z0) / 2, len - 2, RowY(0), z0 + hz - 0.2, 0, Charcoal, PlainG, 0.03);
        // the roof and its ribs
        double ry = fh + 1.6, ryF = fh - 1.5;
        Frame Across(double x) => new(new(x, 0, 0), new(0, 0, 1), new(0, 1, 0), new(-1, 0, 0));
        b.Ext([new(-hz - 0.4, ry + 0.8), new(hz + 0.2, ryF), new(hz + 0.2, ryF + 0.5), new(-hz - 0.4, ry + 1.5)], Across(hx), 0, len, Charcoal, MetalG, 0.03);
        b.Ext([new(-hz - 0.4, ry + 1.5), new(hz + 0.2, ryF + 0.5), new(hz + 0.2, ryF + 0.62), new(-hz - 0.4, ry + 1.62)], Across(hx), 0.2, len - 0.2, Steel, MetalG);
        if (b.Hero)
            for (var a = -hx + 2.25; a < hx - 1; a += 4.5)
            {
                b.Ext([new(-hz + 0.5, ry + 0.8), new(hz - 1, ryF), new(hz - 1, ryF - 0.4), new(-hz + 0.5, ry - 0.4)], Across(a + 0.15), 0, 0.3, Steel, MetalG);
                for (var z = -hz + 3; z < hz - 2; z += 4) b.Blk(a, ry - 1.8 - (z + hz) * 0.0, z, 0.2, 1.6, 0.2, 0, Steel, MetalG);
            }
        // the two ends
        double RoofUnder(double z) => ry + 0.8 + (ryF - ry - 0.8) * (z + hz + 0.4) / (2 * hz + 0.6);
        foreach (var sx in Signs)
        {
            var end = new Frame(new(sx * (hx - 0.4), 0, 0), new(0, 0, 1), new(0, 1, 0), new(sx, 0, 0));
            b.Ext([new(-hz, 0), new(z1, 0), new(z1, RoofUnder(z1) + 0.1), new(-hz, RoofUnder(-hz) + 0.1)], end, -0.3, 0.3, Charcoal, PlainG, 0.03);
        }
        var mh = p.H;
        foreach (var sx in Signs)
        {
            double mx = sx * (hx - 1.2), mz = hz - 1.0;
            b.Frus(mx, 0, mz, 0.45, 0.22, mh - 0.5, b.Sides(12), Steel, MetalG);
            b.Blk(mx, mh - 4.2, mz, 5.6, 0.3, 1.0, 0, Charcoal, MetalG);
            for (var u = 0; u < (b.Hero ? 5 : 2); u++)
                for (var j = 0; j < (b.Hero ? 3 : 1); j++)
                    b.Blk(mx - 2.4 + u * 1.2, mh - 3.9 + j * 0.74, mz - 0.5, 0.9, 0.7, 0.3, 0, 0xfff0c0, LitG);
            b.Frus(mx, mh - 0.5, mz, 0.12, 0, 0.5, 6, Steel, MetalG);
        }
        if (b.Hero)
            for (var a = -hx + 8; a < hx - 6; a += 16)
            {
                b.Frus(a, ryF, hz - 0.5, 0.07, 0.04, 8, 6, Steel, MetalG);
                b.Blk(a + 0.9, ryF + 6.8, hz - 0.5, 1.7, 1.1, 0.03, 0, 0x2f7a45);
            }
    }

    private static void FarStand(HeroBuilder b, HeroInput p)
    {
        b.Blk(0, 0, 0, p.Len, p.H * 0.5, p.Wid * 0.9, 0, Charcoal);
        b.Blk(0, p.H * 0.5, 0, p.Len, p.H * 0.1, p.Wid, 0, Steel, MetalG);
    }

    // --- Groninger Museum --------------------------------------------------------------------------------------------------

    private static readonly int[] Panel = [0xe8c23a, 0xd9568a, 0xc2392f, 0x3a6fb0, 0x4c9a6a, 0xe9e5dc, 0xe8c23a, 0xf0a030];

    // the parts along x in the table footprint's metres: x0, x1, height at k = 1
    private static readonly (double A, double B, double H)[] Parts = [(-70.5, -37.9, 13), (-27.9, 16.45, 9), (37.25, 70.5, 7)];

    private const double DrumX = 26.2, DrumZ = 0, DrumR = 5.4, DrumH = 18, TowerX = -6, TowerS = 14, TowerH = 25;

    private static void Clad(HeroBuilder b, Frame f, double a0, double a1, double y0, double y1, double cell, double seed, double hue)
    {
        int nx = (int)Math.Max(1, Jm.Round((a1 - a0) / cell)), ny = (int)Math.Max(1, Jm.Round((y1 - y0) / cell));
        double dx = (a1 - a0) / nx, dy = (y1 - y0) / ny;
        for (var i = 0; i < nx; i++)
            for (var j = 0; j < ny; j++)
            {
                var r = Jm.Hash2(seed + i * 1.7, j * 2.3 + seed * 0.3);
                if (r > 0.9 && b.Hero)
                {
                    b.Fbox(f, a0 + i * dx + 0.2, a0 + (i + 1) * dx - 0.2, y0 + j * dy + 0.3, y0 + (j + 1) * dy - 0.3, 0.01, 0.04, GlassColour,
                        Jm.Hash2(i, j) < 0.4 ? LitG : GlassG);
                    continue;
                }
                var c = Panel[(int)Math.Floor(Jm.Hash2(i * 3.1 + seed, j * 1.3 + hue) * Panel.Length)];
                b.Fbox(f, a0 + i * dx + 0.04, a0 + (i + 1) * dx - 0.04, y0 + j * dy + 0.04, y0 + (j + 1) * dy - 0.04, 0,
                    0.05 + (b.Hero ? r * 0.04 : 0), c, PlainG, 0.05);
            }
    }

    private static void CladRing(HeroBuilder b, List<V2> ring, double y0, double y1, double cell, double seed, double[]? skipX = null)
    {
        for (var i = 0; i < ring.Count; i++)
        {
            var f = EdgeFrame(ring, i);
            if (f.Len < 1.2) continue;
            if (skipX is not null && Math.Abs(f.U.X) < 0.05 && skipX.Any(x => Math.Abs(f.O.X - x) < 0.3)) continue;
            Clad(b, f, 0.1, f.Len - 0.1, y0, y1, cell, seed + i * 7, seed);
        }
    }

    private static void Museum(HeroBuilder b, HeroInput p)
    {
        double k = p.H / 32, sx = p.Len / 140, sz = p.Wid / 46.8;
        var cell = b.Hero ? 1.8 : 6;
        var ring = Simplify(Outline("museum", p), 0.3);
        var floor = 4.5 * k;
        if (p.P.TryGetProperty("passage", out var passage))
        {
            double wx0 = passage.GetProperty("x0").GetDouble() * sx, wx1 = passage.GetProperty("x1").GetDouble() * sx,
                wh = passage.GetProperty("h").GetDouble();
            foreach (var (a, c) in (ReadOnlySpan<(double, double)>)[(double.NegativeInfinity, wx0), (wx1, double.PositiveInfinity)])
            {
                if (ClipX(ring, a, c) is not { } half) continue;
                Prism(b, half, 0, floor, White);
                CladRing(b, half, 0.3, floor - 0.2, cell, 3, [wx0, wx1]);
            }
            if (ClipX(ring, wx0, wx1) is { } over) Prism(b, over, wh, floor, White);
        }
        else
        {
            Prism(b, ring, 0, floor, White);
            CladRing(b, ring, 0.3, floor - 0.2, cell, 3);
        }
        for (var pi = 0; pi < Parts.Length; pi++)
        {
            var (a, c, h) = Parts[pi];
            var part = ClipX(ring, a * sx, c * sx);
            if (part is null || OffsetSafe(part, -0.05) is not { } inner) continue;
            Prism(b, inner, floor - 0.3, h * k, White);
            CladRing(b, inner, floor, h * k - 0.1, cell, 11 + pi * 13, [a * sx, c * sx]);
        }
        // roof wedges over the west pavilion
        double west0 = Parts[0].A * sx + 2, west1 = Parts[0].B * sx - 2, ww = 26 * sz;
        foreach (var (y, rh, col, tilt, f0, f1) in (ReadOnlySpan<(double, double, int, double, double, double)>)
            [(13 * k, 6 * k, 0x3a6fb0, 0, 0, 1), (18 * k, 5 * k, 0xc2392f, 0.25, 0.15, 0.6)])
        {
            double x0 = west0 + (west1 - west0) * f0, x1 = west0 + (west1 - west0) * f1;
            b.Ext([new(-ww / 2, 0), new(ww / 2, 0), new(ww / 2 - ww * (0.2 + tilt), rh), new(-ww / 2, rh * 0.55)],
                new Frame(new(x1, y - 0.1, 0), new(0, 0, 1), new(0, 1, 0), new(-1, 0, 0)), 0, x1 - x0, col, MetalG, 0.04);
        }
        // the gold-yellow tower
        double ts = TowerS * Math.Min(sx, sz), tx = TowerX * sx, th = TowerH * k;
        List<V2> tower = [new(tx - ts / 2, -ts / 2), new(tx + ts / 2, -ts / 2), new(tx + ts / 2, ts / 2), new(tx - ts / 2, ts / 2)];
        Prism(b, tower, Parts[1].H * k - 0.3, th, White);
        CladRing(b, tower, Parts[1].H * k, th - 0.1, cell, 41);
        b.Ext([new(-ts / 2 - 0.4, 0), new(ts / 2 + 0.4, 0), new(ts / 2 * 0.55, p.H - th), new(-ts / 2 - 0.4, (p.H - th) * 0.6)],
            new Frame(new(tx + ts / 2 + 0.4, th - 0.05, 0), new(0, 0, 1), new(0, 1, 0), new(-1, 0, 0)), 0, ts + 0.8, 0xd9568a, MetalG, 0.04);
        // the drum
        double dr = DrumR * Math.Min(sx, sz), dx = DrumX * sx;
        b.Frus(dx, floor - 0.3, DrumZ, dr, dr, DrumH * k - floor + 0.3, b.Sides(20), 0xaab0b6, PlainG, 0, 0.05);
        if (b.Hero)
            for (var i = 0; i < 18; i++)
            {
                double a = i * 0.7, y = floor + 1 + i * (DrumH * k - floor - 3) / 18;
                b.Blk(dx + Jm.Cos(a) * (dr + 0.03), y, Jm.Sin(a) * (dr + 0.03), 0.08, 1.1, 2.0, -a, GlassColour, i % 3 != 0 ? GlassG : LitG);
            }
        b.Frus(dx, DrumH * k, DrumZ, dr + 0.4, dr + 0.4, 0.5, b.Sides(20), Gold, MetalG);
    }

    private static void FarMuseum(HeroBuilder b, HeroInput p)
    {
        double k = p.H / 32, sx = p.Len / 140, sz = p.Wid / 46.8;
        var ring = Simplify(Outline("museum", p), 1.5);
        Prism(b, ring, 0, 9 * k, 0xe9e5dc);
        double ts = TowerS * Math.Min(sx, sz), tx = TowerX * sx;
        b.Blk(tx, 0, 0, ts, p.H, ts, 0, 0xe8c23a);
    }

    // --- Forum Groningen -----------------------------------------------------------------------------------------------------

    private static readonly V2[] ForumPlan =
    [
        new(-40.76, -11.59), new(-39.55, 5.06), new(-31.09, 8.13), new(-17.55, 13.07), new(-1.03, 18.9), new(40.71, 18.86),
        new(39.08, -4.55), new(-1.19, -18.84), new(-13.85, -16.59),
    ];

    private const double OutLen = 81.47, OutWid = 37.74;
    private const int ForumStone = 0xd2c5ac, ForumStoneDark = 0xbcae95, ForumStoneLight = 0xe0d5bf;

    private static List<V2> ForumOutline(HeroInput p)
    {
        double sx = p.Len / OutLen, sz = p.Wid / OutWid;
        return Ccw(ForumPlan.Select(q => new V2(q.X * sx, q.Y * sz)).ToList());
    }

    private static List<V2> Inset(List<V2> ring, double sx, double sz, double dx, double dz) =>
        ring.Select(q => new V2(q.X * sx + dx, q.Y * sz + dz)).ToList();

    private static List<V2> PlinthRing(List<V2> ring, HeroInput p) => Inset(ring, 0.92, 0.82, 1.6 * (p.Len / OutLen), -1.5 * (p.Wid / OutWid));

    private static List<V2> CrownRing(List<V2> ring, HeroInput p) => Inset(ring, 0.84, 0.8, 4.0 * (p.Len / OutLen), 0);

    private static Func<double, double> RoofLine(List<V2> ring, double k)
    {
        double a = ring.Min(q => q.X), c = ring.Max(q => q.X);
        return x => (45.5 + 3.5 * ((x - a) / (c - a))) * k;
    }

    // the Forum's own edge frame: the normal away from the middle of the model
    private static Frame ForumEdge(List<V2> ring, int i)
    {
        V2 a = ring[i], b = ring[(i + 1) % ring.Count];
        return WallFrame(a.X, a.Y, b.X, b.Y);
    }

    private static bool ForumLit(double a, double b) => Jm.Hash2(a * 0.37 + 11, b * 0.61 + 5) < 0.3;

    private static void Facade(HeroBuilder b, List<V2> ring, double y0, double y1, int floors)
    {
        var fh = (y1 - y0) / floors;
        for (var i = 0; i < ring.Count; i++)
        {
            var f = ForumEdge(ring, i);
            var len = f.Len;
            if (len < 3) continue;
            var tallAbove = new List<(double From, double To)>();
            for (var floor = 0; floor < floors; floor++)
            {
                var tallHere = tallAbove;
                tallAbove = [];
                var fy = y0 + floor * fh;
                b.Fbox(f, 0, len, fy - 0.14, fy + 0.14, 0, 0.16, ForumStoneDark, PlainG, 0.03);
                double a = 0.8;
                var k = 0;
                while (a < len - 1.6)
                {
                    var h0 = Jm.Hash2(i * 13.1 + floor * 3.7 + k * 1.9, 4.2 + a * 0.13);
                    var w = Math.Min(len - 0.8 - a, b.Hero ? 1.3 + h0 * 2.8 : 2.2 + h0 * 3.4);
                    if (w < 0.9) break;
                    var blocked = false;
                    foreach (var (t0, t1) in tallHere)
                        if (a < t1 + 0.3 && a + w > t0 - 0.3)
                        {
                            a = t1 + 0.9;
                            blocked = true;
                            break;
                        }
                    if (blocked)
                    {
                        k++;
                        continue;
                    }
                    var tall = floor < floors - 1 && Jm.Hash2(a * 0.7 + i, floor * 1.3 + 2) < 0.12;
                    if (tall) tallAbove.Add((a, a + w));
                    double wy0 = fy + 0.55, wy1 = fy + (tall ? 2 : 1) * fh - 0.55;
                    var on = ForumLit(i * 7 + a, floor);
                    b.Fbox(f, a, a + w, wy0, wy1, 0, 0.06, on ? 0xfff0c0 : GlassLight, on ? LitG : GlassG);
                    if (b.Hero)
                    {
                        for (var m = a + 1.25; m < a + w - 0.4; m += 1.25) b.Fbox(f, m - 0.04, m + 0.04, wy0, wy1, 0.06, 0.12, Charcoal, MetalG);
                        b.Fbox(f, a, a + w, wy0 + (wy1 - wy0) * 0.62, wy0 + (wy1 - wy0) * 0.62 + 0.07, 0.06, 0.12, Charcoal, MetalG);
                        b.Fbox(f, a - 0.18, a + w + 0.18, wy0 - 0.12, wy0, 0, 0.22, ForumStoneLight, PlainG, 0.03);
                        b.Fbox(f, a - 0.18, a, wy0, wy1, 0, 0.22, ForumStoneLight, PlainG, 0.03);
                        b.Fbox(f, a + w, a + w + 0.18, wy0, wy1, 0, 0.22, ForumStoneLight, PlainG, 0.03);
                        b.Fbox(f, a - 0.18, a + w + 0.18, wy1, wy1 + 0.16, 0, 0.22, ForumStoneLight, PlainG, 0.03);
                    }
                    a += w + 0.9 + Jm.Hash2(k * 2.3 + i, floor + a) * (b.Hero ? 1.4 : 2.2);
                    k++;
                }
            }
        }
    }

    // glass bands on the leaning facets of the crown
    private static void CrownGlass(HeroBuilder b, List<V2> low, double yb, List<V2> high, double[] yt, int i)
    {
        var j = (i + 1) % low.Count;
        V3 a0P = new(low[i].X, yb, low[i].Y), a1P = new(low[j].X, yb, low[j].Y), t0 = new(high[i].X, yt[i], high[i].Y), t1 = new(high[j].X, yt[j], high[j].Y);
        var len = Jm.Hypot(a1P.X - a0P.X, a1P.Z - a0P.Z);
        if (len < 6) return;
        V3 u = new((a1P.X - a0P.X) / len, 0, (a1P.Z - a0P.Z) / len);
        V3 mb = new((a0P.X + a1P.X) / 2, yb, (a0P.Z + a1P.Z) / 2), mt = new((t0.X + t1.X) / 2, (t0.Y + t1.Y) / 2, (t0.Z + t1.Z) / 2);
        var v = mt - mb;
        var du = v.X * u.X + v.Z * u.Z;
        v = new(v.X - du * u.X, v.Y, v.Z - du * u.Z);
        var s = Jm.Hypot(v.X, v.Y, v.Z);
        v = new(v.X / s, v.Y / s, v.Z / s);
        var f = Frame.Of(a0P, u, v);
        if (f.N.X * mb.X + f.N.Z * mb.Z < 0) f = Frame.Of(a1P, new(-u.X, 0, -u.Z), v);
        double Along(V3 p) => (p.X - f.O.X) * f.U.X + (p.Z - f.O.Z) * f.U.Z;
        double a0 = Math.Max(1.2, Math.Min(Along(t0), Along(t1)) + 1.2), a1 = Math.Min(len - 1.2, Math.Max(Along(t0), Along(t1)) - 1.2);
        if (a1 - a0 < 2) return;
        foreach (var (s0, s1) in (ReadOnlySpan<(double, double)>)[(0.18, 0.36), (0.56, 0.7)])
        {
            var on = ForumLit(i * 3 + s0 * 10, yt[i]);
            b.Fbox(f, a0, a1, s * s0, s * s1, 0.08, 0.15, on ? 0xfff0c0 : GlassLight, on ? LitG : GlassG);
            if (b.Hero)
                for (var m = a0 + 1.5; m < a1 - 0.5; m += 1.5) b.Fbox(f, m - 0.05, m + 0.05, s * s0, s * s1, 0.15, 0.2, Charcoal, MetalG);
        }
    }

    private static void Forum(HeroBuilder b, HeroInput p)
    {
        var k = p.H / 49;
        var plan = ForumOutline(p);
        double yP = 8.4 * k, yK = 12.6 * k, yC = 33.6 * k;
        var n = plan.Count;
        var plinth = PlinthRing(plan, p);
        Loft(b, plinth, Level(n, 0), plinth, Level(n, yP), GlassLight, GlassG, 0);
        Loft(b, plinth, Level(n, yP - 0.05), plan, Level(n, yK), ForumStoneDark, PlainG);
        for (var i = 0; i < n; i++)
        {
            var f = ForumEdge(plinth, i);
            if (f.Len < 2) continue;
            var step = b.Hero ? 1.8 : 4.5;
            for (var a = step / 2; a < f.Len - 0.2; a += step) b.Fbox(f, a - 0.06, a + 0.06, 0, yP, 0, 0.14, Charcoal, MetalG);
            b.Fbox(f, 0, f.Len, 4.2 * k, 4.2 * k + 0.12, 0, 0.14, Charcoal, MetalG);
        }
        Loft(b, plan, Level(n, yK - 0.05), plan, Level(n, yC), ForumStone, PlainG);
        Facade(b, plan, yK, yC, 5);
        var crown = CrownRing(plan, p);
        var roofY = RoofLine(crown, k);
        var yT = crown.Select(q => roofY(q.X)).ToArray();
        Loft(b, plan, Level(n, yC - 0.05), crown, yT, ForumStoneLight, PlainG);
        for (var i = 0; i < n; i++) CrownGlass(b, plan, yC, crown, yT, i);
        for (var i = 0; i < n; i++)
        {
            var j = (i + 1) % n;
            var f = ForumEdge(crown, i);
            if (f.Len < 0.5) continue;
            var startI = Jm.Hypot(f.O.X - crown[i].X, f.O.Z - crown[i].Y) < 1e-6;
            double ys = startI ? yT[i] : yT[j], ye = startI ? yT[j] : yT[i];
            f = f with { O = new(f.O.X, ys, f.O.Z) };
            b.Ext([new(0, -0.2), new(f.Len, ye - ys - 0.2), new(f.Len, ye - ys + 0.9), new(0, 0.9)], f, -0.35, 0, ForumStoneDark, PlainG, 0.03);
        }
        var east = crown.Max(q => q.X);
        double sl = p.Len / OutLen, sw = p.Wid / OutWid;
        double tx1 = east - 5 * sl, tx0 = tx1 - 16 * sl, tz0 = -3 * sw, tz1 = 11 * sw;
        var top = roofY(east);
        List<V2> deck = [new(tx0, tz0), new(tx1, tz0), new(tx1, tz1), new(tx0, tz1)];
        Loft(b, deck, deck.Select(q => roofY(q.X) - 0.4).ToArray(), deck, Level(4, top), Wood, PlainG, 0.05);
        foreach (var z in (ReadOnlySpan<double>)[tz0 + 0.04, tz1 - 0.04]) b.Blk((tx0 + tx1) / 2, top, z, tx1 - tx0, 1.1, 0.08, 0, GlassLight, GlassG);
        b.Blk(tx0 + 0.04, top, (tz0 + tz1) / 2, 0.08, 1.1, tz1 - tz0 - 0.2, 0, GlassLight, GlassG);
        if (b.Hero)
            for (var a = tx0 + 2; a < tx1 - 1.5; a += 3.5) b.Blk(a, top, (tz0 + tz1) / 2, 1.4, 0.55, 1.4, 0, Green, PlainG, 0.1);
    }

    private static void FarForum(HeroBuilder b, HeroInput p)
    {
        var k = p.H / 49;
        var plan = ForumOutline(p);
        var crown = CrownRing(plan, p);
        var roofY = RoofLine(crown, k);
        var n = plan.Count;
        Loft(b, PlinthRing(plan, p), Level(n, 0), plan, Level(n, 12.6 * k), ForumStoneDark, PlainG);
        Loft(b, plan, Level(n, 12.6 * k - 0.05), crown, crown.Select(q => roofY(q.X)).ToArray(), ForumStone, PlainG);
    }
}
