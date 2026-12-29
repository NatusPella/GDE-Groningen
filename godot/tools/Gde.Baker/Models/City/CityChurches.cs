using static Gde.Baker.Models.HeroKit;
using static Gde.Baker.Models.OutlineKit;

namespace Gde.Baker.Models;

/// <summary>The towers and churches of the city (martinitoren.js, martinichurch.js, deraachurch.js, peperbus.js).</summary>
internal sealed class CityChurches : IModelPackage
{
    private const int PlainG = HeroBuilder.Plain, BrickG = HeroBuilder.Brick, MetalG = HeroBuilder.Metal;

    public void Register(ModelRegistry models)
    {
        models.Hero("hero:martinitoren", Martinitoren, FarTower);
        models.Hero("hero:martinikerk", Martinikerk, FarMartinikerk);
        models.Hero("hero:deraakerk", DerAa, FarDerAa);
        models.Hero("hero:peperbus", Peperbus, FarPeperbus);
    }

    private static void FarTower(HeroBuilder b, HeroInput p)
    {
        var t = Math.Min(p.Len, p.Wid) * 0.8;
        b.Blk(0, 0, 0, t, p.H * 0.5, t, 0, BrickColour, BrickG);
        b.Frus(0, p.H * 0.5, 0, t * 0.45, t * 0.45, p.H * 0.17, 8, Sandstone, PlainG, Jm.Pi / 8);
        b.Frus(0, p.H * 0.67, 0, t * 0.4, 0.5, p.H * 0.33, 8, Lead, MetalG, Jm.Pi / 8);
    }

    private static Frame[] Walls(double x, double z, double h) =>
    [
        WallFrame(x - h, z - h, x + h, z - h, new(x, z)), WallFrame(x + h, z - h, x + h, z + h, new(x, z)),
        WallFrame(x - h, z + h, x + h, z + h, new(x, z)), WallFrame(x - h, z - h, x - h, z + h, new(x, z)),
    ];

    // --- Martinitoren ------------------------------------------------------------------------------------------------------

    private static void Martinitoren(HeroBuilder b, HeroInput p)
    {
        const int weathered = 0xb7a98c;
        double t = Math.Min(p.Len, p.Wid) * 0.9, hw = t / 2, k = p.H / 97;
        double Y(double m) => m * k;
        b.Blk(0, 0, 0, t, Y(3), t, 0, Stone, PlainG, 0.04);
        const double inset = 0.3;
        ReadOnlySpan<(double A, double B, int I, int Colour, int Group)> stages =
            [(3, 27, 0, BrickColour, BrickG), (27, 44, 1, weathered, PlainG), (44, 62, 2, weathered, PlainG)];
        double top = 0;
        foreach (var (a, c2, i, colour, group) in stages)
        {
            var h = hw - inset - i * 0.15;
            foreach (var f in Shaft(b, 0, 0, h, h, Y(a), Y(c2), colour, group))
            {
                Courses(b, f, 0.5, f.Len - 0.5, Y(a) + 0.2, Y(c2) - 1.4, step: 1.1, colour: BrickDark);
                const int cols = 2;
                var span = f.Len / cols;
                for (var c = 0; c < cols; c++)
                    for (var r = 0; r < 2; r++)
                    {
                        double wy = Y(a) + Y(c2 - a) / 2 * r + Y(c2 - a) * 0.12, wh = Y(c2 - a) * 0.34;
                        WindowPane(b, f, span * (c + 0.5) - 0.9, wy, 1.8, wh, Opening.Pointed, -0.09, sill: true, mullion: true);
                    }
                Cornice(b, f, 0, f.Len, Y(c2) - 0.9, h: 0.7, d: 0.55, dentil: 0.36);
            }
            foreach (var sx in (ReadOnlySpan<int>)[-1, 1])
                foreach (var sz in (ReadOnlySpan<int>)[-1, 1])
                {
                    b.Blk(sx * (h + 0.1), Y(a), sz * (h + 0.1), 1.1, Y(c2 - a) * 0.96, 1.1, 0, colour, group, 0.06);
                    b.Blk(sx * (h + 0.25), Y(a), sz * (h + 0.25), 0.7, Y(c2 - a) * 0.72, 0.7, 0, Stone, PlainG, 0.04);
                }
            top = h;
        }
        // clock faces
        foreach (var f in ShaftFrames(0, 0, top, top))
        {
            Disc(b, f, f.Len / 2, Y(56), 2.6, 0, 0.14, White, PlainG, b.Sides(28));
            Disc(b, f, f.Len / 2, Y(56), 2.9, -0.02, 0.07, Gold, MetalG, b.Sides(28));
            if (!b.Hero) continue;
            for (var i = 0; i < 12; i++)
            {
                var a = i / 12.0 * Jm.Pi * 2;
                b.Fbox(f, f.Len / 2 + Jm.Cos(a) * 2.2 - 0.06, f.Len / 2 + Jm.Cos(a) * 2.2 + 0.06, Y(56) + Jm.Sin(a) * 2.2 - 0.06,
                    Y(56) + Jm.Sin(a) * 2.2 + 0.06, 0.14, 0.2, Dark);
            }
            b.Fbox(f, f.Len / 2 - 0.05, f.Len / 2 + 0.05, Y(56), Y(56) + 1.9, 0.2, 0.24, Dark);
            b.Fbox(f, f.Len / 2, f.Len / 2 + 1.2, Y(56) - 0.05, Y(56) + 0.05, 0.26, 0.3, Dark);
        }
        // gallery
        var gh = top + 0.55;
        b.Blk(0, Y(62), 0, gh * 2, 0.5, gh * 2, 0, Stone, PlainG, 0.03);
        Frame[] gallery = [WallFrame(-gh, -gh, gh, -gh), WallFrame(gh, -gh, gh, gh), WallFrame(-gh, gh, gh, gh), WallFrame(-gh, -gh, -gh, gh)];
        foreach (var f in gallery) Balustrade(b, f, 0.8, f.Len - 0.8, Y(62) + 0.5, h: 0.95, depth: 0.3);
        foreach (var sx in (ReadOnlySpan<int>)[-1, 1])
            foreach (var sz in (ReadOnlySpan<int>)[-1, 1])
                Pinnacle(b, sx * gh, sz * gh, Y(62) + 0.5, 4.2 * k + 0.6, 0.4);
        // octagonal stage
        double ap = top * 0.78, radius = ap / Jm.Cos(Jm.Pi / 8);
        const int n = 8;
        b.Frus(0, Y(62.5), 0, radius, radius, Y(72 - 62.5), n, Sandstone, PlainG, Jm.Pi / 8, 0.04);
        var verts = new V2[n];
        for (var i = 0; i < n; i++)
        {
            var a = Jm.Pi / 8 + (double)i / n * Jm.Pi * 2;
            verts[i] = new(Jm.Cos(a) * radius, Jm.Sin(a) * radius);
        }
        for (var i = 0; i < n; i++)
        {
            V2 a = verts[i], c = verts[(i + 1) % n];
            var f = WallFrame(a.X, a.Y, c.X, c.Y);
            Louvre(b, f, f.Len / 2, Y(67), 1.9 * (radius / 5), Y(6), depth: -0.09);
            Courses(b, f, 0.3, f.Len - 0.3, Y(62.7), Y(65), step: 0.8, colour: Sandstone);
            Courses(b, f, 0.3, f.Len - 0.3, Y(70.4), Y(71.8), step: 0.8, colour: Sandstone);
            Cornice(b, f, 0, f.Len, Y(72) - 0.7, h: 0.7, d: 0.5, colour: Stone);
        }
        // balustrade ring and the open lantern
        b.Frus(0, Y(72), 0, radius + 0.35, radius + 0.35, 0.45, n, Stone, PlainG, Jm.Pi / 8);
        for (var i = 0; i < n; i++)
        {
            V2 a = verts[i], c = verts[(i + 1) % n];
            var f = WallFrame(a.X * 1.07, a.Y * 1.07, c.X * 1.07, c.Y * 1.07);
            Balustrade(b, f, 0.3, f.Len - 0.3, Y(72) + 0.45, h: 0.9, depth: 0.25);
        }
        var r2 = radius * 0.62;
        b.Frus(0, Y(72.45), 0, r2 * 0.85, r2 * 0.85, Y(9), b.Sides(12), GlassLight, HeroBuilder.Lit, 0);
        for (var i = 0; i < 8; i++)
        {
            var a = i / 8.0 * Jm.Pi * 2 + Jm.Pi / 8;
            b.Frus(Jm.Cos(a) * r2, Y(72.45), Jm.Sin(a) * r2, 0.28, 0.24, Y(9.2), b.Sides(10), CopperDark, MetalG, 0, 0.04);
            if (b.Hero) Pinnacle(b, Jm.Cos(a) * r2, Jm.Sin(a) * r2, Y(81.6), 1.4, 0.26);
        }
        b.Frus(0, Y(81.6), 0, r2 + 0.5, r2 + 0.5, 0.5, n, Copper, MetalG, Jm.Pi / 8);
        // spire
        var sr = r2 + 0.3;
        b.Frus(0, Y(82.1), 0, sr, 0.9, Y(12.5), n, Copper, MetalG, Jm.Pi / 8, 0.05);
        for (var i = 0; i < n; i++)
        {
            var a = (double)i / n * Jm.Pi * 2 + Jm.Pi / 8 * 0 + 0;
            double ax = Jm.Cos(a) * sr / Jm.Cos(Jm.Pi / 8) * Jm.Cos(Jm.Pi / 8), az = Jm.Sin(a) * sr / Jm.Cos(Jm.Pi / 8) * Jm.Cos(Jm.Pi / 8);
            Crockets(b, ax, Y(82.1), az, Jm.Cos(a) * 0.9, Y(94.6), Jm.Sin(a) * 0.9, 16, 0.38);
            var b2 = a + Jm.Pi / 8;
            b.Blk(Jm.Cos(b2) * sr * 0.86, Y(83.0), Jm.Sin(b2) * sr * 0.86, 0.9, Y(2.2), 0.9, b2, Sandstone);
            b.Frus(Jm.Cos(b2) * sr * 0.86, Y(85.2), Jm.Sin(b2) * sr * 0.86, 0.75, 0, Y(1.3), 4, Copper, MetalG, b2 + Jm.Pi / 4);
        }
        b.Frus(0, Y(94.6), 0, 0.8, 0.8, Y(0.5), b.Sides(12), Stone);
        b.Frus(0, Y(95.1), 0, 0.55, 0.55, Y(1.0), b.Sides(14), Gold, MetalG);
        b.Frus(0, Y(96.1), 0, 0.1, 0, Y(0.9), 6, Gold, MetalG);
    }

    // --- Martinikerk -------------------------------------------------------------------------------------------------------

    private static void Martinikerk(HeroBuilder b, HeroInput p)
    {
        var k = p.H / 36.2;
        var ring = Simplify(Outline("martinikerk", p), 0.35);
        var eave = 15 * k;
        const double inset = 17, pitch = 0.9;
        ChurchOn(b, ring, eave, inset, pitch, 11 * k);
        // the west front by the tower: the longest wall facing +x
        Frame? front = null;
        for (var i = 0; i < ring.Count; i++)
        {
            var f = EdgeFrame(ring, i);
            if (f.N.X > 0.85 && (front is null || f.Len > front.Len)) front = f;
        }
        if (front is not null && b.Hero)
        {
            WindowPane(b, front, front.Len / 2 - 2.2, 3.5, 4.4, Math.Min(12, eave - 4.5), Opening.Pointed, -0.12, mullion: false);
            for (var i = 1; i < 5; i++)
                b.Fbox(front, front.Len / 2 - 2.2 + i * 0.88 - 0.05, front.Len / 2 - 2.2 + i * 0.88 + 0.05, 3.7, Math.Min(14.5, eave - 1), 0.1, 0.2, Stone);
        }
        // the spirelet over the crossing
        var (x, z) = Centroid(ring);
        double fy = eave + pitch * Math.Min(inset, EdgeDistance(ring, x, z)) - 2.5, sp = p.H - (fy + 2.4) - 1.5;
        b.Frus(x, fy, z, 3.4, 2.6, 2.4, b.Sides(8), Lead, MetalG, Jm.Pi / 8);
        b.Frus(x, fy + 2.4, z, 2.5, 0.35, sp, b.Sides(8), Copper, MetalG, Jm.Pi / 8, 0.04);
        b.Frus(x, fy + 2.4 + sp, z, 0.5, 0.5, 0.5, 8, Gold, MetalG);
        b.Frus(x, fy + 2.9 + sp, z, 0.08, 0, 1.0, 6, Gold, MetalG);
        if (!b.Hero) return;
        for (var i = 0; i < 8; i++)
        {
            var a = Jm.Pi / 8 + i / 8.0 * Jm.Pi * 2;
            Pinnacle(b, x + Jm.Cos(a) * 2.7, z + Jm.Sin(a) * 2.7, fy, 2.2, 0.28);
        }
    }

    private static void FarMartinikerk(HeroBuilder b, HeroInput p)
    {
        var ring = Simplify(Outline("martinikerk", p), 2.5);
        var y = 22 * (p.H / 36.2);
        Prism(b, ring, 0, y, BrickColour, BrickG);
        var (x, z) = Centroid(ring);
        b.Frus(x, y, z, 3, 0, p.H - y, 6, Copper, MetalG);
    }

    // --- Der Aa-kerk -------------------------------------------------------------------------------------------------------

    private static void DerAa(HeroBuilder b, HeroInput p)
    {
        const int ochre = 0xd6b35e;
        double len = p.Len, wid = p.Wid, k = p.H / 72.8;
        var ring = Simplify(Outline("deraakerk", p), 0.35);
        double tw = Math.Min(wid * 0.34, 13), tx = -len / 2 + tw / 2;
        var west = ring.Where(q => q.X < -len / 2 + 4).Select(q => q.Y).ToList();
        var tz = west.Count > 0 ? (west.Min() + west.Max()) / 2 : 0;
        var eave = 14 * k;
        ChurchOn(b, ring, eave, 14, 0.95, 9 * k, skip: (f, a) => Jm.Hypot(f.O.X + f.U.X * a - tx, f.O.Z + f.U.Z * a - tz) < tw * 0.75);
        ReadOnlySpan<(double A, double B)> stages = [(0.9, 18), (18, 31), (31, 41)];
        var h = tw / 2 - 0.3;
        foreach (var (a, c) in stages)
        {
            b.Blk(tx, a * k, tz, tw - 0.6, (c - a) * k, tw - 0.6, 0, BrickColour, BrickG, 0.05);
            foreach (var f in Walls(tx, tz, h))
            {
                Courses(b, f, 0.1, f.Len - 0.1, a * k + 0.2, c * k - 1, step: 1.0);
                WindowPane(b, f, f.Len / 2 - 0.9, a * k + (c - a) * k * 0.28, 1.8, (c - a) * k * 0.5, Opening.Pointed, -0.09, sill: true);
                Cornice(b, f, 0, f.Len, c * k - 0.6, h: 0.6, d: 0.5);
            }
        }
        var belfry = Walls(tx, tz, h);
        b.Blk(tx, 41 * k, tz, tw - 0.6, 7 * k, tw - 0.6, 0, ochre, PlainG, 0.04);
        foreach (var f in belfry)
        {
            Louvre(b, f, f.Len / 2, 42 * k, 2.2, 5 * k, depth: -0.09);
            Disc(b, f, f.Len / 2, 36 * k, 1.8, 0, 0.14, White, PlainG, b.Sides(24));
        }
        foreach (var sx in (ReadOnlySpan<int>)[-1, 1])
            foreach (var sz in (ReadOnlySpan<int>)[-1, 1])
                Turret(b, tx + sx * (h + 0.1), tz + sz * (h + 0.1), 41 * k, 48 * k, 0.55, wall: ochre, group: PlainG, roofH: 3.2);
        b.Frus(tx, 48 * k, tz, h * 1.02, h * 0.7, 0.6, 8, Stone, PlainG, Jm.Pi / 8);
        b.Frus(tx, 48.6 * k, tz, h * 0.75, 0.3, p.H - 48.6 * k - 1.2, b.Sides(8), Copper, MetalG, Jm.Pi / 8, 0.04);
        b.Frus(tx, p.H - 1.2, tz, 0.3, 0.3, 0.5, 8, Gold, MetalG);
        b.Frus(tx, p.H - 0.7, tz, 0.09, 0, 0.7, 6, Gold, MetalG);
        if (!b.Hero) return;
        for (var i = 0; i < 8; i++)
        {
            var a = Jm.Pi / 8 + i / 8.0 * Jm.Pi * 2;
            for (var j = 0; j < 9; j++)
            {
                var t = (j + 0.5) / 9;
                b.Blk(tx + Jm.Cos(a) * h * 0.75 * (1 - t), (48.6 + t * (p.H / k - 48.6 - 1.5)) * k, tz + Jm.Sin(a) * h * 0.75 * (1 - t),
                    0.3, 0.36, 0.3, a + Jm.Pi / 4, Stone);
            }
        }
    }

    private static void FarDerAa(HeroBuilder b, HeroInput p)
    {
        var ring = Simplify(Outline("deraakerk", p), 2.5);
        var k = p.H / 72.8;
        Prism(b, ring, 0, 19 * k, BrickColour, BrickG);
        double tw = Math.Min(p.Wid * 0.34, 13), tx = -p.Len / 2 + tw / 2;
        b.Blk(tx, 0, 0, tw * 0.8, 48 * k, tw * 0.8, 0, BrickColour, BrickG);
        b.Frus(tx, 48 * k, 0, tw * 0.4, 0, p.H - 48 * k, 6, Copper, MetalG);
    }

    // --- Sint-Jozefkathedraal ("de Peperbus") --------------------------------------------------------------------------------

    private const double TowerX = -20.6, TowerZ = 4.4, TowerR = 5.3, TowerLen = 55.6, TowerWid = 32.7;

    private static void Peperbus(HeroBuilder b, HeroInput p)
    {
        var k = p.H / 66;
        var body = Simplify(Outline("peperbus", p), 0.35);
        double tx = TowerX * (p.Len / TowerLen), tz = TowerZ * (p.Wid / TowerWid), radius = Math.Min(TowerR, 6.2);
        var eave = 12 * (p.H / 66);
        ChurchOn(b, body, eave, 9, 1.1, 6 * k, winW: 1.6, kind: Opening.Round,
            skip: (f, a) => Jm.Hypot(f.O.X + f.U.X * a - tx, f.O.Z + f.U.Z * a - tz) < radius + 1.5);
        int sides = b.Sides(16);
        var rr = radius / Jm.Cos(Jm.Pi / 16);
        b.Frus(tx, 0, tz, rr * 1.04, rr * 1.04, 1.2, sides, Sandstone, PlainG, Jm.Pi / 16);
        b.Frus(tx, 1.2, tz, rr, rr, 40 * k, sides, BrickColour, BrickG, Jm.Pi / 16, 0.05);
        var verts = new V2[sides];
        for (var i = 0; i < sides; i++)
        {
            var a = Jm.Pi / 16 + (double)i / sides * Jm.Pi * 2;
            verts[i] = new(tx + Jm.Cos(a) * rr, tz + Jm.Sin(a) * rr);
        }
        for (var i = 0; i < sides; i++)
        {
            V2 a = verts[i], c = verts[(i + 1) % sides];
            var f = WallFrame(a.X, a.Y, c.X, c.Y, new(tx, tz));
            Courses(b, f, 0.05, f.Len - 0.05, 1.4, 40 * k, step: 1.1);
            WindowPane(b, f, f.Len / 2 - 0.6, 4 * k, 1.2, 4.6 * k, Opening.Round, -0.09, sill: false);
        }
        b.Frus(tx, 41 * k, tz, rr + 0.5, rr + 0.5, 0.7, sides, Sandstone, PlainG, Jm.Pi / 16);
        b.Frus(tx, 41.7 * k, tz, rr * 0.96, rr * 0.96, 10 * k, sides, BrickColour, BrickG, Jm.Pi / 16, 0.05);
        for (var i = 0; i < sides; i++)
        {
            V2 a = verts[i], c = verts[(i + 1) % sides];
            var f = WallFrame(a.X * 0.96 + tx * 0.04, a.Y * 0.96 + tz * 0.04, c.X * 0.96 + tx * 0.04, c.Y * 0.96 + tz * 0.04, new(tx, tz));
            Louvre(b, f, f.Len / 2, 43.2 * k, 1.5, 6 * k, depth: -0.09, kind: Opening.Round);
        }
        b.Frus(tx, 51.7 * k, tz, rr + 0.7, rr + 0.7, 0.8, sides, Sandstone, PlainG, Jm.Pi / 16);
        if (b.Hero)
            for (var i = 0; i < sides; i++)
            {
                var a = verts[i];
                Pinnacle(b, tx + (a.X - tx) * 1.08, tz + (a.Y - tz) * 1.08, 52.5 * k, 2.2, 0.28);
            }
        b.Frus(tx, 52.5 * k, tz, rr * 0.9, 0.3, p.H - 52.5 * k - 2.0, b.Sides(16), SlateDark, PlainG, Jm.Pi / 16, 0.04);
        b.Frus(tx, p.H - 2.0, tz, 0.3, 0.3, 0.8, 8, Gold, MetalG);
        b.Frus(tx, p.H - 1.2, tz, 0.09, 0, 1.2, 6, Gold, MetalG);
    }

    private static void FarPeperbus(HeroBuilder b, HeroInput p)
    {
        var body = Simplify(Outline("peperbus", p), 2.5);
        Prism(b, body, 0, 15 * (p.H / 66), BrickColour, BrickG);
        double tx = TowerX * (p.Len / TowerLen), tz = TowerZ * (p.Wid / TowerWid);
        b.Frus(tx, 0, tz, TowerR, TowerR, p.H * 0.78, 8, BrickColour, BrickG);
        b.Frus(tx, p.H * 0.78, tz, TowerR, 0, p.H * 0.22, 8, SlateDark);
    }
}
