using static Gde.Baker.Models.HeroKit;
using static Gde.Baker.Models.OutlineKit;

namespace Gde.Baker.Models;

/// <summary>
/// The civic buildings of the city centre (goudkantoor.js, townhall.js, warehouse.js, theatre.js, prinsenhof.js,
/// academiegebouw.js, provincehouse.js).
/// </summary>
internal sealed class CityHalls : IModelPackage
{
    private const int PlainG = HeroBuilder.Plain, BrickG = HeroBuilder.Brick, GlassG = HeroBuilder.Glass, MetalG = HeroBuilder.Metal,
        LitG = HeroBuilder.Lit;

    public void Register(ModelRegistry models)
    {
        models.Hero("hero:goudkantoor", FitPlan(Goudkantoor), (b, p) => FarBlock(b, p.Len, p.Wid, p.H, 0.62, 0.22));
        models.Hero("hero:stadhuis", FitPlan(Stadhuis), (b, p) => FarBlock(b, p.Len, p.Wid, p.H, 0.58, 0.2));
        Action<HeroBuilder, HeroInput> farWarehouse = (b, p) => FarBlock(b, p.Len, p.Wid, p.H, 0.62, 0.3);
        models.Hero("hero:pakhuis", FitPlan(Warehouse), farWarehouse);
        models.Hero("hero:pakhuis-friesland", FitPlan(Warehouse), farWarehouse);
        models.Hero("hero:korenbeurs", (b, p) => Hall(b, p, "korenbeurs", 12, false), (b, p) => FarHall(b, p, "korenbeurs", false));
        models.Hero("hero:stadsschouwburg", (b, p) => Hall(b, p, "stadsschouwburg", 16.5, true), (b, p) => FarHall(b, p, "stadsschouwburg", true));
        models.Hero("hero:prinsenhof", Prinsenhof, FarPrinsenhof);
        models.Hero("hero:academiegebouw", Academy, FarAcademy);
        models.Hero("hero:provinciehuis", Province, FarProvince);
        models.Hero("hero:provinciehuis-nieuwbouw", NewWing, FarNewWing);
    }

    private static readonly int[] Signs = [-1, 1];

    private static V3 On(Frame f, double a, double n = 0) => new(f.O.X + f.U.X * a + f.N.X * n, 0, f.O.Z + f.U.Z * a + f.N.Z * n);

    private static Frame[] Walls(double x, double z, double h) =>
    [
        WallFrame(x - h, z - h, x + h, z - h, new(x, z)), WallFrame(x + h, z - h, x + h, z + h, new(x, z)),
        WallFrame(x - h, z + h, x + h, z + h, new(x, z)), WallFrame(x - h, z - h, x - h, z + h, new(x, z)),
    ];

    private static List<V2> Rect(double x0, double x1, double z0, double z1) => [new(x0, z0), new(x1, z0), new(x1, z1), new(x0, z1)];

    // --- Goudkantoor -------------------------------------------------------------------------------------------------------

    private static void Goudkantoor(HeroBuilder b, HeroInput p)
    {
        const int shutter = 0x7a2a28;
        double hx = p.Len / 2, hz = p.Wid / 2, k = p.H / 20;
        var eave = 12.5 * k;
        var win = new Wall { W = 1.9, H = 3.0 * k, SillH = 1.1, Kind = Opening.Flat, Floors = 2, Cols = 3, Pitch = 3.4, Margin = 0.8, Stone = Sandstone };
        var sides = RectBox(b, -hx, hx, -hz, hz, 0, eave, win, win, win with { Cols = 2 }, win with { Cols = 2 },
            new Box3(Plinth: 1.1, Stone: Sandstone));
        for (var key = 0; key < 4; key++) // N, S, W, E
        {
            var f = sides[key].F!;
            var wins = sides[key].Wins;
            foreach (var a in (ReadOnlySpan<double>)[0.4, f.Len - 0.4])
                for (var y = 1.4; y < eave - 0.6; y += 0.9)
                    b.Fbox(f, a - 0.4, a + 0.4, y, y + 0.42, 0, 0.1 + Jm.Round(y / 0.9) % 2 * 0.05, Sandstone, PlainG, 0.05);
            Band(b, f, 0, f.Len, eave / 2 - 0.12, eave / 2 + 0.12, 0.14, Sandstone);
            Band(b, f, 0, f.Len, 0.9, 1.1, 0.1, Sandstone);
            Band(b, f, 0, f.Len, eave - 1.2, eave - 1.0, 0.1, Sandstone);
            if (b.Hero)
                foreach (var (a, y) in wins)
                {
                    foreach (var sd in Signs) b.Fbox(f, a + sd * 1.1 - 0.15, a + sd * 1.1 + 0.15, y - 1.55 * k, y + 1.55 * k, 0, 0.12, Sandstone, PlainG, 0.03);
                    b.Fbox(f, a - 1.3, a + 1.3, y + 1.55 * k, y + 1.55 * k + 0.3, 0, 0.16, Sandstone, PlainG, 0.03);
                    b.Fbox(f, a - 0.2, a + 0.2, y + 1.55 * k + 0.3, y + 1.55 * k + 0.55, 0, 0.18, Sandstone, PlainG, 0.03);
                    b.Fbox(f, a - 1.3, a + 1.3, y - 1.55 * k - 0.2, y - 1.55 * k, 0, 0.18, Sandstone, PlainG, 0.03);
                }
            if (b.Hero && key is 0 or 1)
                foreach (var (a, y) in wins)
                {
                    if (key == 1 && Math.Abs(a - f.Len / 2) < 1 && y < eave / 2) continue;
                    foreach (var sd in Signs) b.Fbox(f, a + sd * 1.45 - 0.4, a + sd * 1.45 + 0.4, y - 1.4, y + 1.4, 0, 0.1, shutter, PlainG, 0.04);
                }
            Cornice(b, f, 0, f.Len, eave, h: 0.9, d: 0.8, colour: Sandstone, dentil: 0.3);
        }
        var s = sides[1].F!;
        var mid = s.Len / 2;
        b.Fbox(s, mid - 1.4, mid + 1.4, 0.2, 3.9 * k, 0, 0.35, Sandstone, PlainG, 0.03);
        b.Fbox(s, mid - 0.9, mid + 0.9, 0.2, 3.0 * k, 0.35, 0.42, Door);
        for (var i = 0; i < 3; i++)
            b.Fbox(s, mid - 1.4 - i * 0.12, mid + 1.4 + i * 0.12, i * 0.18, (i + 1) * 0.18, 0.35, 1.0 - i * 0.25, Sandstone, PlainG, 0.03);
        b.Fbox(s, mid - 0.8, mid + 0.8, eave / 2 + 0.6, eave / 2 + 2.6, 0, 0.3, Sandstone, PlainG, 0.03);
        StepGable(b, s, mid, s.Len * 0.82, eave, 6, 0.9 * k, BrickColour, 0.5, Sandstone);
        foreach (var dx in Signs)
        {
            var at = On(s, mid + dx * s.Len * 0.4);
            Pinnacle(b, at.X, at.Z, eave + 0.1, 2.4, 0.3, Sandstone);
        }
        Hip(b, -hx - 0.4, hx + 0.4, -hz - 0.4, hz + 0.4, eave + 0.5, 4.2 * k, SlateDark, group: PlainG);
        foreach (var side in Signs)
            foreach (var dx in (ReadOnlySpan<double>)[-0.28, 0.28])
            {
                b.Blk(dx * p.Len, eave + 0.8, side * (hz - 1.9), 1.5, 1.8 * k, 1.1, 0, Sandstone, PlainG, 0.04);
                b.Gable(dx * p.Len - 0.75, dx * p.Len + 0.75, side * (hz - 1.9) - 0.55, side * (hz - 1.9) + 0.55, eave + 0.8 + 1.8 * k, 0.9,
                    SlateDark, alongZ: true, over: 0.1, ribs: false);
            }
        var ly = eave + 0.5 + 4.2 * k;
        b.Frus(0, ly - 0.2, 0, 1.5, 1.5, 1.5, b.Sides(8), Sandstone, PlainG, Jm.Pi / 8);
        b.Frus(0, ly + 1.3, 0, 1.0, 1.0, 1.6 * k + 0.4, b.Sides(8), GlassLight, LitG);
        b.Frus(0, ly + 2.9 * k + 0.4, 0, 1.45, 0.2, p.H - (ly + 2.9 * k + 0.4) - 0.8, b.Sides(8), Copper, MetalG, Jm.Pi / 8);
        b.Frus(0, p.H - 0.8, 0, 0.25, 0.25, 0.4, 8, Gold, MetalG);
        b.Frus(0, p.H - 0.4, 0, 0.08, 0, 0.4, 6, Gold, MetalG);
    }

    // --- Stadhuis ----------------------------------------------------------------------------------------------------------

    private static void Stadhuis(HeroBuilder b, HeroInput p)
    {
        double hx = p.Len / 2, hz = p.Wid / 2, k = p.H / 24;
        var eave = 14 * k;
        var win = new Wall
        {
            W = 1.3, H = 3.1 * k, SillH = 1.1, Kind = Opening.Flat, Floors = 2, Pitch = 3.0, Margin = 1.2, Stone = WhiteStone,
            Color = BrickRed, Group = BrickG,
        };
        var sides = RectBox(b, -hx, hx, -hz, hz, 0, eave, win, win, win with { Cols = 3 }, win with { Cols = 3 },
            new Box3(Plinth: 1.6, Stone: Sandstone, Color: BrickRed, Group: BrickG));
        for (var key = 0; key < 4; key++)
        {
            var f = sides[key].F!;
            Band(b, f, 0, f.Len, eave / 3 - 0.15, eave / 3 + 0.15, 0.18, Sandstone);
            Band(b, f, 0, f.Len, eave / 3 * 2 - 0.1, eave / 3 * 2 + 0.1, 0.12, Sandstone);
            Cornice(b, f, 0, f.Len, eave, h: 1.0, d: 0.9, colour: WhiteStone, dentil: 0.34);
            var nb = (int)Math.Max(2, Jm.Round(f.Len / 6));
            for (var i = 0; i <= nb; i++)
            {
                var a = i == 0 ? 0.55 : i == nb ? f.Len - 0.55 : f.Len * i / nb;
                if (Math.Abs(a - f.Len / 2) < (key == 1 ? 8 : 0) || (key >= 2 && (i == 0 || i == nb))) continue;
                Pilaster(b, f, a, 0.8, 1.6, eave - 0.1, 0.3, WhiteStone);
            }
        }
        var s = sides[1].F!;
        double cx = s.Len / 2, ph = eave - 1.2;
        const int columns = 4;
        var span = Math.Min(10.5, s.Len * 0.3);
        for (var i = 0; i < columns; i++)
        {
            var a = cx - span / 2 + (double)i / (columns - 1) * span;
            var at = On(s, a, 1.5);
            Column(b, at.X, at.Z, 0.5, 1.6, ph, WhiteStone);
        }
        b.Fbox(s, cx - span / 2 - 0.9, cx + span / 2 + 0.9, ph, ph + 1.1, 0.95, 2.2, WhiteStone, PlainG, 0.03);
        b.Ext([new(cx - span / 2 - 1.2, ph + 1.1), new(cx + span / 2 + 1.2, ph + 1.1), new(cx, ph + 1.1 + 2.8)], s, 0.95, 2.1, WhiteStone, PlainG, 0.03);
        b.Ext([new(cx - span / 2 + 0.3, ph + 1.4), new(cx + span / 2 - 0.3, ph + 1.4), new(cx, ph + 1.1 + 2.3)], s, 2.1, 2.2, Sandstone);
        Disc(b, s, cx, ph + 2.45, 0.7, 2.2, 2.32, White, PlainG, b.Sides(20));
        for (var i = 0; i < 6; i++)
            b.Fbox(s, cx - span / 2 - 1 - i * 0.15, cx + span / 2 + 1 + i * 0.15, i * 0.27, (i + 1) * 0.27, 0, 2.9 - i * 0.3, Sandstone, PlainG, 0.03);
        Hip(b, -hx - 0.5, hx + 0.5, -hz - 0.5, hz + 0.5, eave + 0.65, 4.5 * k, SlateDark, group: PlainG);
        foreach (var dx in Signs) b.Blk(dx * hx * 0.62, eave + 1.2, 0, 1.4, 4.2 * k, 1.8, 0, BrickDark, BrickG, 0.04);
        b.Frus(0, eave + 4.4 * k, 0, 0.12, 0, p.H - eave - 4.4 * k, 6, Gold, MetalG);
        foreach (var dx in Signs) Lantern(b, dx * (span / 2 + 3), s.O.Z * 0 + (hz + 1.2), 3.4);
    }

    // --- Pakhuis -----------------------------------------------------------------------------------------------------------

    private static void Warehouse(HeroBuilder b, HeroInput p)
    {
        const int brown = 0x8e4f3a;
        double len = p.Len, wid = p.Wid, hx = len / 2, hz = wid / 2, k = p.H / 16;
        var eave = 10.5 * k;
        var win = new Wall { W = 1.1, H = 1.7 * k, SillH = 0.9, Kind = Opening.Flat, Floors = 3, Pitch = 3.3, Margin = 1.0, Stone = Stone, Color = brown };
        var sides = RectBoxSteps(b, -hx, hx, -hz, hz, 0, eave, win, win, win with { Cols = 2 }, win with { Cols = 2 },
            new Box3(Plinth: 0.8, Stone: Stone, Color: brown));
        for (var key = 0; key < 2; key++)
        {
            var f = sides[key].F!;
            for (var fl = 1; fl < 3; fl++) Band(b, f, 0, f.Len, eave / 3 * fl - 0.08, eave / 3 * fl + 0.08, 0.1, Stone);
            if (b.Hero)
                for (var fl = 0; fl < 3; fl++)
                    b.Fbox(f, f.Len / 2 - 0.9, f.Len / 2 + 0.9, 0.8 + fl * (eave / 3) + 0.1, 0.8 + fl * (eave / 3) + 2.4, 0.02, 0.1, Wood, PlainG, 0.1);
            Cornice(b, f, 0, f.Len, eave, h: 0.6, d: 0.5, colour: Stone);
        }
        b.Gable(-hx, hx, -hz, hz, eave, 4.8 * k, TileDark, over: 0.35, ribStep: 0.4);
        var s = sides[1].F!;
        StepGable(b, s, s.Len / 2, Math.Min(s.Len * 0.8, 7), eave, 5, 0.9 * k, brown, 0.5, Stone);
        double bx = s.O.X + s.U.X * s.Len / 2 + s.N.X * 0.2, bz = s.O.Z + s.U.Z * s.Len / 2 + s.N.Z * 0.2;
        b.Blk(bx + s.N.X * 0.8, eave + 1.2 * k, bz + s.N.Z * 0.8, 0.22, 0.22, 1.9, Jm.Atan2(s.N.Z, s.N.X) + Jm.Pi / 2, Wood);
        b.Frus(bx + s.N.X * 1.6, eave + 1.2 * k - 0.12, bz + s.N.Z * 1.6, 0.28, 0.28, 0.12, b.Sides(12), Black, MetalG);
        var n = sides[0].F!;
        double cx = n.O.X + n.U.X * n.Len * 0.8, cz = n.O.Z + n.U.Z * n.Len * 0.8;
        b.Frus(cx + n.N.X * 0.3, eave * 0.2, cz + n.N.Z * 0.3, 0.18, 0.15, eave * 0.8 + 1.2, b.Sides(8), Black, MetalG);
        b.Blk(cx + n.N.X * 1.2, eave + 1.0, cz + n.N.Z * 1.2, 0.14, 0.14, 2.2, Jm.Atan2(n.N.Z, n.N.X) + Jm.Pi / 2, Black, MetalG);
        if (b.Hero) b.Frus(cx + n.N.X * 2.1, eave - 2.2, cz + n.N.Z * 2.1, 0.02, 0.02, 3.2, 4, Black, MetalG);
    }

    // --- Korenbeurs and Stadsschouwburg --------------------------------------------------------------------------------------

    // the longest wall facing +z
    private static Frame FrontOf(List<V2> ring)
    {
        Frame? best = null;
        for (var i = 0; i < ring.Count; i++)
        {
            var f = EdgeFrame(ring, i);
            if (f.N.Z > 0.8 && (best is null || f.Len > best.Len)) best = f;
        }
        return best ?? EdgeFrame(ring, 0);
    }

    private static (double X0, double X1, double Z0, double Z1)? BoxInside(List<V2> ring, double x0, double x1, double z0, double z1)
    {
        for (var t = 0; t < 12; t++)
        {
            V2[] points = [new(x0, z0), new(x1, z0), new(x1, z1), new(x0, z1), new((x0 + x1) / 2, z0), new((x0 + x1) / 2, z1), new(x0, (z0 + z1) / 2), new(x1, (z0 + z1) / 2)];
            if (points.All(q => Inside(ring, q.X, q.Y))) return (x0, x1, z0, z1);
            double cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
            x0 = cx + (x0 - cx) * 0.9;
            x1 = cx + (x1 - cx) * 0.9;
            z0 = cz + (z0 - cz) * 0.9;
            z1 = cz + (z1 - cz) * 0.9;
        }
        return null;
    }

    private static void Hall(HeroBuilder b, HeroInput p, string outline, double eave0, bool stage)
    {
        var k = p.H / (stage ? 28.8 : 16.6);
        var ring = Simplify(Outline(outline, p), 0.4);
        var eave = eave0 * k;
        Slab(b, ring, 0.12, 0, 1.2, Sandstone);
        Prism(b, ring, 0.6, eave - 0.3, stage ? 0xcf9a8e : BrickRed, BrickG);
        Slab(b, ring, 0.1, eave / 2 - 0.12, eave / 2 + 0.12, Sandstone);
        Slab(b, ring, 0.45, eave - 0.7, eave + 0.1, WhiteStone);
        RoofOn(b, Simplify(ring, 0.8), eave + 0.05, new() { Over = 0.25, Inset = 4.5, Pitch = stage ? 0.75 : 1.0, Colour = SlateDark, Group = PlainG });
        WindowsOn(b, ring, 1.2, eave - 0.9,
            new() { Floors = 2, W = 1.4, H = 3.0 * k, Pitch = 3.6, SillH = 1.0, Kind = Opening.Round, Surround = Sandstone, MinEdge = 3.2 });
        for (var i = 0; i < ring.Count; i++)
        {
            var w = EdgeFrame(ring, i);
            if (w.Len > 12 && Math.Abs(w.N.Z) > 0.8) Balustrade(b, w, 0.5, w.Len - 0.5, eave + 0.1, h: 0.9, depth: 0.3, d: 0.45, colour: WhiteStone);
        }
        var f = FrontOf(ring);
        double cx = f.Len / 2, ph = 8.6 * Math.Min(k, 1.15), span = Math.Min(10, f.Len * 0.4);
        for (var i = 0; i < 6; i++)
        {
            var at = On(f, cx - span / 2 + i / 5.0 * span, 1.4);
            Column(b, at.X, at.Z, 0.42, 1.2, ph, WhiteStone);
        }
        b.Fbox(f, cx - span / 2 - 0.8, cx + span / 2 + 0.8, ph, ph + 0.9, 0, 2.0, WhiteStone, PlainG, 0.03);
        b.Ext([new(cx - span / 2 - 1.0, ph + 0.9), new(cx + span / 2 + 1.0, ph + 0.9), new(cx, ph + 0.9 + 2.2)], f, 0, 1.95, WhiteStone, PlainG, 0.03);
        for (var i = 0; i < 5; i++)
            b.Fbox(f, cx - span / 2 - 0.8 - i * 0.12, cx + span / 2 + 0.8 + i * 0.12, i * 0.24, (i + 1) * 0.24, 0, 2.9 - i * 0.3, Sandstone, PlainG, 0.03);
        foreach (var dx in Signs)
        {
            var at = On(f, cx + dx * (span / 2 + 2.5), 1.0);
            Lantern(b, at.X, at.Z, 3.2);
        }
        if (!stage) return;
        double hx = p.Len / 2, hz = p.Wid / 2;
        if (BoxInside(ring, -hx * 0.55, hx * 0.55, -hz + 1.5, -hz + p.Wid * 0.45) is not var (x0, x1, z0, z1)) return;
        var house = Rect(x0, x1, z0, z1);
        Prism(b, house, eave - 1, p.H - 1.2, WhiteStone);
        Slab(b, house, 0.3, p.H - 1.2, p.H, SlateDark);
        WindowsOn(b, house, eave + 1, p.H - 2.5,
            new() { Floors = 2, W = 1.4, H = 2.4, Pitch = 5, Kind = Opening.Round, Surround = Sandstone, MinEdge = 6 });
    }

    private static void FarHall(HeroBuilder b, HeroInput p, string outline, bool stage)
    {
        var ring = Simplify(Outline(outline, p), 2.5);
        Prism(b, ring, 0, stage ? 19 * (p.H / 28.8) : p.H * 0.85, WhiteStone);
        if (!stage) return;
        double hx = p.Len / 2, hz = p.Wid / 2;
        if (BoxInside(ring, -hx * 0.55, hx * 0.55, -hz + 1.5, -hz + p.Wid * 0.45) is var (x0, x1, z0, z1))
            Prism(b, Rect(x0, x1, z0, z1), 0, p.H, WhiteStone);
    }

    // --- Prinsenhof --------------------------------------------------------------------------------------------------------

    // half way into the court from the reflex corner nearest the middle of the outline
    private static V2? TurretAt(List<V2> ring)
    {
        var n = ring.Count;
        double cx = 0, cz = 0;
        foreach (var q in ring) cx += q.X;
        foreach (var q in ring) cz += q.Y;
        cx /= n;
        cz /= n;
        (V2 C, V2 P, V2 Q)? best = null;
        var nearest = double.PositiveInfinity;
        for (var i = 0; i < n; i++)
        {
            V2 p = ring[(i + n - 1) % n], c = ring[i], q = ring[(i + 1) % n];
            var cr = (c.X - p.X) * (q.Y - c.Y) - (c.Y - p.Y) * (q.X - c.X);
            if (cr >= 0) continue;
            var d = Jm.Hypot(c.X - cx, c.Y - cz);
            if (d < nearest)
            {
                nearest = d;
                best = (c, p, q);
            }
        }
        if (best is not var (corner, before, after)) return null;
        V2 u0 = new(corner.X - before.X, corner.Y - before.Y), u1 = new(after.X - corner.X, after.Y - corner.Y);
        double l0 = Jm.Hypot(u0.X, u0.Y), l1 = Jm.Hypot(u1.X, u1.Y);
        if (l0 == 0) l0 = 1;
        if (l1 == 0) l1 = 1;
        V2 v = new(u0.X / l0 - u1.X / l1, u0.Y / l0 - u1.Y / l1);
        var sg = Inside(ring, corner.X + v.X * 1.4, corner.Y + v.Y * 1.4) ? -1 : 1;
        return new V2(corner.X + v.X * 1.4 * sg, corner.Y + v.Y * 1.4 * sg);
    }

    private static void Prinsenhof(HeroBuilder b, HeroInput p)
    {
        var k = p.H / 18.8;
        var ring = Simplify(Outline("prinsenhof", p), 0.35);
        var eave = 8.2 * k;
        Slab(b, ring, 0.12, 0, 0.9, Sandstone);
        Prism(b, ring, 0.45, eave - 0.3, BrickRed, BrickG);
        Slab(b, ring, 0.07, eave / 2 - 0.1, eave / 2 + 0.1, Sandstone);
        Slab(b, ring, 0.45, eave - 0.55, eave + 0.1, Sandstone);
        var top = RoofOn(b, Simplify(ring, 0.8), eave + 0.05, new() { Over = 0.4, Inset = 5.5, Pitch = 1.1, Colour = TileColour });
        WindowsOn(b, ring, 0.9, eave - 0.6, new() { Floors = 2, W = 1.3, H = 2.1 * k, Pitch = 3.0, Surround = Sandstone });
        var edges = EdgeFrames(ring).OrderByDescending(f => f.Len).ToList();
        foreach (var f in edges.Take(3))
            for (double a = 7; a < f.Len - 5; a += 14) StepGable(b, f, a, 4.4, eave, 4, 0.9, BrickRed, 0.5, Sandstone);
        if (b.Hero)
        {
            var f = edges[0];
            WindowPane(b, f, f.Len / 2 - 1.2, 0.1, 2.4, 2.9, Opening.Round, -0.09, sill: false);
            b.Fbox(f, f.Len / 2 - 1.7, f.Len / 2 + 1.7, 0, 3.5, 0, 0.3, Sandstone, PlainG, 0.03);
            b.Fbox(f, f.Len / 2 - 1.1, f.Len / 2 + 1.1, 0, 2.8, 0.3, 0.35, Door);
        }
        if (TurretAt(ring) is not var (tx, tz)) return;
        const double r = 2.2;
        var sh = Math.Min(p.H - 3.5, top + 0.4);
        b.Frus(tx, 0, tz, r, r, sh, b.Sides(8), BrickRed, BrickG, Jm.Pi / 8, 0.05);
        b.Frus(tx, sh, tz, r + 0.3, 0.3, p.H - sh - 0.6, b.Sides(8), SlateDark, PlainG, Jm.Pi / 8, 0.04);
        b.Frus(tx, p.H - 0.6, tz, 0.1, 0, 0.6, 6, Gold, MetalG);
        if (b.Hero)
            for (double y = 2; y < sh - 0.5; y += 2.2) b.Frus(tx, y, tz, r + 0.08, r + 0.08, 0.14, b.Sides(8), Sandstone, PlainG, Jm.Pi / 8);
    }

    private static void FarPrinsenhof(HeroBuilder b, HeroInput p)
    {
        var ring = Simplify(Outline("prinsenhof", p), 2);
        Prism(b, ring, 0, 11 * (p.H / 18.8), BrickRed, BrickG);
        if (TurretAt(Simplify(Outline("prinsenhof", p), 0.35)) is var (x, z)) b.Frus(x, 0, z, 2.4, 0.3, p.H, 6, SlateDark, PlainG, Jm.Pi / 6);
    }

    // --- Academiegebouw ------------------------------------------------------------------------------------------------------

    // the tower a little behind the middle of the street front
    private static (Frame F, double Width, double X, double Z) TowerAt(List<V2> ring)
    {
        var f = FrontOf(ring);
        // the street front counts walls from 0.8 on
        for (var i = 0; i < ring.Count; i++)
        {
            var e = EdgeFrame(ring, i);
            if (e.N.Z >= 0.8 && (f.N.Z < 0.8 || e.Len > f.Len)) f = e;
        }
        const double tw = 11;
        double mx = f.O.X + f.U.X * f.Len / 2, mz = f.O.Z + f.U.Z * f.Len / 2;
        return (f, tw, mx - f.N.X * (tw / 2 - 1.2), mz - f.N.Z * (tw / 2 - 1.2));
    }

    private static void Academy(HeroBuilder b, HeroInput p)
    {
        var k = p.H / 59.1;
        var ring = Simplify(Outline("academiegebouw", p), 0.45);
        var eave = 13.5 * k;
        Slab(b, ring, 0.14, 0, 1.2, Sandstone);
        Prism(b, ring, 0.6, eave - 0.3, BrickColour, BrickG);
        Slab(b, ring, 0.08, eave / 3 - 0.12, eave / 3 + 0.12, Sandstone);
        Slab(b, ring, 0.08, eave / 3 * 2 - 0.12, eave / 3 * 2 + 0.12, Sandstone);
        Slab(b, ring, 0.45, eave - 0.75, eave + 0.1, Sandstone);
        var roofTop = RoofOn(b, ring, eave + 0.05, new() { Over = 0.3, Inset = 5, Pitch = 1.35, Colour = SlateDark });
        var (front, tw, tx, tz) = TowerAt(ring);
        var h = tw / 2;
        WindowsOn(b, ring, 1.2, eave - 0.9, new()
        {
            Floors = 3, W = 1.5, H = 2.5 * k, Pitch = 4.0, Surround = Sandstone,
            Skip = (_, a, floor, f) => floor == 0 && Jm.Hypot(f.O.X + f.U.X * a - tx, f.O.Z + f.U.Z * a - tz) < h + 1.5,
        });
        var walls = EdgeFrames(ring).Where(f => f.Len > 16).OrderByDescending(f => f.Len).Take(6).ToList();
        foreach (var f in walls)
            for (double a = 9; a < f.Len - 7; a += 18)
            {
                var at = On(f, a);
                if (Jm.Hypot(at.X - tx, at.Z - tz) < h + 5) continue;
                StepGable(b, f, a, 5.2, eave, 5, 1.0, BrickColour, 0.5, Sandstone);
            }
        if (b.Hero)
        {
            var a = front.Len / 2;
            b.Fbox(front, a - 2.6, a + 2.6, 0, 5.4, 0, 0.5, Sandstone, PlainG, 0.03);
            WindowPane(b, front, a - 1.6, 0.4, 3.2, 4.2, Opening.Round, -0.09, sill: false);
            b.Fbox(front, a - 1.5, a + 1.5, 0, 3.8, 0.5, 0.55, Door);
            for (var s2 = 0; s2 < 3; s2++)
                b.Fbox(front, a - 3 - s2 * 0.4, a + 3 + s2 * 0.4, 0, 0.18 * (3 - s2), 0.5, 0.9 + s2 * 0.4, Stone);
        }
        var ty1 = 34 * k;
        var yaw = Jm.Atan2(front.U.Z, front.U.X);
        b.Blk(tx, 0, tz, tw, ty1, tw, yaw, BrickColour, BrickG, 0.05);
        double c = Jm.Cos(yaw), s = Jm.Sin(yaw);
        V2 Corner(double u, double v) => new(tx + u * c - v * s, tz + u * s + v * c);
        V2[] corners = [Corner(-h, -h), Corner(h, -h), Corner(h, h), Corner(-h, h)];
        for (var i = 0; i < 4; i++)
        {
            V2 a = corners[i], next = corners[(i + 1) % 4];
            var f = WallFrame(a.X, a.Y, next.X, next.Y, new(tx, tz));
            if (b.Hero) Courses(b, f, 0.1, f.Len - 0.1, roofTop, ty1 - 6, step: 0.9);
            Disc(b, f, f.Len / 2, ty1 - 9, 1.8, 0, 0.14, White, PlainG, b.Sides(24));
            Disc(b, f, f.Len / 2, ty1 - 9, 2.1, -0.02, 0.08, Gold, MetalG, b.Sides(24));
            Louvre(b, f, f.Len / 2, ty1 - 5.4, 2.4, 4.4, depth: -0.09, kind: Opening.Round);
            WindowPane(b, f, f.Len / 2 - 0.8, eave + 2, 1.6, 3.4 * k, Opening.Round, -0.09);
            Cornice(b, f, 0, f.Len, ty1, h: 0.8, d: 0.7, colour: Sandstone);
            if (b.Hero)
                foreach (var y in (ReadOnlySpan<double>)[eave + 0.4, ty1 - 12]) b.Fbox(f, -0.1, f.Len + 0.1, y, y + 0.3, 0, 0.12, Sandstone);
        }
        foreach (var (x, z) in corners) Turret(b, x, z, ty1 - 4, ty1 + 1.5, 0.85, roofH: 4.4);
        b.Frus(tx, ty1, tz, h * 0.82, h * 0.76, 3.2, b.Sides(8), Sandstone, PlainG, Jm.Pi / 8);
        b.Frus(tx, ty1 + 3.2, tz, h * 0.74, 0.25, p.H - ty1 - 3.2 - 1.6, b.Sides(8), Copper, MetalG, Jm.Pi / 8, 0.04);
        b.Frus(tx, p.H - 1.6, tz, 0.3, 0.3, 0.7, 8, Gold, MetalG);
        b.Frus(tx, p.H - 0.9, tz, 0.09, 0, 0.9, 6, Gold, MetalG);
        if (!b.Hero) return;
        foreach (var f in walls)
            for (double a = 5; a < f.Len - 5; a += 9)
            {
                var at = On(f, a, -1.8);
                if (EdgeDistance(ring, at.X, at.Z) < 1.4 || Jm.Hypot(at.X - tx, at.Z - tz) < h + 3) continue;
                if ((a - 9) % 18 == 0) continue;
                var turn = Jm.Atan2(f.U.Z, f.U.X);
                b.Blk(at.X, eave + 0.3, at.Z, 1.4, 1.7, 1.4, turn, BrickColour, BrickG);
                b.Blk(at.X, eave + 2.0, at.Z, 1.7, 0.3, 1.7, turn, SlateDark);
            }
    }

    private static void FarAcademy(HeroBuilder b, HeroInput p)
    {
        var ring = Simplify(Outline("academiegebouw", p), 3);
        Prism(b, ring, 0, 17 * (p.H / 59.1), BrickColour, BrickG);
        var (f, tw, x, z) = TowerAt(Simplify(Outline("academiegebouw", p), 0.45));
        b.Blk(x, 0, z, tw, p.H * 0.62, tw, Jm.Atan2(f.U.Z, f.U.X), BrickColour, BrickG);
        b.Frus(x, p.H * 0.62, z, tw * 0.5, 0, p.H * 0.38, 4, Copper, MetalG, Jm.Pi / 4 + Jm.Atan2(f.U.Z, f.U.X));
    }

    // --- Provinciehuis -------------------------------------------------------------------------------------------------------

    private static List<Frame> Longest(List<V2> ring, int n) => EdgeFrames(ring).OrderByDescending(f => f.Len).Take(n).ToList();

    private static void Province(HeroBuilder b, HeroInput p)
    {
        var k = p.H / 38.6;
        var ring = Simplify(Outline("provinciehuis", p), 0.4);
        var eave = 12.4 * k;
        Slab(b, ring, 0.14, 0, 1.3, Sandstone);
        Prism(b, ring, 0.6, eave - 0.3, BrickColour, BrickG);
        Slab(b, ring, 0.08, eave / 3 * 1 - 0.12, eave / 3 * 1 + 0.12, Sandstone);
        Slab(b, ring, 0.08, eave / 3 * 2 - 0.12, eave / 3 * 2 + 0.12, Sandstone);
        Slab(b, ring, 0.55, eave - 0.7, eave + 0.1, Sandstone);
        var roofTop = RoofOn(b, Simplify(ring, 1.2), eave + 0.05, new() { Over = 0.45, Inset = 5, Pitch = 1.15, Colour = SlateDark });
        WindowsOn(b, ring, 1.3, eave - 0.8, new() { Floors = 3, W = 1.4, H = 2.3 * k, Pitch = 3.6, Surround = Sandstone });
        var three = Longest(ring, 3);
        foreach (var f in three) StepGable(b, f, f.Len / 2, Math.Min(9, f.Len * 0.35), eave, 5, 1.0, BrickColour, 0.5, Sandstone);
        if (b.Hero)
        {
            var f = three[0];
            WindowPane(b, f, f.Len / 2 - 1.3, 0.2, 2.6, 3.4, Opening.Round, -0.09, sill: false);
            b.Fbox(f, f.Len / 2 - 2.2, f.Len / 2 + 2.2, 0, 4.4, 0, 0.35, Sandstone, PlainG, 0.03);
            b.Fbox(f, f.Len / 2 - 1.3, f.Len / 2 + 1.3, 0, 3.6, 0.35, 0.4, Door);
        }
        var (tx, tz, depth) = Deepest(ring);
        double tw = Math.Max(6, Math.Min(9, depth * 2 - 1)), h = tw / 2;
        var ty1 = 27 * k;
        b.Blk(tx, eave - 0.3, tz, tw, ty1 - eave + 0.3, tw, 0, BrickColour, BrickG, 0.05);
        foreach (var f in Walls(tx, tz, h))
        {
            if (b.Hero) Courses(b, f, 0.1, f.Len - 0.1, roofTop + 0.4, ty1 - 6.5, step: 0.9);
            Disc(b, f, f.Len / 2, ty1 - 8.5, 1.5, 0, 0.14, White, PlainG, b.Sides(24));
            Disc(b, f, f.Len / 2, ty1 - 8.5, 1.8, -0.02, 0.08, Gold, MetalG, b.Sides(24));
            Louvre(b, f, f.Len / 2, ty1 - 5.6, 2.0, 4.4, depth: -0.09, kind: Opening.Round);
            Balustrade(b, f with { O = new(f.O.X, 0, f.O.Z) }, 0.4, f.Len - 0.4, ty1 + 0.4, h: 0.9, depth: 0.3, d: 0.4);
        }
        Slab(b, Rect(tx - h, tx + h, tz - h, tz + h), 0.45, ty1 - 0.3, ty1 + 0.4, Sandstone);
        foreach (var sx in Signs)
            foreach (var sz in Signs)
                Pinnacle(b, tx + sx * (h + 0.1), tz + sz * (h + 0.1), ty1 + 0.4, 2.8, 0.35);
        var lr = h * 0.72;
        b.Frus(tx, ty1 + 0.3, tz, lr, lr, 2.6, b.Sides(8), Sandstone, PlainG, Jm.Pi / 8);
        b.Frus(tx, ty1 + 2.9, tz, lr * 0.9, lr * 0.9, 2.4, b.Sides(8), GlassLight, LitG, Jm.Pi / 8);
        b.Frus(tx, ty1 + 5.3, tz, lr * 1.05, 0.2, p.H - (ty1 + 5.3) - 0.9, b.Sides(8), Copper, MetalG, Jm.Pi / 8, 0.04);
        b.Frus(tx, p.H - 0.9, tz, 0.16, 0, 0.9, 6, Gold, MetalG);
        if (!b.Hero) return;
        foreach (var f in Longest(ring, 6))
            for (double a = 4; a < f.Len - 4; a += 7)
            {
                if (Math.Abs(a - f.Len / 2) < 6) continue;
                var at = On(f, a, -1.6);
                if (EdgeDistance(ring, at.X, at.Z) < 1.2 || Jm.Hypot(at.X - tx, at.Z - tz) < h + 2) continue;
                b.Blk(at.X, eave + 0.3, at.Z, 1.3, 1.6, 1.3, Jm.Atan2(f.U.Z, f.U.X), BrickColour, BrickG);
                b.Blk(at.X, eave + 1.9, at.Z, 1.6, 0.3, 1.6, Jm.Atan2(f.U.Z, f.U.X), SlateDark);
            }
    }

    private static void FarProvince(HeroBuilder b, HeroInput p)
    {
        var ring = Simplify(Outline("provinciehuis", p), 3);
        Prism(b, ring, 0, 15 * (p.H / 38.6), BrickColour, BrickG);
        var (x, z, d) = Deepest(ring);
        var tw = Math.Max(6, Math.Min(9, d * 2 - 1));
        b.Blk(x, 0, z, tw, p.H * 0.72, tw, 0, BrickColour, BrickG);
        b.Frus(x, p.H * 0.72, z, tw * 0.5, 0, p.H * 0.28, 4, Copper, MetalG, Jm.Pi / 4);
    }

    private static void NewWing(HeroBuilder b, HeroInput p)
    {
        var k = p.H / 28.6;
        var ring = Simplify(Outline("provinciehuis-nieuwbouw", p), 0.4);
        var top = 18.1 * k;
        Prism(b, ring, 0, top - 0.3, 0xd8d2c4, PlainG, 0.02);
        Slab(b, ring, 0.06, 0, 0.5, 0x6d6a64);
        for (var f = 1; f < 5; f++) Slab(b, ring, 0.12, f * 3.5 * k - 0.25, f * 3.5 * k, 0xc9c2b2);
        RoofOn(b, ring, top, new() { Flat = true, Coping = 0xb8b2a6 });
        WindowsOn(b, ring, 0.3, top - 0.6,
            new() { Floors = 5, W = 2.6, H = 1.8 * k, Pitch = 2.9, SillH = 0.9, Surround = 0x5a5f63, D = 0.08, Cross = false, LitShare = 0.4 });
        var (cx, cz, depth) = Deepest(ring);
        var s = Math.Min(10, depth * 1.4);
        b.Blk(cx, top - 0.3, cz, s, p.H - top + 0.3 - 0.6, s, 0, GlassLight, GlassG);
        b.Blk(cx, p.H - 0.6, cz, s + 0.4, 0.6, s + 0.4, 0, 0xb8b2a6);
        if (b.Hero)
        {
            var f = WallFrame(cx - s / 2, cz + s / 2, cx + s / 2, cz + s / 2, new(cx, cz));
            for (double a = 1; a < s; a += 1.5) b.Fbox(f, a - 0.06, a + 0.06, top, p.H - 0.6, 0, 0.12, 0x5a5f63, MetalG);
        }
        void Plant(double dx, double dz, double w, double d, double hh)
        {
            double x = cx + dx, z = cz + dz;
            if (EdgeDistance(ring, x, z) > Math.Max(w, d)) b.Blk(x, top + 0.2, z, w, hh, d, 0, 0x9a9e9f, MetalG);
        }
        Plant(s + 6, 0, 5, 3, 1.8);
        Plant(-s - 6, 2, 4, 4, 2.2);
        Plant(0, s + 4, 6, 2.5, 1.5);
    }

    private static void FarNewWing(HeroBuilder b, HeroInput p)
    {
        var ring = Simplify(Outline("provinciehuis-nieuwbouw", p), 3);
        Prism(b, ring, 0, 18.1 * (p.H / 28.6), 0xd8d2c4);
        var (x, z, d) = Deepest(ring);
        var s = Math.Min(10, d * 1.4);
        b.Blk(x, 0, z, s, p.H, s, 0, GlassLight, GlassG);
    }
}
