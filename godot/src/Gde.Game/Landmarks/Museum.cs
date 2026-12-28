using Gde.Interiors;
using Godot;

namespace Gde.Game.Landmarks;

/// <summary>
/// The Groninger Museum (1994) in the canal, on the parts of the map: the red brick pavilion under the round aluminium
/// disc in the west, the coloured entrance building over the cycle passage, the gold tower, the bridge and the east
/// pavilion with its jagged steel top. Only shapes and colours: no artwork of the real museum is copied. Local frame:
/// metres east and south of the middle.
/// </summary>
internal sealed class Museum : Landmark
{
    public override double X => 80;
    public override double Y => 802;
    public override string Hall => "groningermuseum";

    private const uint Brick = 0xa4452f, Silver = 0xc3c9ce, Salmon = 0xe39a86, Yellow = 0xecd66e, Blue = 0x7fb0cf,
        Gold = 0xd7a83c, Pink = 0xe9bcb6, Steel = 0x737d84, White = 0xece8dd, Dark = 0x2c343a;

    private static Vector2[] Ring(params double[] xy) =>
        [.. Enumerable.Range(0, xy.Length / 2).Select(i => new Vector2((float)xy[2 * i], (float)xy[2 * i + 1]))];

    private static readonly Vector2[] Lucci = Ring(-39.2, -12.6, -71.2, -10, -68.5, 22.1, -36.4, 19.3);
    private static readonly Vector2[] Entrance = Ring(-21, -21.5, -30, -20.7, -28.9, -7.8, -20, -8.4, -19.8, -6.1, -20.2, -5.3, -20.6, -4.4, -21, -3.6, -21.3, -2.7, -21.5, -1.6, -21.5, -0.7, -21.6, 0.2, -37.9, 1.6, -37.8, 3.4, -37.6, 5.2, -21.4, 3.8, -21.1, 4.7, -20.8, 5.6, -20.4, 6.5, -20, 7.3, -19.6, 8.1, -19.1, 9, -18.5, 9.7, -18.2, 12.1, -27.1, 12.8, -26.1, 25.8, -16.4, 25, -14.3, 24.9, -12.1, 24.7, 1.5, 23.5, 17.2, 22.2, 16, 9.7, 12.5, 10, 12.1, 4.8, 0, 5.8, 0.5, 10.5, -13.5, 11.6, -13.7, 9.1, -13.3, 8.3, -12.9, 7.5, -12.5, 6.6, -12.2, 5.6, -12, 4.7, -11.8, 3.8, -11.8, 2.9, -3.6, 2.3, -3.9, 0.3, -4, -1.2, -12.1, -0.6, -12.3, -1.5, -12.6, -2.4, -13, -3.3, -13.5, -4.1, -13.9, -4.9, -14.4, -5.7, -15, -6.5, -15.3, -8.8, -6.7, -9.5, -1.4, -9.9, -1, -5, 11.2, -6, 10.6, -11.2, 14.1, -11.5, 13, -24.3, -2.7, -23, -8.3, -22.6, -16.4, -21.9, -18.7, -21.6);
    private static readonly Vector2[] Bridge = Ring(16.2, -2.6, 16.5, 0.9, 19.5, 0.5, 20.4, 1.7, 21.1, 2.3, 22.7, 3.2, 23.8, 3.6, 25.4, 3.8, 27.1, 3.7, 28.2, 3.5, 29.2, 3, 30, 2.3, 30.8, 1.7, 31.7, 0.7, 32.4, -0.5, 37, -0.9, 36.9, -4.2, 32.3, -3.8, 31.8, -4.6, 31, -5.4, 29.9, -6.2, 28.8, -6.8, 27.7, -7.2, 26.6, -7.4, 25.4, -7.5, 24.5, -7.3, 23.5, -7.1, 22.5, -6.6, 21.3, -5.8, 20.4, -5, 19.6, -4, 19, -2.8);
    private static readonly Vector2[] WingN = Ring(-1.4, -9.9, -2.7, -23, 13, -24.3, 14.1, -11.5, 10.6, -11.2, 11.2, -6, -1, -5);
    private static readonly Vector2[] WingS = Ring(0.5, 10.5, 1.5, 23.5, 17.2, 22.2, 16, 9.7, 12.5, 10, 12.1, 4.8, 0, 5.8);
    private static readonly Vector2[] Tower = Ring(-4.2, -4.8, -1, -5, 11.2, -6, 15.8, -6.3, 16.2, -2.6, 16.5, 0.9, 16.8, 4.4, 12.1, 4.8, 0, 5.8, -3.2, 6.1, -3.6, 2.3, -3.9, 0.3, -4, -1.2);
    private static readonly Vector2[] Mendini = Ring(35.5, -18.7, 68.2, -21.4, 69.6, -4.6, 70.3, 2.7, 70.6, 5.6, 71, 10.8, 59.1, 11.8, 38.3, 13.6, 37, -0.9, 36.9, -4.2);
    private static readonly Vector2[] EastPavilion = Ring(42, 9, 37, -0.9, 36.9, -4.2, 35.5, -18.7, 36.2, -22.3, 75.5, -25.1, 77.8, 2, 70.3, 2.7, 70.6, 5.6, 77.3, 5.2, 76.7, 15.1, 59.4, 17.6, 59.1, 11.8);
    private static readonly Vector2[] Starck = Ring(-52.7, 20, -48.7, 19.3, -45.1, 17.6, -42, 15, -39.7, 11.6, -38.3, 7.9, -38, 3.9, -38.4, 1.6, -38.8, -0.1, -40.5, -3.6, -43.1, -6.7, -46.4, -9, -50.3, -10.3, -54.2, -10.7, -58.2, -10, -61.9, -8.2, -64.9, -5.7, -67.2, -2.3, -68.5, 1.4, -68.8, 5.5, -68.1, 9.4, -66.4, 13, -63.8, 16, -60.4, 18.3, -56.7, 19.7);

    private static readonly (Vector2[] Ring, double Top)[] Masses =
    [
        (Lucci, 6), (Entrance, 5), (Bridge, 4.4), (WingN, 11.5), (WingS, 11.5), (Tower, 30), (Mendini, 8),
    ];

    private static readonly uint[] Confetti = [0xd8503f, 0x2f7fc1, 0xf2c23a, 0x3fa65a, 0x8a4fb0, 0xf08a3c, 0x274a86, 0xe46f9c, 0xf1ede2];

    private static bool In(Vector2[] ring, Vector2 p) => Geometry2D.IsPointInPolygon(p, ring);

    // how high other masses cover the spot just outside a wall
    private static double Covered(Vector2[] own, Vector2 spot) =>
        Masses.Where(m => m.Ring != own && In(m.Ring, spot)).Select(m => m.Top).DefaultIfEmpty(0).Max();

    private static IEnumerable<Kit.Face> Faces(Vector2[] ring)
    {
        for (var i = 0; i < ring.Length; i++)
        {
            Vector2 a = ring[i], b = ring[(i + 1) % ring.Length];
            if ((b - a).Length() < 0.3f) continue;
            var along = (b - a).Normalized();
            var normal = new Vector2(along.Y, -along.X);
            if (In(ring, (a + b) / 2 + normal * 0.1f)) normal = -normal;
            yield return Kit.Face.Of(a, b, normal);
        }
    }

    public override void Far(Kit kit)
    {
        uint[] colours = [Brick, Salmon, White, Yellow, Blue, Gold, Pink];
        for (var i = 0; i < Masses.Length; i++)
        {
            var (ring, top) = Masses[i];
            foreach (var face in Faces(ring)) kit.Wall(face, -0.6, top, colours[i], Skin.Plain);
            kit.Cap(ring, top, 0x8f8a80);
        }
        foreach (var face in Faces(Starck)) kit.Wall(face, 6, 13.5, Silver, Skin.Metal);
        kit.Cap(Starck, 13.5, Silver, Skin.Metal);
        Shards(kit);
    }

    public override void Near(Kit kit, Kit fine, IReadOnlyList<HallRoom> rooms)
    {
        var seed = 17;
        double Next() => (seed = (int)((seed * 16807L) % 2147483647)) / 2147483647.0;

        // brick pavilion: deep windows in a calm row, a stone plinth, a parapet
        Block(kit, fine, Lucci, 6, Brick, Skin.Brick, rooms, (face, holes) =>
        {
            for (var s = 2.5; s < face.Length - 2; s += 4.6) holes.Add(new(s - 0.55, s + 0.55, 1.2, 4.2));
        }, 0x6f6a63);

        // the aluminium disc: panel joints, a slanted band of glass and a thin lid
        foreach (var face in Faces(Starck))
        {
            kit.Wall(face, 6, 9.2, Silver, Skin.Metal);
            kit.Wall(face, 11, 13.5, Silver, Skin.Metal);
            var band = new Hole(0, face.Length, 9.2, 11);
            kit.Reveal(face, band, 0.3, Steel, Skin.Metal);
            kit.Fill(face, band, 0.3, 0x2c4a58, Skin.Glass);
            fine.Beam(face.At(0, 9.2, -0.25), face.At(0, 11, -0.25), 0.1, White, Skin.Metal);
            fine.Beam(face.At(face.Length / 2, 9.2, -0.25), face.At(face.Length / 2 + 0.5, 11, -0.25), 0.08, White, Skin.Metal);
            kit.On(face, -0.05, face.Length + 0.05, 13.4, 13.75, 0, 0.3, 0xe2e6e8, Skin.Metal);
            kit.On(face, -0.05, face.Length + 0.05, 5.8, 6.1, -0.3, 0.12, Steel, Skin.Metal);
        }
        kit.Cap(Starck, 13.6, 0x9aa1a6);
        kit.Cap(Starck, 6, 0x8a9096, down: true);

        // the entrance building: pastel panels, long low windows, glass doors at the cycle passage
        Block(kit, fine, Entrance, 5, Salmon, Skin.Plain, rooms, (face, holes) =>
        {
            for (var s = 1.6; s < face.Length - 1.4; s += 3.0) holes.Add(new(s - 1, s + 1, 2.1, 3.7));
        }, 0x9e928a);
        Panels(fine, Entrance, 0.5, 5, [0xf1b8a4, 0xd98676, 0xeaa790], Next);

        foreach (var (ring, colour, tones) in new[]
                 {
                     (WingN, Yellow, new uint[] { 0xf4e48c, 0xd9c255, 0xfaf0b4 }),
                     (WingS, Blue, new uint[] { 0x9cc8e0, 0x6896b8, 0xbfdcea }),
                 })
        {
            Block(kit, fine, ring, 11.5, colour, Skin.Plain, rooms, (face, holes) =>
            {
                for (var s = 2.0; s < face.Length - 1.5; s += 3.4)
                {
                    holes.Add(new(s - 0.8, s + 0.8, 1.4, 3.2));
                    holes.Add(new(s - 0.35, s + 0.35, 6.4, 9.6));
                }
            }, 0x8e8b82);
            Panels(fine, ring, 0.3, 11.5, tones, Next);
        }

        // the gold tower: plates with seams, a few narrow slits, a heavy rim
        Block(kit, fine, Tower, 30, Gold, Skin.Metal, rooms, (face, holes) =>
        {
            for (var s = 2.5; s < face.Length - 2; s += 5.5)
                for (var y = 3.0; y < 26; y += 7.5) holes.Add(new(s - 0.22, s + 0.22, y + (s % 2), y + 2.4 + (s % 2)));
        }, 0xb88f38);
        foreach (var face in Faces(Tower))
        {
            for (var y = 2.6; y < 29; y += 2.6) fine.On(face, 0, face.Length, y, y + 0.07, 0, 0.035, 0x9d7420, Skin.Metal);
            for (var s = 1.6; s < face.Length - 0.4; s += 1.6) fine.On(face, s, s + 0.06, 0.6, 29.4, 0, 0.03, 0x9d7420, Skin.Metal);
            kit.On(face, -0.2, face.Length + 0.2, 29.3, 30.3, 0, 0.35, 0xecc560, Skin.Metal);
        }

        // the bridge: a white deck house with a ribbon of glass
        Block(kit, fine, Bridge, 4.4, 0xc9cdce, Skin.Plain, rooms, (face, holes) =>
        {
            if (face.Length > 0.6) holes.Add(new(0.1, face.Length - 0.1, 1.2, 3.4));
        }, 0x8f9496);
        foreach (var face in Faces(Bridge)) kit.On(face, 0, face.Length, 3.8, 4.05, 0, 0.1, 0xd9568a);

        // the east pavilion: pale pink with a green band and scattered squares of colour
        Block(kit, fine, Mendini, 8, Pink, Skin.Plain, rooms, (face, holes) =>
        {
            for (var s = 2.4; s < face.Length - 2; s += 4.2) holes.Add(new(s - 0.9, s + 0.9, 5.2, 6.7));
            if (face.Length > 20) holes.Add(new(face.Length / 2 - 1.6, face.Length / 2 + 1.6, 0.1, 3.1));
        }, 0x9e9690);
        foreach (var face in Faces(Mendini))
        {
            if (face.Length < 4) continue;
            kit.On(face, 0, face.Length, 4.3, 4.7, 0, 0.08, 0x7fb3a0);
            for (var s = 0.6; s < face.Length - 0.6; s += 0.85)
                for (var y = 0.7; y < 4; y += 0.85)
                {
                    if (Next() > 0.42 || face.Length > 20 && Math.Abs(s - face.Length / 2) < 2.2) continue;
                    var size = 0.18 + Next() * 0.32;
                    fine.On(face, s, s + size, y, y + size, 0, 0.04, Confetti[(int)(Next() * Confetti.Length)]);
                }
        }
        kit.Cap(EastPavilion, 8.25, 0x6a7277, Skin.Metal);
        kit.Cap(EastPavilion, 8.0, 0x50585e, Skin.Metal, down: true);
        foreach (var face in Faces(EastPavilion))
        {
            kit.On(face, 0, face.Length, 8, 8.3, -0.1, 0.05, 0x50585e, Skin.Metal);
            fine.Beam(face.At(0, 9.3, -0.1), face.At(face.Length, 9.3, -0.1), 0.08, Dark, Skin.Metal);
            for (var s = 0.0; s <= face.Length; s += 1.8) fine.Beam(face.At(s, 8.3, -0.1), face.At(s, 9.3, -0.1), 0.05, Dark, Skin.Metal);
        }
        Shards(kit);
        // the steel legs of the deck where it hangs over the water
        foreach (var p in new[] { new Vector2(74, -22), new Vector2(75, 1), new Vector2(75, 14), new Vector2(60, 16), new Vector2(40, -20) })
            kit.Beam(Kit.V(p.X, -1.5, p.Y), Kit.V(p.X - 1.2, 8, p.Y + 0.6), 0.35, Dark, Skin.Metal);
        Passage(kit, fine);
    }

    private void Block(Kit kit, Kit fine, Vector2[] ring, double top, uint colour, Skin skin, IReadOnlyList<HallRoom> rooms,
        Action<Kit.Face, List<Hole>> windows, uint roof)
    {
        foreach (var face in Faces(ring))
        {
            // what a taller neighbour hides is not drawn
            var from = Covered(ring, new Vector2(face.At(face.Length / 2, 0, 0.25).X, face.At(face.Length / 2, 0, 0.25).Z));
            if (from >= top) continue;
            var ways = from > 0 ? [] : Ways(face, rooms).Select(w => w with { Y1 = Math.Min(w.Y1, top - 0.6) }).ToList();
            var holes = new List<Hole>();
            windows(face, holes);
            holes.RemoveAll(h => h.Y0 < from + 0.3 || h.Y1 > top - 0.3 || h.S0 < 0.15 || h.S1 > face.Length - 0.05 && h.S1 - h.S0 < 3
                || ways.Any(w => h.S1 > w.S0 - 0.3 && h.S0 < w.S1 + 0.3 && h.Y0 < w.Y1 + 0.3));
            kit.Wall(face, from > 0 ? from : -0.8, top, colour, skin, [.. holes, .. ways]);
            foreach (var h in holes)
            {
                var door = h.Y0 < 0.3;
                kit.Reveal(face, h, 0.25, Dark);
                kit.Fill(face, h, 0.25, door ? 0x3a5563u : 0x24323cu, Skin.Glass);
                foreach (var s in new[] { h.S0, (h.S0 + h.S1) / 2, h.S1 }) fine.Beam(face.At(s, h.Y0, door ? -0.2 : -0.02), face.At(s, h.Y1, door ? -0.2 : -0.02), 0.09, White);
                fine.On(face, h.S0 - 0.1, h.S1 + 0.1, h.Y1, h.Y1 + 0.12, 0, 0.1, White);
                if (!door) fine.On(face, h.S0 - 0.1, h.S1 + 0.1, h.Y0 - 0.12, h.Y0, 0, 0.14, White);
            }
            foreach (var w in ways)
            {
                kit.Reveal(face, w, 0.4, Dark);
                kit.On(face, w.S0 - 0.3, w.S0, 0, w.Y1 + 0.3, 0, 0.14, White);
                kit.On(face, w.S1, w.S1 + 0.3, 0, w.Y1 + 0.3, 0, 0.14, White);
                kit.On(face, w.S0 - 0.3, w.S1 + 0.3, w.Y1, w.Y1 + 0.3, 0, 0.14, 0xd9568a);
            }
            if (from == 0) kit.On(face, 0, face.Length, -0.8, 0.02, 0, 0.05, 0x6f6a63, Skin.Stone);
            // the plinth stops at the doors
            if (from == 0 && ways.Count == 0 && holes.All(h => h.Y0 >= 0.45)) kit.On(face, 0, face.Length, 0, 0.45, 0, 0.09, 0x8f887a, Skin.Stone);
            kit.On(face, 0, face.Length, top - 0.18, top + 0.22, -0.15, 0.12, 0xe4ded0);
        }
        kit.Cap(ring, top, roof);
    }

    // coloured laminate plates standing a little proud of a wall, in three tones
    private static void Panels(Kit fine, Vector2[] ring, double y0, double y1, uint[] tones, Func<double> next)
    {
        foreach (var face in Faces(ring))
        {
            var spot = face.At(face.Length / 2, 0, 0.25);
            if (face.Length < 3 || Covered(ring, new Vector2(spot.X, spot.Z)) > 0) continue;
            for (var s = 0.2; s < face.Length - 1.2; s += 1.5)
            {
                var y = next() < 0.5 ? y1 - 1.2 : y0 + next() * 0.3;
                if (next() < 0.7) fine.On(face, s, s + 0.6 + next() * 0.7, y, Math.Min(y1 - 0.3, y + 0.5 + next() * 0.4), 0, 0.025, tones[(int)(next() * tones.Length)]);
                fine.On(face, s - 0.02, s, y0, y1 - 0.2, 0, 0.012, tones[1]);
            }
        }
    }

    // jagged steel plates leaning every which way over the deck of the east pavilion
    private static void Shards(Kit kit)
    {
        (double X, double Z, double Y, double Turn, double Long, double High, double Lean, uint Colour)[] plates =
        [
            (48, -12, 8.3, 0.25, 16, 4.8, 2.4, Steel), (62, -8, 8.3, -0.6, 14, 6.2, -2.0, 0x5c666d), (55, 3, 8.3, 1.9, 13, 4.0, 1.6, 0x8b949a),
            (67, 6, 8.3, 0.9, 11, 5.4, -2.6, 0x9d3f35), (45, 2, 8.3, -1.3, 10, 3.6, 2.0, 0x44525a), (72, -14, 8.3, 1.4, 9, 6.8, 1.8, 0x6f787e),
            (58, -18, 8.3, 0.05, 12, 3.0, -1.4, 0x3d6680),
        ];
        foreach (var p in plates)
        {
            var along = Kit.V(Math.Cos(p.Turn), 0, Math.Sin(p.Turn));
            var across = Kit.V(-Math.Sin(p.Turn), 0, Math.Cos(p.Turn));
            Vector3 foot = Kit.V(p.X, p.Y, p.Z), a = foot - along * (float)(p.Long / 2), b = foot + along * (float)(p.Long / 2);
            Vector3 c = b + Vector3.Up * (float)(p.High * 0.55) + across * (float)p.Lean, d = a + Vector3.Up * (float)p.High + across * (float)(p.Lean * 0.6);
            var thick = across * 0.3f;
            var middle = (a + b + c + d) / 4;
            kit.Quad(a, b, c, d, -across, p.Colour, Skin.Metal);
            kit.Quad(a + thick, b + thick, c + thick, d + thick, across, p.Colour, Skin.Metal);
            foreach (var (s, t) in new[] { (a, b), (b, c), (c, d), (d, a) })
                kit.Quad(s, t, t + thick, s + thick, (s + t) / 2 - middle, 0x3c454b, Skin.Metal);
        }
    }

    // the soffit and walls of the cycle passage come with the hall; outside it gets a coloured frame and a floor
    private static void Passage(Kit kit, Kit fine)
    {
        kit.Box(-19.6, -0.4, -22, -13.2, 0.015, 26, 0x8d5a4c, Skin.Paving);
        foreach (var x in new[] { -19.6, -13.2 })
            for (var z = -20.0; z < 24; z += 3.5) fine.Box(x - 0.05, 0, z, x + 0.05, 0.9, z + 0.1, Dark, Skin.Metal);
    }

    public override IEnumerable<Sign> Signs()
    {
        yield return new(Kit.V(-16.3, 4.55, -23.4), Mathf.Pi, "GRONINGER MUSEUM", 0.62f, 0x2c343a);
    }

    public override void Inside(Kit kit, IReadOnlyList<HallRoom> rooms)
    {
        Shell(kit, rooms, r => r.Name switch
        {
            "Fietspassage" => (0x9a6a58, 0xe6b8a6, 0xd8d2c4),
            "Atrium" => (0xb9a98e, 0xf0e4c6, 0xbfd9e2),
            "Zaal 1" => (0x8a6a4c, 0x8fb4c4, 0xe8e4da),
            "Zaal 3" => (0x6a5444, 0x7a2f3c, 0xd9d3c6),
            _ => (0xc7bda6, 0xf1ead6, 0xe8e4da),
        }, p => !In(Entrance, p) && !In(Tower, p) && !In(WingN, p) && !In(WingS, p));
        foreach (var room in rooms)
        {
            var (at, _, _) = Frame(room);
            switch (room.Name)
            {
                case "Entreehal": Foyer(kit, at, room); break;
                case "Zaal 1": Gallery(kit, at, room, 3); break;
                case "Zaal 3": Gallery(kit, at, room, 2); break;
                case "Fietspassage":
                    for (var z = -room.HalfWidth + 1; z < room.HalfWidth - 0.5; z += 2.2)
                        kit.Box(at.X - 0.9, room.Height - 0.16, at.Y + z, at.X + 0.9, room.Height - 0.1, at.Y + z + 0.6, 0xfff2cf, Skin.Lamp);
                    break;
            }
        }
        var vitrine = Local(Gde.Story.HeistPlan.CaseX, Gde.Story.HeistPlan.CaseY);
        kit.Box(vitrine.X - 0.55, 0, vitrine.Y - 0.55, vitrine.X + 0.55, 0.95, vitrine.Y + 0.55, 0x2c2622);
        kit.Shaft(vitrine.X, vitrine.Y, 0.97, 1.12, 0.16, 0.2, 10, 0xf2c95a, Skin.Lamp);
        kit.Shaft(vitrine.X, vitrine.Y, 1.12, 1.42, 0.2, 0.0, 10, 0xf2c95a, Skin.Lamp);
        for (var i = 0; i < 4; i++)
        {
            double a = i % 2 == 0 ? -0.55 : 0.55, b = i < 2 ? -0.55 : 0.55;
            kit.Beam(Kit.V(vitrine.X + a, 0.95, vitrine.Y + b), Kit.V(vitrine.X + a, 1.75, vitrine.Y + b), 0.04, 0xc9a24a, Skin.Metal);
        }
        foreach (var y in new[] { 1.75, 0.96 })
            foreach (var s in new[] { -0.55, 0.55 })
            {
                kit.Beam(Kit.V(vitrine.X - 0.55, y, vitrine.Y + s), Kit.V(vitrine.X + 0.55, y, vitrine.Y + s), 0.04, 0xc9a24a, Skin.Metal);
                kit.Beam(Kit.V(vitrine.X + s, y, vitrine.Y - 0.55), Kit.V(vitrine.X + s, y, vitrine.Y + 0.55), 0.04, 0xc9a24a, Skin.Metal);
            }
        // the desk the cycle path loops round
        var atrium = Local(63.6, 803.6);
        kit.Shaft(atrium.X, atrium.Y, 0, 1.05, 0.9, 1.05, 10, 0x3f8a86);
        kit.Shaft(atrium.X, atrium.Y, 1.05, 1.15, 1.2, 1.2, 10, White);
    }

    private static void Foyer(Kit kit, Vector2 at, HallRoom room)
    {
        double hl = room.HalfLength, hw = room.HalfWidth, h = room.Height;
        // a floor of coloured tiles, scattered
        var random = new Random(8);
        for (var x = -hl + 0.6; x < hl - 0.6; x += 0.9)
            for (var z = -hw + 0.6; z < hw - 0.6; z += 0.9)
                if (random.NextDouble() < 0.18)
                    kit.Box(at.X + x, 0.04, at.Y + z, at.X + x + 0.5, 0.055, at.Y + z + 0.5, Confetti[random.Next(Confetti.Length)], Skin.Paving);
        // a round stair up into the tower, coloured treads
        double cx = at.X + 4.5, cz = at.Y;
        kit.Shaft(cx, cz, 0, h, 0.35, 0.35, 10, Gold, Skin.Metal);
        for (var i = 0; i < 26; i++)
        {
            double a = i * 0.34, y = 0.2 + i * 0.2;
            Vector3 P(double angle, double r, double up) => Kit.V(cx + Math.Cos(angle) * r, up, cz + Math.Sin(angle) * r);
            kit.Quad(P(a, 0.35, y), P(a, 2.3, y), P(a + 0.34, 2.3, y), P(a + 0.34, 0.35, y), Vector3.Up, Confetti[i % 7]);
            kit.Beam(P(a, 2.25, y), P(a, 2.25, y + 0.9), 0.05, 0x55585c, Skin.Metal);
            kit.Beam(P(a, 2.25, y + 0.9), P(a + 0.34, 2.25, y + 1.1), 0.06, White);
        }
        for (var x = -hl + 3; x < hl - 1; x += 4)
        {
            kit.Box(at.X + x - 0.7, h - 0.14, at.Y - 0.7, at.X + x + 0.7, h - 0.08, at.Y + 0.7, 0xfff2cf, Skin.Lamp);
            kit.Box(at.X + x - 0.2, 0, at.Y - hw + 0.4, at.X + x + 0.2, 0.9, at.Y - hw + 0.8, 0x2f7fc1);
        }
        kit.Box(at.X - hl + 1.5, 0, at.Y + hw - 1.6, at.X - hl + 4.5, 0.45, at.Y + hw - 0.9, 0xd8503f);
        kit.Box(at.X - hl + 6, 0, at.Y + hw - 1.6, at.X - hl + 9, 0.45, at.Y + hw - 0.9, 0x3fa65a);
    }

    // framed colour fields of our own along the walls, two plinths with simple shapes, a bench and ceiling light
    private static void Gallery(Kit kit, Vector2 at, HallRoom room, int seed)
    {
        double hl = room.HalfLength, hw = room.HalfWidth, h = room.Height;
        var random = new Random(seed);
        foreach (var (side, facing) in new[] { (at.X - hl + 0.06, 1f), (at.X + hl - 0.06, -1f) })
        {
            var face = Kit.Face.Of(new((float)side, (float)(at.Y - hw)), new((float)side, (float)(at.Y + hw)), new Vector2(facing, 0));
            for (var s = 1.6; s < face.Length - 2; s += 3.4)
            {
                double w = 1.0 + random.NextDouble(), ht = 0.9 + random.NextDouble() * 0.8, y = 1.2;
                kit.On(face, s - 0.1, s + w + 0.1, y - 0.1, y + ht + 0.1, 0, 0.05, 0xd9ad4a, Skin.Metal);
                kit.On(face, s, s + w, y, y + ht, 0.05, 0.06, 0xf1ead8);
                for (var k = 0; k < 3; k++)
                {
                    double a = s + random.NextDouble() * w * 0.6, b = y + random.NextDouble() * ht * 0.6;
                    kit.On(face, a, a + 0.15 + random.NextDouble() * w * 0.3, b, b + 0.12 + random.NextDouble() * ht * 0.3, 0.06, 0.065 + k * 0.003, Confetti[random.Next(8)]);
                }
            }
        }
        foreach (var (z, colour) in new[] { (-hw * 0.45, 0x2f7fc1u), (hw * 0.45, 0xd8503fu) })
        {
            kit.Box(at.X - 0.5, 0, at.Y + z - 0.5, at.X + 0.5, 0.8, at.Y + z + 0.5, 0xf1ead8);
            kit.Shaft(at.X, at.Y + z, 0.8, 1.3, 0.35, 0.12, 5, colour);
            kit.Shaft(at.X, at.Y + z, 1.3, 1.9, 0.1, 0.32, 5, 0xf2c23a);
            kit.Box(at.X - 0.3, h - 0.14, at.Y + z - 1.2, at.X + 0.3, h - 0.08, at.Y + z + 1.2, 0xfff2cf, Skin.Lamp);
        }
        kit.Box(at.X - 1.2, 0.35, at.Y - 0.3, at.X + 1.2, 0.48, at.Y + 0.3, 0x3d2a1c);
        foreach (var x in new[] { -1.0, 0.9 }) kit.Box(at.X + x, 0, at.Y - 0.25, at.X + x + 0.1, 0.35, at.Y + 0.25, 0x222222, Skin.Metal);
    }

    public override IEnumerable<Sign> InsideSigns(IReadOnlyList<HallRoom> rooms)
    {
        var gang = Local(72.33, 802.74);
        yield return new(Kit.V(gang.X, 2.9, gang.Y - 1.5), 0, "Entreehal", 0.35f, 0x2c343a);
        var vitrine = Local(Gde.Story.HeistPlan.CaseX, Gde.Story.HeistPlan.CaseY);
        yield return new(Kit.V(vitrine.X, 0.7, vitrine.Y - 0.6), Mathf.Pi, "landmarks.sign.eierbal", 0.14f, 0xf2c95a);
    }
}
