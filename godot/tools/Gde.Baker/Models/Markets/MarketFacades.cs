namespace Gde.Baker.Models;

/// <summary>The historic-centre treatment: the street frontage split into plots of 5 to 9 m, each with its own gable.</summary>
internal sealed partial class MarketModels
{
    private const int FPlain = 0, FGlass = 1, FBrick = 2, FMetal = 3, FTile = 4;
    private const int Front = 1, Top = 2, Bottom = 4, Sides = 8, Back = 16;
    private const int StoneColour = 0xd9ccae, White = 0xf2efe6, Cornice = 0xeae6dc, GlassColour = 0x2c3a44;

    // how far each layer lies proud of the wall (MARKT_LAGEN)
    private const double LayerCourse = 0.045, LayerFrame = 0.05, LayerLintel = 0.05, LayerGlass = 0.065, LayerBar = 0.085, LayerLedge = 0.09, LayerStrip = 0.13;

    private static readonly int[] BrickColours = [0x8e3b2c, 0x9c4632, 0x7d3326, 0xa65a3f, 0x6e2f25, 0x94412f];
    private static readonly int[] Plaster = [0xece5d3, 0xf3efe4, 0xe0d6bc, 0xdcd9d0, 0xe8dab4, 0xd8cfbb];
    private static readonly int[] Painted = [0x3e5b4a, 0x6b6f72, 0x34414b, 0x8b8577];
    private static readonly int[] PostwarBrick = [0x9e4b38, 0xb5603f, 0xc9a577, 0xd2b88c, 0x964f3a];
    private static readonly int[] NataliniBrick = [0xa64b3a, 0x9a4436, 0xb25a40, 0x8f4133];
    private static readonly int[] Tiles = [0x8a4b3a, 0x40454d, 0x565a62, 0x74402f, 0x3a3d44];
    private static readonly int[] Signs = [0x2f4a3a, 0x5a1f22, 0x1f2a3a, 0x232323, 0x7a5a2a, 0x3a3a3c];
    private static readonly int[] Awnings = [0x2f5a3a, 0x7a2424, 0x24386a, 0x8a6a2a, 0x3a3a3c, 0x5a2a3a];

    private static readonly (string Kind, double Weight)[] Historic = [("lijst", 30), ("lijstFlat", 18), ("trap", 15), ("klok", 13), ("tuit", 7), ("shop1900", 10), ("postwar", 7)];
    private static readonly (string Kind, double Weight)[] PostwarMix = [("postwar", 92), ("lijstFlat", 8)];
    private static readonly (string Kind, double Weight)[] NataliniMix = [("natalini", 60), ("nataliniGable", 40)];

    private sealed class Rng(double seed)
    {
        private double _s = Math.Floor(seed * 2147483646) + 1;

        public double Next() => (_s = _s * 16807 % 2147483647) / 2147483647;

        public int Pick(int[] list) => list[(int)Math.Floor(Next() * list.Length) % list.Length];
    }

    private static string MixPick(Rng r, (string Kind, double Weight)[] mix)
    {
        double total = 0;
        foreach (var m in mix) total += m.Weight;
        var x = r.Next() * total;
        foreach (var (kind, weight) in mix)
            if ((x -= weight) < 0) return kind;
        return mix[0].Kind;
    }

    private static bool Gabled(string kind) => kind is "trap" or "klok" or "tuit" or "postwarGable" or "nataliniGable";

    private static int Shade(int hex, double f)
    {
        int Part(int v) => (int)Math.Min(255, Jm.Round(v * f));
        return (Part((hex >> 16) & 0xff) << 16) | (Part((hex >> 8) & 0xff) << 8) | Part(hex & 0xff);
    }

    private sealed class Style
    {
        public string Kind = "";
        public int Wall, Frame = White, Sill = StoneColour, Trim = Cornice, Tile, G = FPlain;
        public int? Lintel;
        public bool Arch, Bars = true, Pediment, Hip;
        public double Ep;
    }

    private static Style PlotStyle(string kind, Rng r)
    {
        var s = new Style { Kind = kind, Tile = r.Pick(Tiles) };
        if (kind is "postwar" or "postwarGable")
        {
            s.Wall = r.Pick(PostwarBrick);
            s.G = FBrick;
            s.Frame = r.Next() < 0.5 ? 0xd8d4c8 : 0x3a3a3a;
            s.Sill = 0xc8c4ba;
            s.Bars = false;
        }
        else if (kind is "natalini" or "nataliniGable")
        {
            s.Wall = r.Pick(NataliniBrick);
            s.G = FBrick;
            s.Lintel = 0xe2d8c0;
            s.Arch = true;
            s.Sill = 0xe2d8c0;
            s.Trim = 0xe2d8c0;
            s.Tile = 0x6f9a86;
        }
        else if (kind == "shop1900")
        {
            s.Wall = r.Pick(BrickColours);
            s.G = FBrick;
            s.Lintel = StoneColour;
            s.Arch = r.Next() < 0.6;
        }
        else
        {
            var x = r.Next();
            if (kind == "lijstFlat" || (kind == "lijst" && x < 0.6) || (kind == "klok" && x < 0.35)) s.Wall = r.Next() < 0.12 ? r.Pick(Painted) : r.Pick(Plaster);
            else
            {
                s.Wall = r.Pick(BrickColours);
                s.G = FBrick;
                s.Lintel = r.Next() < 0.5 ? StoneColour : null;
                s.Arch = kind == "trap" && r.Next() < 0.4;
            }
            if (s.G == FPlain && r.Next() < 0.15) s.Frame = 0x2f4a3a;
        }
        return s;
    }

    // --- the edge frame: s along, y up, d outward

    private static V3 Wp(MapEdge e, double s, double y, double d) => new(e.A.X + e.Tx * s + e.Nx * d, y, e.A.Y + e.Ty * s + e.Ny * d);

    private static V2 WpXz(MapEdge e, double s, double d) => new(e.A.X + e.Tx * s + e.Nx * d, e.A.Y + e.Ty * s + e.Ny * d);

    private static V3 Out(MapEdge e) => new(e.Nx, 0, e.Ny);

    private static V3 Along(MapEdge e, double up = 0) => new(e.Tx, up, e.Ty);

    private static V3 Against(MapEdge e, double up = 0) => new(-e.Tx, up, -e.Ty);

    private static void Fq(GeoBuilder b, MapEdge e, double s0, double s1, double y0, double y1, double d, int colour, int group = FPlain) =>
        b.QuadOut(Wp(e, s0, y0, d), Wp(e, s1, y0, d), Wp(e, s1, y1, d), Wp(e, s0, y1, d), Out(e), colour, group);

    private static void Fbx(GeoBuilder b, MapEdge e, double s0, double s1, double y0, double y1, double d0, double d1, int colour, int group = FPlain, int faces = Front | Top | Sides)
    {
        if ((faces & Front) != 0) b.QuadOut(Wp(e, s0, y0, d1), Wp(e, s1, y0, d1), Wp(e, s1, y1, d1), Wp(e, s0, y1, d1), Out(e), colour, group);
        if ((faces & Top) != 0) b.QuadOut(Wp(e, s0, y1, d0), Wp(e, s1, y1, d0), Wp(e, s1, y1, d1), Wp(e, s0, y1, d1), new(0, 1, 0), colour, group);
        if ((faces & Bottom) != 0) b.QuadOut(Wp(e, s0, y0, d0), Wp(e, s1, y0, d0), Wp(e, s1, y0, d1), Wp(e, s0, y0, d1), new(0, -1, 0), colour, group);
        if ((faces & Back) != 0) b.QuadOut(Wp(e, s1, y0, d0), Wp(e, s0, y0, d0), Wp(e, s0, y1, d0), Wp(e, s1, y1, d0), new(-e.Nx, 0, -e.Ny), colour, group);
        if ((faces & Sides) != 0)
        {
            b.QuadOut(Wp(e, s0, y0, d0), Wp(e, s0, y0, d1), Wp(e, s0, y1, d1), Wp(e, s0, y1, d0), Against(e), colour, group);
            b.QuadOut(Wp(e, s1, y0, d0), Wp(e, s1, y0, d1), Wp(e, s1, y1, d1), Wp(e, s1, y1, d0), Along(e), colour, group);
        }
    }

    // how far the footprint runs inward behind s on an edge
    private static double InwardDepth(List<V2> ring, MapEdge e, double s, double cap = 16)
    {
        for (var d = 0.8; d <= cap; d += 0.6)
        {
            double x = e.A.X + e.Tx * s - e.Nx * d, y = e.A.Y + e.Ty * s - e.Ny * d;
            if (!Inside(x, y, ring)) return d - 0.6;
        }
        return cap;
    }

    // --- one plot (the random numbers are drawn in the order of the JavaScript, also where only the panes used them)

    private static void SashWindow(GeoBuilder d, MapEdge e, double c, double w, double y0, double y1, Style s)
    {
        const double f = 0.08;
        Fq(d, e, c - w / 2 - f, c + w / 2 + f, y0 - f, y1 + f, LayerFrame, s.Frame);
        Fq(d, e, c - w / 2, c + w / 2, y0, y1, LayerGlass, GlassColour, FGlass);
        if (s.Bars)
        {
            var m = y0 + (y1 - y0) * 0.55;
            Fq(d, e, c - w / 2, c + w / 2, m - 0.035, m + 0.035, LayerBar, s.Frame);
            Fq(d, e, c - 0.03, c + 0.03, y0, y1, LayerBar, s.Frame);
        }
        Fbx(d, e, c - w / 2 - f - 0.05, c + w / 2 + f + 0.05, y0 - f - 0.08, y0 - f, 0, 0.12, s.Sill, FPlain, Front | Top);
        if (s.Lintel is not { } lintel) return;
        if (s.Arch)
        {
            V3 a = Wp(e, c - w / 2 - f - 0.1, y1 + f, LayerLintel), b = Wp(e, c + w / 2 + f + 0.1, y1 + f, LayerLintel);
            var m = Wp(e, c, y1 + f + 0.38, LayerLintel);
            V3 ml = Wp(e, c - w / 2 - f - 0.1, y1 + f + 0.22, LayerLintel), mr = Wp(e, c + w / 2 + f + 0.1, y1 + f + 0.22, LayerLintel);
            d.QuadOut(a, b, mr, ml, Out(e), lintel);
            d.TriOut(ml, mr, m, Out(e), lintel);
        }
        else Fq(d, e, c - w / 2 - f - 0.06, c + w / 2 + f + 0.06, y1 + f, y1 + f + 0.2, LayerLintel, lintel);
    }

    private static void Shopfront(GeoBuilder d, MapEdge e, double s0, double s1, double top, Style s, Rng r)
    {
        var span = s1 - s0;
        Fbx(d, e, s0, s1, 0, 0.35, 0, 0.06, 0x8f8b84, FPlain, Front | Top);
        var frame = r.Next() < 0.5 ? 0x2a2b2d : White;
        Fbx(d, e, s0, s1, 0.35, top, 0, LayerFrame, frame, FPlain, Front | Sides);
        var n = (int)Math.Max(1, Jm.Round(span / 2.2));
        var bw = span / n;
        var door = (int)Math.Floor(r.Next() * n);
        r.Next(); // the rank of the pane
        for (var i = 0; i < n; i++)
        {
            double a = s0 + i * bw + 0.07, b = s0 + (i + 1) * bw - 0.07;
            var y0 = i == door ? 0.06 : 0.42;
            Fq(d, e, a, b, y0, top - 0.07, LayerGlass, GlassColour, FGlass);
        }
        var sign = r.Pick(Signs);
        Fbx(d, e, s0, s1, top, top + 0.55, 0, 0.1, sign, FPlain, Front | Top | Bottom | Sides);
        if (r.Next() < 0.45 && s.Kind != "postwar")
        {
            var c = r.Pick(Awnings);
            double a0 = s0 + 0.1, a1 = s1 - 0.1, ya = top - 0.02, yb = top - 0.65, db = 1.3, u = 0.03;
            V3 up = new(e.Nx * 0.5, 1, e.Ny * 0.5);
            d.QuadOut(Wp(e, a0, ya, 0.1), Wp(e, a1, ya, 0.1), Wp(e, a1, yb, db), Wp(e, a0, yb, db), up, c);
            d.QuadOut(Wp(e, a0, ya - u, 0.1), Wp(e, a1, ya - u, 0.1), Wp(e, a1, yb - u, db), Wp(e, a0, yb - u, db), new(-up.X, -1, -up.Z), Shade(c, 0.6));
            Fq(d, e, a0, a1, yb - 0.25, yb, db, Shade(c, 0.9));
        }
    }

    // the roof parallel to the street behind a cornice, with a dormer
    private static void CorniceRoof(GeoBuilder b, GeoBuilder d, MapEdge e, double s0, double s1, double ep, double hb, double depth, Style s, Rng r)
    {
        double dr = Math.Max(1.2, Math.Min(depth / 2, 4.2)), rise = Math.Min(4.6, dr * 1.15);
        var back = Math.Min(depth, dr * 2);
        var y1 = ep + rise;
        const double a = 0.25;
        var ins = s.Hip ? Math.Min(dr, (s1 - s0) / 2 - 0.05) : 0;
        b.QuadOut(Wp(e, s0, ep, -a), Wp(e, s1, ep, -a), Wp(e, s1 - ins, y1, -dr), Wp(e, s0 + ins, y1, -dr), new(e.Nx, 1, e.Ny), s.Tile, FTile);
        b.QuadOut(Wp(e, s0, ep, -back), Wp(e, s1, ep, -back), Wp(e, s1 - ins, y1, -dr), Wp(e, s0 + ins, y1, -dr), new(-e.Nx, 1, -e.Ny), s.Tile, FTile);
        for (var k = 0; k < 2; k++)
        {
            var at = k == 0 ? s0 : s1;
            var side = at == s0 ? Against(e) : Along(e);
            if (ins != 0) b.TriOut(Wp(e, at, ep, -a), Wp(e, at, ep, -back), Wp(e, at == s0 ? s0 + ins : s1 - ins, y1, -dr), side with { Y = 1 }, s.Tile, FTile);
            else b.TriOut(Wp(e, at, ep, -a), Wp(e, at, ep, -back), Wp(e, at, y1, -dr), side, s.Wall, s.G);
            if (ep > hb + 0.05) b.QuadOut(Wp(e, at, hb, 0), Wp(e, at, hb, -back), Wp(e, at, ep, -back), Wp(e, at, ep, 0), side, s.Wall, s.G);
        }
        if (ep > hb + 0.05) Fq(b, e, s0, s1, hb, ep, -back, s.Wall, s.G);
        var w = s1 - s0;
        if (w >= 3.6 && rise > 2.2)
        {
            double c = (s0 + s1) / 2, dw = Math.Min(1.8, w * 0.32), dy0 = ep + 0.5, dy1 = dy0 + 1.35, dd = -0.25 - 0.5 / rise * (dr - 0.25) - 0.3;
            var dormer = r.Next() < 0.6 ? White : 0x3e4449;
            Fbx(b, e, c - dw / 2, c + dw / 2, ep, dy1, -dr + 0.3, dd, dormer, FPlain, Front | Sides);
            Fbx(b, e, c - dw / 2 - 0.1, c + dw / 2 + 0.1, dy1, dy1 + 0.12, -dr + 0.3, dd + 0.12, 0x2e2c2a, FPlain, Front | Top);
            r.Next(); // the rank of the pane
            Fq(d, e, c - dw / 2 + 0.2, c + dw / 2 - 0.2, dy0 + 0.1, dy1 - 0.15, dd + 0.02, GlassColour, FGlass);
        }
    }

    // the ridge at right angles to the street, behind a gable
    private static void GableRoof(GeoBuilder b, MapEdge e, double s0, double s1, double ep, double hb, double depth, double rise, Style s)
    {
        double c = (s0 + s1) / 2, a = 0.3, back = Math.Max(2, depth), yr = ep + rise;
        V3 l0 = Wp(e, s0 + 0.05, ep, -a), r0 = Wp(e, s1 - 0.05, ep, -a), t0 = Wp(e, c, yr, -a);
        V3 l1 = Wp(e, s0 + 0.05, ep, -back), r1 = Wp(e, s1 - 0.05, ep, -back), t1 = Wp(e, c, yr, -back);
        b.QuadOut(l0, l1, t1, t0, Against(e, 1), s.Tile, FTile);
        b.QuadOut(r0, r1, t1, t0, Along(e, 1), s.Tile, FTile);
        b.TriOut(l1, r1, t1, new(-e.Nx, 0, -e.Ny), s.Wall, s.G);
        if (ep <= hb + 0.05) return;
        Fq(b, e, s0 + 0.05, s1 - 0.05, hb, ep, -back, s.Wall, s.G);
        foreach (var at in (ReadOnlySpan<double>)[s0 + 0.05, s1 - 0.05])
            b.QuadOut(Wp(e, at, hb, 0), Wp(e, at, hb, -back), Wp(e, at, ep, -back), Wp(e, at, ep, 0), at < c ? Against(e) : Along(e), s.Wall, s.G);
    }

    // a flat block behind a cornice or parapet up to ep
    private static void FlatTop(GeoBuilder b, MapEdge e, double s0, double s1, double ep, double hb, double depth, Style s, double parapet)
    {
        var back = Math.Max(1.5, depth);
        if (ep > hb + 0.05)
        {
            Fq(b, e, s0, s1, hb, ep, -back, s.Wall, s.G);
            foreach (var at in (ReadOnlySpan<double>)[s0, s1])
                b.QuadOut(Wp(e, at, hb, 0), Wp(e, at, hb, -back), Wp(e, at, ep, -back), Wp(e, at, ep, 0), at == s0 ? Against(e) : Along(e), s.Wall, s.G);
        }
        b.QuadOut(Wp(e, s0, ep - 0.02, 0), Wp(e, s1, ep - 0.02, 0), Wp(e, s1, ep - 0.02, -back), Wp(e, s0, ep - 0.02, -back), new(0, 1, 0), 0x5d5f62);
        if (parapet != 0) Fbx(b, e, s0, s1, ep - 0.02, ep + parapet, -0.25, 0.02, s.Trim, FPlain, Front | Top | Back);
    }

    // the gable silhouettes above ep, 0.35 m thick; returns their height
    private static double GableFront(GeoBuilder b, GeoBuilder d, MapEdge e, double s0, double s1, double ep, Style s, Rng r)
    {
        double w = s1 - s0, c = (s0 + s1) / 2;
        const double th = 0.35;
        void Slab(double a, double z, double y0, double y1) => Fbx(b, e, a, z, y0, y1, -th, 0, s.Wall, s.G, Front | Top | Sides | Back);
        void Cope(double a, double z, double y) => Fbx(b, e, a - 0.06, z + 0.06, y, y + 0.14, -th - 0.04, 0.05, s.Trim, FPlain, Front | Top | Sides);
        double g;
        if (s.Kind == "trap")
        {
            var n = w > 6.5 ? 4 : 3;
            double sw = w / (2 * n + 1), g0 = Math.Min(w * 0.95, 7.2), sh = g0 / (n + 0.6);
            for (var i = 0; i < n; i++)
            {
                double hw = w / 2 - i * sw, y0 = ep + i * sh;
                Slab(c - hw, c + hw, y0, y0 + sh);
                Cope(c - hw, c - hw + sw, y0 + sh);
                Cope(c + hw - sw, c + hw, y0 + sh);
            }
            var top = ep + n * sh;
            Slab(c - sw / 2, c + sw / 2, top, top + sh * 0.6);
            Cope(c - sw / 2, c + sw / 2, top + sh * 0.6);
            g = n * sh + sh * 0.6;
            if (r.Next() < 0.5)
            {
                var p = WpXz(e, c, -th / 2);
                MarketKit.Cone(b, p.X, top + sh * 0.6 + 0.14, p.Y, 0.12, 0.9, 4, 0x2e2c2a, FMetal);
            }
        }
        else if (s.Kind == "klok")
        {
            double wn = Math.Max(1.6, w * 0.42), hs = Math.Min(2.2, w * 0.36), hn = Math.Min(2.6, w * 0.45);
            const int steps = 4;
            for (var i = 0; i < steps; i++)
            {
                double t0 = (double)i / steps, t1 = (double)(i + 1) / steps;
                var hw = wn / 2 + (w / 2 - wn / 2) * Jm.Cos((t0 + t1) / 2 * Jm.Pi / 2);
                Slab(c - hw, c + hw, ep + hs * t0, ep + hs * t1);
            }
            Slab(c - wn / 2, c + wn / 2, ep + hs, ep + hs + hn);
            var p = WpXz(e, c, -th / 2);
            var rot = Jm.Atan2(e.Ty, e.Tx);
            // the round top is the wall itself; of the coping only the rim shows
            MarketKit.HalfDisc(b, wn / 2, th + 0.08, 10, rot, p.X, ep + hs + hn, p.Y, s.Wall, s.G);
            MarketKit.HalfDisc(b, wn / 2 + 0.12, th, 10, rot, p.X, ep + hs + hn, p.Y, s.Trim, FPlain);
            g = hs + hn + wn / 2;
            foreach (var sg in (ReadOnlySpan<int>)[-1, 1])
            {
                var v = WpXz(e, c + sg * (wn / 2 + 0.25), 0.02);
                b.Box(v.X, ep + hs + 0.2, v.Y, 0.5, 0.4, 0.5, s.Trim, FPlain, 0, -rot, 0);
            }
        }
        else
        {
            g = Math.Min(w * 0.8, 6.5);
            V3 a = Wp(e, s0, ep, 0), z = Wp(e, s1, ep, 0), t = Wp(e, c, ep + g, 0);
            V3 a2 = Wp(e, s0, ep, -th), z2 = Wp(e, s1, ep, -th), t2 = Wp(e, c, ep + g, -th);
            b.TriOut(a, z, t, Out(e), s.Wall, s.G);
            b.TriOut(a2, z2, t2, new(-e.Nx, 0, -e.Ny), s.Wall, s.G);
            foreach (var sg in (ReadOnlySpan<int>)[-1, 1])
            {
                V3 p0 = Wp(e, c + sg * w / 2, ep, 0.06), p1 = Wp(e, c, ep + g, 0.06);
                V3 q0 = Wp(e, c + sg * w / 2, ep, -th - 0.06), q1 = Wp(e, c, ep + g, -th - 0.06);
                b.QuadOut(p0, p1, q1, q0, new(sg * e.Tx, 1, sg * e.Ty), s.Trim);
            }
        }
        if (g > 2.4)
        {
            var ww = Math.Min(1.0, w * 0.18);
            r.Next(); // the rank of the pane
            SashWindow(d, e, c, ww, ep + 0.55, ep + Math.Min(1.9, g * 0.42), s);
        }
        return g;
    }

    private static void Plot(GeoBuilder b, GeoBuilder d, MapEdge e, double s0, double s1, double hb, double depth, Style s, Rng r, bool shop)
    {
        var w = s1 - s0;
        var kind = s.Kind;
        var gabled = Gabled(kind);
        var post = kind is "postwar" or "postwarGable";
        var nat = kind is "natalini" or "nataliniGable";
        var ep = s.Ep;
        double gh = shop ? nat ? 4.6 : 4.0 : 3.4;
        // a Natalini facade has a stone plinth over the whole ground floor: the wall itself
        if (nat)
        {
            Fq(b, e, s0, s1, gh, ep, 0, s.Wall, s.G);
            Fq(b, e, s0, s1, 0, gh, 0, 0xcfc3a5);
        }
        else Fq(b, e, s0, s1, 0, ep, 0, s.Wall, s.G);
        var floors = (int)Math.Max(1, Jm.Round((ep - gh - 0.6) / (post ? 3.0 : 3.25)));
        var fh = (ep - gh - 0.5) / floors;
        var n = (int)Math.Max(1, Math.Floor((w - 0.4) / (post ? 2.4 : 1.85)));
        var bw = w / n;
        var ww = post ? Math.Min(1.9, bw - 0.5) : Math.Min(1.25, bw - 0.6);
        for (var f = 0; f < floors; f++)
        {
            var y = gh + f * fh;
            var top = f == floors - 1;
            var wh = Math.Min(post ? 1.6 : 2.3, fh * (post ? 0.52 : top && !gabled ? 0.55 : 0.64));
            var y0 = y + (fh - wh) * 0.55;
            for (var i = 0; i < n; i++)
            {
                r.Next(); // the rank of the pane
                SashWindow(d, e, s0 + (i + 0.5) * bw, ww, y0, y0 + wh, s);
            }
            if (post || nat) Fbx(b, e, s0, s1, y - 0.12, y + 0.12, 0, LayerLedge, post ? 0xc8c4ba : 0xe2d8c0, FPlain, Front | Top | Bottom);
        }
        if (nat)
        {
            // courses, broken round the windows, and stone corner strips
            double cw = Math.Max(0.12, Math.Min(0.55, bw / 2 - ww / 2 - 0.2)), hw = ww / 2 + 0.08 + 0.07;
            var gaps = new List<(double A, double B)>();
            var g0 = s0;
            for (var i = 0; i < n; i++)
            {
                var c = s0 + (i + 0.5) * bw;
                if (c - hw > g0 + 0.05) gaps.Add((g0, c - hw));
                g0 = c + hw;
            }
            if (s1 > g0 + 0.05) gaps.Add((g0, s1));
            for (var f = 0; f < floors; f++)
            {
                var ys = gh + f * fh + fh * 0.5 + 1.0;
                foreach (var (a, z) in gaps) Fbx(b, e, a, z, ys - 0.1, ys + 0.1, 0, LayerCourse, 0xe2d8c0, FPlain, Front | Top | Bottom | Sides);
            }
            foreach (var at in (ReadOnlySpan<double>)[s0 + 0.08, s1 - 0.08 - cw]) Fbx(b, e, at, at + cw, gh, ep - 0.32, 0, LayerStrip, 0xe2d8c0, FPlain, Front | Sides);
        }
        if (shop) Shopfront(d, e, s0 + 0.15, s1 - 0.15, gh - 0.7, s, r);
        else
        {
            var dc = s0 + (r.Next() < 0.5 ? 0.5 : n - 0.5) * bw;
            Fq(d, e, dc - 0.5, dc + 0.5, 0.1, 2.3, LayerBar, 0x2f3a33);
            Fq(d, e, dc - 0.6, dc + 0.6, 0.0, 2.45, LayerFrame - 0.005, s.Frame);
            for (var i = 0; i < n; i++)
            {
                var c = s0 + (i + 0.5) * bw;
                if (Math.Abs(c - dc) <= 0.4) continue;
                r.Next(); // the rank of the pane
                SashWindow(d, e, c, Math.Min(1.1, ww), 0.9, 2.6, s);
            }
        }
        if (gabled)
        {
            Fbx(b, e, s0, s1, ep - 0.3, ep, 0, 0.12, s.Trim, FPlain, Front | Top | Bottom);
            var g = GableFront(b, d, e, s0, s1, ep, s, r);
            GableRoof(b, e, s0, s1, ep, hb, depth, Math.Max(1.2, g - 0.7), s);
        }
        else if (post) FlatTop(b, e, s0, s1, ep, hb, Math.Min(depth, 3), s, 0.25);
        else if (kind is "lijstFlat" or "shop1900" or "natalini")
        {
            Fbx(b, e, s0, s1, ep - 0.55, ep, 0, 0.42, s.Trim, FPlain, Front | Top | Bottom | Sides);
            if (kind == "lijstFlat")
                for (var i = 0; i <= n; i++)
                {
                    var shift = i == 0 ? 0.2 : i == n ? -0.2 : 0;
                    Fbx(b, e, s0 + i * bw - 0.12 + shift, s0 + i * bw + 0.12 + shift, ep - 1.0, ep - 0.55, 0, 0.3, s.Trim, FPlain, Front | Sides | Bottom);
                }
            FlatTop(b, e, s0, s1, ep, hb, Math.Min(depth, 6), s, kind == "natalini" ? 0 : 0.7);
        }
        else
        {
            Fbx(b, e, s0, s1, ep - 0.5, ep, 0, 0.38, s.Trim, FPlain, Front | Top | Bottom | Sides);
            if (s.Pediment)
            {
                double c = (s0 + s1) / 2, pw = Math.Min(w * 0.45, 5);
                b.TriOut(Wp(e, c - pw / 2, ep, 0.2), Wp(e, c + pw / 2, ep, 0.2), Wp(e, c, ep + 1.4, 0.2), Out(e), s.Trim);
                b.QuadOut(Wp(e, c - pw / 2, ep, 0.2), Wp(e, c, ep + 1.4, 0.2), Wp(e, c, ep + 1.4, -1.2), Wp(e, c - pw / 2, ep, -1.2), Against(e, 1), s.Tile, FTile);
                b.QuadOut(Wp(e, c + pw / 2, ep, 0.2), Wp(e, c, ep + 1.4, 0.2), Wp(e, c, ep + 1.4, -1.2), Wp(e, c + pw / 2, ep, -1.2), Along(e, 1), s.Tile, FTile);
            }
            CorniceRoof(b, d, e, s0, s1, ep, hb, depth, s, r);
        }
    }

    // --- per building (mapextras.json `markt`)

    private sealed record Override(string[] Kinds, int Wall, int? Frame = null, bool Single = false, bool Pediment = false, bool Hip = false, double? Width = null);

    private static Override? OverrideOf(string? name) => name switch
    {
        "drieGezusters36" => new(["klok"], 0xf0ebdf, 0x2f4a3a, Single: true),
        "drieGezusters37" => new(["lijst", "lijst"], 0xe4e1d8),
        "drieGezusters39" => new(["lijst"], 0xece2c8, Pediment: true, Hip: true, Single: true),
        "marketHotel" => new(["trap"], 0xd8cfbd, 0x50555a, Width: 7.5),
        "grandTheatre" => new(["lijstFlat"], 0xe6dcc4, Single: true),
        _ => null,
    };

    // --- the facade treatment

    private static (GeoBuilder Shell, GeoBuilder Detail) Facade(Building b)
    {
        double cx = b.Centre.X, cy = b.Centre.Y;
        var r = new Rng(Jm.Hash2(b.Seed.X * 0.913, b.Seed.Y * 1.137));
        var hb = Math.Max(2.4, b.H * Level);
        var ov = OverrideOf(b.Markt);
        var setting = Inside(cx, cy, Natalini) ? "natalini" : Inside(cx, cy, Postwar) ? "postwar" : "historic";
        var shopAll = b.Type is "retail" or "commercial" or "yes" or "hotel";
        GeoBuilder shell = new(5), detail = new(5);
        var wall = ov?.Wall ?? (setting == "natalini" ? NataliniBrick[0] : setting == "postwar" ? PostwarBrick[0] : r.Pick(BrickColours));
        var wallGroup = ov is not null ? FPlain : FBrick;
        var front = new List<MapEdge>();
        // hero_export.mjs marks no party walls
        foreach (var e in MarketKit.Edges(b.Ring))
        {
            double mx = e.A.X + e.Tx * e.Len / 2, my = e.A.Y + e.Ty * e.Len / 2;
            if (e.Len >= 3 && (ov is not null || SquareDistance(mx, my) < FrontDistance)) front.Add(e);
            else
            {
                Fq(shell, e, 0, e.Len, 0, hb, 0, wall, wallGroup);
                if (e.Len < 3) continue;
                var n = (int)Math.Floor(e.Len / 3);
                for (var i = 0; i < n; i++)
                    for (var y = 4.0; y + 1.6 < hb; y += 3.1)
                    {
                        var c = (i + 0.5) * e.Len / n;
                        Fq(detail, e, c - 0.6, c + 0.6, y, y + 1.6, LayerFrame, White);
                        r.Next(); // the rank of the pane
                        Fq(detail, e, c - 0.5, c + 0.5, y + 0.1, y + 1.5, LayerGlass, GlassColour, FGlass);
                    }
            }
        }
        MarketKit.Cap(shell, b.Ring, _ => hb, 0x5d5f62, FPlain);
        foreach (var e in front)
        {
            List<double> plots;
            var target = ov?.Width ?? (setting == "postwar" ? 11 : 6.6);
            if ((ov?.Single ?? false) || e.Len < target * 1.45) plots = [e.Len];
            else
            {
                var n = ov is not null && ov.Kinds.Length > 1 && ov.Width is null ? ov.Kinds.Length : (int)Math.Max(1, Jm.Round(e.Len / target));
                var widths = new List<double>(n);
                for (var i = 0; i < n; i++) widths.Add(0.75 + r.Next() * 0.5);
                var total = widths.Aggregate(0.0, (s, x) => s + x);
                plots = widths.Select(x => x / total * e.Len).ToList();
            }
            double at = 0;
            string? previous = null;
            for (var i = 0; i < plots.Count; i++)
            {
                var w = plots[i];
                var mix = setting == "natalini" ? NataliniMix : setting == "postwar" ? PostwarMix : Historic;
                var kind = ov is not null ? ov.Kinds[i % ov.Kinds.Length] : MixPick(r, mix);
                if (ov is null && kind == previous && Gabled(kind) && r.Next() < 0.6) kind = MixPick(r, mix);
                if (Gabled(kind) && w > 9.5) kind = setting == "historic" ? "lijst" : setting == "natalini" ? "natalini" : "postwar";
                if (kind == "klok" && w < 4.2) kind = "tuit";
                previous = kind;
                var s = PlotStyle(kind, r);
                if (ov is not null)
                {
                    s.Wall = ov.Wall;
                    s.G = FPlain;
                    if (ov.Frame is { } frame) s.Frame = frame;
                    if (ov.Pediment) s.Pediment = true;
                    if (ov.Hip) s.Hip = true;
                }
                s.Ep = hb + (kind is "postwar" or "postwarGable" ? 0.3 : 0.4 + r.Next() * 1.5);
                var depth = Math.Min(InwardDepth(b.Ring, e, at + w / 2) - 0.3, 12);
                var shop = shopAll ? r.Next() < 0.92 : r.Next() < 0.4;
                Plot(shell, detail, e, at + 0.02, at + w - 0.02, hb, Math.Max(1.5, depth), s, r, shop);
                // a pilaster strip hides the joint between two plots
                if (i > 0) Fbx(shell, e, at - 0.08, at + 0.08, 0, Math.Min(s.Ep, hb), 0, LayerStrip, Shade(s.Wall, 0.82), s.G, Front | Sides);
                at += w;
            }
        }
        if (b.Markt == "nataliniTower" && front.Count > 0) NataliniTower(shell, detail, front, hb, r);
        return (shell, detail);
    }

    // the raised corner volume on Natalini's Grote Markt wing
    private static void NataliniTower(GeoBuilder b, GeoBuilder d, List<MapEdge> front, double hb, Rng r)
    {
        var e = front[0];
        foreach (var f in front)
            if (f.Len > e.Len) e = f;
        double s1 = e.Len - 0.3, s0 = s1 - 5.5;
        var s = new Style { Wall = 0xa64b3a, G = FBrick, Frame = White, Sill = 0xe2d8c0, Lintel = 0xe2d8c0, Arch = true, Bars = true, Trim = 0xe2d8c0, Tile = 0x6f9a86 };
        var top = hb + 7;
        Fbx(b, e, s0, s1, hb, top, -5.5, 0.03, s.Wall, s.G, Front | Sides | Back);
        for (var y = hb + 1.2; y < top - 1; y += 2.6) Fq(b, e, s0, s1, y, y + 0.25, 0.07, 0xe2d8c0);
        r.Next(); // the rank of the pane
        SashWindow(d, e, (s0 + s1) / 2, 1.2, hb + 2.4, hb + 4.8, s);
        Fbx(b, e, s0 - 0.2, s1 + 0.2, top, top + 0.4, -5.7, 0.25, 0xe2d8c0, FPlain, Front | Top | Sides | Back | Bottom);
        var p = WpXz(e, (s0 + s1) / 2, -2.7);
        MarketKit.Prism(b, Shapes.Cone(4.2, 3.6, 4, 1, true), p.X, top + 0.4 + 1.8, p.Y, Jm.Atan2(e.Ty, e.Tx) + Jm.Pi / 4, s.Tile, FMetal);
    }
}
