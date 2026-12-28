using Gde.Markt;
using Godot;

namespace Gde.Game.Markt;

// the Stadhuis, the Goudkantoor and the Korenbeurs
public sealed partial class MarktView
{
    private static readonly Color Ashlar = C(0xe8d9b4), Rustic = C(0xcab894), HouseBrick = C(0x9c5340), Exchange = C(0xe3d2a8),
        ExchangeBrick = C(0x9d6450), Shutter = C(0x9b2f2b);

    // ----- Stadhuis -----

    private static void TownHall(Kit k)
    {
        var body = Kit.Rect(-17.9, 17.9, -19.4, 19.4);
        const double Front = 17.9;
        // a rusticated ground floor, two floors of tall windows between pilasters
        k.Walls(body, 0, 4.8, Rustic, Mat.Stone, (i, len) =>
        {
            var list = Row(len, 3.6, 1.4, 1.2, 3.5, Arch.Round);
            if (i is 1 or 3)
            {
                // the entrances: three under the portico, one on the Waagstraat side
                var doors = i == 1 ? new[] { -3.6, 0.0, 3.6 } : [0.0];
                list.RemoveAll(h => doors.Any(d => Math.Abs(h.S - len / 2 - d) < 1.9));
                list.AddRange(doors.Select(d => new Hole(len / 2 + d, 1.9, 0, 2.9, Arch.Round, Fill.Door)));
            }
            return list;
        }, Ashlar);
        k.Walls(body, 4.8, 16.2, Ashlar, Mat.Plain, (_, len) =>
            [.. Row(len, 3.6, 1.45, 5.9, 9.9, Arch.Flat, Fill.Window, 1), .. Row(len, 3.6, 1.45, 11.6, 14.3, Arch.Flat, Fill.Window, 1)], C(0xede6d4));
        k.Band(body, 0, 0.6, 0.18, Rustic.Darkened(0.15f), Mat.Stone);
        k.Band(body, 4.6, 0.45, 0.35, Ashlar, Mat.Stone);
        k.Band(body, 15.6, 0.6, 0.55, Ashlar.Lightened(0.1f), Mat.Stone);
        k.Balustrade(body, 16.2, 1.1, Ashlar);
        for (var i = 0; i < body.Length; i++)
        {
            At a = body[i], b = body[(i + 1) % body.Length];
            var len = Kit.Length(a, b);
            var n = Math.Max(1, (int)Math.Round(len / 3.6));
            var out3 = Kit.Outward(body, a, b);
            for (var p = 0; p <= n; p++)
            {
                if (i == 1 && p * len / n > len / 2 - 12.5 && p * len / n < len / 2 + 12.5) continue;
                var at = Kit.Lerp(a, b, p / (double)n);
                var c = P(at, 5) + out3 * 0.12f;
                k.Box(c.X, 5, c.Z, 0.55, 10.6, 0.55, Ashlar.Lightened(0.06f), Mat.Plain, Math.Atan2(out3.Z, out3.X));
                k.Box(c.X, 15.1, c.Z, 0.8, 0.5, 0.8, Ashlar.Lightened(0.1f), Mat.Stone, Math.Atan2(out3.Z, out3.X));
            }
        }

        // the portico on the Grote Markt: six giant columns, the entablature, the pediment with its clock, two flags
        foreach (var v in new[] { -11.0, -6.6, -2.2, 2.2, 6.6, 11.0 })
        {
            k.Box(Front + 0.8, 0, v, 1.5, 4.8, 1.5, Rustic, Mat.Stone);
            k.Column(Front + 0.8, v, 4.8, 15.4, 0.58, C(0xece5d2));
        }
        k.Box(Front + 0.7, 15.4, 0, 1.9, 1.3, 24.4, Ashlar.Lightened(0.08f), Mat.Stone);
        k.Box(Front + 0.8, 16.7, 0, 2.2, 0.3, 24.9, Ashlar.Lightened(0.15f), Mat.Stone);
        k.Box(Front + 0.7, 4.6, 0, 1.8, 0.35, 24, Ashlar, Mat.Stone);
        k.Balustrade([new(Front + 1.5, -11.8), new(Front + 1.5, 11.8)], 4.95, 0.9, Ashlar);
        var forward = Vector3.Right;
        Vector3 left = P(Front + 1.6, 17, 12.4), right = P(Front + 1.6, 17, -12.4), top = P(Front + 1.6, 21.3, 0);
        k.Tri(left, right, top, forward, Ashlar, Mat.Stone);
        k.Beam(left, top, 0.55f, Ashlar.Lightened(0.15f), Mat.Stone);
        k.Beam(right, top, 0.55f, Ashlar.Lightened(0.15f), Mat.Stone);
        k.Quad(left, top, top + P(-2.6, 0, 0), left + P(-2.6, 0, 0), new Vector3(0, 1, 0.4f), Kit.Lead);
        k.Quad(right, top, top + P(-2.6, 0, 0), right + P(-2.6, 0, 0), new Vector3(0, 1, -0.4f), Kit.Lead);
        k.Dial(P(Front + 1.6, 18.8, 0), forward, 1.05);
        k.Beam(P(Front + 1.8, 18.8, 0), P(Front + 1.8, 19.55, -0.25), 0.09f, Kit.Gold, Mat.Gilt);
        k.Beam(P(Front + 1.8, 18.8, 0), P(Front + 1.8, 19.2, 0.55), 0.11f, Kit.Gold, Mat.Gilt);
        foreach (var (v, cloth) in new[] { (-12.0, C(0x2e7d4f)), (12.0, C(0xc23b34)) })
        {
            k.Beam(P(Front + 0.7, 17, v), P(Front + 0.7, 23.5, v), 0.1f, Kit.White);
            k.Quad(P(Front + 0.7, 21.6, v), P(Front + 0.7, 21.9, v + 2.4), P(Front + 0.7, 23.2, v + 2.4), P(Front + 0.7, 23.4, v), forward, cloth);
            k.Quad(P(Front + 0.69, 21.6, v), P(Front + 0.69, 21.9, v + 2.4), P(Front + 0.69, 23.2, v + 2.4), P(Front + 0.69, 23.4, v), Vector3.Left, cloth);
        }
        // the steps before the doors
        for (var s = 0; s < 3; s++) k.Box(Front + 1.9 - s * 0.35, s * 0.15, 0, 0.7, 0.15, 11.4 - s * 0.3, C(0x9d968a), Mat.Stone);

        // the hipped slate roof round the glazed court, and the chimneys
        At[] eaves = Kit.Rect(-17.5, 17.5, -19, 19), ridge = Kit.Rect(-8.5, 8.5, -10.5, 10.5);
        k.Loft(eaves, 16.4, ridge, 22.2, Kit.Slate, Mat.Slate);
        foreach (var (a, b) in eaves.Zip(ridge)) k.Beam(P(a, 16.4), P(b, 22.2), 0.28f, Kit.Lead);
        k.Walls(ridge, 22.2, 23, Kit.Lead, Mat.Plain);
        k.Gable(0, 0, 0, 16.6, 13, 23, 2.2, Kit.Pane, Kit.Pane, Mat.Glass);
        if (k.Detail)
        {
            for (var u = -7.5; u <= 7.6; u += 1.5)
                foreach (var side in new[] { -1, 1 }) k.Beam(P(u, 23.05, side * 6.5), P(u, 25.25, 0), 0.08f, Kit.White);
            foreach (var v in new[] { -9.0, 0, 9 })
                foreach (var side in new[] { -1, 1 }) k.Dormer(side * 13.6, 18.4, v, side < 0 ? Math.PI : 0);
        }
        foreach (var (u, v) in new[] { (-9.5, -12.5), (9.5, -12.5), (-9.5, 12.5), (9.5, 12.5) })
        {
            k.Box(u, 19, v, 1.1, 5, 1.6, HouseBrick, Mat.Brick);
            k.Box(u, 24, v, 1.4, 0.25, 1.9, Ashlar, Mat.Stone);
        }
    }

    // ----- Goudkantoor -----

    private static void GoldOffice(Kit k, Site site)
    {
        var body = Kit.Rect(-5.05, 5.05, -4.75, 5.1);
        var front = -4.75;
        var holes = new List<Hole>?[4];
        for (var i = 0; i < 4; i++)
        {
            var len = Kit.Length(body[i], body[(i + 1) % 4]);
            holes[i] = [.. Row(len, 3.2, 1.7, 1.0, 3.3, Arch.Flat, Fill.Window, 2), .. Row(len, 3.2, 1.7, 4.9, 8.1, Arch.Flat, Fill.Window, 2)];
        }
        Doors(site, body, holes, 2.0, 2.5, Arch.Round);
        k.Walls(body, 0, 9.6, HouseBrick, Mat.Brick, (i, _) => holes[i], Kit.Sand);
        k.Band(body, 0, 0.7, 0.14, Kit.Sand, Mat.Stone);
        foreach (var h in new[] { 3.75, 4.5, 8.55 }) k.Band(body, h, 0.28, 0.12, Kit.Sand, Mat.Stone);
        k.Band(body, 9.25, 0.55, 0.45, Kit.Sand, Mat.Stone);

        // quoins at the corners, red-and-white shutters beside the windows of both fronts
        foreach (var corner in body)
            for (var y = 0.8; y < 9.1; y += 0.62)
                k.Box(corner.U, y, corner.V, 0.62 + (int)(y / 0.62) % 2 * 0.22, 0.34, 0.62 + (int)(y / 0.62) % 2 * 0.22, Kit.Sand, Mat.Stone);
        if (k.Detail)
            foreach (var i in new[] { 0, 2 })
                foreach (var h in holes[i]!.Where(h => h.Fill == Fill.Window))
                {
                    At a = body[i], b = body[(i + 1) % 4];
                    var out3 = Kit.Outward(body, a, b);
                    var len = Kit.Length(a, b);
                    foreach (var side in new[] { -1, 1 })
                    {
                        var at = Kit.Lerp(a, b, (h.S + side * (h.W / 2 + 0.38)) / len);
                        var mid = P(at, (h.Sill + h.Spring) / 2) + out3 * 0.09f;
                        var along = (P(b, 0) - P(a, 0)).Normalized() * 0.24f;
                        var up = Vector3.Up * (float)(h.Spring - h.Sill) / 2;
                        k.Quad(mid - along - up, mid + along - up, mid + along + up, mid - along + up, out3, Shutter);
                        k.Tri(mid - along - up + out3 * 0.01f, mid + along - up + out3 * 0.01f, mid + out3 * 0.01f, out3, Kit.White);
                        k.Tri(mid - along + up + out3 * 0.01f, mid + along + up + out3 * 0.01f, mid + out3 * 0.01f, out3, Kit.White);
                    }
                }

        // the stepped gables with their windows, volutes and crowning stones; the roof between them
        foreach (var side in new[] { -1, 1 })
        {
            var v = side < 0 ? front : 5.1;
            var z = P(0, 0, side);
            var y = 9.6;
            foreach (var (half, high) in new[] { (4.6, 1.6), (3.5, 1.5), (2.4, 1.4), (1.35, 1.3), (0.55, 1.0) })
            {
                k.Box(0, y, v - side * 0.25, half * 2, high, 0.5, HouseBrick, Mat.Brick);
                k.Box(0, y + high, v - side * 0.25, half * 2 + 0.3, 0.16, 0.72, Kit.Sand, Mat.Stone);
                foreach (var s in new[] { -1, 1 })
                {
                    k.Disc(P(s * (half + 0.05), y + 0.42, v) + z * 0.03f, z, 0.45, Kit.Sand, Mat.Stone);
                    if (half > 1) k.Pinnacle(s * half, y + high + 0.16, v - side * 0.25, 0.9, 0.24, Kit.Sand);
                }
                y += high + 0.16;
            }
            foreach (var u in new[] { -1.7, 0, 1.7 }) Window(k, P(u, 10.3, v), z, 0.9, 1.3);
            Window(k, P(0, 12.3, v), z, 1.0, 1.2);
            k.Disc(P(0, 14.6, v) + z * 0.04f, z, 0.55, Kit.Gold, Mat.Gilt);
            k.Pinnacle(0, y, v - side * 0.25, 17.8 - y, 0.3, Kit.Sand);
        }
        k.Gable(0, 0.18, Math.PI / 2, 9.2, 10.1, 9.6, 5.4, Kit.Slate, HouseBrick, Mat.Brick, double.NaN, false);
        foreach (var side in new[] { -1, 1 }) k.Dormer(side * 2.9, 11.6, 0.2, side < 0 ? Math.PI : 0, 0.9);

        // the portal of the shop: stone piers and a crest over the door
        foreach (var s in new[] { -1.35, 1.35 }) k.Box(s, 0, front - 0.22, 0.4, 3.6, 0.4, Kit.Sand, Mat.Stone);
        k.Box(0, 3.55, front - 0.3, 3.4, 0.2, 0.6, Kit.Sand, Mat.Stone);
        k.Box(0, 3.75, front - 0.3, 3.2, 0.45, 0.2, C(0xcfbb8e));
        k.Disc(P(0, 4.85, front - 0.45), Vector3.Forward, 0.32, Kit.Gold, Mat.Gilt);
    }

    // a flat window with a stone surround on a face
    private static void Window(Kit k, Vector3 foot, Vector3 out3, double wide, double high)
    {
        var t = Vector3.Up.Cross(out3).Normalized() * (float)(wide / 2);
        var up = Vector3.Up * (float)high;
        var p = foot + out3 * 0.05f;
        k.Quad(p - t, p + t, p + t + up, p - t + up, out3, Kit.Pane, Mat.Glass);
        if (!k.Detail) return;
        var q = foot + out3 * 0.1f;
        k.Beam(q - t, q + t, 0.16f, Kit.Sand);
        k.Beam(q - t + up, q + t + up, 0.18f, Kit.Sand);
        k.Beam(q - t, q - t + up, 0.12f, Kit.Sand);
        k.Beam(q + t, q + t + up, 0.12f, Kit.Sand);
        k.Beam(q, q + up, 0.07f, Kit.White);
    }

    // ----- Korenbeurs -----

    private static void CornExchange(Kit k, Site site)
    {
        var poly = site.Outline;
        const double Block = 17.6, East = 30.6;
        var holes = new List<Hole>?[poly.Length];
        for (var i = 0; i < poly.Length; i++)
        {
            At a = poly[i], b = poly[(i + 1) % poly.Length];
            var len = Kit.Length(a, b);
            var u = (a.U + b.U) / 2;
            if (u > 29.5) holes[i] = len > 3.5 ? [new(len / 2, 2.4, 1.1, 5.0, Arch.Round, Fill.Window, 1)] : null;
            else if (u > Block) holes[i] = len > 3 ? Row(len, 3.6, 2, 2.2, 6.6, Arch.Round, Fill.Window, 1) : null;
            else if (len > 2.2) holes[i] = Row(len, 4.2, 2.2, 2.4, 5.6, Arch.Round, Fill.Window, 2);
            else if (u < -20) holes[i] = len > 1.2 ? [new(len / 2, len - 0.5, 3.6, 5.6, Arch.Round)] : null;
        }
        Doors(site, poly, holes, 3.4, 4.0, Arch.Round);
        // a second row of windows over the door and the tall ones on the front
        for (var i = 0; i < poly.Length; i++)
        {
            At a = poly[i], b = poly[(i + 1) % poly.Length];
            var len = Kit.Length(a, b);
            if ((a.U + b.U) / 2 > 29.5 && len > 3.5) (holes[i] ??= []).Add(new(len / 2, 1.8, 6.8, 8.0, Arch.Flat));
        }
        for (var i = 0; i < poly.Length; i++)
        {
            At a = poly[i], b = poly[(i + 1) % poly.Length];
            if (Kit.Length(a, b) < 0.05) continue;
            var front = (a.U + b.U) / 2 > Block;
            var out3 = Kit.Outward(poly, a, b);
            k.Wall(a, b, out3, 0, front ? 11 : 8.6, front ? Exchange : ExchangeBrick, front ? Mat.Plain : Mat.Brick, holes[i], Kit.Sand);
            if (!k.Detail) continue;
            var up = out3 * 0.12f;
            if (holes[i]?.Any(h => h.Fill == Fill.Open) != true) k.Beam(P(a, 0.4) + up, P(b, 0.4) + up, 0.36f, Kit.Sand, Mat.Stone);
            k.Beam(P(a, front ? 10.85 : 8.45) + up, P(b, front ? 10.85 : 8.45) + up, 0.45f, Kit.Sand, Mat.Stone);
        }

        // the classical front on the Vismarkt: four columns, the entablature, the pediment with its three gods
        foreach (var v in new[] { -11.2, -5.3, -2.5, 2.5, 5.3, 11.2 }) k.Column(East + 0.75, v, 0.15, 8.7, 0.45, C(0xe9e1ca));
                k.Box(East + 0.45, 8.7, 0, 1.7, 1.3, 25.4, Exchange.Lightened(0.08f));
        k.Box(East + 0.55, 10, 0, 2.0, 0.3, 26, Exchange.Lightened(0.15f), Mat.Stone);
        k.Box(East + 0.7, 0, 0, 1.6, 0.14, 18, C(0x9d968a), Mat.Stone);
        Vector3 left = P(East + 1.3, 10.3, 9.6), right = P(East + 1.3, 10.3, -9.6), top = P(East + 1.3, 13.8, 0);
        k.Tri(left, right, top, Vector3.Right, Exchange);
        k.Beam(left, top, 0.45f, Exchange.Lightened(0.2f), Mat.Stone);
        k.Beam(right, top, 0.45f, Exchange.Lightened(0.2f), Mat.Stone);
        k.Disc(P(East + 1.32, 11.6, 0), Vector3.Right, 0.8, C(0x8d8268), Mat.Stone);
        // Mercurius on top, Neptunus and Ceres at the corners
        var verdigris = C(0xcfc7b0);
        k.Statue(East + 0.8, 13.6, 0, 0, verdigris);
        foreach (var v in new[] { -10.6, 10.6 }) k.Statue(East + 0.8, 10.3, v, 0, verdigris);

        k.Cap(poly, 8.4, Kit.Lead);
        k.Hip(Block - 0.2, East + 0.2, -12.5, 12.5, 11, 5.4, Kit.Slate);
        // the basilica behind: lean-to roofs over the side aisles, a long glazed clerestory, a slate roof with a skylight
        At[] high = [new(-19.5, -6.2), new(Block, -6.2), new(Block, 6.2), new(-19.5, 6.2), new(-22.6, 5), new(-24.8, 2.6), new(-25.6, 0),
            new(-24.8, -2.6), new(-22.6, -5)];
        for (var i = 0; i < poly.Length; i++)
        {
            At a = poly[i], b = poly[(i + 1) % poly.Length];
            if ((a.U + b.U) / 2 > Block || Kit.Length(a, b) < 0.05) continue;
            At In(At p) => p.U >= -19.5 ? new(Math.Min(p.U, Block), Math.Clamp(p.V, -6.2, 6.2))
                : new(-19.5 + (p.U + 19.5) * 0.55, p.V * 0.55);
            k.Quad(P(a, 8.6), P(b, 8.6), P(In(b), 10.6), P(In(a), 10.6), Kit.Outward(poly, a, b) + Vector3.Up * 3, Kit.Lead);
        }
        for (var i = 0; i < high.Length; i++)
        {
            At a = high[i], b = high[(i + 1) % high.Length];
            if (i == 1) continue;
            var len = Kit.Length(a, b);
            k.Wall(a, b, Kit.Outward(high, a, b), 10, 13, Exchange, Mat.Plain, Row(len, 1.9, 1.4, 10.9, 12.4, Arch.Flat, Fill.Window, 0), Kit.White);
            var mid = Kit.Lerp(a, b, 0.5);
            var toward = new At(Math.Clamp(mid.U, -19.5, Block), 0);
            if (i is 0 or 2) continue;
            k.Tri(P(a, 13), P(b, 13), P(toward, 15.8), Kit.Outward(high, a, b) + Vector3.Up, Kit.Slate, Mat.Slate);
        }
        k.Gable((Block - 19.5) / 2, 0, 0, Block + 19.5, 12.6, 13, 2.8, Kit.Slate, Exchange, Mat.Plain, double.NaN, false);
        k.Gable((Block - 19.5) / 2, 0, 0, Block + 14, 3.4, 15.15, 1.45, Kit.Pane, Kit.Pane, Mat.Glass);
        foreach (var u in new[] { -15.0, 4 })
        {
            k.Drum(u, 16.3, 0, 0.6, 0.6, 1.0, 8, Kit.White);
            k.Drum(u, 17.3, 0, 0.8, 0.05, 0.8, 8, Kit.Lead);
        }
    }
}
