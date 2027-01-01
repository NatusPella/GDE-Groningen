using static Gde.Baker.Models.Kits.KitBuilder;

namespace Gde.Baker.Models.Kits;

/// <summary>Mills, borgen, farms, industry, flats and halls of landmarkkit.js.</summary>
internal sealed partial class RegionKits
{
    /// <summary>Returns where the sails hang.</summary>
    private static V3 Mill(KitBuilder b, KitBuilder s, KitParams p)
    {
        var h = p.Height;
        var paint = p.Str("body");
        var body = paint == "white" ? 0xe8e4da : paint == "black" ? 0x2c2824 : 0x6b5d45;
        var type = p.Str("type");
        if (type == "motor")
        {
            foreach (var (dx, dz) in Corners) b.Put(Shapes.Cylinder(0.07, 0.09, h, 4), dx * 0.9, h / 2, dz * 0.9, 0x6a6e70, Body, dz * 0.07, 0, -dx * 0.07);
            if (b.Full)
                for (double y = 2; y < h; y += 2.5) b.Box(0, y, 0, 2.2 - y * 0.08, 0.06, 2.2 - y * 0.08, 0x6a6e70);
            b.Box(0, h + 0.2, 0, 0.8, 0.5, 0.8, 0x5a5e60);
            b.Box(-2.1, h + 0.3, 0, 3.4, 1.6, 0.06, 0x8a2a22);
            for (var i = 0; i < 18; i++)
            {
                var a = i / 18.0 * Math.PI * 2;
                s.Box(0, Jm.Cos(a) * 1.5, Jm.Sin(a) * 1.5, 0.05, 1.7, 0.42, 0xd8d6d0, 0, a);
            }
            s.Geo(RotatedY(Shapes.Torus(2.35, 0.05, 4, 24), Math.PI / 2), null, 0x8a8c8e);
            return P(1.2, h + 0.2, 0);
        }
        var stage = type == "stelling" ? h * 0.32 : 0;
        if (stage != 0)
        {
            b.Cyl(4.6, 5, stage, 8, 0, stage / 2, 0, 0x8a4a36);
            b.Cyl(7.2, 7.2, 0.25, 8, 0, stage, 0, 0x5a4a38);
            if (b.Full)
            {
                for (var i = 0; i < 16; i++)
                {
                    var a = i / 16.0 * Math.PI * 2;
                    b.Box(Jm.Cos(a) * 7, stage + 0.55, Jm.Sin(a) * 7, 0.1, 1.1, 0.1, 0x4a3e30);
                }
                for (var i = 0; i < 4; i++)
                {
                    var a = i / 4.0 * Math.PI * 2 + Math.PI / 8;
                    b.Put(Shapes.Cylinder(0.1, 0.1, stage * 1.15, 4), Jm.Cos(a) * 5.8, stage / 2, Jm.Sin(a) * 5.8, 0x4a3e30, Body, Jm.Sin(a) * 0.25, 0, -Jm.Cos(a) * 0.25);
                }
            }
        }
        double r0 = stage != 0 ? 4.2 : 4.6, r1 = 2.3, bh = h - stage;
        b.Cyl(r1, r0, bh, 8, 0, stage + bh / 2, 0, body);
        b.Box(0.3, h + 0.9, 0, 4.6, 1.8, 3.4, 0x3e4449);
        var cap = Moved(Moved(Shapes.Cylinder(1.7, 1.7, 4.6, 8, 1, false, 0, Math.PI), Matrix4.Compose(0, 0, 0, 0, 0, Math.PI / 2)), Matrix4.Compose(0, 0, 0, -Math.PI / 2));
        b.Put(cap, 0.3, h + 1.8, 0, 0x3e4449);
        if (b.Full)
        {
            b.Box(-r0 - 0.04, stage + 1.2, 0, 0.12, 2.2, 1.2, 0x3a2a22);
            b.Box(-r0 - 0.3, stage + 2.6, 0, 0.3, 0.3, 0.3, 0xf2ead4, Glow);
            foreach (var a in (ReadOnlySpan<double>)[0.6, 2.2, 3.9])
                b.Box(Jm.Cos(a) * (r0 * 0.7 + r1 * 0.3), stage + bh * 0.55, Jm.Sin(a) * (r0 * 0.7 + r1 * 0.3), 0.7, 0.9, 0.7, 0x1c2228, Glass, 0, -a);
            b.Box(-3.2, h - 2, 0, 6, 0.25, 0.25, 0x5a4a38, 0, 0, 0, -0.7);
        }
        var length = stage != 0 ? Math.Min(13, h * 0.66) : Math.Min(11, h - 1.2);
        for (var i = 0; i < 4; i++)
        {
            var a = i / 4.0 * Math.PI * 2;
            double c = Jm.Cos(a), sn = Jm.Sin(a);
            s.Box(0, c * length / 2, sn * length / 2, 0.25, length, 0.25, 0x6a5a44, 0, a);
            const double off = 0.95;
            s.Box(0, c * (length * 0.58) - sn * off, sn * (length * 0.58) + c * off, 0.06, length * 0.8, 1.6, paint == "white" ? 0xe8e4da : 0xcfc8b8, 0, a);
        }
        return P(2.8, h + 1.6, 0);
    }

    private static void Borg(KitBuilder b, KitParams p)
    {
        double length = p.Len, w = p.Wid, floors = p.Num("floors"), eave = floors * 3.6 + 0.8;
        var wall = Brick(p.Str("brick"));
        const int roof = SlateRoof;
        b.Box(0, eave / 2, 0, length, eave, w, wall);
        var rh = Math.Min(7, w * 0.55);
        b.Gable(-length / 2, length / 2, w / 2, eave, eave + rh, roof, wall);
        foreach (var sx in (ReadOnlySpan<double>)[-1, 1])
            for (var k = 0; k < 4; k++)
            {
                double zz = w / 2 * (1 - k / 4.0), hh = eave + rh * k / 4;
                b.Box(sx * (length / 2 + 0.15), hh + rh / 8, 0, 0.35, rh / 4, zz * 2, wall);
            }
        if (p.Flag("stair"))
        {
            var tx = -length * 0.15;
            b.Cyl(1.8, 1.8, eave + 3, 8, tx, (eave + 3) / 2, w / 2 + 1.2, wall);
            b.Put(Shapes.Cone(2.2, 4, 8), tx, eave + 5, w / 2 + 1.2, roof);
        }
        if (!b.Full) return;
        var n = (int)Math.Max(3, Math.Floor(length / 3));
        for (var f = 0; f < floors; f++)
            for (var i = 0; i < n; i++)
            {
                var x = -length / 2 + length * (i + 0.5) / n;
                foreach (var s in (ReadOnlySpan<double>)[-1, 1])
                {
                    b.Box(x, 1.6 + f * 3.6 + 0.9, s * (w / 2 + 0.05), 1.1, 1.8, 0.08, 0x1c2228, Glass);
                    b.Box(x, 1.6 + f * 3.6 + 0.9, s * (w / 2 + 0.05), 1.3, 2.0, 0.04, 0xf2ece0);
                }
            }
        b.Box(0, 1.5, w / 2 + 0.1, 1.6, 3, 0.12, 0x2f4a3a);
        b.Box(0, 3.3, w / 2 + 0.35, 0.3, 0.3, 0.3, 0xf2ead4, Glow);
        b.Box(0, 3.3, w / 2 + 0.12, 0.08, 0.08, 0.26, 0x2a2d30);
    }

    private static int FarmWall(string name) => name switch { "white" => 0xe6e0d4, "yellow" => 0xc4a066, _ => 0xa5523a };

    private static int FarmRoof(string name) => name switch { "pan" => 0x3e4449, "reed" => 0x7a6a4a, _ => 0xa04a34 };

    private static void Farm(KitBuilder b, KitParams p)
    {
        double length = p.Len, w = p.Wid, barnH = p.Num("barnH");
        int wall = FarmWall(p.Str("wall")), roof = FarmRoof(p.Str("roof"));
        const double he = 3.2;
        void House(double x0, double x1, double width, double hh)
        {
            b.Box((x0 + x1) / 2, he / 2, 0, x1 - x0, he, width, wall);
            b.Gable(x0, x1, width / 2, he, he + hh, roof, wall);
            if (!b.Full) return;
            var n = (int)Math.Max(2, Math.Floor((x1 - x0) / 3));
            for (var i = 0; i < n; i++)
                foreach (var s in (ReadOnlySpan<double>)[-1, 1])
                    b.Box(x0 + (x1 - x0) * (i + 0.5) / n, 1.7, s * (width / 2 + 0.05), 1.0, 1.3, 0.08, 0x1c2228, Glass);
        }
        void Barn(double x0, double x1, double width)
        {
            double be = barnH * 0.55, br = barnH + width * 0.32;
            b.Box((x0 + x1) / 2, be / 2, 0, x1 - x0, be, width, wall);
            b.Gable(x0, x1, width / 2, be, br, roof, wall);
            if (b.Full) b.Box(x1 + 0.05, 2, 0, 0.1, 4, Math.Min(5, width * 0.4), 0x3a2a22);
        }
        var type = p.Str("type");
        if (type == "langhuis")
        {
            House(-length / 2, -length / 2 + length * 0.3, w * 0.8, w * 0.35);
            Barn(-length / 2 + length * 0.3, length / 2, w);
        }
        else if (type == "kophalsromp")
        {
            double hx = length * 0.2, nx = length * 0.1;
            House(-length / 2, -length / 2 + hx, w * 0.7, w * 0.3);
            b.Box(-length / 2 + hx + nx / 2, he * 0.4, 0, nx, he * 0.8, w * 0.42, wall);
            b.Box(-length / 2 + hx + nx / 2, he * 0.8 + 0.2, 0, nx, 0.4, w * 0.5, roof);
            Barn(-length / 2 + hx + nx, length / 2, w);
        }
        else if (type == "tvorm")
        {
            House(-length / 2, -length * 0.1, w * 0.8, w * 0.3);
            double bw = w, bl = length * 0.4, bx = length * 0.1 + bl / 2, be = barnH * 0.55, br = barnH + bl * 0.25;
            b.Box(bx, be / 2, 0, bl, be, bw, wall);
            b.QuadOut(P(bx - bl / 2 - 0.4, be, bw / 2 + 0.4), P(bx, br, bw / 2 + 0.4), P(bx, br, -bw / 2 - 0.4), P(bx - bl / 2 - 0.4, be, -bw / 2 - 0.4), P(-1, 1, 0), roof);
            b.QuadOut(P(bx + bl / 2 + 0.4, be, bw / 2 + 0.4), P(bx + bl / 2 + 0.4, be, -bw / 2 - 0.4), P(bx, br, -bw / 2 - 0.4), P(bx, br, bw / 2 + 0.4), P(1, 1, 0), roof);
        }
        else
        {
            double s = Math.Min(length, w), he2 = he + 0.8;
            b.Box(0, he2 / 2, 0, s, he2, s, wall);
            b.Put(RotatedY(Shapes.Cone(s * 0.78, s * 0.62, 4, 1, true), Math.PI / 4), 0, he2 + s * 0.31, 0, roof);
            b.Box(0, he2 + s * 0.62 + 0.3, 0, 0.5, 0.8, 0.5, roof);
            if (b.Full)
                foreach (var s2 in (ReadOnlySpan<double>)[-1, 1]) b.Box(0, 1.7, s2 * (s / 2 + 0.05), 1.2, 1.4, 0.08, 0x1c2228, Glass);
        }
        if (!b.Full) return;
        foreach (var (dx, dz) in new[] { (-length / 2 - 3, w / 2 + 3), (length / 2 + 3, -w / 2 - 3) })
        {
            b.Cyl(0.2, 0.28, 3, 6, dx, 1.5, dz, 0x4a3a2a);
            b.Put(Shapes.Icosahedron(2.2, 0), dx, 4.4, dz, 0x3f6a32);
        }
    }

    private static void Industry(KitBuilder b, KitParams p)
    {
        double length = p.Len, w = p.Wid, height = p.Height;
        var type = p.Str("type");
        if (type == "silo")
        {
            var count = p.Num("count");
            var r = Math.Min(w / 2, length / (count * 2)) * 0.95;
            b.Box(0, 1.5, 0, length, 3, w, 0x8a8a86);
            for (var i = 0; i < count; i++)
            {
                var x = -length / 2 + length * (i + 0.5) / count;
                b.Cyl(r, r, height, 10, x, 3 + height / 2, 0, i % 2 != 0 ? 0xcfcdc6 : 0xb9b7b0);
                b.Put(Shapes.Cone(r * 1.02, r * 0.5, 10), x, 3 + height + r * 0.25, 0, 0x6e6c68);
            }
            b.Box(0, 3 + height + r * 0.8, 0, length * 0.9, 1.2, 1.4, 0x6e6c68);
            b.Box(-length / 2 - 1.2, (3 + height + 4) / 2, 0, 2.4, 3 + height + 4, 2.4, 0x7a7a76);
            return;
        }
        if (type == "pakhuis")
        {
            double eaves = height, rh = Math.Min(5.5, w * 0.45);
            b.Box(0, eaves / 2, 0, length, eaves, w, 0x8f4d38);
            b.Gable(-length / 2, length / 2, w / 2, eaves, eaves + rh, 0x4a4f55, 0x8f4d38);
            var bx = length * 0.22;
            b.Box(bx, eaves + rh * 0.35, w / 2 + 0.25, 3.2, rh * 0.7, 0.5, 0x8f4d38);
            b.Box(bx, eaves + rh * 0.75, w / 2 + 0.9, 0.35, 0.35, 1.4, 0x3a2a22);
            if (!b.Full) return;
            var floors = p.Num("floors");
            var bays = (int)Math.Max(3, Math.Floor(length / 4));
            var fh = eaves / floors;
            for (var f = 0; f < floors; f++)
                for (var i = 0; i < bays; i++)
                {
                    var x = -length / 2 + length * (i + 0.5) / bays;
                    var door = i == Jm.Round((bx + length / 2) / length * bays - 0.5);
                    foreach (var sd in (ReadOnlySpan<double>)[-1, 1])
                        b.Box(x, f * fh + fh * 0.55, sd * (w / 2 + 0.05), door ? 1.6 : 1.0, door ? 2.2 : 1.3, 0.08, door ? 0x3a2a22 : 0x1c2228, door ? Body : Glass);
                }
            return;
        }
        var he = height;
        b.Box(0, he / 2, 0, length, he, w, 0x9a5a40);
        var n = (int)Math.Max(2, Jm.Round(length / 9));
        for (var i = 0; i < n; i++)
        {
            double x0 = -length / 2 + length * i / n, x1 = -length / 2 + length * (i + 1) / n;
            b.QuadOut(P(x0, he, -w / 2), P(x0, he + 2.6, -w / 2), P(x0, he + 2.6, w / 2), P(x0, he, w / 2), P(-1, 0, 0), 0x6e6a66);
            b.TriOut(P(x0, he, -w / 2), P(x0, he + 2.6, -w / 2), P(x1, he, -w / 2), P(0, 0, -1), 0x6e6a66);
            b.TriOut(P(x0, he, w / 2), P(x1, he, w / 2), P(x0, he + 2.6, w / 2), P(0, 0, 1), 0x6e6a66);
            b.QuadOut(P(x0, he + 2.6, -w / 2), P(x0, he + 2.6, w / 2), P(x1, he, w / 2), P(x1, he, -w / 2), P(0, 1, 0), 0x4e5a60);
            if (b.Full) b.Box(x0 - 0.04, he + 1.3, 0, 0.06, 1.4, w * 0.8, 0xbfd0d6, Glass);
        }
        if (p.Flag("chimney"))
        {
            double ch = he * 2.4 + 8, cx = length / 2 - 4;
            b.Cyl(0.9, 1.5, ch, 8, cx, ch / 2, -w / 2 + 3, 0x8a4a36);
            b.Box(cx, ch - 0.1, -w / 2 + 3, 2.2, 0.4, 2.2, 0x2c2c2e);
        }
        if (b.Full)
        {
            b.Box(0, he * 0.4, w / 2 + 0.05, length * 0.8, 1.2, 0.08, 0x1c2228, Glass);
            b.Box(-length / 2 + 3, 2, w / 2 + 0.06, 4, 4, 0.12, 0x4a5258);
        }
    }

    private static void Flat(KitBuilder b, KitParams p)
    {
        const double lv = 3;
        double length = p.Len, w = p.Wid, levels = p.Num("levels"), h = levels * lv;
        var wall = Brick(p.Str("brick"));
        b.Box(0, h / 2, 0, length, h, w, wall);
        b.Box(0, h + 0.26, 0, length + 0.4, 0.5, w + 0.4, 0xb8b4aa);
        b.Box(length / 2 - 4, h + 1.5, 0, 5, 2, 4, wall);
        var bays = (int)Math.Max(4, Math.Floor(length / 3.2));
        for (var f = 0; f < levels; f++)
        {
            if (b.Full)
                for (var i = 0; i < bays; i++)
                {
                    var x = -length / 2 + length * (i + 0.5) / bays;
                    foreach (var s in (ReadOnlySpan<double>)[-1, 1]) b.Box(x, f * lv + 1.8, s * (w / 2 + 0.05), 1.4, 1.5, 0.08, 0x1c2228, Glass);
                    if (p.Flag("balcony") && f > 0 && i % 2 == 0) b.Box(x, f * lv + 0.1, w / 2 + 0.7, 2.4, 0.18, 1.4, 0xd6d2c8);
                }
            b.Box(0, f * lv + 0.05, 0, length + 0.1, 0.12, w + 0.1, 0xb8b4aa);
        }
    }

    private static void Hall(KitBuilder b, KitParams p)
    {
        double length = p.Len, w = p.Wid, floors = p.Num("floors"), he = floors * 3.6 + 0.4;
        var type = p.Str("type");
        var flat = p.Str("roof") == "flat";
        var wall = Brick(p.Str("brick"));
        var roof = flat ? 0x6e6a66 : Roof(p.Str("roof"), b.Full);
        b.Box(0, he / 2, 0, length, he, w, wall);
        if (flat) b.Box(0, he + 0.2, 0, length + 0.4, 0.4, w + 0.4, 0xb8b4aa);
        else
        {
            var rh = Math.Min(5, w * 0.4);
            var cone = Moved(RotatedY(Shapes.Cone(0.5 * Math.Sqrt(2), rh, 4, 1, true), Math.PI / 4), Matrix4.Compose(0, 0, 0, 0, 0, 0, length * 1.04, 1, w * 1.04));
            b.Put(cone, 0, he + rh / 2, 0, roof);
        }
        if (type == "townhall")
        {
            var tw = Clamp(w * 0.3, 3, 5);
            TowerBody(b, 0, 0, tw, he + 7 + tw, "spire", wall, roof);
        }
        else if (type == "station")
        {
            b.Box(length / 2 - 3, he + 1.6, w / 2 - 0.4, 0.3, 3.2, 0.3, 0x4a5258);
            b.Box(length / 2 - 3, he + 3.4, w / 2 - 0.4, 1.4, 1.4, 0.3, 0xe8e4da);
        }
        else if (type == "museum")
        {
            for (var i = 0; i < 4; i++) b.Box(-length * 0.18 + i * length * 0.12, he / 2, w / 2 + 0.6, 0.7, he, 0.7, 0xe6e0d4);
            b.Box(0, he + 0.4, w / 2 + 0.6, length * 0.5, 0.8, 1.2, 0xe6e0d4);
        }
        if (type == "station" && p.Str("stype") != "streekstation") b.Box(0, he - 0.5, w / 2 + 2, length * 0.9, 0.3, 4, 0x4a5258);
        if (!b.Full) return;
        var bays = (int)Math.Max(3, Math.Floor(length / 3.4));
        for (var f = 0; f < floors; f++)
            for (var i = 0; i < bays; i++)
            {
                var x = -length / 2 + length * (i + 0.5) / bays;
                foreach (var s in (ReadOnlySpan<double>)[-1, 1]) b.Box(x, f * 3.6 + 2.2, s * (w / 2 + 0.05), 1.3, 1.9, 0.08, 0x1c2228, Glass);
            }
        b.Box(0, 1.3, w / 2 + 0.08, 2.2, 2.6, 0.12, 0x3a2a22);
    }
}
