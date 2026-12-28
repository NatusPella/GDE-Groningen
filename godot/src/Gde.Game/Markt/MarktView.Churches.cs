using Gde.Markt;
using Godot;

namespace Gde.Game.Markt;

// the Martinitoren, the Martinikerk and the Der Aa-kerk with its tower
public sealed partial class MarktView
{
    private const double TowerClockHeight = 60.6, TowerClockOut = 6.2, TowerClockRadius = 2.3;
    private const double AaU = -27, AaV = -0.8, AaClockHeight = 26.6, AaClockOut = 5.75, AaClockRadius = 1.8;

    private static readonly Color TowerBrick = C(0x93604a), Bentheim = C(0xb3a58a), BentheimDark = C(0x978b76),
        ChurchBrick = C(0x9a644f), AaBrick = C(0xa06a50), Plaster = C(0xe4ddcd), AaYellow = C(0xd6c386);

    private static Vector3 P(double u, double h, double v) => Kit.P(u, h, v);

    private static Vector3 P(At a, double h) => Kit.P(a, h);

    /// <summary>Evenly spread openings along a wall.</summary>
    private static List<Hole> Row(double len, double spacing, double width, double sill, double spring, Arch arch = Arch.Pointed, Fill fill = Fill.Window, int mullions = 1)
    {
        var list = new List<Hole>();
        var n = Math.Max(1, (int)Math.Round(len / spacing));
        var w = Math.Min(width, len / n - 0.7);
        if (w < 0.6) return list;
        for (var k = 0; k < n; k++) list.Add(new((k + 0.5) * len / n, w, sill, spring, arch, fill, mullions));
        return list;
    }

    // a door of a hall in the wall nearest to it, in place of whatever opening stood there
    private static void Doors(Site site, At[] poly, List<Hole>?[] holes, double width, double spring, Arch arch)
    {
        foreach (var door in site.Doors)
        {
            var (best, edge, s) = (double.MaxValue, -1, 0.0);
            for (var i = 0; i < poly.Length; i++)
            {
                At a = poly[i], b = poly[(i + 1) % poly.Length];
                var len = Kit.Length(a, b);
                if (len < width + 0.3) continue;
                var t = Math.Clamp(((door.U - a.U) * (b.U - a.U) + (door.V - a.V) * (b.V - a.V)) / (len * len), (width / 2 + 0.15) / len, 1 - (width / 2 + 0.15) / len);
                var d = Kit.Length(door, Kit.Lerp(a, b, t));
                if (d < best) (best, edge, s) = (d, i, t * len);
            }
            if (edge < 0) continue;
            var list = holes[edge] ??= [];
            list.RemoveAll(h => Math.Abs(h.S - s) < (h.W + width) / 2 + 0.2);
            list.Add(new(s, width, 0, spring, arch, Fill.Open));
        }
    }

    // where the footprint ends at a given u, on the north (-1) or south (+1) side
    private static double SideAt(At[] poly, double u, int side)
    {
        var best = 0.0;
        for (var i = 0; i < poly.Length; i++)
        {
            At a = poly[i], b = poly[(i + 1) % poly.Length];
            if ((a.U - u) * (b.U - u) > 0 || Math.Abs(b.U - a.U) < 1e-6) continue;
            var v = a.V + (b.V - a.V) * (u - a.U) / (b.U - a.U);
            if (v * side > best * side) best = v;
        }
        return best;
    }

    // the small caps and pinnacles on the buttresses the footprint has
    private static void ButtressCaps(Kit k, At[] poly, double h, Color colour)
    {
        for (var i = 0; i < poly.Length; i++)
        {
            At a = poly[i], b = poly[(i + 1) % poly.Length], before = poly[(i + poly.Length - 1) % poly.Length], after = poly[(i + 2) % poly.Length];
            var len = Kit.Length(a, b);
            if (len is < 0.7 or > 1.6 || Kit.Length(before, a) is < 1.1 or > 2.4 || Kit.Length(b, after) is < 1.1 or > 2.4) continue;
            var out3 = Kit.Outward(poly, a, b);
            var mid = Kit.Lerp(a, b, 0.5);
            var at = new At(mid.U - out3.X * 0.5, mid.V - out3.Z * 0.5);
            k.Pinnacle(at.U, h, at.V, 3.2, 0.7, colour);
            if (!k.Detail) continue;
            // the stepped face of the buttress
            foreach (var (from, proud) in new[] { (0.0, 0.3), (4.5, 0.18) })
            {
                var c = P(at.U, from, at.V) + out3 * (float)(0.5 + proud / 2);
                k.Box(c.X, from, c.Z, len * 0.85, proud > 0.2 ? 4.5 : 3.5, len * 0.85, colour.Lightened(0.1f), Mat.Stone, Math.Atan2(out3.Z, out3.X));
            }
        }
    }

    // ----- Martinitoren -----

    private static void MartiniTower(Kit k)
    {
        // a shaft stage: four walls with the openings of one face, and the cornice over it
        void Stage(double half, double low, double high, Color colour, Mat mat, Func<int, double, List<Hole>?> holes)
        {
            var ring = Kit.Rect(-half, half, -half, half);
            k.Walls(ring, low, high, colour, mat, holes);
            k.Band(ring, high - 0.7, 0.7, 0.45, Bentheim.Lightened(0.08f), Mat.Stone);
        }

        // the walk round a stage: a floor, its parapet and pinnacles on the corners
        void Gallery(double half, double h, double pinnacle)
        {
            var ring = Kit.Rect(-half, half, -half, half);
            k.Cap(ring, h + 0.01, Kit.Lead);
            k.Balustrade(ring, h, 1.3, Bentheim);
            foreach (var p in ring) k.Pinnacle(p.U, h, p.V, pinnacle, 0.75, BentheimDark);
        }

        k.Band(Kit.Rect(-8.5, 8.5, -8.5, 8.5), 0, 1.3, 0.22, BentheimDark, Mat.Stone);
        // the brick foot: the great west door under a tall window, blind niches on the other sides
        Stage(8.4, 0, 24, TowerBrick, Mat.Brick, (face, len) => face switch
        {
            3 => [new(len / 2, 3.4, 0, 3.8, Arch.Pointed, Fill.Door), new(len / 2, 4.2, 9.5, 17.5, Arch.Pointed, Fill.Window, 3)],
            1 => null,
            2 => [new(len * 0.27, 2.4, 5, 17.5, Arch.Pointed, Fill.Blind), new(len * 0.73, 2.4, 5, 17.5, Arch.Pointed, Fill.Blind),
                new(len / 2, 1.2, 0, 2.1, Arch.Round, Fill.Door)],
            _ => [new(len * 0.27, 2.4, 5, 17.5, Arch.Pointed, Fill.Blind), new(len * 0.73, 2.4, 5, 17.5, Arch.Pointed, Fill.Blind)],
        });
        // three stages of sandstone, each a little narrower, with arcades and louvred sound holes
        Stage(8.1, 24, 40, Bentheim, Mat.Stone, (_, len) =>
            [new(len * 0.2, 2.6, 26.5, 34.5, Arch.Pointed, Fill.Blind), new(len * 0.5, 3.0, 26.5, 35, Arch.Pointed, Fill.Louvre),
                new(len * 0.8, 2.6, 26.5, 34.5, Arch.Pointed, Fill.Blind)]);
        Gallery(8.7, 40, 4.5);
        Stage(7.2, 40, 55, Bentheim, Mat.Stone, (_, len) =>
            [new(len * 0.31, 2.8, 43, 49.5, Arch.Pointed, Fill.Louvre), new(len * 0.69, 2.8, 43, 49.5, Arch.Pointed, Fill.Louvre)]);
        Gallery(7.8, 55, 4);
        Stage(TowerClockOut, 55, 66.5, Bentheim, Mat.Stone, (_, len) =>
            [new(len * 0.14, 1.1, 56.5, 60, Arch.Pointed, Fill.Louvre), new(len * 0.86, 1.1, 56.5, 60, Arch.Pointed, Fill.Louvre)]);
        for (var face = 0; face < 4; face++)
        {
            var out3 = new Vector3((float)Math.Sin(face * Math.PI / 2), 0, (float)Math.Cos(face * Math.PI / 2));
            k.Dial(out3 * (float)TowerClockOut + Vector3.Up * (float)TowerClockHeight, out3, TowerClockRadius);
        }
        foreach (var sx in new[] { -1, 1 })
        foreach (var sz in new[] { -1, 1 })
        {
            // the corner buttresses step back with every stage
            foreach (var (half, low, high, size) in new[] { (8.4, 0.0, 24.0, 2.0), (8.1, 24.0, 40.0, 1.6), (7.2, 41.0, 55.0, 1.2), (6.2, 56.0, 66.0, 0.9) })
                k.Box(sx * half, low, sz * half, size, high - low - 1, size, low == 0 ? TowerBrick : BentheimDark, low == 0 ? Mat.Brick : Mat.Stone);
        }
        Gallery(6.8, 66.5, 6);

        // the eight-sided crown: two open stages, the copper cap, a little lantern, the spire and the horse on the vane
        void Octagon(double apothem, double low, double high, double wide, Fill fill, Color colour, Mat mat)
        {
            var ring = Kit.Ngon(0, 0, apothem, 8);
            k.Walls(ring, low, high, colour, mat, (_, len) => [new(len / 2, Math.Min(wide, len - 0.8), low + 1.1, high - 2.2, Arch.Round, fill)]);
            k.Band(ring, high - 0.6, 0.6, 0.4, Bentheim.Lightened(0.08f), Mat.Stone);
            foreach (var p in ring) k.Column(p.U, p.V, low, high - 0.6, 0.28, BentheimDark);
        }
        Octagon(5.0, 66.5, 76, 2.3, Fill.Louvre, Bentheim, Mat.Stone);
        k.Cap(Kit.Ngon(0, 0, 5.4, 8), 76.01, Kit.Lead);
        k.Balustrade(Kit.Ngon(0, 0, 5.3, 8), 76, 1.0, Bentheim);
        Octagon(3.4, 76, 83.5, 1.7, Fill.Louvre, Plaster, Mat.Plain);
        k.Cap(Kit.Ngon(0, 0, 3.9, 8), 83.51, Kit.Lead);
        k.Balustrade(Kit.Ngon(0, 0, 3.8, 8), 83.5, 0.9, Plaster);
        k.Drum(0, 83.5, 0, 3.1, 3.5, 1.6, 8, Kit.Copper, Mat.Copper);
        k.Drum(0, 85.1, 0, 3.5, 2.4, 2.0, 8, Kit.Copper, Mat.Copper);
        k.Drum(0, 87.1, 0, 2.4, 1.2, 1.4, 8, Kit.Copper, Mat.Copper);
        foreach (var p in Kit.Ngon(0, 0, 1.15, 8)) k.Beam(P(p.U, 88.5, p.V), P(p.U, 91, p.V), 0.24f, Plaster);
        k.Drum(0, 88.5, 0, 0.5, 0.5, 2.5, 8, Kit.Dark);
        k.Drum(0, 91, 0, 1.6, 0.9, 0.9, 8, Kit.Copper, Mat.Copper);
        k.Drum(0, 91.9, 0, 0.9, 0.25, 2.4, 8, Kit.Copper, Mat.Copper);
        k.Drum(0, 94.3, 0, 0.45, 0.45, 0.7, 10, Kit.Gold, Mat.Gilt);
        k.Beam(P(0, 95, 0), P(0, 96.1, 0), 0.14f, Kit.Gold, Mat.Gilt);
        // d'Olle Grieze carries a horse
        k.Box(0, 96.1, 0, 1.3, 0.45, 0.16, Kit.Gold, Mat.Gilt);
        k.Beam(P(0.5, 96.4, 0), P(0.95, 97.0, 0), 0.2f, Kit.Gold, Mat.Gilt);
        k.Box(1.02, 96.85, 0, 0.4, 0.2, 0.14, Kit.Gold, Mat.Gilt);
        k.Beam(P(-0.6, 96.4, 0), P(-1.05, 96.1, 0), 0.14f, Kit.Gold, Mat.Gilt);
        foreach (var x in new[] { -0.5, -0.3, 0.3, 0.5 }) k.Beam(P(x, 96.15, 0), P(x, 95.75, 0), 0.09f, Kit.Gold, Mat.Gilt);
    }

    // ----- Martinikerk -----

    private static void MartiniChurch(Kit k, Site site)
    {
        var poly = site.Outline;
        // the choir and its ambulatory stand lower than the nave's outer walls
        double Eave(At a, At b) => (a.U + b.U) / 2 > 17 ? 10.5 : 13;
        var holes = new List<Hole>?[poly.Length];
        for (var i = 0; i < poly.Length; i++)
        {
            At a = poly[i], b = poly[(i + 1) % poly.Length];
            var len = Kit.Length(a, b);
            if (len >= 3.2) holes[i] = Row(len, 8, 3.1, 3.2, Eave(a, b) - 3.6, Arch.Pointed, Fill.Window, 2);
        }
        Doors(site, poly, holes, 3.0, 3.1, Arch.Pointed);
        for (var i = 0; i < poly.Length; i++)
        {
            At a = poly[i], b = poly[(i + 1) % poly.Length];
            if (Kit.Length(a, b) < 0.05) continue;
            var out3 = Kit.Outward(poly, a, b);
            k.Wall(a, b, out3, 0, Eave(a, b), ChurchBrick, Mat.Brick, holes[i], Kit.Sand);
            if (!k.Detail || Kit.Length(a, b) < 0.4) continue;
            var up = out3 * 0.12f;
            // cornice under the roof, a plinth at the foot (not across a door)
            k.Beam(P(a, Eave(a, b) - 0.15) + up, P(b, Eave(a, b) - 0.15) + up, 0.4f, Kit.Sand, Mat.Stone);
            if (holes[i]?.Any(h => h.Fill == Fill.Open) != true) k.Beam(P(a, 0.45) + up * 0.6f, P(b, 0.45) + up * 0.6f, 0.34f, Kit.Sand, Mat.Stone);
        }
        ButtressCaps(k, poly, 11.2, Kit.Sand);
        k.Cap(poly.Where(p => p.U <= 17.5).Concat([new At(17.5, 15), new At(17.5, -15)]).OrderBy(p => Math.Atan2(p.V, p.U + 12)).ToArray(), 10.4, Kit.Lead);

        // the hall roof: one ridge along the church and a cross gable over every bay of both aisles, white with a round window
        k.Gable(-15.5, 0, 0, 49, 14, 13, 9, Kit.Slate, ChurchBrick, Mat.Brick);
        double[] bays = [-39.3, -31, -21.6, -12.2, -3, 8.6];
        for (var bay = 0; bay + 1 < bays.Length; bay++)
            foreach (var side in new[] { -1, 1 })
            {
                double u = (bays[bay] + bays[bay + 1]) / 2, wide = bays[bay + 1] - bays[bay];
                var edge = SideAt(poly, u, side) - side * 0.12;
                k.Gable(u, edge / 2, side * Math.PI / 2, Math.Abs(edge), wide, 13, 6.8, Kit.Slate, ChurchBrick, Mat.Brick, double.NaN, false);
                // the gable end, plastered, with its round window
                var z = P(0, 0, side);
                Vector3 l = P(u - wide / 2, 13, edge), r = P(u + wide / 2, 13, edge), top = P(u, 19.8, edge);
                Vector3 pl = l.Lerp(top, 0.3f), pr = r.Lerp(top, 0.3f);
                k.Quad(l, r, pr, pl, z, ChurchBrick, Mat.Brick);
                k.Tri(pl, pr, top, z, Plaster);
                k.Rosette((pl + pr + top) / 3, z, 0.75);
                k.Beam(l + z * 0.08f, top + z * 0.08f, 0.3f, Kit.Sand, Mat.Stone);
                k.Beam(r + z * 0.08f, top + z * 0.08f, 0.3f, Kit.Sand, Mat.Stone);
                k.Dormer(u - wide / 4, 15.6, edge - side * 3.2, Math.PI, 0.9);
            }

        // the transept, the choir with its clerestory and rounded end, the ambulatory's roof round it
        k.Gable(14.5, -0.5, Math.PI / 2, 30.5, 11, 14.5, 8.5, Kit.Slate, ChurchBrick, Mat.Brick, 10.4);
        At[] choir = [new(17, -7), new(31, -7), new(34.6, -5), new(36, 0), new(34.6, 5), new(31, 7), new(17, 7)];
        for (var i = 0; i + 1 < choir.Length; i++)
        {
            At a = choir[i], b = choir[i + 1];
            var len = Kit.Length(a, b);
            k.Wall(a, b, Kit.Outward(choir, a, b), 10, 18.5, ChurchBrick, Mat.Brick, Row(len, 4.6, 1.9, 14.6, 16.4), Kit.Sand);
            k.Beam(P(a, 18.4), P(b, 18.4), 0.4f, Kit.Sand, Mat.Stone);
            k.Tri(P(a, 18.5), P(b, 18.5), P(Math.Min(31, (a.U + b.U) / 2), 24.5, 0), Kit.Outward(choir, a, b) + Vector3.Up, Kit.Slate, Mat.Slate);
            if (i is 0 or 5)
                k.Quad(P(a, 18.5), P(b, 18.5), P(Math.Min(31, b.U), 24.5, 0), P(Math.Min(31, a.U), 24.5, 0), Kit.Outward(choir, a, b) + Vector3.Up, Kit.Slate, Mat.Slate);
        }
        k.Beam(P(17, 24.5, 0), P(31, 24.5, 0), 0.3f, Kit.Lead);
        for (var i = 0; i < poly.Length; i++)
        {
            At a = poly[i], b = poly[(i + 1) % poly.Length];
            if ((a.U + b.U) / 2 <= 17 || Kit.Length(a, b) < 0.05) continue;
            At In(At p) => new(Math.Clamp(p.U, 17, 32), Math.Clamp(p.V, -6.8, 6.8));
            k.Quad(P(a, 10.5), P(b, 10.5), P(In(b), 14), P(In(a), 14), Kit.Outward(poly, a, b) + Vector3.Up * 2, C(0x6b727a), Mat.Slate);
        }
        // the lower chapel along the north side of the choir
        k.Gable(18, -16.6, 0, 17, 5.4, 10.5, 3.6, Kit.Slate, ChurchBrick, Mat.Brick);
        // the spirelet over the crossing
        k.Drum(14.5, 22, -0.5, 1.5, 1.5, 3.5, 8, Kit.Lead);
        k.Walls(Kit.Ngon(14.5, -0.5, 1.2, 8), 25.5, 28, Plaster, Mat.Plain, (_, len) => [new(len / 2, len - 0.35, 25.8, 27, Arch.Round, Fill.Louvre)]);
        k.Drum(14.5, 28, -0.5, 1.7, 0.6, 2.2, 8, Kit.Copper, Mat.Copper);
        k.Drum(14.5, 30.2, -0.5, 0.6, 0.05, 6, 8, Kit.Copper, Mat.Copper);
        k.Beam(P(14.5, 36, -0.5), P(14.5, 37.2, -0.5), 0.1f, Kit.Gold, Mat.Gilt);

        // the gabled porches round the two entrances
        foreach (var door in site.Doors)
        {
            var side = Math.Sign(door.V);
            var v = SideAt(poly, door.U, side);
            var z = P(0, 0, side);
            var at = P(door.U, 0, v);
            foreach (var s in new[] { -2.1, 2.1 })
            {
                k.Box(door.U + s, 0, v + side * 0.3, 0.7, 5.2, 0.7, Kit.Sand, Mat.Stone);
                k.Pinnacle(door.U + s, 5.2, v + side * 0.3, 2.4, 0.55, Kit.Sand);
                k.Beam(at + P(s, 4.7, 0) + z * 0.45f, at + P(0, 7.2, 0) + z * 0.45f, 0.4f, Kit.Sand, Mat.Stone);
            }
            k.Disc(at + P(0, 5.6, 0) + z * 0.3f, z, 0.45, Kit.Gold, Mat.Gilt);
        }
    }

    // ----- Der Aa-kerk -----

    private static void AaChurch(Kit k, Site site)
    {
        var poly = site.Outline;
        var holes = new List<Hole>?[poly.Length];
        for (var i = 0; i < poly.Length; i++)
        {
            At a = poly[i], b = poly[(i + 1) % poly.Length];
            var len = Kit.Length(a, b);
            var tower = (a.U + b.U) / 2 < -21 && Math.Abs((a.V + b.V) / 2 - AaV) < 6.5;
            if (!tower && len >= 3.2) holes[i] = Row(len, 8.2, 3.2, 2.8, 7.6, Arch.Pointed, Fill.Window, 2);
        }
        Doors(site, poly, holes, 3.0, 3.0, Arch.Pointed);
        k.Walls(poly, 0, 11.5, AaBrick, Mat.Brick, (i, _) => holes[i]);
        if (k.Detail)
            for (var i = 0; i < poly.Length; i++)
            {
                At a = poly[i], b = poly[(i + 1) % poly.Length];
                if (Kit.Length(a, b) < 0.4) continue;
                var up = Kit.Outward(poly, a, b) * 0.12f;
                k.Beam(P(a, 11.35) + up, P(b, 11.35) + up, 0.4f, Kit.Sand, Mat.Stone);
                if (holes[i]?.Any(h => h.Fill == Fill.Open) != true) k.Beam(P(a, 0.45) + up * 0.6f, P(b, 0.45) + up * 0.6f, 0.34f, Kit.Sand, Mat.Stone);
            }
        ButtressCaps(k, poly, 10, Kit.Sand);
        k.Cap(poly, 9.8, Kit.Lead);
        var slate = C(0x747c85);

        // the nave with its clerestory, the aisles leaning against it, the high transept and the choir with its apse
        At[] nave = [new(-21.5, -6.5), new(5, -6.5), new(5, 6.5), new(-21.5, 6.5)];
        k.Walls(nave, 10, 15, AaBrick, Mat.Brick, (i, len) => i is 0 or 2 ? Row(len, 5.4, 1.7, 12.2, 13.4) : null);
        k.Gable(-8.3, 0, 0, 26.6, 13.6, 15, 7, slate, AaBrick, Mat.Brick, double.NaN, false);
        k.Gable(9.3, 0, Math.PI / 2, SideAt(poly, 9.3, 1) - SideAt(poly, 9.3, -1) - 0.2, 10.4, 15, 7, slate, AaBrick, Mat.Brick, 11.5);
        foreach (var side in new[] { -1, 1 })
        {
            var v = SideAt(poly, 9.3, side);
            var at = P(9.3, 0, v - side * 0.1);
            var z = P(0, 0, side);
            k.Rosette(at + P(0, 17.6, 0), z, 1.1);
        }
        At[] choir = [new(14.4, -6.5), new(25, -6.5), new(28.6, -4.4), new(30, 0), new(28.6, 4.4), new(25, 6.5), new(14.4, 6.5)];
        for (var i = 0; i + 1 < choir.Length; i++)
        {
            At a = choir[i], b = choir[i + 1];
            k.Wall(a, b, Kit.Outward(choir, a, b), 10, 16, AaBrick, Mat.Brick, Row(Kit.Length(a, b), 4.4, 1.7, 12.6, 14.2), Kit.Sand);
            k.Beam(P(a, 15.9), P(b, 15.9), 0.4f, Kit.Sand, Mat.Stone);
            k.Tri(P(a, 16), P(b, 16), P(Math.Min(25, (a.U + b.U) / 2), 21.5, 0), Kit.Outward(choir, a, b) + Vector3.Up, slate, Mat.Slate);
            if (i is 0 or 5) k.Quad(P(a, 16), P(b, 16), P(b.U, 21.5, 0), P(a.U, 21.5, 0), Kit.Outward(choir, a, b) + Vector3.Up, slate, Mat.Slate);
        }
        k.Beam(P(14.4, 21.5, 0), P(25, 21.5, 0), 0.3f, Kit.Lead);
        for (var i = 0; i < poly.Length; i++)
        {
            At a = poly[i], b = poly[(i + 1) % poly.Length];
            var u = (a.U + b.U) / 2;
            if (Kit.Length(a, b) < 0.05 || u < -21 && Math.Abs((a.V + b.V) / 2 - AaV) < 6.5) continue;
            // the aisle and ambulatory roofs climb from the outer wall to the clerestory
            At In(At p) => new(Math.Clamp(p.U, -21.5, 26.5), Math.Clamp(p.V, -6.4, 6.4));
            k.Quad(P(a, 11.5), P(b, 11.5), P(In(b), 14.2), P(In(a), 14.2), Kit.Outward(poly, a, b) + Vector3.Up * 2, C(0x838a92), Mat.Slate);
        }
        for (var u = -18.0; u < 2; u += 6.3)
            foreach (var side in new[] { -1, 1 })
            {
                k.Dormer(u, 17.2, side * 4.6, side * Math.PI / 2, 0.8);
                k.Dormer(u + 3, 12.1, side * 10.5, side * Math.PI / 2, 0.8);
            }
        AaTower(k);
    }

    private static void AaTower(Kit k)
    {
        At[] Square(double half) => Kit.Rect(AaU - half, AaU + half, AaV - half, AaV + half);
        var brick = Square(AaClockOut);
        k.Walls(brick, 0, 30, AaBrick, Mat.Brick, (face, len) =>
        {
            var list = new List<Hole>
            {
                new(len * 0.3, 1.9, 14, 19.5, Arch.Pointed, Fill.Louvre), new(len * 0.7, 1.9, 14, 19.5, Arch.Pointed, Fill.Louvre),
            };
            if (face == 3) list.AddRange([new(len / 2, 2.8, 0, 3.2, Arch.Pointed, Fill.Door), new(len / 2, 3, 6.4, 10.6, Arch.Pointed, Fill.Window, 2)]);
            else list.Add(new(len / 2, 2.2, 6, 11, Arch.Pointed, Fill.Blind));
            return list;
        });
        k.Band(brick, 0, 1.2, 0.2, Kit.Sand, Mat.Stone);
        k.Band(brick, 12.2, 0.5, 0.35, Kit.Sand, Mat.Stone);
        k.Band(brick, 22.6, 0.5, 0.35, Kit.Sand, Mat.Stone);
        k.Band(brick, 29.3, 0.7, 0.55, Kit.Sand, Mat.Stone);
        for (var face = 0; face < 4; face++)
        {
            var out3 = new Vector3((float)Math.Sin(face * Math.PI / 2), 0, (float)Math.Cos(face * Math.PI / 2));
            k.Dial(P(AaU, AaClockHeight, AaV) + out3 * (float)AaClockOut, out3, AaClockRadius);
        }
        k.Cap(brick, 30.01, Kit.Lead);
        k.Balustrade(Square(6.2), 30, 1.2, Kit.Sand);
        foreach (var p in Square(6.2)) k.Pinnacle(p.U, 30, p.V, 4, 0.7, AaYellow);

        // the yellow wooden crown: two open eight-sided stages, the onion, the lantern and the spire
        void Stage(double apothem, double low, double high, double wide)
        {
            var ring = Kit.Ngon(AaU, AaV, apothem, 8);
            k.Walls(ring, low, high, AaYellow, Mat.Plain, (_, len) => [new(len / 2, Math.Min(wide, len - 0.7), low + 1.2, high - 2.4, Arch.Round, Fill.Louvre)]);
            k.Band(ring, high - 0.55, 0.55, 0.45, Plaster);
            foreach (var p in ring) k.Column(p.U, p.V, low, high - 0.55, 0.26, Plaster);
        }
        Stage(4.8, 30, 42.5, 2.3);
        k.Cap(Kit.Ngon(AaU, AaV, 5.3, 8), 42.51, Kit.Lead);
        k.Balustrade(Kit.Ngon(AaU, AaV, 5.1, 8), 42.5, 0.9, Plaster);
        Stage(3.4, 42.5, 52, 1.7);
        k.Drum(AaU, 52, AaV, 3.8, 4.3, 1.8, 8, C(0x6d737b), Mat.Slate);
        k.Drum(AaU, 53.8, AaV, 4.3, 2.0, 3.6, 8, AaYellow);
        foreach (var p in Kit.Ngon(AaU, AaV, 1.7, 8)) k.Beam(P(p.U, 57.4, p.V), P(p.U, 62, p.V), 0.3f, Plaster);
        k.Drum(AaU, 57.4, AaV, 0.8, 0.8, 4.6, 8, Kit.Dark);
        k.Drum(AaU, 62, AaV, 2.2, 1.2, 1.2, 8, AaYellow);
        k.Drum(AaU, 63.2, AaV, 1.2, 0.2, 7, 8, AaYellow);
        k.Drum(AaU, 70.2, AaV, 0.6, 0.6, 0.9, 10, Kit.Gold, Mat.Gilt);
        k.Beam(P(AaU, 71, AaV), P(AaU, 72.8, AaV), 0.12f, Kit.Gold, Mat.Gilt);
        k.Box(AaU, 72.2, AaV, 1.1, 0.4, 0.08, Kit.Gold, Mat.Gilt);
    }
}
