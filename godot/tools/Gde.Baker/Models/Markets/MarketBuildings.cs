namespace Gde.Baker.Models;

/// <summary>The market buildings of their own: Van Gend &amp; Loos, Mutua Fides, Merckt, the trade house and the kiosk.</summary>
internal sealed partial class MarketModels
{
    private const int Plain = MarketKit.Plain, Brick = MarketKit.Brick, Glass = MarketKit.Glass, Metal = MarketKit.Metal;
    private const int PaneColour = MarketKit.GlassColour;

    private static void VanGendLoos(GeoBuilder b, Building building)
    {
        const int brick = 0x8a3f2e, stone = 0xddd2b6, tile = 0x2e3034, frame = 0xece6d8;
        const double eave = 9.4;
        var ring = building.Ring;
        // sort() of the JavaScript is stable
        var front = MarketKit.Edges(ring).Where(e => e.Len >= 2 && SquareDistance(e) < 8).OrderByDescending(e => e.Len).ToList();
        if (front.Count == 0) throw new InvalidDataException("no street front");
        var main = front[0];
        var f = new MapFrame(-main.Nx, -main.Ny, ring);
        var rise = MarketKit.GableRoof(b, ring, f, eave, 4.6, 48, tile, brick) - eave;
        foreach (var e in front)
        {
            var bay = e != main;
            var bays = bay ? 1 : (int)Math.Max(1, Jm.Round(e.Len / 2.1));
            var bw = e.Len / bays;
            MarketKit.Ebox(b, e, e.Len / 2, 0, e.Len, 0.5, 0.08, stone, Plain);
            MarketKit.Ebox(b, e, e.Len / 2, 4.0, e.Len, 0.3, 0.1, stone, Plain);
            MarketKit.Ebox(b, e, e.Len / 2, 6.75, e.Len, 0.2, 0.08, stone, Plain);
            if (bay)
            {
                MarketKit.Ebox(b, e, e.Len / 2, 0.1, 1.5, 2.9, 0.08, stone, Plain, 0.02);
                MarketKit.Ebox(b, e, e.Len / 2, 0.2, 1.1, 2.6, 0.05, 0x5a3b26, Plain, 0.08);
                MarketKit.Ebox(b, e, e.Len / 2, 4.6, 1.1, 1.0, 0.05, PaneColour, Glass, 0.03);
            }
            else
            {
                MarketKit.Ebox(b, e, e.Len / 2, 0.5, e.Len - 0.6, 3.0, 0.05, 0x3a2c22, Plain, 0.02);
                MarketKit.Ebox(b, e, e.Len / 2, 0.6, e.Len - 0.9, 2.8, 0.05, PaneColour, Glass, 0.05);
                MarketKit.Ebox(b, e, e.Len / 2, 3.45, e.Len - 0.9, 0.4, 0.05, 0xb35a3a, Glass, 0.06);
                MarketKit.Ebox(b, e, e.Len / 2, 3.55, e.Len - 0.2, 0.18, 1.1, 0x4a3324, Plain, 0.05);
                foreach (var t in (ReadOnlySpan<double>)[0.4, e.Len - 0.4]) MarketKit.Ebox(b, e, t, 3.0, 0.25, 0.55, 0.9, stone, Plain, 0.05);
            }
            for (var i = 0; i < bays; i++)
            {
                var t = (i + 0.5) * bw;
                if (!bay)
                {
                    MarketKit.Ebox(b, e, t, 4.45, 1.3, 2.0, 0.05, frame, Plain, 0.02);
                    MarketKit.Ebox(b, e, t, 4.55, 1.1, 1.8, 0.05, PaneColour, Glass, 0.05);
                    MarketKit.Ebox(b, e, t, 4.55, 0.08, 1.8, 0.04, frame, Plain, 0.09);
                    MarketKit.Ebox(b, e, t, 5.75, 1.1, 0.08, 0.04, frame, Plain, 0.09);
                }
                MarketKit.ArchWindow(b, e, t, 7.05, bay ? 0.9 : 1.15, 1.45, stone);
            }
            double half = e.Len / 2, top = bay ? eave + rise * 0.55 : eave + rise + 1.4;
            var corbels = Math.Max(2, Jm.Round(e.Len / 0.8));
            for (var i = 0; i < corbels; i++) MarketKit.Ebox(b, e, (i + 0.5) * e.Len / corbels, eave - 0.45, 0.16, 0.35, 0.18, stone, Plain);
            MarketKit.Ebox(b, e, e.Len / 2, eave - 0.1, e.Len + 0.1, 0.22, 0.24, stone, Plain);
            var steps = bay ? 3 : 5;
            var sh = (top - eave) / steps;
            for (var k = 0; k < steps; k++)
            {
                var y0 = eave + k * sh;
                var hw = Math.Max(0.45, half * (1 - 0.8 * k / steps) + 0.15);
                MarketKit.Ebox(b, e, e.Len / 2, y0, hw * 2, sh, 0.4, brick, Brick, bay ? 0 : -0.05);
                MarketKit.Ebox(b, e, e.Len / 2, y0 + sh, hw * 2 + 0.1, 0.14, 0.5, stone, Plain, bay ? -0.05 : -0.1);
            }
            if (!bay) MarketKit.ArchWindow(b, e, e.Len / 2, eave + 0.6, 0.8, 1.2, stone, 0.35);
            else
            {
                double x = e.A.X + e.Tx * half + e.Nx * 0.2, z = e.A.Y + e.Ty * half + e.Ny * 0.2, rot = Jm.Atan2(e.Ty, e.Tx);
                MarketKit.Obox(b, x, z, top + 0.14, 0.45, 0.7, 0.55, rot, stone, Plain);
                MarketKit.Obox(b, x + e.Tx * 0.1, z + e.Ty * 0.1, top + 0.65, 0.3, 0.3, 0.35, rot, stone, Plain);
                MarketKit.Obox(b, x + e.Nx * 0.3, z + e.Ny * 0.3, top + 0.3, 0.4, 0.08, 0.5, rot, 0xc8a24a, Metal);
            }
        }
    }

    private static void MutuaFides(GeoBuilder b, Building building)
    {
        const int brick = 0xc79a55, frame = 0x4a3e30, stone = 0xe3d6b8;
        var ring = building.Ring;
        var h = Math.Max(12, building.H * Level);
        var edges = MarketKit.Edges(ring);
        MarketKit.Walls(b, ring, 0, _ => h, brick, Brick);
        MarketKit.Cap(b, ring, _ => h, 0x6a6660, Plain);
        MapEdge? main = null;
        double nearest = 0;
        foreach (var e in edges)
        {
            if (e.Len < 3) continue;
            var d = SquareDistance(e);
            if (main is null || d < nearest) (main, nearest) = (e, d);
        }
        var floors = (int)Math.Max(3, Jm.Round((h - 4.2) / 3.4));
        var fh = (h - 4.2 - 0.8) / floors;
        for (var ei = 0; ei < edges.Count; ei++)
        {
            var e = edges[ei];
            if (e.Len < 3) continue;
            MarketKit.Ebox(b, e, e.Len / 2, 0, e.Len, 0.45, 0.06, stone, Plain);
            if (e.Len > 9)
            {
                MarketKit.Ebox(b, e, e.Len * 0.5, 0, 1.6, 2.8, 0.08, frame, Metal, 0.02);
                MarketKit.Ebox(b, e, e.Len * 0.5, 0.1, 1.3, 2.6, 0.05, 0x2c2a28, Plain, 0.09);
                MarketKit.Ebox(b, e, e.Len * 0.5 + 1.5, 2.2, 0.6, 0.6, 0.05, stone, Plain, 0.02);
            }
            var n = (int)Math.Max(1, Math.Floor(e.Len / 3.6));
            var bw = e.Len / n;
            for (var f = 0; f < floors; f++)
            {
                var y = 4.2 + f * fh;
                for (var i = 0; i < n; i++)
                {
                    var hash = Jm.Hash2(ei * 13.1 + i * 3.7, f * 5.3);
                    if (hash < 0.28) continue;
                    var wide = hash > 0.78 ? 2.6 : 1.5;
                    var t = (i + 0.5) * bw + (Jm.Hash2(i, ei + f) - 0.5) * 0.6;
                    MarketKit.Ebox(b, e, t, y + 0.3, wide + 0.3, fh - 0.5, 0.06, frame, Metal, 0.01);
                    MarketKit.Ebox(b, e, t, y + 0.42, wide, fh - 0.74, 0.04, PaneColour, Glass, 0.06);
                    MarketKit.Ebox(b, e, t, y + 0.2, wide + 0.5, 0.14, 0.2, stone, Plain);
                }
            }
            if (e == main && e.Len > 8)
            {
                double t = e.Len / 2, y = 4.2;
                MarketKit.Ebox(b, e, t, y - 0.25, 7.2, 0.25, 1.5, 0x3b3833, Metal);
                MarketKit.Ebox(b, e, t, y, 7.2, 1.05, 0.05, 0x2f2c29, Metal, 1.45);
                MarketKit.Ebox(b, e, t, y + 0.12, 6.4, fh - 0.4, 0.05, frame, Metal, 0.01);
                MarketKit.Ebox(b, e, t, y + 0.22, 6.0, fh - 0.6, 0.04, PaneColour, Glass, 0.05);
            }
            MarketKit.Ebox(b, e, e.Len / 2, h - 0.35, e.Len + 0.04, 0.35, 0.05, Shade(brick, 0.88), Brick);
        }
        // the penthouse, set back from the square
        var frameOf = MapFrame.MinArea(ring);
        double su = (frameOf.U1 - frameOf.U0) * 0.45, sv = (frameOf.V1 - frameOf.V0) * 0.45;
        double cu = (frameOf.U0 + frameOf.U1) / 2, cv = (frameOf.V0 + frameOf.V1) / 2;
        if (main is not null)
        {
            double mu = frameOf.U(main.Nx, main.Ny), mv = frameOf.V(main.Nx, main.Ny);
            cu -= mu * (frameOf.U1 - frameOf.U0) * 0.15;
            cv -= mv * (frameOf.V1 - frameOf.V0) * 0.15;
        }
        var p = frameOf.P(cu, cv);
        if (Inside(p.X, p.Y, ring))
        {
            MarketKit.Obox(b, p.X, p.Y, h, su, sv, 3.0, frameOf.Rot, brick, Brick);
            MarketKit.Obox(b, p.X, p.Y, h + 0.4, su + 0.06, sv + 0.06, 2.1, frameOf.Rot, PaneColour, Glass);
            MarketKit.Obox(b, p.X, p.Y, h + 3.0, su + 0.4, sv + 0.4, 0.25, frameOf.Rot, 0x5d5f62, Plain);
        }
        foreach (var e in edges)
            if (e.Len > 1) MarketKit.Ebox(b, e, e.Len / 2, h, e.Len, 1.1, 0.05, 0x2f2c29, Metal, -0.3);
    }

    private static void Merckt(GeoBuilder b, Building building)
    {
        const int brick = 0xdccbaa, concrete = 0xe9e3d4, gold = 0xc9a24a;
        var ring = building.Ring;
        double h = Math.Max(14, building.H * Level), p = 8.0, crown = h - 2.9;
        var edges = MarketKit.Edges(ring);
        MarketKit.Walls(b, ring, 0, _ => p, concrete, Plain);
        MarketKit.Walls(b, ring, p, _ => crown, brick, Brick);
        MarketKit.Walls(b, ring, crown, _ => h, concrete, Plain);
        MarketKit.Cap(b, ring, _ => h, 0x6a6660, Plain);
        foreach (var e in edges)
        {
            if (e.Len < 2.6) continue;
            foreach (var t in MarketKit.Slots(e.Len, 2.7, 0.35)) MarketKit.ArchWindow(b, e, t, 0.05, 1.9, 6.4, concrete);
            MarketKit.Ebox(b, e, e.Len / 2, p - 0.4, e.Len + 0.06, 0.4, 0.22, concrete, Plain);
            var pos = MarketKit.Slots(e.Len, 2.7, 0.35);
            var floors = (int)Math.Max(1, Jm.Round((crown - p) / 3.0));
            var fh = (crown - p) / floors;
            for (var f = 0; f < floors; f++)
                foreach (var t in pos)
                {
                    MarketKit.Ebox(b, e, t, p + f * fh + 0.5, 1.6, fh - 0.8, 0.04, PaneColour, Glass, 0.02);
                    MarketKit.Ebox(b, e, t, p + f * fh + 0.38, 1.8, 0.12, 0.16, concrete, Plain);
                }
            for (var i = 0; i <= pos.Count; i++)
            {
                var t = i == 0 ? 0.35 : i == pos.Count ? e.Len - 0.35 : (pos[i - 1] + pos[i]) / 2;
                MarketKit.Ebox(b, e, t, p, 0.12, crown - p, 0.14, gold, Metal, 0.01);
            }
            foreach (var t in pos) MarketKit.ArchWindow(b, e, t, crown + 0.25, 1.2, 1.7, concrete);
            MarketKit.Ebox(b, e, e.Len / 2, h - 0.3, e.Len + 0.2, 0.3, 0.3, concrete, Plain);
        }
    }

    // the former V&D: light brick with big windows, a glazed ground floor, a flat roof and an atrium (#1504: it was one grey block)
    private static void TradeHouse(GeoBuilder b, Building building)
    {
        var ring = building.Ring;
        double eave = Math.Max(15, building.H * Level);
        const double gf = 5;
        var edges = MarketKit.Edges(ring);
        MarketKit.Walls(b, ring, 0, _ => eave, 0xc9a577, Brick);
        MarketKit.Cap(b, ring, _ => eave, 0x5d5f62, Plain);
        MarketKit.Band(b, edges, eave - 0.6, 0.62, 0.25, 0xc4c2bb);
        MarketKit.Band(b, edges, gf, 0.5, 0.3, 0xc4c2bb);
        foreach (var e in edges)
        {
            if (e.Len < 1.4) continue;
            // the curved front is a row of short edges: one pane per edge and floor, or it stays a blank wall
            if (e.Len < 4)
            {
                var storeys = (int)Math.Max(2, Jm.Round((eave - gf - 1) / 3.6));
                var high = (eave - gf - 1) / storeys;
                MarketKit.Ebox(b, e, e.Len / 2, 0, e.Len - 0.25, gf - 0.2, 0.06, PaneColour, Glass, 0.03);
                for (var f = 0; f < storeys; f++)
                {
                    MarketKit.Ebox(b, e, e.Len / 2, gf + 1.15 + f * high, e.Len - 0.3, high - 0.8, 0.04, 0xeae6dc, Plain, 0.02);
                    MarketKit.Ebox(b, e, e.Len / 2, gf + 1.25 + f * high, e.Len - 0.5, high - 1.0, 0.06, PaneColour, Glass, 0.04);
                }
                continue;
            }
            MarketKit.Ebox(b, e, e.Len / 2, 0, e.Len - 0.6, gf - 0.2, 0.06, PaneColour, Glass, 0.03);
            foreach (var t in MarketKit.Slots(e.Len, 6, 0.3)) MarketKit.Ebox(b, e, t - 3, 0, 0.35, gf, 0.12, 0x3a3d40, Metal, 0.02);
            var pos = MarketKit.Slots(e.Len, 3.0, 1.0);
            var floors = (int)Math.Max(2, Jm.Round((eave - gf - 1) / 3.6));
            var fh = (eave - gf - 1) / floors;
            for (var i = 0; i < pos.Count; i++)
                for (var f = 0; f < floors; f++)
                {
                    var t = pos[i];
                    var y = gf + 0.8 + f * fh;
                    var h = Jm.Hash2(t * 3.1 + e.A.X, f * 7.7 + e.A.Y);
                    // every fourth bay is a red brick panel with a narrow window, the rest is glass in a pale frame
                    if ((i + f / 2) % 4 == 0)
                    {
                        MarketKit.Ebox(b, e, t, y, 3.0, fh, 0.04, h < 0.5 ? 0xa5523c : 0x97492f, Brick, 0.02);
                        MarketKit.Ebox(b, e, t, y + 0.5, 1.0, fh - 1.1, 0.06, PaneColour, Glass, 0.04);
                    }
                    else
                    {
                        MarketKit.Ebox(b, e, t, y + 0.35, 2.5, fh - 0.8, 0.04, 0xeae6dc, Plain, 0.02);
                        MarketKit.Ebox(b, e, t, y + 0.45, 2.3, fh - 1.0, 0.06, PaneColour, Glass, 0.04);
                    }
                }
        }
        MapEdge? main = null;
        foreach (var e in edges)
            if (main is null || e.Len > main.Len) main = e;
        if (main is not null && main.Len > 14)
        {
            MarketKit.Ebox(b, main, main.Len * 0.3, gf + 2.2, 3.2, 5, 0.05, 0xc0392b, Plain, 0.07);
            MarketKit.Ebox(b, main, main.Len * 0.7, gf + 3.0, 2.6, 4.2, 0.05, 0xd8a32a, Plain, 0.07);
        }
        // the atrium roof over the middle of the block
        var frame = MapFrame.MinArea(ring);
        double cu = (frame.U0 + frame.U1) / 2, cv = (frame.V0 + frame.V1) / 2;
        var p = frame.P(cu, cv);
        if (!Inside(p.X, p.Y, ring)) return;
        double su = Math.Min(14, (frame.U1 - frame.U0) * 0.3), sv = Math.Min(8, (frame.V1 - frame.V0) * 0.3);
        // roofRect along u, without overhang, hips or gables
        double a0 = cu - su / 2, a1 = cu + su / 2, c0 = cv - sv / 2, c1 = cv + sv / 2, y0 = eave + 0.6;
        const double rise = 1.8;
        V3 M(double a, double c, double height)
        {
            var q = frame.P(a, c);
            return new(q.X, height, q.Y);
        }
        var cm = (c0 + c1) / 2;
        V3 r0 = M(a0, cm, y0 + rise), r1 = M(a1, cm, y0 + rise);
        b.Quad(M(a0, c0, y0), M(a1, c0, y0), r1, r0, MarketKit.GlassLight, Glass);
        b.Quad(M(a1, c1, y0), M(a0, c1, y0), r0, r1, MarketKit.GlassLight, Glass);
        MarketKit.Obox(b, p.X, p.Y, eave, su, sv, 0.6, frame.Rot, 0x3a3d40, Metal);
    }

    // one storey of glass with a flat overhanging roof
    private static void Kiosk(GeoBuilder b, Building building)
    {
        var f = MapFrame.MinArea(building.Ring);
        List<V2> rect = [f.P(f.U0, f.V0), f.P(f.U1, f.V0), f.P(f.U1, f.V1), f.P(f.U0, f.V1)];
        MarketKit.Walls(b, rect, 0, _ => 0.5, 0x6a6e72, Metal);
        MarketKit.Cap(b, rect, _ => 0.5, 0x6a6e72, Metal);
        MarketKit.Walls(b, rect, 0.5, _ => 3.0, MarketKit.GlassLight, Glass);
        foreach (var e in MarketKit.Edges(rect))
            foreach (var t in MarketKit.Slots(e.Len, 1.4, 0)) MarketKit.Ebox(b, e, t, 0.5, 0.1, 2.5, 0.08, 0x3a3d40, Metal);
        var p = f.P((f.U0 + f.U1) / 2, (f.V0 + f.V1) / 2);
        MarketKit.Obox(b, p.X, p.Y, 3.0, f.U1 - f.U0 + 0.8, f.V1 - f.V0 + 0.8, 0.35, f.Rot, 0x3a3d40, Metal);
    }
}
