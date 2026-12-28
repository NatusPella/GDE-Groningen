using static Gde.Baker.Models.ProvinceKit;

namespace Gde.Baker.Models;

/// <summary>The building families on a true outline (heroprovincie_hal.js).</summary>
internal sealed class ProvinceHalls : IModelPackage
{
    private const int PlainG = HeroBuilder.Plain, BrickG = HeroBuilder.Brick, GlassG = HeroBuilder.Glass, MetalG = HeroBuilder.Metal,
        TileG = HeroBuilder.Tile, LitG = HeroBuilder.Lit;
    private const double Tau = Jm.Tau;

    public void Register(ModelRegistry models)
    {
        models.Hero("hero:fam:powerhall", Powerhall, FarPowerhall);
        models.Hero("hero:fam:boilerhouse", Boilerhouse, FarPowerhall);
        models.Hero("hero:fam:ccgt", Ccgt, FarPowerhall);
        models.Hero("hero:fam:datacenter", Datacenter, FarPowerhall);
        models.Hero("hero:fam:hall", Hall, FarPowerhall);
        models.Hero("hero:fam:tower", Tower, FarPowerhall);
        models.Hero("hero:fam:gemaal", Gemaal, FarPowerhall);
        models.Hero("hero:fam:visafslag", Visafslag, FarPowerhall);
        models.Hero("hero:fam:expo", Expo, FarPowerhall);
        models.Hero("hero:fam:huis", Gemaal, FarPowerhall);
        models.Hero("hero:fam:hangar", Hangar, FarHangar);
    }

    private readonly record struct Bounds(double X0, double X1, double Z0, double Z1);

    private static double Gear(double h) => Math.Max(1.0, Math.Min(2.6, h * 0.1));

    private static double RoofMax(double h) => Gear(h) + h * 0.03;

    private static bool InPoly(IReadOnlyList<V2> p, double x, double z)
    {
        var c = false;
        for (int i = 0, j = p.Count - 1; i < p.Count; j = i++)
        {
            V2 a = p[i], b = p[j];
            if (a.Y > z != b.Y > z && x < (b.X - a.X) * (z - a.Y) / (b.Y - a.Y) + a.X) c = !c;
        }
        return c;
    }

    private static double Perimeter(IReadOnlyList<V2> poly)
    {
        double s = 0;
        for (var i = 0; i < poly.Count; i++)
        {
            V2 a = poly[i], b = poly[(i + 1) % poly.Count];
            s += Jm.Hypot(b.X - a.X, b.Y - a.Y);
        }
        return s;
    }

    private static Bounds BoundsOf(IReadOnlyList<V2> poly)
    {
        double x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        foreach (var (x, z) in poly)
        {
            x0 = Math.Min(x0, x);
            x1 = Math.Max(x1, x);
            z0 = Math.Min(z0, z);
            z1 = Math.Max(z1, z);
        }
        return new(x0, x1, z0, z1);
    }

    private static bool RectIn(IReadOnlyList<V2> poly, double x, double z, double w, double d) =>
        InPoly(poly, x - w / 2, z - d / 2) && InPoly(poly, x + w / 2, z - d / 2) && InPoly(poly, x + w / 2, z + d / 2) && InPoly(poly, x - w / 2, z + d / 2);

    private static (double X, double Z, double W, double D)? FitRect(IReadOnlyList<V2> poly, List<(double X, double Z, double W, double D)> list)
    {
        foreach (var r in list)
            if (RectIn(poly, r.X, r.Z, r.W, r.D)) return r;
        return null;
    }

    // the longest wall; a stable sort, so the first of equals
    private static Edge Longest(IReadOnlyList<V2> poly) => EdgeFrames(poly).OrderByDescending(e => e.Len).First();

    private sealed record Shell
    {
        public double H;
        public int Clad = CladGrey, Rib = CladWhite, Group = PlainG, Cap = SteelLight, RoofColour = RoofGrey, Doors;
        public bool Ribs = true;
        public double? RibStep, RibBudget, FrameBay, Parapet = 0.8;
        public double BandPitch = 3.0;
        public (double Y, double H)[] Bands = [];
    }

    // the walls of a hall and its roof slab; returns the height of the slab's top
    private static double HallShell(HeroBuilder b, IReadOnlyList<V2> poly, Shell o)
    {
        double y0 = 0, h = o.H, top = y0 + h;
        Prism(b, poly, y0, top, o.Clad, o.Group, 0.05);
        var edges = EdgeFrames(poly);
        var per = Perimeter(poly);
        var step = b.Hero && o.Ribs ? Math.Max(o.RibStep ?? 0.35, per * 12 / Math.Max(500, o.RibBudget ?? 9000)) : 0;
        foreach (var e in edges)
        {
            var f = e.F;
            var len = e.Len;
            if (b.Hero && step > 0 && len > 3)
            {
                var cols = o.FrameBay is { } bay ? FrameColumns(len, bay * (b.Hero ? 1 : 2)) : [];
                SheetRibs(b, f, 0.9, len - 0.9, y0 + 0.9, top - 0.2, step, o.Rib, 0.07, 0.12, (a, c) => cols.Any(q => a < q.A1 && c > q.A0));
            }
            if (len > 3) b.Fbox(f, 0.2, len - 0.2, y0, y0 + 0.9, 0, 0.08, ConcreteDark, PlainG, 0.04);
            if (b.Hero && len > 4)
                foreach (var (by, bh) in o.Bands) WindowBand(b, f, 1.0, len - 1.0, y0 + by, bh, 1.4, o.BandPitch);
            if (!b.Hero && len > 4)
                foreach (var (by, bh) in o.Bands) b.Fbox(f, 1.0, len - 1.0, y0 + by, y0 + by + bh, -0.05, 0.03, Glass, GlassG);
            if (b.Hero && len > 8 && o.Doors > 0)
            {
                var nd = (int)Math.Min(o.Doors, Math.Floor(len / 14));
                for (var k = 0; k < nd; k++)
                {
                    var a = len / (nd + 1) * (k + 1);
                    b.Fbox(f, a - 2.2, a + 2.2, y0, y0 + 4.6, -0.1, 0.12, SteelDark, MetalG);
                    for (var s = 0; s < 8; s++) b.Fbox(f, a - 2.1, a + 2.1, y0 + 0.3 + s * 0.55, y0 + 0.4 + s * 0.55, 0.12, 0.16, SteelLight, MetalG);
                    b.Fbox(f, a - 2.6, a + 2.6, y0 + 4.6, y0 + 4.9, 0, 0.3, Steel, MetalG);
                }
            }
            if (b.Hero && len > 10)
                for (double a = 5; a < len - 3; a += 9)
                    Strut(b, new(f.O.X + f.U.X * a + f.N.X * 0.14, y0 + 0.3, f.O.Z + f.U.Z * a + f.N.Z * 0.14),
                        new(f.O.X + f.U.X * a + f.N.X * 0.14, top - 0.4, f.O.Z + f.U.Z * a + f.N.Z * 0.14), 0.13, Zinc);
            if (o.Parapet is { } parapet && len > 2) b.Fbox(f, 0.2, len - 0.2, top + 0.25, top + 0.25 + parapet, -0.35, 0, o.Cap, PlainG, 0.03);
        }
        Prism(b, poly, top, top + 0.25, o.RoofColour, PlainG, 0.04);
        return top + 0.25;
    }

    // units, skylights and pipe runs on a flat roof, placed by a hash of the position
    private static List<V2> RoofFurniture(HeroBuilder b, IReadOnlyList<V2> poly, double y, int units = 20, int skylights = 0, double seed = 1,
        bool pipes = true, double spacing = 7, double maxH = 2.0)
    {
        double uh = Math.Min(1.6, maxH - 0.2), sh = Math.Min(0.7, maxH - 0.15);
        var wanted = b.Hero ? units : (int)Math.Ceiling(units * 0.25);
        var bd = BoundsOf(poly);
        var ins = InsetPoly(poly, 2.5);
        var placed = 0;
        var cols = (int)Math.Max(2, Math.Floor((bd.X1 - bd.X0) / spacing));
        var rows = (int)Math.Max(2, Math.Floor((bd.Z1 - bd.Z0) / spacing));
        var cells = new List<(double X, double Z, double Hash)>();
        var rects = new List<V2>();
        for (var i = 0; i < cols; i++)
            for (var j = 0; j < rows; j++)
            {
                double x = bd.X0 + (i + 0.5) * (bd.X1 - bd.X0) / cols, z = bd.Z0 + (j + 0.5) * (bd.Z1 - bd.Z0) / rows;
                if (RectIn(ins, x, z, 5, 4)) cells.Add((x, z, Jm.Hash2(x * 0.37 + seed, z * 0.53 - seed)));
            }
        cells = cells.OrderBy(c => c.Hash).ToList();
        foreach (var (x, z, hash) in cells)
        {
            if (placed >= wanted) break;
            var kind = hash * 7 % 1;
            if (skylights != 0 && placed < skylights)
            {
                b.Blk(x, y, z, 4.4, sh, 2.2, 0, Glass, GlassG);
                b.Blk(x, y + sh, z, 4.6, 0.12, 2.4, 0, SteelLight, MetalG);
            }
            else if (kind < 0.5) HvacUnit(b, x, y, z, 3.4, uh, 2.4, 0, CladGrey);
            else if (kind < 0.8)
            {
                b.Frus(x, y, z, 1.1, 1.1, uh * 0.9, b.Sides(14), SteelLight, MetalG);
                b.Frus(x, y + uh * 0.9, z, 1.25, 0.5, Math.Min(0.4, uh * 0.2), b.Sides(14), Steel, MetalG);
            }
            else
            {
                var bh = Math.Min(1.2, uh * 0.75);
                b.Blk(x, y, z, 2.0, bh, 1.6, 0.2, CladWhite);
                for (var k = 0; k < 4; k++) Strut(b, new(x - 0.8 + k * 0.5, y + bh, z - 0.7), new(x - 0.8 + k * 0.5, y + bh, z + 0.7), 0.05, SteelDark);
            }
            rects.Add(new(x, z));
            placed++;
        }
        if (pipes && b.Hero)
            for (var k = 0; k < 4 && k < cells.Count - 1; k++)
            {
                var a = cells[k];
                var c = cells[k + 1];
                var o = k * 0.5;
                Strut(b, new(a.X, y + 0.25 + k * 0.1, a.Z + o), new(c.X + o, y + 0.25 + k * 0.1, a.Z + o), 0.16, Steel);
                Strut(b, new(c.X + o, y + 0.25 + k * 0.1, a.Z + o + 0.2), new(c.X + o, y + 0.25 + k * 0.1, c.Z + o), 0.16, Steel);
            }
        return rects;
    }

    // where the columns of a steel frame stand along an edge: the sheet ribs keep clear of them
    private static List<(double A0, double A1)> FrameColumns(double len, double bay)
    {
        var n = (int)Math.Max(1, Jm.Round(len / bay));
        var pitch = len / n;
        var result = new List<(double, double)>();
        if (len < bay) return result;
        for (var i = 0; i <= n; i++)
        {
            var a = Math.Min(len - 0.45, Math.Max(0.45, i * pitch));
            result.Add((a - 0.3, a + 0.3));
        }
        return result;
    }

    // a steel frame on a facade: columns, girts, diagonals in some bays
    private static void SteelFrame(HeroBuilder b, IReadOnlyList<V2> poly, double y0, double y1, double bay = 8, double lift = 10,
        double depth = 0.55, int colour = SteelDark, int diag = 3, double seed = 0)
    {
        if (!b.Hero)
        {
            bay *= 2;
            lift *= 2;
        }
        foreach (var e in EdgeFrames(poly))
        {
            var f = e.F;
            var len = e.Len;
            if (len < bay) continue;
            var n = (int)Math.Max(1, Jm.Round(len / bay));
            var pitch = len / n;
            for (var i = 0; i <= n; i++)
            {
                var a = Math.Min(len - 0.45, Math.Max(0.45, i * pitch));
                b.Fbox(f, a - 0.3, a + 0.3, y0, y1, 0, depth, colour, MetalG, 0.03);
            }
            for (var y = y0 + lift; y < y1 - 0.5; y += lift) b.Fbox(f, 0.3, len - 0.3, y - 0.3, y + 0.3, 0, depth * 0.8, colour, MetalG, 0.03);
            if (!b.Hero) continue;
            for (var i = 0; i < n; i++)
                for (var y = y0; y + lift <= y1 + 0.01; y += lift)
                    if (Jm.Hash2(i * 3.1 + seed, y * 0.7 + e.Len) < diag / 10.0)
                    {
                        double a0 = i * pitch + 0.3, a1 = (i + 1) * pitch - 0.3;
                        V3 P(double a, double yy) => new(f.O.X + f.U.X * a + f.N.X * depth * 0.4, yy, f.O.Z + f.U.Z * a + f.N.Z * depth * 0.4);
                        Strut(b, P(a0, y + 0.3), P(a1, y + lift - 0.3), 0.22, colour);
                    }
        }
    }

    private static void Powerhall(HeroBuilder b, HeroInput p)
    {
        var poly = p.Poly;
        var h = p.H;
        var bd = BoundsOf(poly);
        var hallH = Math.Min(h - Gear(h) - 0.25 - 1.5, Math.Max(h * 0.82, h - 14));
        var roofTop = HallShell(b, poly, new Shell { FrameBay = 9, H = hallH, Clad = CladWhite, Rib = CladGrey, RibBudget = 16000, Bands = [(hallH * 0.35, 1.6), (hallH * 0.7, 1.6)], Doors = 3, Parapet = 1.0 });
        SteelFrame(b, poly, 0, hallH, bay: 9, lift: Math.Max(6, hallH / 5), seed: 1);
        RoofFurniture(b, poly, roofTop, units: 26, seed: 3, spacing: 12);
        // a stepped boiler tower from the roof up to the model height, moved along the hall until it fits
        var ins = InsetPoly(poly, 6);
        double l = bd.X1 - bd.X0, w = bd.Z1 - bd.Z0, cz = (bd.Z0 + bd.Z1) / 2;
        var candidates = new List<(double, double, double, double)>();
        foreach (var f in (ReadOnlySpan<double>)[0.22, 0.78, 0.5, 0.35, 0.65, 0.12, 0.88])
            foreach (var sc in (ReadOnlySpan<double>)[1, 0.7, 0.45]) candidates.Add((bd.X0 + l * f, cz, l * 0.16 * sc, w * 0.28 * sc));
        var r = FitRect(ins, candidates);
        var th = h - roofTop - 1.0;
        if (r is var (bx, bz, bw, bdp) && th > 2)
        {
            b.Blk(bx, roofTop, bz, bw, th, bdp, 0, CladGrey, PlainG, 0.04);
            for (var i = 0; i < Math.Floor(th / 6); i++) b.Blk(bx, roofTop + 2 + i * 6, bz, bw + 0.8, 0.5, bdp + 0.8, 0, Steel, MetalG);
            b.Blk(bx, h - 1.0, bz, bw + 1.0, 1.0, bdp + 1.0, 0, RoofGrey);
            WarnLights(b, bx, h - 1.4, bz, bw / 2 + 0.6, 2);
        }
        else b.Blk((bd.X0 + bd.X1) / 2, roofTop, cz, 1.2, h - roofTop, 1.2, 0, SteelDark, MetalG);
        // pipe racks along the long side
        var e = Longest(poly);
        for (var k = 0; k < 5; k++)
        {
            var y = 3 + k * 2.2;
            b.Fbox(e.F, 4, e.Len - 4, y, y + 0.9, 0.2, 1.6, Steel, MetalG, 0.03);
        }
        for (double a = 6; a < e.Len - 6; a += 6) b.Fbox(e.F, a, a + 0.5, 0, 3, 0.2, 1.6, SteelDark, MetalG);
    }

    private static void FarPowerhallOf(HeroBuilder b, IReadOnlyList<V2> poly, double h)
    {
        var q = BoundsOf(poly);
        b.Blk((q.X0 + q.X1) / 2, 0, (q.Z0 + q.Z1) / 2, (q.X1 - q.X0) * 0.96, h * 0.8, (q.Z1 - q.Z0) * 0.96, 0, CladWhite);
        b.Blk((q.X0 + q.X1) / 2, h * 0.8, (q.Z0 + q.Z1) / 2, (q.X1 - q.X0) * 0.2, h * 0.2, (q.Z1 - q.Z0) * 0.3, 0, CladGrey);
    }

    private static void FarPowerhall(HeroBuilder b, HeroInput p) => FarPowerhallOf(b, p.Poly, p.H);

    private static void Boilerhouse(HeroBuilder b, HeroInput p)
    {
        var poly = p.Poly;
        var h = p.H;
        var bd = BoundsOf(poly);
        double l = bd.X1 - bd.X0, w = bd.Z1 - bd.Z0, cz = (bd.Z0 + bd.Z1) / 2;
        var hallH = Math.Min(h * 0.57, 120);
        var roofTop = HallShell(b, poly, new Shell { FrameBay = 16, H = hallH - 0.25, Clad = CladGrey, Rib = CladWhite, RibBudget = 800, Bands = [(hallH * 0.3, 1.8), (hallH * 0.6, 1.8)], BandPitch = 12, Doors = 2, Parapet = 1.2 });
        SteelFrame(b, poly, 0, hallH - 0.25, bay: 16, lift: hallH / 6, depth: 0.7, seed: 2);
        RoofFurniture(b, poly, roofTop, units: 12, seed: 4, spacing: 18);
        var ins = InsetPoly(poly, 10);
        var sr = Math.Min(w * 0.06, 8);
        var candidates = new List<(double, double, double, double)>();
        foreach (var f in (ReadOnlySpan<double>)[0.82, 0.18, 0.7, 0.3, 0.5]) candidates.Add((bd.X0 + l * f, cz, sr * 2.8, sr * 2.8));
        if (FitRect(ins, candidates) is { } r) ProvinceRound.StackAt(b, r.X, r.Z, sr, h);
        else b.Blk(0, roofTop, cz, 3, h - roofTop, 3, 0, SteelDark, MetalG);
    }

    private static void Datacenter(HeroBuilder b, HeroInput p)
    {
        var poly = p.Poly;
        var h = p.H;
        var roofTop = HallShell(b, poly, new Shell { H = h - 0.25 - Gear(h), Clad = CladGrey, Rib = CladWhite, RibStep = 2.4, RibBudget = 8000, Doors = 2, Parapet = 0.8, Cap = CladWhite });
        foreach (var e in EdgeFrames(poly))
        {
            if (e.Len < 18) continue;
            var n = Math.Floor((e.Len - 4) / 3.2);
            for (var i = 0; i < n; i++)
            {
                var a = 2 + i * 3.2;
                b.Fbox(e.F, a, a + 2.8, 5, h - 6, -0.1, 0.12, SteelDark, MetalG);
                if (b.Hero)
                    for (var s = 0; s < 6; s++) b.Fbox(e.F, a + 0.1, a + 2.7, 5.4 + s * ((h - 12) / 6), 5.5 + s * ((h - 12) / 6), 0.12, 0.3, CladWhite, MetalG);
            }
        }
        var used = RoofFurniture(b, poly, roofTop, units: b.Hero ? 90 : 14, seed: 7, spacing: 6.5, pipes: true, maxH: RoofMax(h));
        // chiller fans
        var bd = BoundsOf(poly);
        var ins = InsetPoly(poly, 3);
        var fans = 0;
        var most = b.Hero ? 120 : 10;
        for (var x = bd.X0 + 6; x < bd.X1 - 6 && fans < most; x += 4.2)
            for (var z = bd.Z0 + 6; z < bd.Z1 - 6 && fans < most; z += 9)
                if (RectIn(ins, x, z, 3, 3) && Jm.Hash2(x * 0.9, z * 0.9) < 0.55 && !used.Any(u => Math.Abs(u.X - x) < 4.2 && Math.Abs(u.Y - z) < 3.6))
                {
                    var fh = Math.Min(1.4, RoofMax(h) - 0.3);
                    b.Blk(x, roofTop, z, 3.2, fh, 3.2, 0, CladWhite, PlainG, 0.03);
                    b.Frus(x, roofTop + fh, z, 1.35, 1.35, 0.14, b.Sides(18), Black, MetalG);
                    if (b.Hero)
                        for (var k = 0; k < 3; k++)
                            Strut(b, new(x - 1.2, roofTop + Math.Min(1.4, RoofMax(h) - 0.3) + 0.2, z - 0.6 + k * 0.6),
                                new(x + 1.2, roofTop + Math.Min(1.4, RoofMax(h) - 0.3) + 0.2, z - 0.6 + k * 0.6), 0.05, SteelLight);
                    fans++;
                }
    }

    private static void Hall(HeroBuilder b, HeroInput p)
    {
        var poly = p.Poly;
        var h = p.H;
        var bd = BoundsOf(poly);
        var roofTop = HallShell(b, poly, new Shell { FrameBay = 12, H = h - 0.25 - Gear(h), Clad = p.LookColour("clad", 0xb9bdbb), Rib = p.LookColour("rib", CladWhite), RibBudget = 17000, Bands = [(h * 0.55, 1.4)], Doors = 3, Parapet = 1.0, Cap = SteelLight });
        SteelFrame(b, poly, 0, h - 0.25 - Gear(h), bay: 12, lift: Math.Max(7, h / 4), depth: 0.4, seed: 5, diag: 2);
        RoofFurniture(b, poly, roofTop, units: 22, skylights: 6, seed: 9, spacing: 9, maxH: RoofMax(h));
        var e = Longest(poly);
        var sc = Math.Min(1, (h - 1) / 7);
        for (var k = 0; k < 3; k++) b.Fbox(e.F, 3, e.Len - 3, (4 + k * 1.1) * sc, (4.5 + k * 1.1) * sc, 0.25, 1.05, Steel, MetalG);
        for (double a = 6; a < e.Len - 5; a += 8) b.Fbox(e.F, a, a + 0.4, 0, 7.5 * sc, 0.25, 1.15, SteelDark, MetalG);
        var ins = InsetPoly(poly, 5);
        double sx = (bd.X0 + bd.X1) / 2 + (bd.X1 - bd.X0) * 0.2, sz = (bd.Z0 + bd.Z1) / 2;
        if (InPoly(ins, sx, sz)) b.Frus(sx, roofTop, sz, 1.0, 0.8, Math.Min(1.8, RoofMax(h) - 0.1), b.Sides(16), Steel, MetalG);
    }

    private static void Tower(HeroBuilder b, HeroInput p)
    {
        var poly = p.Poly;
        var h = p.H;
        var bd = BoundsOf(poly);
        var hallH = h * 0.5;
        var roofTop = HallShell(b, poly, new Shell { H = hallH, Clad = CladBlue, Rib = CladGrey, RibBudget = 8500, Bands = [(hallH * 0.5, 1.6)], Doors = 2, Parapet = 0.8 });
        var ins = InsetPoly(poly, 3);
        double cx0 = (bd.X0 + bd.X1) / 2, cz0 = (bd.Z0 + bd.Z1) / 2, l0 = bd.X1 - bd.X0, w0 = bd.Z1 - bd.Z0;
        var candidates = new List<(double, double, double, double)>();
        foreach (var sc in (ReadOnlySpan<double>)[1, 0.75, 0.55, 0.4])
            foreach (var f in (ReadOnlySpan<double>)[0.12, -0.12, 0.28, -0.28, 0, 0.4, -0.4])
                candidates.Add((cx0 + l0 * f, cz0, Math.Min(l0 * 0.38, 26) * sc, Math.Min(w0 * 0.6, 20) * sc));
        double y1 = roofTop, y2 = h - 0.4;
        if (FitRect(ins, candidates) is var (tx, tz, tw, td))
        {
            const int cols = 4, rows = 3;
            for (var i = 0; i <= cols; i++)
                for (var j = 0; j <= rows; j++) b.Blk(tx - tw / 2 + tw * i / cols, y1, tz - td / 2 + td * j / rows, 0.7, y2 - y1, 0.7, 0, Red, MetalG);
            var floors = (int)Math.Max(3, Jm.Round((y2 - y1) / 7));
            for (var f = 1; f <= floors; f++)
            {
                var y = y1 + (y2 - y1) * f / floors - 0.3;
                b.Blk(tx, y, tz, tw + 0.6, 0.3, td + 0.6, 0, Galv, MetalG);
                for (var i = 0; i <= cols; i++) Strut(b, new(tx - tw / 2 + tw * i / cols, y, tz - td / 2), new(tx - tw / 2 + tw * i / cols, y, tz + td / 2), 0.25, SteelDark);
                var frame = new Frame(new(tx - tw / 2 - 0.3, y, tz - td / 2 - 0.3), new(1, 0, 0), new(0, 1, 0), new(0, 0, -1), tw + 0.6);
                Railing(b, frame, 0, tw + 0.6, 0.3, 0, h: 1.1, post: 2);
                if (f < floors)
                    foreach (var side in (ReadOnlySpan<int>)[-1, 1])
                        Strut(b, new(tx + side * tw / 2, y + 0.3, tz - td / 2), new(tx + side * tw / 2, y + (y2 - y1) / floors - 0.6, tz + td / 2), 0.2, Red);
            }
            b.Frus(tx - tw * 0.25, y1, tz, 2.2, 2.2, y2 - y1 - 6, b.Sides(24), Steel, MetalG);
            b.Frus(tx - tw * 0.25, y2 - 6, tz, 2.2, 0.4, 2.2, b.Sides(24), SteelLight, MetalG);
            b.Frus(tx + tw * 0.2, y1, tz + td * 0.15, 1.5, 1.5, (y2 - y1) * 0.55, b.Sides(18), SteelLight, MetalG);
            ShaftLadder(b, tx - tw * 0.25, tz, 2.2, 1.0, y1, y2 - 6, pitch: 0.3, hoopPitch: 1.0);
            b.Blk(tx, y2, tz, tw + 0.8, 0.4, td + 0.8, 0, RoofGrey);
            WarnLights(b, tx, y2 + 0.4 - 0.34 + 0.34, tz, tw / 2, 2);
            for (var k = 0; k < 6; k++)
                Pipe(b, new(tx - tw / 2 - 1, y1 + 3 + k * 1.3, tz - td / 2 + 1), new(tx + tw / 2 + 1, y1 + 3 + k * 1.3, tz - td / 2 + 1), 0.22, b.Sides(12), SteelLight);
        }
        else b.Blk(cx0, y1, cz0, 1.2, h - y1, 1.2, 0, SteelDark, MetalG);
        RoofFurniture(b, poly, y1, units: 10, seed: 11, spacing: 10);
    }

    private static void Ccgt(HeroBuilder b, HeroInput p)
    {
        var poly = p.Poly;
        var h = p.H;
        var bd = BoundsOf(poly);
        double cx = (bd.X0 + bd.X1) / 2, cz = (bd.Z0 + bd.Z1) / 2;
        var hallH = Math.Min(h * 0.62, 26);
        var roofTop = HallShell(b, poly, new Shell { H = hallH - 0.25 - 0.8, Clad = CladWhite, Rib = CladGrey, RibBudget = 9000, Bands = [(hallH * 0.5, 1.6)], Doors = 2, Parapet = 0.8 });
        double l = bd.X1 - bd.X0, w = bd.Z1 - bd.Z0;
        var ins = InsetPoly(poly, 4);
        // the heat recovery boiler
        double bx = bd.X0 + l * 0.62, bw = l * 0.22, bz = cz, bdp = w * 0.4, bh = Math.Min(h * 0.8, h - 2);
        if (RectIn(ins, bx, bz, bw, bdp))
        {
            b.Blk(bx, 0, bz, bw, bh, bdp, 0, CladGrey, PlainG, 0.04);
            for (double y = 4; y < bh; y += 4.5) b.Blk(bx, y, bz, bw + 0.9, 0.4, bdp + 0.9, 0, Galv, MetalG);
            for (var i = 0; i <= 4; i++) b.Blk(bx - bw / 2 + bw * i / 4, 0, bz + bdp / 2 + 0.3, 0.5, bh, 0.5, 0, Red, MetalG);
            b.Blk(bx, bh, bz, bw + 1, 0.8, bdp + 1, 0, RoofGrey);
        }
        double sx = bd.X0 + l * 0.88, sr = Math.Min(w * 0.12, 3.4);
        if (InPoly(ins, sx, cz))
        {
            Pipe(b, new(bx + bw / 2, 8, cz), new(sx, 8, cz), 1.5, b.Sides(18), Steel);
            PlatedShell(b, sx, cz, sr, sr * 0.8, 0, h - 1.0, b.Sides(32), b.Hero ? 3 : 8, SteelLight, seam: SteelDark, group: MetalG);
            b.Frus(sx, h - 1.0, cz, sr * 0.86, sr * 0.86, 1.0, b.Sides(32), SteelDark, MetalG);
            for (double y = 6; y < h - 2; y += 5) Hoop(b, sx, y, cz, sr + 0.65, b.Hero ? 24 : 10, 0.05, SteelDark);
            ShaftLadder(b, sx, cz, sr, 1.0, 0.5, h - 1, pitch: 0.3, hoopPitch: 1.0);
            WarnLights(b, sx, h - 1.4, cz, sr * 0.8, 3);
        }
        RoofFurniture(b, poly, roofTop, units: 14, seed: 13, spacing: 9);
        // transformer yard
        var e = Longest(poly);
        for (var k = 0; k < 3; k++)
        {
            var a = e.Len * (0.2 + k * 0.28);
            b.Fbox(e.F, a - 3, a + 3, 0, 4.4, 0.4, 4.6, CladGreen, PlainG, 0.03);
            for (var r = 0; r < 6 && b.Hero; r++) b.Fbox(e.F, a - 2.7 + r * 0.9, a - 2.1 + r * 0.9, 0.5, 3.6, 4.6, 4.9, SteelLight, MetalG);
        }
    }

    private static void Gemaal(HeroBuilder b, HeroInput p)
    {
        var poly = p.Poly;
        var h = p.H;
        var bd = BoundsOf(poly);
        const int stone = 0xd9ccae, frameColour = 0xe6dfcf, door = 0x3a2a20;
        var pitch = p.Look("pitch") is { } q && q != 0 ? q : (double?)null;
        var roofH = pitch is { } lp ? Math.Min((bd.Z1 - bd.Z0) * lp, h * 0.5) : h * 0.38 - 0.9;
        var wallH = pitch is not null ? h - roofH - 0.9 : h * 0.62;
        Prism(b, poly, 0, wallH, p.LookColour("brick", Brick), BrickG, 0.07);
        foreach (var e in EdgeFrames(poly))
        {
            var f = e.F;
            var len = e.Len;
            if (len < 2.5) continue;
            b.Fbox(f, 0, len, 0, 0.7, 0, 0.08, ConcreteDark);
            var n = (int)Math.Max(1, Math.Floor((len - 1) / 3.4));
            for (var i = 0; i < n; i++)
            {
                var a = len / n * (i + 0.5) - 0.55;
                b.Fbox(f, a, a + 1.1, 1.6, wallH - 1.2, -0.25, 0.05, Glass, i % 3 != 0 ? GlassG : LitG);
                if (!b.Hero) continue;
                b.Fbox(f, a - 0.15, a + 1.25, wallH - 1.2, wallH - 1.05, 0, 0.14, stone);
                b.Fbox(f, a - 0.15, a + 1.25, 1.45, 1.6, 0, 0.14, stone);
                b.Fbox(f, a + 0.5, a + 0.6, 1.6, wallH - 1.2, 0.05, 0.1, frameColour);
            }
            b.Fbox(f, 0, len, wallH - 0.3, wallH, 0, 0.3, ConcreteLight);
            if (!b.Hero) continue;
            for (var c = 0.3; c < wallH - 0.5; c += 0.16)
            {
                if (c < 1.4 || c > wallH - 1.2)
                {
                    b.Fbox(f, 0.05, len - 0.05, c, c + 0.04, 0, 0.04, BrickDark, BrickG);
                    continue;
                }
                for (var i = 0; i <= n; i++)
                {
                    double a0 = i == 0 ? 0.05 : len / n * (i - 0.5) + 0.55 + 0.2, a1 = i == n ? len - 0.05 : len / n * (i + 0.5) - 0.55 - 0.2;
                    if (a1 - a0 > 0.1) b.Fbox(f, a0, a1, c, c + 0.04, 0, 0.04, BrickDark, BrickG);
                }
            }
        }
        double x0 = bd.X0, x1 = bd.X1, z0 = bd.Z0, z1 = bd.Z1;
        b.Gable(x0 + 0.1, x1 - 0.1, z0 + 0.1, z1 - 0.1, wallH, h - wallH - 0.9, p.LookColour("roofColor", Tile), over: 0.25, ribStep: 0.4);
        double cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        b.Frus(cx + (x1 - x0) * 0.3, h - 1.2, cz, 0.45, 0.45, 1.1, b.Sides(10), Steel, MetalG);
        if (p.Look("house") is { } house && house != 0)
        {
            b.Blk(cx + (x1 - x0) * 0.25, h - 1.6, cz, 0.7, 1.6, 0.7, 0, BrickDark, BrickG);
            var walls = EdgeFrames(poly).OrderByDescending(e => e.Len).ToList();
            for (var ei = 0; ei < walls.Count; ei++)
            {
                var f = walls[ei].F;
                var len = walls[ei].Len;
                if (len < 2.5) continue;
                var n = (int)Math.Max(1, Math.Floor((len - 1) / 3.4));
                if (b.Hero)
                    for (var i = 0; i < n; i++)
                    {
                        var a = len / n * (i + 0.5) - 0.55;
                        foreach (var sx in (ReadOnlySpan<double>)[a - 0.5, a + 1.15]) b.Fbox(f, sx, sx + 0.4, 1.6, wallH - 1.2, 0, 0.1, 0x3f6b4a, PlainG, 0.05);
                        b.Fbox(f, a - 0.55, a + 1.65, wallH - 0.7, wallH - 0.55, 0, 0.12, SteelLight);
                    }
                if (ei == 0 && b.Hero)
                {
                    var a = len / 2;
                    b.Fbox(f, a - 0.55, a + 0.55, 0, 2.1, -0.05, 0.08, door);
                    b.Fbox(f, a - 0.9, a + 0.9, 2.2, 2.35, 0, 0.9, SteelDark, MetalG);
                    foreach (var sx in (ReadOnlySpan<double>)[a - 0.85, a + 0.75]) b.Fbox(f, sx, sx + 0.1, 0, 2.2, 0.8, 0.9, SteelDark, MetalG);
                }
            }
            if (b.Hero) b.Blk(cx, h - 0.6, cz, x1 - x0 + 0.3, 0.14, 0.3, 0, Tile, TileG);
            return;
        }
        // discharge pipes on the dike side and a crane beam
        for (var k = 0; k < 2; k++)
            Pipe(b, new(cx - (x1 - x0) * 0.2 + k * 3.4, 1.4, (z1 - z0) / 2), new(cx - (x1 - x0) * 0.2 + k * 3.4, 3.4, (z1 - z0) / 2 + 1.7), 0.55, b.Sides(16), Steel);
        b.Blk(cx, wallH - 1.0, cz, (x1 - x0) * 0.8, 0.5, 0.5, 0, Red, MetalG);
    }

    // a row of barrel vaults over the box from y
    private static void BarrelRoof(HeroBuilder b, Bounds bd, double y, double rise, double bay, int colour, int alt)
    {
        double hw = (bd.Z1 - bd.Z0) / 2, cz = (bd.Z0 + bd.Z1) / 2, r = (hw * hw + rise * rise) / (2 * rise);
        var seg = b.Hero ? 14 : 6;
        var profile = new List<V2>();
        for (var i = 0; i <= seg; i++)
        {
            var a = -hw + 2 * hw * i / seg;
            profile.Add(new(cz + a, y + Math.Sqrt(Math.Max(0, r * r - a * a)) - (r - rise)));
        }
        profile[0] = profile[0] with { Y = y };
        profile[seg] = profile[seg] with { Y = y };
        profile.Add(new(cz + hw, y - 0.3));
        profile.Add(new(cz - hw, y - 0.3));
        var f = new Frame(new(bd.X1, 0, 0), new(0, 0, 1), new(0, 1, 0), new(-1, 0, 0));
        var n = (int)Math.Max(1, Jm.Round((bd.X1 - bd.X0) / bay));
        for (var i = 0; i < n; i++)
        {
            double xa = bd.X1 - (bd.X1 - bd.X0) * i / n, xb = bd.X1 - (bd.X1 - bd.X0) * (i + 1) / n;
            b.Ext(profile, f, (bd.X1 - bd.X0) * i / n, (bd.X1 - bd.X0) * (i + 1) / n, i % 2 != 0 ? alt : colour, PlainG, 0.04);
            if (!b.Hero) continue;
            for (var k = 1; k < seg; k++) Strut(b, new(xa - 0.15, profile[k].Y + 0.05, profile[k].X), new(xb + 0.15, profile[k].Y + 0.05, profile[k].X), 0.07, SteelLight);
        }
    }

    private static void Visafslag(HeroBuilder b, HeroInput p)
    {
        var poly = p.Poly;
        var h = p.H;
        var bd = BoundsOf(poly);
        var roofTop = HallShell(b, poly, new Shell { Group = BrickG, H = h - 0.25 - 2.4, Clad = p.LookColour("wall", Brick), Ribs = false, Bands = [(2.6, 1.3)], Doors = 6, Parapet = 0.35, Cap = CladWhite });
        BarrelRoof(b, bd, roofTop, 2.4, 4.4, p.LookColour("roof", CladWhite), 0xdcd5be);
        var e = Longest(poly);
        var f = e.F;
        var crates = Math.Floor((e.Len - 6) / 1.5);
        int[] colours = [0x3a78b8, 0xd8a24a, 0xc23f3f, 0xe6e4dc];
        for (var i = 0; i < crates; i++)
        {
            var a = 3 + i * 1.5;
            var hh = 0.4 + (Jm.Hash2(i * 1.9, e.Len) < 0.5 ? 0.4 : 0.8);
            b.Fbox(f, a, a + 1.2, 0, hh, 0.6, 1.4, colours[i % 4]);
            if (b.Hero) b.Fbox(f, a + 0.05, a + 1.15, hh, hh + 0.08, 0.65, 1.35, SteelLight, MetalG);
        }
        b.Fbox(f, 3, e.Len - 3, 2.9, 3.2, 0.1, 3.6, SteelLight, MetalG);
        for (double a = 4; a < e.Len - 4; a += 5) b.Fbox(f, a, a + 0.35, 0, 3.0, 3.0, 3.35, SteelDark, MetalG);
        if (!b.Hero) return;
        var sx = e.Len * 0.18;
        for (var k = 0; k < 14; k++) b.Fbox(f, sx + k * 0.3, sx + k * 0.3 + 0.28, 0, 0.18 + k * 0.2, 0.15, 1.3, SteelDark, MetalG);
    }

    private static void Expo(HeroBuilder b, HeroInput p)
    {
        var poly = p.Poly;
        var h = p.H;
        var bd = BoundsOf(poly);
        var wallH = h * 0.62;
        var roofTop = HallShell(b, poly, new Shell { H = wallH - 0.25, Clad = CladSand, Rib = 0x8a6a48, RibStep = 0.7, RibBudget = 9000, Bands = [(1.2, 3.0)], Doors = 1, Parapet = 0.9, Cap = 0x8a6a48 });
        var ins = InsetPoly(poly, 3);
        foreach (var e in EdgeFrames(poly))
        {
            var f = e.F;
            var len = e.Len;
            if (!b.Hero)
            {
                b.Fbox(f, 0, len, 0.7, 0.9, 0.3, 1.6, 0x8a6a48);
                continue;
            }
            for (double a = 0; a < len - 0.2; a += 0.28) b.Fbox(f, a, a + 0.24, 0.7, 0.9, 0.3, 1.6, 0x8a6a48, PlainG, 0.06);
            for (double a = 1; a < len - 0.5; a += 2.5) b.Fbox(f, a, a + 0.2, 0.0, 0.7, 1.3, 1.5, 0x6b4a32);
            Railing(b, f, 0.5, len - 0.5, 0.9, 1.55, h: 1.0, post: 2, colour: 0x8a6a48);
        }
        // central lookout with a winding stair and a mast
        double cx = (bd.X0 + bd.X1) / 2, cz = (bd.Z0 + bd.Z1) / 2;
        var th = h * 0.9 - roofTop;
        b.Frus(cx, roofTop, cz, 3.2, 3.2, th, b.Sides(20), CladWhite);
        if (b.Hero)
            for (var i = 0; i < 20; i++)
            {
                var a = i / 20.0 * Tau;
                b.Blk(cx + Jm.Cos(a) * 3.25, roofTop + 0.3, cz + Jm.Sin(a) * 3.25, 0.1, th - 0.6, 0.35, a, CladSand);
            }
        SpiralLookout(b, cx, cz, 3.2, roofTop, roofTop + th);
        b.Frus(cx, roofTop + th, cz, 3.9, 3.9, 0.35, b.Sides(20), RoofGrey);
        b.Frus(cx, roofTop + th + 0.35, cz, 0.12, 0.12, h - (roofTop + th + 0.35) - 0.34, 6, SteelDark, MetalG);
        b.Blk(cx, h - 0.34, cz, 0.3, 0.34, 0.3, 0, Red, LitG);
        RoofFurniture(b, ins, roofTop, units: 8, seed: 19, spacing: 8);
    }

    private static void SpiralLookout(HeroBuilder b, double cx, double cz, double r, double y0, double y1)
    {
        var steps = (int)Jm.Round((y1 - y0) / 0.22);
        for (var i = 0; i < steps; i++)
        {
            double t = (double)i / steps, a = 0.4 + t * 2.2 * Jm.Pi, y = y0 + t * (y1 - y0), rr = r + 0.9;
            b.Blk(cx + Jm.Cos(a) * rr, y, cz + Jm.Sin(a) * rr, 0.5, 0.06, 1.0, a + Jm.Pi / 2, Galv, MetalG);
            if (b.Hero && i % 3 == 0)
                Strut(b, new(cx + Jm.Cos(a) * (rr + 0.55), y, cz + Jm.Sin(a) * (rr + 0.55)), new(cx + Jm.Cos(a) * (rr + 0.55), y + 1.0, cz + Jm.Sin(a) * (rr + 0.55)), 0.05, SteelDark);
        }
    }

    private static void Hangar(HeroBuilder b, HeroInput p)
    {
        double l = p.Len, w = p.Wid, h = p.H;
        double rise = h - 0.1, hw = w / 2;
        var profile = new List<V2>();
        var r = (hw * hw + rise * rise) / (2 * rise);
        var seg = b.Hero ? 20 : 8;
        for (var i = 0; i <= seg; i++)
        {
            var a = -hw + 2 * hw * i / seg;
            profile.Add(new(a, Math.Sqrt(Math.Max(0, r * r - a * a)) - (r - rise)));
        }
        var f = new Frame(new(l / 2, 0, 0), new(0, 0, 1), new(0, 1, 0), new(-1, 0, 0));
        var bays = b.Hero ? (int)Math.Max(8, Jm.Round(l / 0.6)) : 1;
        for (var i = 0; i < bays; i++)
        {
            double x0 = l * i / bays, x1 = l * (i + 1) / bays;
            b.Ext(profile, f, x0, x1, i % 2 != 0 ? CladSand : CladWhite, PlainG, 0.06);
        }
        if (b.Hero)
        {
            for (var i = 0; i <= bays; i++)
            {
                var x = l / 2 - l * i / bays;
                for (var k = 1; k < seg - 1; k++) Strut(b, new(x, profile[k].Y + 0.1, profile[k].X), new(x, profile[k + 1].Y + 0.1, profile[k + 1].X), 0.14, SteelDark);
            }
            for (var k = 1; k < seg; k++) Strut(b, new(-l / 2 + 0.2, profile[k].Y + 0.12, profile[k].X), new(l / 2 - 0.2, profile[k].Y + 0.12, profile[k].X), 0.06, SteelLight);
        }
        b.Blk(l / 2 + 0.12, 0, 0, 0.2, Math.Min(h * 0.8, 6.2), w * 0.7, 0, CladBlue);
        if (b.Hero)
            for (var i = 0; i < 10; i++) b.Blk(l / 2 + 0.28, 0.4 + i * 0.58, 0, 0.05, 0.1, w * 0.68, 0, SteelLight, MetalG);
        b.Blk(-l / 2 + 1.5, 0, hw - 1.4, 2.8, 2.6, 2.4, 0, CladWhite);
    }

    private static void FarHangar(HeroBuilder b, HeroInput p) =>
        FarPowerhallOf(b, [new(-p.Len / 2, -p.Wid / 2), new(p.Len / 2, -p.Wid / 2), new(p.Len / 2, p.Wid / 2), new(-p.Len / 2, p.Wid / 2)], p.H);
}
