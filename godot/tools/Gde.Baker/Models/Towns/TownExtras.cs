using System.Text.Json;
using static Gde.Baker.Models.TownKit;

namespace Gde.Baker.Models;

/// <summary>What the extras of a town building are given (the ctx of ringBuild).</summary>
internal sealed record TownContext(TownBuilding D, TownRing E, double H, double WallTop, double UpperH, double NUp, double Pitch, bool Pitched)
{
    public TownLook L => D.Look;
}

/// <summary>Per kind of building what stands on the ring (herosteden_flats.js, _publiek.js, _hallen.js, _historisch.js).</summary>
internal static class TownExtras
{
    private const int PlainG = HeroBuilder.Plain, BrickG = HeroBuilder.Brick, MetalG = HeroBuilder.Metal, LitG = HeroBuilder.Lit;

    // blank sign panels: colours only, no text, no logos
    private static readonly int[] Panel = [0x4a7a8c, 0xb8553a, 0xd0a23a, 0x5f8a5a, 0x7a5a8c];

    public static void Flat(HeroBuilder b, TownContext c)
    {
        var (d, ring) = (c.D, c.E);
        var look = c.L.Raw;
        double fh = c.UpperH / c.NUp, bottom = c.L.Ground + c.L.Plinth;
        var bal = look.Get("balcony");
        if (bal.ValueKind == JsonValueKind.Object && b.Hero)
        {
            foreach (var e in ring.Edges.OrderByDescending(e => e.Len).Take(bal.Int("faces") ?? 2))
            {
                if (e.Len < 6) continue;
                int every = bal.Int("every") ?? 2, offset = bal.Int("offset") ?? 0;
                var centres = BayCentres(e.A0, e.Len, c.Pitch, c.L.WindowMargin).Where((_, i) => i % every == offset);
                var ys = new List<double>();
                for (var k = bal.Int("from") ?? 0; k < c.NUp; k++) ys.Add(bottom + k * fh + 0.02);
                Balconies(b, e.F, centres.Where(a => a > e.A0 + 1.4 && a < e.Len - 1.4).ToList(), ys, bal.Num("w") ?? c.L.WindowW + 1.0, bal.Num("d") ?? 1.2,
                    bal.Int("color") ?? HeroKit.White, bal.Int("rail") ?? HeroKit.Steel);
            }
        }
        // entrance on the street side
        var (ee, front) = PickFront(ring, d.Front, look.Int("entranceEdge"));
        if (ee.Len > 5)
            Entrance(b, ee.F, front ?? ee.Len * (look.Num("entranceAt") ?? 0.5), w: look.Num("entranceW") ?? 2.8, h: 2.6, canopyDepth: 2.4);
        // roof: lift overrun and stair head in the middle, a mast on top
        var (x0, x1, z0, z1) = d.Bounds;
        double cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ph = c.L.Parapet - 0.1;
        if (!c.Pitched) Plant(b, cx, cz, c.WallTop + 0.05, Math.Min(5.5, (x1 - x0) * 0.25), Math.Min(4, (z1 - z0) * 0.3), ph, c.L.WallColour);
        if (b.Hero && !c.Pitched) Mast(b, cx + 1.2, cz + 1.0, c.WallTop + 0.05 + ph, Math.Min(1.4, 0.02 * d.H));
    }

    private static (TownEdge Edge, double? Front) Street(TownContext c) => PickFront(c.E, c.D.Front, c.L.Raw.Int("frontEdge"));

    // a glazed projecting box on a wall frame (the foyer, the portal)
    private static void GlassBox(HeroBuilder b, Frame f, double a, double w, double h, double d, double ribs = 1.6)
    {
        b.Fbox(f, a - w / 2, a + w / 2, 0.1, h, 0.05, d, HeroKit.GlassColour, LitG);
        b.Fbox(f, a - w / 2 - 0.15, a + w / 2 + 0.15, h, h + 0.35, 0, d + 0.3, HeroKit.Charcoal, MetalG, 0.03);
        if (!b.Hero) return;
        for (var u = a - w / 2; u <= a + w / 2 + 0.01; u += ribs) b.Fbox(f, u - 0.04, u + 0.04, 0.1, h, d - 0.02, d + 0.1, HeroKit.Steel, MetalG);
        for (var y = 0.9; y < h; y += 1.2) b.Fbox(f, a - w / 2, a + w / 2, y, y + 0.06, d - 0.02, d + 0.08, HeroKit.Steel, MetalG);
        b.Fbox(f, a - w / 2, a + w / 2, 0.1, 0.5, d - 0.02, d + 0.1, HeroKit.Stone, PlainG, 0.03);
    }

    public static void Theater(HeroBuilder b, TownContext c)
    {
        var look = c.L.Raw;
        var (x0, x1, z0, z1) = c.D.Bounds;
        double w = x1 - x0, depth = z1 - z0;
        var (front, at) = Street(c);
        var colonnade = look.Get("colonnade");
        var foyer = at ?? front.Len * (look.Num("foyerAt") ?? 0.5);
        if (colonnade.ValueKind == JsonValueKind.Object)
        {
            Colonnade(b, front.F, front.A0 + 1, front.Len - 1, colonnade, c.L.Ground + c.L.Plinth);
            Entrance(b, front.F, foyer, w: 3.4, h: 2.7, canopyDepth: 0, step: true);
        }
        else
        {
            GlassBox(b, front.F, foyer, Math.Min(front.Len * 0.6, look.Num("foyerW") ?? 26), Math.Min(5.2, c.WallTop * 0.5), 3.2);
            Entrance(b, front.F, foyer + 6, w: 2.4, h: 2.5, canopyDepth: 0, step: true);
        }
        // the fly tower over the back of the main roof, up to the real height
        if (c.H - c.WallTop > 1.5)
        {
            double sx = w * (look.Num("flyW") ?? 0.42), sz = depth * (look.Num("flyD") ?? 0.5);
            double cx = look.Num("flyX") ?? (x0 + x1) / 2, cz = look.Num("flyZ") ?? z0 + sz / 2 + 1.5;
            var h = c.H - c.WallTop - 0.05;
            b.Blk(cx, c.WallTop + 0.05, cz, sx, h - 0.35, sz, 0, c.L.WallColour, c.L.Group, 0.05);
            b.Blk(cx, c.H - 0.35, cz, sx + 0.3, 0.35, sz + 0.3, 0, HeroKit.Stone, PlainG, 0.03);
            if (b.Hero)
                HeroKit.Courses(b, new Frame(new(cx - sx / 2, c.WallTop, cz + sz / 2), new(1, 0, 0), new(0, 1, 0), new(0, 0, 1), sx), 0.2, sx - 0.2, 0.2, h - 0.5,
                    step: 1.0);
        }
        if (!c.Pitched) Skylights(b, x0 + w * 0.15, x1 - w * 0.15, z1 - depth * 0.2, c.WallTop + 0.05, 4);
    }

    public static void Office(HeroBuilder b, TownContext c)
    {
        var look = c.L.Raw;
        var (x0, x1, z0, z1) = c.D.Bounds;
        var (front, at) = Street(c);
        var portal = at ?? front.Len * (look.Num("portalAt") ?? 0.5);
        GlassBox(b, front.F, portal, look.Num("portalW") ?? 9, Math.Min(c.L.Ground + 3.4, 7), 2.2, ribs: 1.5);
        Entrance(b, front.F, portal, w: 3.0, h: 2.7, canopyDepth: 0, step: true);
        if (!c.Pitched)
            Plant(b, (x0 + x1) / 2 + 3, (z0 + z1) / 2, c.WallTop + 0.05, Math.Min(7, (x1 - x0) * 0.2), Math.Min(5, (z1 - z0) * 0.3), c.L.Parapet - 0.1);
        if (b.Hero && !c.Pitched) Mast(b, (x0 + x1) / 2 - 3, (z0 + z1) / 2, c.WallTop + 0.05, Math.Min(1.4, c.D.H * 0.02));
    }

    public static void Hospital(HeroBuilder b, TownContext c)
    {
        var look = c.L.Raw;
        var (x0, x1, z0, z1) = c.D.Bounds;
        var (front, at) = Street(c);
        var portal = at ?? front.Len * (look.Num("portalAt") ?? 0.5);
        GlassBox(b, front.F, portal, look.Num("portalW") ?? 14, 5.0, 4.0, ribs: 1.8);
        if (look.Num("tents") is { } tents && tents != 0)
        {
            var f = front.F;
            for (var i = 0; i < tents; i++)
            {
                var a = portal + (i - (tents - 1) / 2) * 11;
                Tent(b, f.O.X + f.U.X * a + f.N.X * 9, f.O.Z + f.U.Z * a + f.N.Z * 9, 5.2, 2.8);
            }
        }
        else Canopy(b, front.F, portal, (look.Num("portalW") ?? 14) + 4, 4.6, 6.0, HeroKit.White);
        Entrance(b, front.F, portal, w: 3.2, h: 2.7, canopyDepth: 0, step: false);
        // roof plant: three rooms spread over the deck and a mast
        double w = x1 - x0, depth = z1 - z0, ph = c.L.Parapet - 0.1;
        foreach (var (fx, fz, sx, sz) in (ReadOnlySpan<(double, double, double, double)>)[(0.3, 0.5, 8, 5), (0.62, 0.35, 6, 4), (0.5, 0.7, 5, 4)])
            Plant(b, x0 + w * fx, z0 + depth * fz, c.WallTop + 0.05, Math.Min(sx, w * 0.15), Math.Min(sz, depth * 0.15), ph);
        if (b.Hero && !c.Pitched) Mast(b, x0 + w * 0.5, z0 + depth * 0.5, c.WallTop + 0.05, Math.Min(1.2, c.D.H * 0.02));
    }

    public static void School(HeroBuilder b, TownContext c)
    {
        var (x0, x1, z0, z1) = c.D.Bounds;
        var (front, at) = Street(c);
        Entrance(b, front.F, at ?? front.Len * (c.L.Raw.Num("entranceAt") ?? 0.5), w: 3.4, h: 2.7, canopyDepth: 3.0);
        if (!c.Pitched) Skylights(b, x0 + (x1 - x0) * 0.2, x1 - (x1 - x0) * 0.2, (z0 + z1) / 2, c.WallTop + 0.05, 5);
        if (!c.Pitched) Plant(b, x0 + (x1 - x0) * 0.8, z0 + (z1 - z0) * 0.3, c.WallTop + 0.05, 5, 3.5, c.L.Parapet - 0.1);
    }

    public static void Shop(HeroBuilder b, TownContext c)
    {
        var (x0, x1, z0, z1) = c.D.Bounds;
        double w = x1 - x0, depth = z1 - z0;
        // blank fascia panels above the shop fronts on the long walls, covered entrances
        var k = 0;
        foreach (var e in c.E.Edges.OrderByDescending(e => e.Len).Take(2))
        {
            var n = (int)Math.Max(1, Math.Floor(e.Len / 14));
            var fascia = c.L.Ground > 0 ? c.L.Ground + c.L.Plinth : c.WallTop - 0.4;
            for (var i = 0; i < n; i++)
            {
                var a = e.A0 + (e.Len - e.A0) * (i + 0.5) / n;
                if (b.Hero) b.Fbox(e.F, a - 3.0, a + 3.0, fascia - 1.0, fascia - 0.25, 0, 0.18, Panel[k++ % Panel.Length], PlainG, 0.03);
            }
            var entrances = (int)Math.Max(1, Jm.Round(e.Len / 45));
            for (var i = 0; i < entrances; i++) Entrance(b, e.F, e.A0 + (e.Len - e.A0) * (i + 0.5) / entrances, w: 3.6, h: 2.8, canopyDepth: 3.0);
        }
        if (!c.Pitched) Skylights(b, x0 + w * 0.12, x1 - w * 0.12, (z0 + z1) / 2, c.WallTop + 0.05, Math.Max(3, Jm.Round(w / 14)));
        if (!c.Pitched) Plant(b, x0 + w * 0.3, z0 + depth * 0.25, c.WallTop + 0.05, 6, 4, c.L.Parapet - 0.1);
        if (!c.Pitched) Plant(b, x0 + w * 0.7, z0 + depth * 0.75, c.WallTop + 0.05, 6, 4, c.L.Parapet - 0.1);
    }

    public static void Factory(HeroBuilder b, TownContext c)
    {
        var look = c.L.Raw;
        var (x0, x1, z0, z1) = c.D.Bounds;
        double w = x1 - x0, depth = z1 - z0, h = c.H;
        // dock doors along the longest wall
        var dock = look.Int("dockEdge") ?? LongestEdge(c.E);
        if (dock >= 0 && dock < c.E.Edges.Count)
        {
            var e = c.E.Edges[dock];
            var n = (int)Math.Max(2, Math.Min(14, Math.Floor(e.Len / 14)));
            for (var i = 0; i < n; i++)
            {
                var a = e.A0 + (e.Len - e.A0) * (i + 0.5) / n;
                b.Fbox(e.F, a - 1.7, a + 1.7, 0, 3.8, -0.2, 0.12, HeroKit.Dark, MetalG);
                if (b.Hero)
                    for (var y = 0.6; y < 3.7; y += 0.5) b.Fbox(e.F, a - 1.65, a + 1.65, y, y + 0.05, 0.1, 0.16, HeroKit.Steel, MetalG);
            }
        }
        if (!c.Pitched) Skylights(b, x0 + w * 0.1, x1 - w * 0.1, z0 + depth * 0.35, c.WallTop + 0.05, Math.Max(3, Jm.Round(w / 16)), w: 3, d: 3);
        if (!c.Pitched) Skylights(b, x0 + w * 0.1, x1 - w * 0.1, z0 + depth * 0.65, c.WallTop + 0.05, Math.Max(3, Jm.Round(w / 16)), w: 3, d: 3);
        // silos up to the real height, a chimney
        var silos = look.Get("silos");
        if (silos.ValueKind == JsonValueKind.Array)
            foreach (var s in silos.EnumerateArray())
            {
                double x = s.Num("x")!.Value, z = s.Num("z")!.Value, r = s.Num("r")!.Value;
                b.Frus(x, 0, z, r, r, h - 0.6, b.Sides(20), look.Int("silo") ?? HeroKit.Stone, PlainG, 0, 0.03);
                b.Frus(x, h - 0.6, z, r, 0.6, 0.6, b.Sides(20), HeroKit.Steel, MetalG);
                if (b.Hero)
                    for (var y = 2.0; y < h - 1; y += 2.4) b.Frus(x, y, z, r + 0.05, r + 0.05, 0.12, b.Sides(20), HeroKit.Steel, MetalG);
            }
        var chimney = look.Get("chimney");
        if (chimney.ValueKind == JsonValueKind.Object)
        {
            var r = chimney.Num("r")!.Value;
            b.Frus(chimney.Num("x")!.Value, 0, chimney.Num("z")!.Value, r, r * 0.6, h - 0.2, b.Sides(14), HeroKit.BrickDark, BrickG, 0, 0.04);
        }
    }

    public static void Hotel(HeroBuilder b, TownContext c)
    {
        var (front, at) = Street(c);
        Entrance(b, front.F, at ?? front.Len * 0.5, w: 3.4, h: 2.7, canopyDepth: 3.2);
    }

    public static void Sport(HeroBuilder b, TownContext c)
    {
        var look = c.L.Raw;
        var (x0, x1, z0, z1) = c.D.Bounds;
        double w = x1 - x0, depth = z1 - z0;
        var (front, at) = Street(c);
        var a = at ?? front.Len * (look.Num("lobbyAt") ?? 0.3);
        var lobby = look.Num("lobbyW") ?? 16;
        b.Fbox(front.F, a - lobby / 2, a + lobby / 2, 0.1, 4.6, 0.05, 2.6, HeroKit.GlassColour, LitG);
        b.Fbox(front.F, a - lobby / 2 - 0.3, a + lobby / 2 + 0.3, 4.6, 4.95, 0, 3.0, HeroKit.Steel, MetalG, 0.03);
        if (b.Hero)
            for (var u = a - lobby / 2; u <= a + lobby / 2 + 0.01; u += 1.6) b.Fbox(front.F, u - 0.04, u + 0.04, 0.1, 4.6, 2.55, 2.65, HeroKit.Steel, MetalG);
        Entrance(b, front.F, a, w: 3.2, h: 2.7, canopyDepth: 0, step: true);
        if (!c.Pitched) Skylights(b, x0 + w * 0.1, x1 - w * 0.1, z0 + depth * 0.5, c.WallTop + 0.05, Math.Max(4, Jm.Round(w / 10)), w: 2.4, d: 6, h: 0.7);
        if (!c.Pitched) Plant(b, x0 + w * 0.85, z0 + depth * 0.2, c.WallTop + 0.05, 6, 4, c.L.Parapet - 0.1);
    }

    // the canal houses of Appingedam with their hanging kitchens
    public static void Kitchen(HeroBuilder b, TownContext c)
    {
        var ring = c.E;
        // the water side: the long wall farthest from the street point, else the wall facing +z
        TownEdge? wall = null;
        if (c.D.Front is { } point)
        {
            double far = -1;
            foreach (var e in ring.Edges)
            {
                if (e.Len < 4) continue;
                double mx = e.F.O.X + e.F.U.X * e.Len / 2, mz = e.F.O.Z + e.F.U.Z * e.Len / 2, k = Jm.Hypot(mx - point.X, mz - point.Y);
                if (k > far)
                {
                    far = k;
                    wall = e;
                }
            }
        }
        wall ??= ring.Edges.Where(e => e.F.N.Z > 0.5).OrderByDescending(e => e.Len).FirstOrDefault() ?? ring.Edges[0];
        var n = (int)Math.Max(1, Math.Min(3, Jm.Round(wall.Len / 6)));
        var colour = c.L.Raw.Int("kitchen") ?? c.L.WallColour;
        for (var i = 0; i < n; i++)
        {
            double a = wall.A0 + (wall.Len - wall.A0) * (i + 0.5) / n, kw = Math.Min(3.0, (wall.Len - wall.A0) / n - 1.0), y0 = c.L.Ground + c.L.Plinth - 0.3;
            const double kh = 2.5, dp = 1.5;
            var f = wall.F;
            b.Fbox(f, a - kw / 2, a + kw / 2, y0, y0 + 0.16, 0, dp + 0.1, HeroKit.Wood, PlainG, 0.06);
            b.Fbox(f, a - kw / 2, a + kw / 2, y0 + 0.16, y0 + kh, dp - 0.12, dp, colour, PlainG, 0.05);
            b.Fbox(f, a - kw / 2, a - kw / 2 + 0.12, y0 + 0.16, y0 + kh, 0, dp, colour, PlainG, 0.05);
            b.Fbox(f, a + kw / 2 - 0.12, a + kw / 2, y0 + 0.16, y0 + kh, 0, dp, colour, PlainG, 0.05);
            b.Fbox(f, a - kw / 2 - 0.1, a + kw / 2 + 0.1, y0 + kh, y0 + kh + 0.14, -0.05, dp + 0.15, HeroKit.SlateDark, PlainG, 0.03);
            if (!b.Hero) continue;
            b.Fbox(f, a - kw * 0.32, a + kw * 0.32, y0 + 0.9, y0 + 1.9, dp - 0.04, dp + 0.04, HeroKit.GlassColour, LitG);
            b.Fbox(f, a - kw * 0.34, a + kw * 0.34, y0 + 0.86, y0 + 0.92, dp - 0.04, dp + 0.12, HeroKit.FrameColour, PlainG);
            foreach (var s in (ReadOnlySpan<int>)[-1, 1])
                b.Fbox(f, a + s * (kw / 2 - 0.2) - 0.08, a + s * (kw / 2 - 0.2) + 0.08, y0 - 1.6, y0, dp - 0.3, dp - 0.14, HeroKit.Wood, PlainG, 0.06);
            foreach (var s in (ReadOnlySpan<int>)[-1, 1])
                b.Fbox(f, a + s * (kw / 2 - 0.2) - 0.06, a + s * (kw / 2 - 0.2) + 0.06, y0 - 0.5, y0, 0, dp, HeroKit.Wood, PlainG);
        }
    }
}
