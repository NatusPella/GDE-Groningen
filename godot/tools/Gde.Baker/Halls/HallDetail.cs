using Gde.Baker.Interiors;

namespace Gde.Baker.Halls;

/// <summary>What makes the Forum and the Martinikerk recognisable from inside, on top of the decor of their plans
/// (tools/interior-bake/halldetail.mjs). Only decor at the walls, overhead or flat on the floor.</summary>
internal static class HallDetail
{
    private const int Wood = 0x6b4a2e, WoodLight = 0x9b7650, Gold = 0xc9a04a, Stone = 0xcfc8b8, Dark = 0x2b2b2b, White = 0xf1efe9;
    private const int Glass = 0xbfd9e8, Sky = 0xd8ecf6;
    private static readonly int[] Books = [0xa8453a, 0x3d5d8a, 0x5f7f4a, 0xd0a23a, 0xe8e0cc, 0x6a4a7a];
    private static readonly int[] Stained = [0x3a62a8, 0xb23b36, 0xd9a63a, 0x3f7f5a, 0x6c4a90];

    /// <summary>The builder of the extra boxes of one hall: a along the room, c across it, y up.</summary>
    private sealed class Boxes(HallPlan plan)
    {
        public readonly GeoBuilder Builder = new();

        public Room Room(string id) => plan.Rooms.First(r => r.Id == id);

        // without a room in the first one of the hall (schip, foyer)
        public void P(double a, double c, double y, double sa, double sy, double sc, int color, Room? room = null, int group = GeoBuilder.Solid)
        {
            var r = room ?? plan.Rooms[0];
            var p = HallDraw.At(r, a, c, 0);
            Builder.Box(p.X, y, p.Z, sa, sy, sc, color, group, 0, -Fdlibm.Atan2(r.Uy, r.Ux), 0);
        }
    }

    /// <summary>Adds the extra boxes to the mesh of a hall and its extra boards to the signs.</summary>
    public static void Add(HallPlan plan, List<Vert> mesh, List<WallSign> signs)
    {
        var boxes = new Boxes(plan);
        switch (plan.Id)
        {
            case "martinikerk": Martinikerk(boxes); break;
            case "forum": Forum(boxes, signs); break;
            default: return;
        }
        boxes.Builder.Build(mesh);
    }

    // a tall church window flat on the wall at side * Hw, pointed by stepping in; lead lines over coloured panes
    private static void Lancet(Boxes t, Room r, double a, int side, double y0, double h, double w, int seed)
    {
        double c = side * (r.Hw - 0.04), inner = side * (r.Hw - 0.09), lead = side * (r.Hw - 0.13);
        t.P(a, c, y0 + h / 2, w + 0.3, h, 0.06, Stone, r);
        t.P(a, c, y0 - 0.15, w + 0.6, 0.18, 0.2, Stone, r);
        var panes = (int)Math.Floor((h - 0.2) / 0.8);
        for (var k = 0; k < panes; k++)
            foreach (var s in (int[])[-1, 1])
                t.P(a + s * w / 4, inner, y0 + 0.5 + k * 0.8, w / 2 - 0.08, 0.72, 0.04, k % 3 == 1 ? Stained[(seed + k + (s > 0 ? 1 : 0)) % 5] : Sky, r, GeoBuilder.Lamp);
        t.P(a, lead, y0 + h / 2, 0.08, h, 0.03, Dark, r);
        double[] shares = [0.82, 0.58, 0.32];
        for (var k = 0; k < shares.Length; k++)
        {
            t.P(a, c, y0 + h + 0.15 + k * 0.3, (w + 0.3) * shares[k], 0.3, 0.06, Stone, r);
            t.P(a, inner, y0 + h + 0.12 + k * 0.3, w * shares[k] - 0.14, 0.26, 0.04, Stained[(seed + k) % 5], r, GeoBuilder.Lamp);
        }
    }

    private static void Martinikerk(Boxes t)
    {
        Room nave = t.Room("schip"), choir = t.Room("koor"), tower = t.Room("torenhal");
        // windows in the long walls, above the portals where those are
        double[] along = [-20, -15, -10, -5, 0, 5, 10, 15, 20];
        for (var i = 0; i < along.Length; i++)
            foreach (var side in (int[])[-1, 1]) Lancet(t, nave, along[i], side, 5.2, 5.6, 1.8, i + (side > 0 ? 2 : 0));
        foreach (var a in (int[])[-3, 2])
            foreach (var side in (int[])[-1, 1]) Lancet(t, choir, a, side, 3.6, 6, 1.5, a + 7);
        // the three tall windows behind the altar (the choir ends at -a)
        double[] behind = [-3, 0, 3];
        for (var i = 0; i < behind.Length; i++)
        {
            double c = behind[i], a = -choir.Hl + 0.06;
            t.P(a, c, 6.2, 0.05, 6.6, 1.9, Stone, choir);
            for (var k = 0; k < 8; k++)
                t.P(a + 0.04, c, 3.4 + k * 0.8, 0.04, 0.72, 1.55, k % 2 != 0 ? Stained[(i + k) % 5] : Sky, choir, GeoBuilder.Lamp);
            t.P(a + 0.07, c, 6.2, 0.03, 6.5, 0.08, Dark, choir);
            t.P(a, c, 9.75, 0.05, 0.5, 1.2, Stone, choir);
        }
        // arches from column to column, and the painted vault of the choir
        foreach (var c in (double[])[-6, 6])
            for (var a = -14; a < 14; a += 4)
            {
                foreach (var (d, y) in new (double, double)[] { (0.55, 9.6), (1.05, 10.2), (1.55, 10.65) })
                    foreach (var s in (int[])[-1, 1]) t.P(a + 2 + s * (2 - d), c, y, 0.75, 0.5, 0.7, 0xe2dac6);
                t.P(a + 2, c, 11.3, 4, 0.8, 0.5, 0xd8cdb2);
            }
        foreach (var side in (int[])[-1, 1])
        {
            var c = side * (choir.Hw - 0.07);
            for (var k = -2; k <= 2; k++)
            {
                t.P(k * 2.3, c, 11.6, 1.7, 1.5, 0.05, 0xc58a52, choir);
                t.P(k * 2.3, side * (choir.Hw - 0.11), 11.6, 0.8, 0.8, 0.04, k % 2 != 0 ? 0x8a3a2a : 0x3a5f4a, choir);
            }
        }
        // the organ at the tower end: a carved case with gilded caps around the pipes of the plan
        foreach (var c in (double[])[-4.4, 4.4])
        {
            t.P(7.3, c, 4.2, 1.0, 8.4, 0.5, 0x4a3320, tower);
            t.P(7.3, c, 8.55, 1.2, 0.3, 0.7, Gold, tower);
        }
        t.P(7.3, 0, 8.9, 0.9, 0.35, 9.4, 0x4a3320, tower);
        t.P(7.0, 0, 9.3, 0.3, 0.5, 2.2, Gold, tower);
        t.P(6.5, 0, 2.5, 1.8, 0.35, 9.0, 0x4a3320, tower); // the gallery it stands on
        for (var k = -8; k <= 8; k++) t.P(5.65, k * 0.5, 3.05, 0.1, 0.8, 0.12, Gold, tower);
        for (var k = -5; k <= 5; k++)
            t.P(6.55, k * 0.55, 3.7 + (5 - Math.Abs(k)) * 0.22, 0.2, 2.0 + (5 - Math.Abs(k)) * 0.45, 0.24, 0xd9d6cc, tower);
        // at eye height: the painted brick bands on the columns and along the foot of the walls, and the brass
        // chandeliers low over the pews, so the church is recognised without looking up
        const int Brick = 0xa4523a, Brass = 0xd6a84a;
        for (var a = -14; a <= 14; a += 4)
            foreach (var side in (int[])[-1, 1])
            {
                foreach (var y in (double[])[0.35, 1.9, 2.5, 3.1]) t.P(a, side * 6, y, 1.16, y < 1 ? 0.7 : 0.16, 1.16, Brick);
                t.P(a, side * 6, 5.4, 1.35, 0.3, 1.35, Gold);
            }
        foreach (var side in (int[])[-1, 1])
            for (var a = -21; a <= 21; a += 2)
            {
                // the doors stay free
                if (Math.Abs(a - side * 8) < 3.5) continue;
                t.P(a, side * (nave.Hw - 0.06), 0.7, 2, 1.4, 0.06, Brick);
                t.P(a, side * (nave.Hw - 0.08), 1.45, 2, 0.12, 0.1, Stone);
            }
        foreach (var a in (double[])[-11, -1, 9])
        {
            t.P(a, 0, 9, 0.05, 8.6, 0.05, Dark);
            t.P(a, 0, 4.7, 0.3, 0.5, 0.3, Brass);
            foreach (var (da, dc) in new (double, double)[] { (0.9, 0), (-0.9, 0), (0, 0.9), (0, -0.9), (0.65, 0.65), (-0.65, 0.65), (0.65, -0.65), (-0.65, -0.65) })
            {
                t.P(a + da / 2, dc / 2, 4.5, Math.Max(0.06, Math.Abs(da)), 0.06, Math.Max(0.06, Math.Abs(dc)), Brass);
                t.P(a + da, dc, 4.62, 0.18, 0.06, 0.18, Brass);
                t.P(a + da, dc, 4.8, 0.07, 0.3, 0.07, White);
                t.P(a + da, dc, 5.0, 0.08, 0.12, 0.08, 0xffd27a, null, GeoBuilder.Lamp);
            }
        }
        // grave slabs in the floor, beside the runner
        double[] slabs = [-17, -8, 1, 9, 18];
        for (var i = 0; i < slabs.Length; i++)
            foreach (var side in (int[])[-1, 1])
            {
                double a = slabs[i], c = side * (8.6 + i % 2 * 0.9);
                t.P(a, c, 0.05, 2.3, 0.02, 1.2, 0x6e6a62);
                t.P(a, c, 0.065, 1.8, 0.02, 0.8, 0x827d73);
                t.P(a + 0.5, c, 0.078, 0.5, 0.015, 0.5, 0x6e6a62);
            }
        // hymn boards, flowers by the altar and banners in the choir
        foreach (var side in (int[])[-1, 1])
        {
            t.P(-19, side * (nave.Hw - 0.08), 2.6, 1.1, 1.5, 0.06, 0x2b1d12);
            foreach (var y in (double[])[3.1, 2.75, 2.4, 2.05]) t.P(-19, side * (nave.Hw - 0.13), y, 0.75, 0.16, 0.03, White);
            t.P(-4.5, side * 2.0, 0.35, 0.45, 0.7, 0.45, 0x8a6a3a, choir);
            t.P(-4.5, side * 2.0, 0.95, 0.7, 0.55, 0.7, 0x4f8f4a, choir);
            t.P(-4.5, side * 2.0, 1.28, 0.45, 0.2, 0.45, side > 0 ? 0xd85a5a : 0xf0d060, choir);
        }
        t.P(-4.45, 0, 1.08, 1.0, 0.03, 2.9, 0x7a2a2a, choir);
    }

    private static void Forum(Boxes t, List<WallSign> signs)
    {
        Room foyer = t.Room("foyer"), reading = t.Room("leeszaal"), film = t.Room("filmzaal"), expo = t.Room("expo");
        // large stone tiles
        for (double a = -16; a <= 16; a += 2.4) t.P(a, 0, 0.042, 0.03, 0.01, 17.8, 0xb4b4ac);
        for (var c = -7.2; c <= 7.2; c += 2.4) t.P(0, c, 0.044, 33.8, 0.01, 0.03, 0xb4b4ac);
        // the escalators: the crossing stairs that go up through the building, against the back wall
        foreach (var (c, a0, dir) in new (double, double, int)[] { (-8.35, 4.5, 1), (-7.05, 13.5, -1) })
        {
            for (var k = 0; k < 15; k++)
            {
                double a = a0 + dir * k * 0.5, y = (k + 1) * 0.185;
                t.P(a, c, y - 0.09, 0.5, 0.18, 0.95, k % 2 != 0 ? 0x7d8288 : 0x8b9096);
                t.P(a, c, y - 0.33, 0.52, 0.3, 1.05, White);
                t.P(a, c, y + 0.008, 0.06, 0.012, 0.95, 0xf0c040, foyer, GeoBuilder.Lamp);
                foreach (var s in (int[])[-1, 1])
                {
                    t.P(a, c + s * 0.55, y + 0.38, 0.5, 0.62, 0.03, Glass);
                    t.P(a, c + s * 0.55, y + 0.75, 0.52, 0.09, 0.09, Dark);
                }
            }
            t.P(a0 + dir * 7.3, c, 3.36, 1.6, 0.04, 1.2, 0x3a4248); // the opening to the floor above
        }
        // the white slanted pillars of the atrium, stepped to lean
        foreach (var (a, c, lean) in new (double, double, int)[] { (-13, -4.5, 1), (-4.5, 5.5, -1), (12.5, 2.5, 1) })
        {
            for (var k = 0; k < 10; k++) t.P(a + lean * (k - 4.5) * 0.09, c, 0.17 + k * 0.34, 0.5, 0.36, 0.5, White);
            t.P(a, c, 0.06, 0.9, 0.12, 0.9, 0x8d8d88);
        }
        // wooden slats and light strips under the ceiling
        for (double c = -8; c <= 8; c += 1.6) t.P(0, c, 3.33, 33.6, 0.07, 0.22, WoodLight);
        for (var a = -14; a <= 14; a += 7) t.P(a, 0, 3.28, 0.18, 0.04, 15, 0xfff4da, foyer, GeoBuilder.Lamp);
        // the glass front beside the main entrance
        for (var a = -15.8; a <= 3.5; a += 1.9)
        {
            t.P(a, foyer.Hw - 0.05, 1.75, 1.75, 2.7, 0.04, Sky, foyer, GeoBuilder.Lamp);
            t.P(a - 0.95, foyer.Hw - 0.1, 1.7, 0.09, 3.4, 0.1, Dark);
            t.P(a, foyer.Hw - 0.09, 2.35, 1.9, 0.07, 0.06, Dark);
            // the roofs of the city through the glass
            var h = 0.55 + Math.Abs(Fdlibm.Sin(a * 1.7)) * 0.7;
            t.P(a, foyer.Hw - 0.08, 0.4 + h / 2, 1.6, h, 0.02, 0x9a5a48);
            t.P(a, foyer.Hw - 0.08, 0.45 + h, 0.9, 0.14, 0.03, 0x5a4a46);
        }
        // shelves with books along the short walls
        foreach (var end in (int[])[-1, 1])
            foreach (var c in (double[])[3.6, 6.4])
            {
                var a = end * (foyer.Hl - 0.22);
                t.P(a, c, 0.95, 0.4, 1.9, 2.3, WoodLight);
                double[] shelves = [0.35, 0.8, 1.25, 1.7];
                for (var row = 0; row < shelves.Length; row++)
                    for (var k = 0; k < 9; k++)
                        t.P(a - end * 0.21, c - 0.96 + k * 0.24, shelves[row] - 0.02 - (k + row) % 3 * 0.015, 0.04, 0.3, 0.17, Books[(k * 5 + row) % 6]);
            }
        // the coffee bar with its machine, cups and board, and high stools
        t.P(-14.6, -7.2, 0.55, 4.4, 1.1, 0.8, 0x2f4a52);
        t.P(-14.6, -7.2, 1.13, 4.6, 0.07, 0.95, Wood);
        t.P(-15.8, -7.3, 1.45, 0.8, 0.56, 0.5, 0xb9bec4);
        t.P(-15.8, -7.02, 1.52, 0.5, 0.1, 0.06, Dark);
        for (var k = 0; k < 5; k++) t.P(-14.4 + k * 0.28, -7.1, 1.23, 0.12, 0.14, 0.12, White);
        t.P(-12.9, -7.2, 1.28, 0.7, 0.2, 0.45, Glass);
        t.P(-12.9, -7.2, 1.21, 0.55, 0.07, 0.3, 0xc8943c);
        t.P(-14.6, -8.92, 2.35, 3.4, 1.1, 0.08, 0x1f2a2e);
        for (var k = 0; k < 4; k++) t.P(-15.2, -8.86, 2.7 - k * 0.22, 1.5, 0.05, 0.02, White);
        for (var k = 0; k < 4; k++)
        {
            var a = -16.2 + k * 1.05;
            t.P(a, -6.45, 0.74, 0.4, 0.08, 0.4, 0xe0b73a);
            t.P(a, -6.45, 0.36, 0.08, 0.72, 0.08, Dark);
        }
        // lounge seats in the colours of the Forum, around low tables
        foreach (var (a, c, colour) in new (double, double, int)[] { (-9, 6.6, 0xe0b73a), (-1, 7, 0xc94a4a), (15, -4, 0x3d6d8a) })
        {
            foreach (var s in (int[])[-1, 1])
            {
                t.P(a + s * 1.05, c, 0.22, 0.75, 0.44, 0.75, colour);
                t.P(a + s * 1.4, c, 0.62, 0.16, 0.45, 0.75, colour);
            }
            t.P(a, c, 0.36, 0.7, 0.07, 0.7, White);
            t.P(a, c, 0.17, 0.1, 0.34, 0.1, Dark);
            t.P(a + 0.1, c - 0.1, 0.42, 0.3, 0.05, 0.22, Books[1]);
        }
        // screens of the desk and a pillar with the floors of the building
        foreach (var a in (double[])[-7.2, -5])
        {
            t.P(a, -4, 1.42, 0.55, 0.36, 0.05, Dark);
            t.P(a, -3.97, 1.42, 0.49, 0.3, 0.02, 0x6ab0e0, foyer, GeoBuilder.Lamp);
        }
        t.P(2.6, -8.8, 1.5, 1.1, 2.6, 0.12, 0xd9412b);
        for (var k = 0; k < 6; k++) t.P(2.6, -8.72, 2.55 - k * 0.36, 0.8, 0.09, 0.02, White);
        signs.Add(new("foyer", -14.6, -1, 3.1, 2.6, ["KOFFIEHOEK"]));
        signs.Add(new("foyer", 9, -1, 3.15, 2.6, ["ROLTRAP", "Naar boven"]));
        // reading room: more books, green lamps on the tables
        foreach (var a in (double[])[-11.8, -3.2, 0, 10.4])
        {
            if (Math.Abs(a) < 2) continue;
            t.P(a, -reading.Hw + 0.28, 1.1, 1.3, 2.2, 0.45, Wood, reading);
            double[] shelves = [0.45, 1.0, 1.55];
            for (var row = 0; row < shelves.Length; row++)
                for (var k = 0; k < 6; k++)
                    t.P(a - 0.5 + k * 0.2, -reading.Hw + 0.53, shelves[row], 0.14, 0.34, 0.04, Books[(k + row * 2) % 6], reading);
        }
        foreach (var a in (double[])[-6, 6])
        {
            t.P(a, 0.5, 0.9, 0.05, 0.28, 0.05, Gold, reading);
            t.P(a, 0.5, 1.08, 0.5, 0.14, 0.24, 0x2f7a4a, reading);
            t.P(a, 0.5, 1.0, 0.4, 0.02, 0.16, 0xfff1c0, reading, GeoBuilder.Lamp);
        }
        // cinema: red curtains beside the screen, aisle lights, more rows and the projector
        foreach (var s in (int[])[-1, 1])
            for (var k = 0; k < 5; k++)
                t.P(-3 + s * (3.9 + k * 0.3), -film.Hw + 0.18 + k % 2 * 0.08, 1.7, 0.3, 3.3, 0.14, k % 2 != 0 ? 0x8a1f2a : 0x6e1822, film);
        for (var i = 0; i < 6; i++)
            foreach (var c in (double[])[-2.6, 2.6]) t.P(-2 + i * 1.3, c, 0.06, 0.12, 0.03, 0.12, 0xffd36a, film, GeoBuilder.Lamp);
        t.P(film.Hl - 0.4, 0, 2.9, 0.6, 0.35, 0.7, Dark, film);
        t.P(film.Hl - 0.72, 0, 2.9, 0.06, 0.14, 0.14, 0xfff6d0, film, GeoBuilder.Lamp);
        // exhibition: partitions with frames and plinths with objects
        foreach (var a in (double[])[-4.5, 4.5])
        {
            t.P(a, 4.5, 1.25, 0.15, 2.5, 3.2, White, expo);
            foreach (var s in (int[])[-1, 1])
            {
                t.P(a + s * 0.1, 4.5, 1.5, 0.04, 1.1, 1.7, Dark, expo);
                t.P(a + s * 0.13, 4.5, 1.5, 0.03, 0.9, 1.5, s > 0 ? 0xd6a53a : 0x4f7fa8, expo);
                t.P(a + s * 0.15, 4.1, 1.35, 0.02, 0.4, 0.5, 0xb23b36, expo);
            }
        }
        foreach (var (a, c, colour) in new (double, double, int)[] { (-2.5, -5, 0xd9412b), (0, -5, 0x3f7f5a), (2.5, -5, Gold) })
        {
            t.P(a, c, 0.5, 0.7, 1.0, 0.7, White, expo);
            t.P(a, c, 1.22, 0.36, 0.44, 0.36, colour, expo);
            t.P(a, c, 1.55, 0.2, 0.22, 0.2, colour, expo);
        }
    }
}
