namespace Gde.Forum;

/// <summary>The fit-out per level after the published plans: café, shop, film halls, library stacks, museum, foyer, restaurant.</summary>
internal static class ForumFurniture
{
    public static Prop[] Build()
    {
        var all = new List<Prop>();

        bool Fits(int l, double u, double v, double lu, double lv) =>
            ForumPlan.Floor(l, u - lu / 2, v - lv / 2) && ForumPlan.Floor(l, u + lu / 2, v - lv / 2)
            && ForumPlan.Floor(l, u - lu / 2, v + lv / 2) && ForumPlan.Floor(l, u + lu / 2, v + lv / 2);
        // the space in front of a lift and between the doors stays free
        bool Clear(double u, double v, double lu, double lv) =>
            !ForumPlan.Lifts.Any(t => Math.Abs(u - (t.U + t.Face * 1.6)) < 2.6 + lu / 2 && Math.Abs(v - t.V) < 3.4 + lv / 2);
        void Add(PropKind kind, int l, double u, double v, double lu, double lv, double h, bool solid = true, int look = 0)
        {
            if (Fits(l, u, v, lu, lv) && Clear(u, v, lu, lv)) all.Add(new Prop(kind, l, u, v, lu, lv, h, solid, look));
        }
        void Table(int l, double u, double v, int seats = 4, int look = 0)
        {
            Add(PropKind.Table, l, u, v, 0.9, 0.9, 0.75, true, look);
            for (var i = 0; i < seats; i++)
            {
                var (du, dv) = i switch { 0 => (-0.8, 0.0), 1 => (0.8, 0.0), 2 => (0.0, -0.8), _ => (0.0, 0.8) };
                Add(PropKind.Chair, l, u + du, v + dv, 0.45, 0.45, 0.45, false, i);
            }
        }
        // a wall in pieces, so it ends where the floor does; gap = a doorway
        void Wall(int l, double u0, double v0, double u1, double v1, double gapAt = double.NaN, int look = 0)
        {
            var along = Math.Abs(u1 - u0) > Math.Abs(v1 - v0);
            var (a, b) = along ? (u0, u1) : (v0, v1);
            for (var s = a; s < b - 0.05; s += 1)
            {
                var len = Math.Min(1, b - s);
                var mid = s + len / 2;
                if (Math.Abs(mid - gapAt) < 1.4) continue;
                var (u, v) = along ? (mid, v0) : (u0, mid);
                Add(PropKind.Wall, l, u, v, along ? len : 0.2, along ? 0.2 : len, ForumPlan.Levels[l + 1] - ForumPlan.Levels[l] - 0.3, true, look);
            }
        }
        void Cinema(int l, double u0, double v0, double u1, double v1, double gapV)
        {
            Wall(l, u0, v0, u1, v0, look: 1);
            Wall(l, u0, v1, u1, v1, look: 1);
            Wall(l, u1, v0, u1, v1, gapV, 1);
            Add(PropKind.Screen, l, u0 + 0.6, (v0 + v1) / 2, 0.2, (v1 - v0) * 0.6, 3.2, false);
            for (var u = u0 + 4; u < u1 - 2.5; u += 1.3)
            {
                Add(PropKind.CinemaRow, l, u, (v0 + v1) / 2 - (v1 - v0) / 4 - 0.2, 0.7, (v1 - v0) / 2 - 2, 1.0);
                Add(PropKind.CinemaRow, l, u, (v0 + v1) / 2 + (v1 - v0) / 4 + 0.2, 0.7, (v1 - v0) / 2 - 2, 1.0);
            }
        }
        void Stacks(int l, double u0, double u1, double v0, double v1, int look)
        {
            for (var u = u0; u <= u1; u += 2.6)
                for (var v = v0; v <= v1; v += 4.2)
                    Add(PropKind.Shelf, l, u, v, 0.55, 3, 2.1, true, look + (int)(Math.Abs(u + v) % 3));
        }

        for (var l = 0; l <= ForumPlan.Roof; l++)
            foreach (var (u, v, _) in ForumPlan.Lifts)
                all.Add(new Prop(PropKind.Core, l, u, v, ForumPlan.LiftHalfU * 2, ForumPlan.LiftHalfV * 2,
                    l == ForumPlan.Roof ? 2.8 : ForumPlan.Levels[l + 1] - ForumPlan.Levels[l], true, l));

        // ground floor: café on the west end, the round information desk, shop with shelves in the east
        Add(PropKind.Counter, 0, -34, -5.5, 6, 0.9, 1.1);
        for (var u = -37.0; u <= -30; u += 1.1) Add(PropKind.Stool, 0, u, -4.3, 0.4, 0.4, 0.75, false);
        foreach (var (u, v) in new[] { (-36.0, -1.0), (-32.5, -1.0), (-29, -1.0), (-36, 2.5), (-32.5, 2.5), (-29, 2.5), (-27, 6.5), (-30.5, 5.8), (-21, 7.5), (-18, 9), (-21, -9), (-17, -11) }) Table(0, u, v);
        Add(PropKind.Desk, 0, -14.5, -1.5, 3.2, 3.2, 1.05);
        for (var u = 13.0; u <= 33; u += 3.4)
        {
            Add(PropKind.Shelf, 0, u, 8, 0.7, 3.2, 1.5, true, 3);
            Add(PropKind.Shelf, 0, u, 13.5, 0.7, 3.2, 1.5, true, 4);
            Add(PropKind.Counter, 0, u, -8, 1.6, 0.9, 0.9, true, 1);
        }
        foreach (var (u, v) in new[] { (-6.0, 14.0), (0, 14.0), (6, 14.0), (-8, -12.0) }) Add(PropKind.Bench, 0, u, v, 2.4, 0.7, 0.45);
        foreach (var (u, v) in new[] { (-20.0, 2.0), (12, 2.0), (12, -4.0) }) Add(PropKind.Plant, 0, u, v, 0.7, 0.7, 1.6);

        // 1: the big film hall west, the tribune on the east side of the atrium, the children's library
        Cinema(1, -33, -7.5, -13, 7.5, 4.5);
        for (var i = 0; i < 5; i++) Add(PropKind.Tribune, 1, 11 + i * 1.3, -1, 1.3, 12, 0.45 + i * 0.45, true, i);
        Stacks(1, 21, 33, -10, 12, 6);
        Table(1, 19, 9, look: 1);
        Table(1, 19, 12.5, look: 1);

        // 2 and 3: the library, white and birch stacks with reading tables by the glass
        foreach (var l in new[] { 2, 3 })
        {
            Stacks(l, -31, -13, -7, 5.5, 0);
            Stacks(l, 12, 31, -9, 11, 0);
            for (var u = -27.0; u <= -13; u += 4.5) Table(l, u, 8.5);
            for (var u = 11.0; u <= 29; u += 4.5) Table(l, u, -11.5);
        }

        // 4 and 6: the comic and games museum in the east, the dark green library room in the west
        foreach (var l in new[] { 4, 6 })
        {
            foreach (var (u, v) in new[] { (13.0, -7.0), (13, 6), (19, 0), (25, 9), (25, -10), (32, 4), (17, -12), (19, 10) })
                Add(PropKind.Case, l, u, v, 1.4, 1.4, 1.25, true, (int)Math.Abs(u + v) % 5);
            for (var u = 12.0; u <= 32; u += 5) Add(PropKind.Frame, l, u, 3, 2.2, 0.25, 2.4, true, (int)u % 5);
            for (var u = -29.0; u <= -13; u += 3.2)
            {
                Add(PropKind.Shelf, l, u, -7, 2.8, 0.6, 2.4, true, 9);
                Add(PropKind.Shelf, l, u, 8, 2.8, 0.6, 2.4, true, 9);
            }
            foreach (var u in new[] { -26.0, -19, -14 }) Add(PropKind.Sofa, l, u, 0, 2.2, 0.9, 0.8);
        }

        // 5: the lounge with its round tables, the second film hall
        for (var u = -29.0; u <= -13; u += 3.6)
            foreach (var v in new[] { -6.5, -1.0, 4.5 }) Table(5, u, v, 3, 2);
        Cinema(5, 11, -7, 31, 9, -3);

        // 7: the film foyer (rose floor, wall lamps) and two halls
        Add(PropKind.Counter, 7, -20, -7, 5, 0.9, 1.1, true, 2);
        foreach (var (u, v) in new[] { (-27.0, -3.0), (-21, 3.0), (-15, -2.0), (-27, 6), (-14, 8) }) Table(7, u, v, 2, 3);
        for (var u = -28.0; u <= -14; u += 4.5) Add(PropKind.Sofa, 7, u, 9.5, 2.2, 0.9, 0.8, true, 1);
        Cinema(7, 11, -13, 31, -2.4, -7);
        Cinema(7, 11, -1.6, 31, 11, 5);

        // 8: study places
        for (var u = -28.0; u <= -13; u += 3.4)
            foreach (var v in new[] { -5.0, 1.0, 6.5 }) Table(8, u, v, 2, 4);
        Stacks(8, 13, 29, -8, 8, 0);

        // 9: the restaurant round the sunken terrace with its olive tree
        for (var u = -27.0; u <= -12; u += 3.4)
            foreach (var v in new[] { -4.5, 0.5, 5.5 }) Table(9, u, v, 4, 5);
        Add(PropKind.Counter, 9, 30, -9, 4, 0.9, 1.1, true, 0);
        foreach (var (u, v) in new[] { (11.5, -7.5), (14.5, -7.5), (18, -7.5), (21.5, -7.5), (11.5, 0.5), (19, 0.8), (11.5, -3.5) }) Table(9, u, v, 2, 5);
        Add(PropKind.Tree, 9, 13.5, -0.5, 1.4, 1.4, 2.6);

        // roof: benches to sit and telescopes along the glass
        foreach (var (u, v) in new[] { (-28.0, 0.0), (-18, 3), (-12, -4), (0, 6), (4, 6), (28, -8), (28, -3) }) Add(PropKind.Bench, ForumPlan.Roof, u, v, 2.4, 0.7, 0.45);
        foreach (var (u, v) in new[] { (-34.0, -1.0), (-6, 9), (33, -11), (-6, -10) }) Add(PropKind.Telescope, ForumPlan.Roof, u, v, 0.5, 0.5, 1.4);
        return [.. all];
    }
}
