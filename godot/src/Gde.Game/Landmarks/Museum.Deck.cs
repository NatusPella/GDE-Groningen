using Gde.World;
using Godot;

namespace Gde.Game.Landmarks;

/// <summary>
/// The open deck of the museum (MuseumDeck): the pale blue bridge and island with its two squares, the walls down into the
/// canal, railings, globe lamps, the signpost in the middle, fenders, pillars, signs and the café terrace; and across the
/// canal the rainbow crossing on the square at the foot of the Ubbo Emmiusstraat.
/// </summary>
internal sealed partial class Museum
{
    private const uint DeckBlue = 0xa9c0d0, DeckSage = 0xa9b79c, Metal = 0xd6dadc, PostGreen = 0x93aba0, DeckWall = 0x6f9396,
        Night = 0x1f2d33, FenderGreen = 0x2f8f6e, FenderBlue = 0x23459c, Wood = 0x8a5a36;
    private const double DeckTop = 0.04, Water = -2.3;

    // the south bridge is drawn in two fixed pieces: between them the leaf of BridgeMeshes opens
    private static double BridgeX(double y) => 65.7 + (y - 826.8) * 0.0695;

    private static bool Leaf(double y) => y > MuseumDeck.LeafNorth.Y && y < MuseumDeck.LeafSouth.Y;

    private Vector2 L(Point p) => Local(p.X, p.Y);

    private Vector3 L(double x, double y, double up)
    {
        var p = Local(x, y);
        return Kit.V(p.X, up, p.Y);
    }

    private Vector2[] WorldRing(params double[] xy) =>
        [.. Enumerable.Range(0, xy.Length / 2).Select(i => Local(xy[2 * i], xy[2 * i + 1]))];

    private Vector2[] Disc(double x, double y, double radius, int sides = 24) =>
        [.. Enumerable.Range(0, sides).Select(i => Local(x + Math.Cos(i * Math.Tau / sides) * radius, y + Math.Sin(i * Math.Tau / sides) * radius))];

    // the island without the long south bridge, and that bridge on both sides of its leaf
    private IEnumerable<Vector2[]> Floors()
    {
        var island = MuseumDeck.Outline.Where(p => p.Y is < 830 or > 866).ToArray();
        yield return [.. island.Select(L)];
        foreach (var (from, to) in new[] { (826.7, MuseumDeck.LeafNorth.Y), (MuseumDeck.LeafSouth.Y, 864.3) })
            yield return WorldRing(BridgeX(from) - MuseumDeck.BridgeHalf, from, BridgeX(from) + MuseumDeck.BridgeHalf, from,
                BridgeX(to) + MuseumDeck.BridgeHalf, to, BridgeX(to) - MuseumDeck.BridgeHalf, to);
    }

    private void DeckFar(Kit kit)
    {
        foreach (var floor in Floors()) kit.Cap(floor, DeckTop, DeckBlue);
        foreach (var (from, to) in MuseumDeck.Rails)
            if (from.Y is > 780 and < 827) kit.Wall(Edge(from, to), -3, DeckTop, DeckWall, Skin.Plain);
    }

    private Kit.Face Edge(Point from, Point to)
    {
        double dx = to.X - from.X, dy = to.Y - from.Y, length = Math.Max(Math.Sqrt(dx * dx + dy * dy), 1e-6);
        double nx = dy / length, ny = -dx / length;
        if (MuseumDeck.Has((from.X + to.X) / 2 + nx * 0.1, (from.Y + to.Y) / 2 + ny * 0.1)) (nx, ny) = (-nx, -ny);
        return Kit.Face.Of(L(from), L(to), new Vector2((float)nx, (float)ny));
    }

    private void Deck(Kit kit, Kit fine)
    {
        foreach (var floor in Floors()) kit.Cap(floor, DeckTop, DeckBlue);
        // the green fields let into the blue: the two squares and the round one in the middle
        kit.Cap(WorldRing(65.5, 781.6, 75.5, 781.6, 76, 791.4, 65.5, 791.4), DeckTop + 0.008, DeckSage);
        kit.Cap(WorldRing(52.2, 783, 57.8, 782.8, 58.4, 792, 52.8, 792.4), DeckTop + 0.008, DeckSage);
        kit.Cap(WorldRing(55.5, 816, 77.5, 815, 78.2, 824, 56, 825.6), DeckTop + 0.008, DeckSage);
        kit.Cap(Disc(MuseumDeck.Post.At.X, MuseumDeck.Post.At.Y, 3.4), DeckTop + 0.012, DeckSage);
        Sides(kit, fine);
        Railings(kit, fine);
        Signpost(kit, fine);
        Lamps(kit);
        Fenders(kit);
        Gates(kit, fine);
        Terrace(kit, fine);
        Marking(fine);
        Rainbow(kit);
        Square(kit);
        Bikes(fine);
    }

    // the walls down into the canal with their ribs and arched windows; under a bridge only its edge
    private void Sides(Kit kit, Kit fine)
    {
        foreach (var (from, to) in MuseumDeck.Rails)
        {
            var face = Edge(from, to);
            var mid = (from.Y + to.Y) / 2;
            if (Leaf(mid)) continue;
            kit.On(face, 0, face.Length, -0.02, DeckTop + 0.03, -0.3, 0.08, 0x9a948a, Skin.Stone);
            if (mid > 827.2 || mid < 780)
            {
                kit.Wall(face, -0.55, 0, 0x7fa9cc, Skin.Plain);
                continue;
            }
            kit.Wall(face, -3, 0, DeckWall, Skin.Plain);
            for (var s = 0.15; s < face.Length - 0.1; s += 0.34) fine.On(face, s, s + 0.09, -2.4, -0.18, 0, 0.04, 0x5f8387);
            if (face.Length < 1.9) continue;
            var arch = new Hole(face.Length / 2 - 0.45, face.Length / 2 + 0.45, -2.3, -0.8, true);
            kit.Fill(face, arch, -0.05, Night, Skin.Glass);
        }
    }

    // light metal with a curved top on posts of stacked discs
    private void Railings(Kit kit, Kit fine)
    {
        var posts = new List<Vector2>();
        foreach (var (from, to) in MuseumDeck.Rails)
        {
            if (Leaf((from.Y + to.Y) / 2)) continue;
            Vector2 a = L(from), b = L(to);
            Vector3 At(double t, double up) => Kit.V(a.X + (b.X - a.X) * t, up, a.Y + (b.Y - a.Y) * t);
            double length = (b - a).Length(), rise = length > 1.6 ? 0.14 : 0;
            double Top(double t) => 1.0 + rise * Math.Sin(t * Math.PI);
            for (var k = 0; k < 4; k++) kit.Beam(At(k / 4.0, Top(k / 4.0)), At((k + 1) / 4.0, Top((k + 1) / 4.0)), 0.07, Metal, Skin.Metal);
            fine.Beam(At(0, 0.17), At(1, 0.17), 0.05, Metal, Skin.Metal);
            for (var s = 0.22; s < length - 0.1; s += 0.22) fine.Beam(At(s / length, 0.17), At(s / length, Top(s / length)), 0.028, Metal, Skin.Metal);
            foreach (var end in new[] { a, b })
            {
                if (posts.Any(p => p.DistanceTo(end) < 1.9f)) continue;
                posts.Add(end);
                for (var k = 0; k < 5; k++) kit.Shaft(end.X, end.Y, k * 0.21, k * 0.21 + 0.17, k % 2 == 0 ? 0.2 : 0.15, k % 2 == 0 ? 0.15 : 0.2, 8, PostGreen);
                fine.Shaft(end.X, end.Y, 1.04, 1.16, 0.09, 0.02, 6, Metal, Skin.Metal);
            }
        }
    }

    // a column of coloured blocks on a round seat: shapes of our own, no words
    private void Signpost(Kit kit, Kit fine)
    {
        var c = L(MuseumDeck.Post.At);
        float x = c.X, z = c.Y;
        kit.Shaft(x, z, 0, 0.45, 0.9, 0.9, 16, 0x3c4248);
        kit.Shaft(x, z, 0.45, 0.55, 0.98, 0.98, 16, 0x9aa0a4);
        kit.Shaft(x, z, 0.55, 2.3, 0.33, 0.33, 10, 0x1f46a8, Skin.Metal);
        kit.Shaft(x, z, 2.3, 4.6, 0.12, 0.12, 6, 0x3f7fb5, Skin.Metal);
        foreach (var (turn, colour) in new[] { (0.3, 0xc9402fu), (2.4, 0xece8ddu), (4.4, 0x2f8f6eu) })
        {
            double dx = Math.Cos(turn) * 0.42, dz = Math.Sin(turn) * 0.42;
            kit.Box(x + dx - 0.28, 2.3, z + dz - 0.05, x + dx + 0.28, 3.3, z + dz + 0.05, colour, Skin.Plain, turn + Math.PI / 2);
        }
        kit.Box(x - 1.0, 3.55, z - 0.16, x + 1.0, 4.05, z + 0.16, 0xd9b83a, Skin.Plain, Math.PI / 2);
        kit.Box(x - 0.34, 3.4, z - 0.34, x + 0.34, 4.2, z + 0.34, 0x4fa8c8);
        kit.Box(x - 0.22, 4.5, z - 0.22, x + 0.22, 5.3, z + 0.22, 0xc9402f, Skin.Plain, 0.5);
        fine.Shaft(x, z, 5.3, 5.8, 0.06, 0.02, 5, Metal, Skin.Metal);
    }

    // white globes on thin poles along the edges
    private void Lamps(Kit kit)
    {
        (double X, double Y)[] at =
        [
            (58.2, 770), (62.4, 772), (59.3, 779), (63.4, 779), (50.8, 782), (51.6, 793.2), (65, 780.6), (76.5, 779.8),
            (59, 794.5), (65.3, 795), (44, 804), (44, 806.4), (52, 803.3), (52, 806), (59.3, 808), (67.3, 809),
            (53.6, 815.6), (54.4, 827), (64.3, 826.2), (80.3, 825), (80, 813.5),
            (BridgeX(829) - 2.1, 829), (BridgeX(829) + 2.1, 829), (BridgeX(853) - 2.1, 853), (BridgeX(853) + 2.1, 853),
            (BridgeX(862) - 2.1, 862), (BridgeX(862) + 2.1, 862),
        ];
        foreach (var (x, y) in at)
        {
            var p = Local(x, y);
            kit.Shaft(p.X, p.Y, 0, 4.1, 0.07, 0.05, 6, Metal, Skin.Metal);
            kit.Shaft(p.X, p.Y, 4.1, 4.24, 0.12, 0.29, 8, 0xfaf6e8, Skin.Lamp);
            kit.Shaft(p.X, p.Y, 4.24, 4.44, 0.29, 0.29, 8, 0xfaf6e8, Skin.Lamp);
            kit.Shaft(p.X, p.Y, 4.44, 4.6, 0.29, 0.08, 8, 0xfaf6e8, Skin.Lamp);
        }
    }

    // the green guide fenders with blue rails on both sides of the opening, and the piers of the leaf
    private void Fenders(Kit kit)
    {
        foreach (var y in new[] { 833.2, 849.9 })
            foreach (var side in new[] { -1, 1 })
            {
                double from = BridgeX(y) + side * 4, to = BridgeX(y) + side * 16;
                kit.Beam(L(from, y, Water + 0.55), L(to, y, Water + 0.55), 0.6, FenderGreen, Skin.Metal);
                kit.Beam(L(from, y, Water + 1.55), L(to, y, Water + 1.55), 0.16, FenderBlue, Skin.Metal);
                for (var x = from; side * (to - x) >= 0; x += side * 3)
                {
                    var p = Local(x, y);
                    kit.Shaft(p.X, p.Y, -3, Water + 1.0, 0.22, 0.22, 8, FenderGreen, Skin.Metal);
                    kit.Beam(L(x, y, Water + 0.8), L(x, y, Water + 1.55), 0.18, White);
                }
                // the pier at the hinge of the leaf, with its pale cap above the deck
                var pier = Local(BridgeX(y) + side * (MuseumDeck.BridgeHalf + 0.6), y);
                kit.Box(pier.X - 0.55, -3, pier.Y - 0.8, pier.X + 0.55, 0.02, pier.Y + 0.8, DeckWall);
                kit.Box(pier.X - 0.45, 0.02, pier.Y - 0.6, pier.X + 0.45, 1.15, pier.Y + 0.6, 0xaac4b4);
            }
        foreach (var y in new[] { 856.0, 772.0 })
        {
            var p = Local(y > 800 ? BridgeX(y) : 61.0, y);
            kit.Box(p.X - 1.6, -3, p.Y - 0.5, p.X + 1.6, -0.5, p.Y + 0.5, DeckWall);
        }
    }

    // the two tall blue pillars at the city end and the posts of the traffic signs
    private void Gates(Kit kit, Kit fine)
    {
        foreach (var (x, y) in new[] { (56.4, 768.3), (64.3, 767.7) })
        {
            var p = Local(x, y);
            kit.Shaft(p.X, p.Y, 2.6, 4.2, 0.4, 0.72, 10, 0x22399a, Skin.Metal);
            kit.Shaft(p.X, p.Y, 4.2, 6.5, 0.72, 0.68, 10, 0x22399a, Skin.Metal);
            kit.Shaft(p.X, p.Y, 6.5, 10.5, 0.68, 0.02, 10, 0x22399a, Skin.Metal);
        }
        foreach (var (x, y, facing) in SignPosts())
        {
            var p = Local(x, y);
            kit.Shaft(p.X, p.Y, 0, 3.7, 0.06, 0.06, 6, Metal, Skin.Metal);
            var face = Kit.Face.Of(p + new Vector2(-0.45f, 0), p + new Vector2(0.45f, 0), new Vector2(0, facing));
            kit.On(face, 0.05, 0.85, 3.0, 3.75, 0, 0.06, 0xf4f2ea);
            kit.On(face, 0.05, 0.85, 2.68, 2.94, 0, 0.06, 0x1f57a8);
            // the warning triangle of a movable bridge and the round weight limit
            var front = face.Normal * 0.07f;
            Vector3 P(double s, double up) => face.At(s, up) + front;
            fine.Tri(P(0.05, 1.95), P(0.85, 1.95), P(0.45, 2.62), face.Normal, 0xc9302a);
            fine.Tri(P(0.17, 2.03) + front * 0.2f, P(0.73, 2.03) + front * 0.2f, P(0.45, 2.48) + front * 0.2f, face.Normal, 0xf4f2ea);
            fine.Beam(P(0.3, 2.12) + front * 0.4f, P(0.62, 2.32) + front * 0.4f, 0.05, Night);
            Round(fine, P(0.45, 1.5), face, 0.38, 0xc9302a);
            Round(fine, P(0.45, 1.5) + front * 0.2f, face, 0.28, 0xf4f2ea);
        }
    }

    private static void Round(Kit kit, Vector3 middle, Kit.Face face, double radius, uint colour)
    {
        var along = Kit.V(face.Along.X, 0, face.Along.Y);
        Vector3 P(int i) => middle + along * (float)(Math.Cos(i * Math.Tau / 14) * radius) + Vector3.Up * (float)(Math.Sin(i * Math.Tau / 14) * radius);
        for (var i = 0; i < 14; i++) kit.Tri(middle, P(i), P(i + 1), face.Normal, colour);
    }

    // at both ends of the leaf, facing whoever comes up to it
    private static IEnumerable<(double X, double Y, int Facing)> SignPosts() =>
        [(BridgeX(852) - 2.05, 852, 1), (BridgeX(831) + 2.05, 831, -1)];

    private IEnumerable<Sign> DeckSigns()
    {
        foreach (var (x, y, facing) in SignPosts())
        {
            var turn = facing > 0 ? 0 : Mathf.Pi;
            Vector3 At(double up) => L(x, y + facing * 0.09, up);
            yield return new(At(3.5), turn, "landmarks.sign.zone", 0.2f, 0x1c2226);
            yield return new(At(3.2), turn, "30", 0.34f, 0x1c2226);
            yield return new(At(2.81), turn, "landmarks.sign.cyclepath", 0.2f, 0xf4f2ea);
            yield return new(L(x, y + facing * 0.12, 1.5), turn, "4 t", 0.28f, 0x1c2226);
        }
    }

    // the café terrace on the south square: a planter, round tables and chairs
    private void Terrace(Kit kit, Kit fine)
    {
        var (from, to) = MuseumDeck.Planter;
        var face = Kit.Face.Of(L(from), L(to), new Vector2(-1, 0));
        kit.On(face, 0, face.Length, 0, 0.62, -0.35, 0.3, Wood);
        for (var s = 0.4; s < face.Length - 0.2; s += 0.55)
        {
            var bush = face.At(s, 0);
            kit.Shaft(bush.X, bush.Z, 0.6, 1.05, 0.28, 0.08, 6, s % 1.1 < 0.55 ? 0x4f7d45u : 0x6f6aa8u);
        }
        foreach (var (x, y) in new[] { (75.4, 816.6), (77.8, 817.6), (75.6, 819.4), (78.2, 820.6), (75.8, 822.2), (78.4, 823.4) })
        {
            var p = Local(x, y);
            kit.Shaft(p.X, p.Y, 0, 0.72, 0.04, 0.04, 5, Steel, Skin.Metal);
            kit.Shaft(p.X, p.Y, 0.72, 0.77, 0.42, 0.42, 10, Wood);
            foreach (var side in new[] { -0.75, 0.75 })
            {
                fine.Box(p.X + side - 0.22, 0.4, p.Y - 0.22, p.X + side + 0.22, 0.47, p.Y + 0.22, Wood);
                fine.Box(p.X + side * 1.3 - 0.03, 0.47, p.Y - 0.22, p.X + side * 1.3 + 0.03, 0.95, p.Y + 0.22, Wood);
                foreach (var leg in new[] { -0.17, 0.17 }) fine.Beam(Kit.V(p.X + side, 0, p.Y + leg), Kit.V(p.X + side, 0.4, p.Y + leg), 0.04, Dark, Skin.Metal);
            }
        }
    }

    // the box painted on the deck before the leaf
    private void Marking(Kit fine)
    {
        double y0 = 851.5, y1 = 858;
        Vector3 P(double side, double y) => L(BridgeX(y) + side, y, DeckTop + 0.01);
        foreach (var (a, b) in new[]
                 {
                     (P(-1.8, y0), P(1.8, y0)), (P(-1.8, y1), P(1.8, y1)), (P(-1.8, y0), P(-1.8, y1)), (P(1.8, y0), P(1.8, y1)),
                     (P(-1.8, y0), P(1.8, y1)), (P(1.8, y0), P(-1.8, y1)),
                 })
            fine.Beam(a, b, 0.1, 0xddd6ac);
    }

    // six colours across the walk from the bridge to the Ubbo Emmiusstraat, red on the side of the museum
    private void Rainbow(Kit kit)
    {
        uint[] colours = [0xc0392b, 0xe0782a, 0xe6c438, 0x3f9455, 0x2f6cb0, 0x74499a];
        for (var i = 0; i < colours.Length; i++)
        {
            double south = 750.6 - i * 2.15, north = south - 2.15;
            kit.Cap(WorldRing(54.4, south, 64.8, south, 64.8, north, 54.4, north), 0.09, colours[i]);
        }
    }

    // benches, bins, lamp posts and hedges round that square
    private void Square(Kit kit)
    {
        foreach (var (x, y) in new[] { (53.3, 751.2), (65.6, 751.2) })
        {
            var p = Local(x, y);
            kit.Box(p.X - 0.45, 0, p.Y - 0.45, p.X + 0.45, 1.15, p.Y + 0.45, 0x2b3033, Skin.Metal);
            kit.Shaft(p.X, p.Y + 1.4, 0, 4.4, 0.08, 0.06, 6, 0x4a5258, Skin.Metal);
            kit.Shaft(p.X, p.Y + 1.4, 4.4, 4.55, 0.55, 0.45, 10, 0x4a5258, Skin.Metal);
        }
        foreach (var (x, y) in new[] { (48.0, 745.0), (48.0, 750.0), (71.5, 745.5), (71.5, 749.5) })
        {
            var p = Local(x, y);
            var back = x < 60 ? -0.28 : 0.28;
            kit.Box(p.X - 0.25, 0.42, p.Y - 0.9, p.X + 0.25, 0.5, p.Y + 0.9, Wood);
            kit.Box(p.X + back - 0.04, 0.5, p.Y - 0.9, p.X + back + 0.04, 0.95, p.Y + 0.9, Wood);
            foreach (var z in new[] { -0.75, 0.75 }) kit.Box(p.X - 0.22, 0, p.Y + z - 0.05, p.X + 0.22, 0.42, p.Y + z + 0.05, Dark, Skin.Metal);
        }
        foreach (var (x0, x1, y) in new[] { (43.0, 51.5, 753.4), (68.0, 77.0, 753.4) })
        {
            var a = Local(x0, y);
            var b = Local(x1, y);
            kit.Box(a.X, 0, a.Y - 0.35, b.X, 0.85, a.Y + 0.35, 0x39602f);
        }
    }

    // bikes left along the canal
    private void Bikes(Kit fine)
    {
        uint[] paint = [0x20262a, 0x7a2f2a, 0x1f4a70, 0x2f6b45, 0x20262a];
        var n = 0;
        foreach (var (from, to) in new[] { (38.0, 52.0), (69.0, 84.0) })
            for (var x = from; x < to; x += 0.75)
            {
                var colour = paint[n++ % paint.Length];
                Vector3 P(double y, double up) => L(x + up * 0.04, y, up);
                foreach (var hub in new[] { 761.6, 762.7 })
                    for (var i = 0; i < 8; i++)
                    {
                        Vector3 R(int k) => P(hub + Math.Cos(k * Math.Tau / 8) * 0.34, 0.34 + Math.Sin(k * Math.Tau / 8) * 0.34);
                        fine.Beam(R(i), R(i + 1), 0.05, Night);
                    }
                fine.Beam(P(761.6, 0.34), P(762.05, 0.34), 0.04, colour);
                fine.Beam(P(762.05, 0.34), P(761.9, 0.82), 0.04, colour);
                fine.Beam(P(761.9, 0.82), P(762.55, 0.8), 0.04, colour);
                fine.Beam(P(762.05, 0.34), P(762.55, 0.8), 0.04, colour);
                fine.Beam(P(762.7, 0.34), P(762.5, 0.98), 0.04, colour);
                fine.Beam(P(761.6, 0.34), P(761.9, 0.82), 0.04, colour);
            }
    }

    // a mosaic frame round the door on the deck and two blue points on the roof
    private void TowerDressing(Kit kit, Kit fine)
    {
        var random = new Random(4);
        foreach (var face in Faces(Tower))
        {
            if (face.Out.X > -0.9f) continue;
            var middle = Local(76.3, 802.6);
            var s = (middle.X - face.A.X) * face.Along.X + (middle.Y - face.A.Y) * face.Along.Y;
            if (s < 0 || s > face.Length) continue;
            for (var i = 0; i < 260; i++)
            {
                double a = s - 2.9 + random.NextDouble() * 5.6, y = 0.1 + random.NextDouble() * 7.4;
                if (Math.Abs(a + 0.1 - s) < 2.0 && y < 4.2) continue;
                fine.On(face, a, a + 0.22, y, y + 0.22, 0, 0.05, Confetti[random.Next(Confetti.Length)]);
            }
        }
        foreach (var (x, y) in new[] { (78.0, 798.6), (94.0, 804.0) })
        {
            var p = Local(x, y);
            kit.Shaft(p.X, p.Y, 30, 35.5, 0.4, 0.02, 6, 0x22399a, Skin.Metal);
        }
    }
}
