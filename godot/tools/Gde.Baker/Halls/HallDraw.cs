using Gde.Baker.Interiors;

namespace Gde.Baker.Halls;

/// <summary>Draws the halls: the shell of a room (museum3d.js roomShell), the furniture of a plan (interieur3d.js) and the
/// Groninger Museum (museum3d.js).</summary>
internal static class HallDraw
{
    private const int Wood = 0x6b4a2e, WoodLight = 0x9b7650, Stone = 0xcfc8b8, Gold = 0xc9a04a, Cloth = 0xe9e2d3;
    private const int Beam = 0x2c1d12, Brass = 0xe6c15a, Flame = 0xffd36a;
    private const double Parapet = 1.1;

    /// <summary>The world point of room r at local (a, c), height y.</summary>
    public static V3 At(Room r, double a, double c, double y) => new(r.Cx + a * r.Ux - c * r.Uy, y, r.Cy + a * r.Uy + c * r.Ux);

    private static double Turn(Room r) => -Fdlibm.Atan2(r.Uy, r.Ux);

    // museumplan.js rectDist
    private static double RectDistance(Room r, double x, double y)
    {
        double dx = x - r.Cx, dy = y - r.Cy;
        double a = dx * r.Ux + dy * r.Uy, c = -dx * r.Uy + dy * r.Ux;
        return Math.Max(Math.Abs(a) - r.Hl, Math.Abs(c) - r.Hw);
    }

    // util.js pointInPolygon
    private static bool Inside(double x, double y, IReadOnlyList<Pt> ring)
    {
        var inside = false;
        for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
        {
            double xi = ring[i].X, yi = ring[i].Y, xj = ring[j].X, yj = ring[j].Y;
            if (yi > y != yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
        }
        return inside;
    }

    // what lies past a wall point: a wall (null), outside (0) or a doorway up to the height of the other room
    private static double? Open(IReadOnlyList<Pt> outline, Room r, double x, double y, IReadOnlyList<Room> rooms)
    {
        if (!Inside(x, y, outline)) return 0;
        double? top = null;
        foreach (var o in rooms)
        {
            if (ReferenceEquals(o, r) || RectDistance(o, x, y) > -0.05) continue;
            top = Math.Max(top ?? 0, o.H);
        }
        return top;
    }

    public static void Shell(GeoBuilder b, IReadOnlyList<Pt> outline, Room r, int i, IReadOnlyList<Room> rooms)
    {
        V3 a0 = At(r, -r.Hl, -r.Hw, 0), a1 = At(r, r.Hl, -r.Hw, 0), a2 = At(r, r.Hl, r.Hw, 0), a3 = At(r, -r.Hl, r.Hw, 0);
        var floor = 0.03 + i * 0.004;
        var wallTop = r.Covered ? Math.Min(Parapet, r.H) : r.H;
        b.QuadOut(a0 with { Y = floor }, a1 with { Y = floor }, a2 with { Y = floor }, a3 with { Y = floor }, new(0, 1, 0), r.Style.Floor);
        b.QuadOut(a0 with { Y = r.H }, a1 with { Y = r.H }, a2 with { Y = r.H }, a3 with { Y = r.H }, new(0, -1, 0), r.Style.Ceil);
        (double A0, double C0, double A1, double C1, int Na, int Nc)[] edges =
            [(-r.Hl, -r.Hw, r.Hl, -r.Hw, 0, 1), (r.Hl, -r.Hw, r.Hl, r.Hw, -1, 0), (r.Hl, r.Hw, -r.Hl, r.Hw, 0, -1), (-r.Hl, r.Hw, -r.Hl, -r.Hw, 1, 0)];
        foreach (var (ea, ec, fa, fc, na, nc) in edges)
        {
            var length = Js.Hypot(fa - ea, fc - ec);
            var n = Math.Max(1, (int)Js.Round(length / 0.25));
            var inward = new V3(na * r.Ux - nc * r.Uy, 0, na * r.Uy + nc * r.Ux);
            double runStart = 0;
            // the kind of a run: null is wall, 0 outside, else the height of the doorway
            var started = false;
            double? runKind = null;
            for (var k = 0; k <= n; k++)
            {
                var t = (double)k / n;
                double pa = ea + (fa - ea) * t, pc = ec + (fc - ec) * t;
                var p = At(r, pa, pc, 0);
                var kind = Open(outline, r, p.X, p.Z, rooms);
                if (!started)
                {
                    started = true;
                    runKind = kind;
                    runStart = t;
                    continue;
                }
                if (kind == runKind && k != n) continue;
                Flush(runStart, t, runKind);
                runKind = kind;
                runStart = t;
            }

            void Flush(double t0, double t1, double? kind)
            {
                if (t1 - t0 < 1e-3 || kind == 0) return;
                double p0a = ea + (fa - ea) * t0, p0c = ec + (fc - ec) * t0, p1a = ea + (fa - ea) * t1, p1c = ec + (fc - ec) * t1;
                var y0 = kind ?? 0;
                if (y0 >= wallTop - 0.01) return;
                b.QuadOut(At(r, p0a, p0c, y0), At(r, p1a, p1c, y0), At(r, p1a, p1c, wallTop), At(r, p0a, p0c, wallTop), inward, r.Style.Wall);
                if (kind is null) b.QuadOut(At(r, p0a, p0c, 0), At(r, p1a, p1c, 0), At(r, p1a, p1c, 0.12), At(r, p0a, p0c, 0.12), inward, 0x3a3632);
            }
        }
        // a church ceiling: dark wood with beams and chandeliers
        if (r.Style.Beams)
        {
            ChurchCeiling(b, r);
            return;
        }
        if (r.Covered) return; // daylight under the roof: no lamp panels
        var nx = Math.Max(1, (int)Math.Floor(r.Hl * 2 / 3.6));
        var nz = Math.Max(1, (int)Math.Floor(r.Hw * 2 / 3.6));
        for (var ix = 0; ix < nx; ix++)
            for (var iz = 0; iz < nz; iz++)
            {
                double a = -r.Hl + (ix + 0.5) * (r.Hl * 2) / nx, c = -r.Hw + (iz + 0.5) * (r.Hw * 2) / nz;
                var s = r.Id == "zaal3" ? 0.25 : 0.4;
                b.QuadOut(At(r, a - s, c - s, r.H - 0.02), At(r, a + s, c - s, r.H - 0.02), At(r, a + s, c + s, r.H - 0.02), At(r, a - s, c + s, r.H - 0.02), new(0, -1, 0), 0xffffff, GeoBuilder.Lamp);
            }
    }

    private static void ChurchCeiling(GeoBuilder b, Room r)
    {
        var turn = Turn(r);
        void Box(double a, double c, double y, double sa, double sy, double sc, int color, int group = GeoBuilder.Solid)
        {
            var p = At(r, a, c, 0);
            b.Box(p.X, y, p.Z, sa, sy, sc, color, group, 0, turn, 0);
        }
        var n = Math.Max(1, (int)Js.Round(r.Hl * 2 / 4));
        for (var i = 0; i < n; i++) Box(-r.Hl + (i + 0.5) * (r.Hl * 2) / n, 0, r.H - 0.3, 0.34, 0.6, r.Hw * 2 - 0.1, Beam);
        Box(0, 0, r.H - 0.12, r.Hl * 2 - 0.1, 0.24, 0.5, Beam);
        double[] lamps = r.Hl * 2 >= 14 ? [-r.Hl / 2, r.Hl / 2] : [0];
        var drop = Math.Min(2.5, r.H * 0.22);
        foreach (var a in lamps)
        {
            Box(a, 0, r.H - drop / 2 - 0.1, 0.04, drop - 0.2, 0.04, Brass);
            Box(a, 0, r.H - drop, 1.2, 0.07, 1.2, Brass);
            Box(a, 0, r.H - drop, 0.8, 0.07, 0.8, Brass);
            foreach (var sa in (double[])[-0.55, 0.55])
                foreach (var sc in (double[])[-0.55, 0.55])
                {
                    Box(a + sa, sc, r.H - drop + 0.12, 0.06, 0.16, 0.06, 0xf4efe2);
                    Box(a + sa, sc, r.H - drop + 0.26, 0.07, 0.1, 0.07, Flame, GeoBuilder.Lamp);
                }
        }
    }

    // ------------------------------------------------------------------ the furniture of a plan

    private delegate void Placer(double a, double c, double y, double sa, double sy, double sc, int color, double extra = 0, int group = GeoBuilder.Solid);

    private static void Draw(GeoBuilder b, Room r, Decor d, Placer p)
    {
        switch (d.Kind)
        {
            case "bank":
            {
                var len = d.Len ?? 2;
                p(d.A, d.C, 0.42, len, 0.08, d.Pew ? 0.55 : 0.5, Wood);
                if (d.Pew) p(d.A, d.C + (d.C > 0 ? 0.3 : -0.3), 0.8, len, 0.7, 0.07, Wood);
                foreach (var s in (int[])[-1, 1]) p(d.A + s * (len / 2 - 0.06), d.C, 0.2, 0.08, 0.4, 0.5, 0x2b2b2b);
                break;
            }
            case "balie":
                p(d.A, d.C, 0.55, d.Len!.Value, 1.1, 0.7, Cloth);
                p(d.A, d.C, 1.12, d.Len!.Value + 0.1, 0.06, 0.8, Wood);
                break;
            case "kast":
            {
                var c = d.Side * (r.Hw - 0.3);
                var len = d.Len!.Value;
                p(d.A, c, 1.2, len, 2.4, 0.5, Wood);
                double[] shelves = [0.5, 1.1, 1.7];
                int[] books = [0xa8453a, 0x3d5d8a, 0x5f7f4a, 0xd0a23a, 0xe8e0cc];
                for (var i = 0; i < shelves.Length; i++)
                    for (var k = 0; k < Math.Floor(len / 0.5); k++)
                        p(d.A - len / 2 + 0.25 + k * 0.5, c - d.Side * 0.26, shelves[i] + 0.15, 0.36, 0.3, 0.06, books[(k + i) % 5]);
                break;
            }
            case "zuil":
            {
                double w = d.R * 2, h = d.H;
                p(d.A, d.C, 0.2, w + 0.5, 0.4, w + 0.5, Stone);
                p(d.A, d.C, h / 2, w, h, w, 0xe2dac6);
                p(d.A, d.C, h / 2, w * 0.8, h, w * 0.8, 0xe2dac6, Math.PI / 4);
                p(d.A, d.C, h - 0.2, w + 0.5, 0.4, w + 0.5, Stone);
                break;
            }
            case "kraam":
            {
                p(d.A, d.C, 0.5, 2.6, 1.0, 0.9, WoodLight);
                p(d.A, d.C, 1.05, 2.8, 0.06, 1.0, Cloth);
                foreach (var sx in (double[])[-1.3, 1.3])
                    foreach (var sz in (double[])[-0.45, 0.45]) p(d.A + sx, d.C + sz, 1.3, 0.07, 2.6, 0.07, 0x4a4036);
                p(d.A, d.C, 2.65, 3.0, 0.1, 1.4, d.Color);
                int[] wares = [0xc94a4a, 0xe0b73a, 0x5f8f4a, 0xd9812b];
                for (var k = 0; k < 4; k++) p(d.A - 0.9 + k * 0.6, d.C, 1.2, 0.4, 0.2, 0.4, wares[k]);
                break;
            }
            case "doek":
                Painting(b, r, d.A, d.Side, d.W, d.H, d.Color, 2);
                break;
            case "scherm":
                p(d.A, d.Side * (r.Hw - 0.12), 1.9, d.W + 0.3, 3.0, 0.1, 0x16151c);
                p(d.A, d.Side * (r.Hw - 0.2), 1.9, d.W, 2.7, 0.04, 0xd8d8e6, 0, GeoBuilder.Lamp);
                break;
            case "pad":
                p(d.A, d.C, 0.045, d.Len!.Value, 0.03, d.Wid, d.Color);
                break;
            case "altaar":
                p(d.A, d.C, 0.5, 1.2, 1.0, 2.6, 0xe6dfcf);
                p(d.A, d.C, 1.03, 1.3, 0.06, 2.7, 0xf4efe2);
                p(d.A - 0.2, d.C, 2.1, 0.12, 2.2, 0.12, Gold);
                p(d.A - 0.2, d.C, 2.6, 0.12, 0.12, 0.8, Gold);
                break;
            case "kansel":
                p(d.A, d.C, 0.9, 0.7, 1.8, 0.7, Wood);
                p(d.A, d.C, 1.95, 1.5, 0.2, 1.5, Wood);
                p(d.A, d.C, 2.45, 1.4, 0.9, 0.12, Wood);
                p(d.A, d.C, 3.3, 1.7, 0.15, 1.7, 0x4a3320);
                break;
            case "vont":
                p(d.A, d.C, 0.45, 0.8, 0.9, 0.8, Stone);
                p(d.A, d.C, 0.45, 0.8, 0.9, 0.8, Stone, Math.PI / 4);
                p(d.A, d.C, 1.0, 0.9, 0.12, 0.9, 0x8a8478);
                break;
            case "orgel":
            {
                double[] heights = [4.5, 5.6, 6.6, 7.4, 6.6, 5.6, 4.5];
                p(d.A, 0, 1.1, 1.4, 2.2, 8.4, 0x4a3320);
                for (var k = 0; k < heights.Length; k++) p(d.A, -3 + k, heights[k] / 2 + 1.1, 0.5, heights[k], 0.5, 0xc8c2b0);
                p(d.A - 0.5, 0, 2.0, 0.6, 0.4, 2.0, 0x2b1d12);
                break;
            }
            case "stoelen":
                for (var i = 0; i < d.Rows; i++)
                    for (var k = 0; k < d.Cols; k++)
                    {
                        double a = d.A + i * 1.0, c = d.C + (k - (d.Cols - 1) / 2.0) * 0.9;
                        p(a, c, 0.4, 0.5, 0.08, 0.5, 0x8a2a3a);
                        p(a + 0.22, c, 0.7, 0.08, 0.6, 0.5, 0x8a2a3a);
                    }
                break;
            case "kaars":
                p(d.A, d.C, 0.6, 0.1, 1.2, 0.1, Gold);
                p(d.A, d.C, 1.35, 0.08, 0.3, 0.08, 0xf4efe2);
                p(d.A, d.C, 1.58, 0.06, 0.14, 0.06, 0xffd36a, 0, GeoBuilder.Lamp);
                break;
            case "plant":
                p(d.A, d.C, 0.3, 0.5, 0.6, 0.5, 0xa8693a);
                p(d.A, d.C, 1.0, 0.9, 0.9, 0.9, 0x4f8f4a, 0.5);
                break;
            case "tafel":
                p(d.A, d.C, 0.75, 1.8, 0.07, 1.0, WoodLight);
                foreach (var sx in (double[])[-0.8, 0.8])
                    foreach (var sz in (double[])[-0.4, 0.4]) p(d.A + sx, d.C + sz, 0.38, 0.07, 0.76, 0.07, 0x3a2c20);
                foreach (var sz in (double[])[-0.85, 0.85]) p(d.A, d.C + sz, 0.25, 0.45, 0.5, 0.45, 0x8a6a46);
                break;
            default:
                throw new InvalidOperationException($"unknown decor {d.Kind}");
        }
    }

    /// <summary>The shells and the furniture of a plan (interieur3d.js buildInteriorOf); its text boards are not triangles.</summary>
    public static List<Vert> Hall(HallPlan plan, IReadOnlyList<Pt> outline)
    {
        var b = new GeoBuilder();
        for (var i = 0; i < plan.Rooms.Length; i++) Shell(b, outline, plan.Rooms[i], i, plan.Rooms);
        foreach (var d in plan.Decor)
        {
            var r = plan.Rooms.First(q => q.Id == d.Room);
            var turn = Turn(r);
            Draw(b, r, d, (a, c, y, sa, sy, sc, color, extra, group) =>
            {
                var at = At(r, a, c, 0);
                b.Box(at.X, y, at.Z, sa, sy, sc, color, group, 0, turn + extra, 0);
            });
        }
        var mesh = new List<Vert>();
        b.Build(mesh);
        return mesh;
    }

    // ------------------------------------------------------------------ the museum

    // a framed painting on the wall at side * Hw
    private static void Painting(GeoBuilder b, Room r, double a, int side, double w, double h, int color, int seed)
    {
        var c = side * (r.Hw - 0.06);
        var y = 1.25 + h / 2;
        var turn = Fdlibm.Atan2(r.Uy, r.Ux);
        var p = At(r, a, c, 0);
        b.Box(p.X, y, p.Z, w + 0.16, h + 0.16, 0.06, 0xb08d3c, GeoBuilder.Solid, 0, -turn, 0);
        var q = At(r, a, c - side * 0.035, 0);
        b.Box(q.X, y, q.Z, w, h, 0.02, color, GeoBuilder.Solid, 0, -turn, 0);
        var s = At(r, a + (seed % 2 != 0 ? -1 : 1) * w * 0.18, c - side * 0.05, 0);
        b.Box(s.X, y + h * 0.12, s.Z, w * 0.34, h * 0.42, 0.02, seed % 3 != 0 ? 0xf2efe6 : 0x1f2a44, GeoBuilder.Solid, 0, -turn, 0);
    }

    private static void Plinth(GeoBuilder b, Room r, double a, double c, bool pipe)
    {
        var p = At(r, a, c, 0);
        var turn = Fdlibm.Atan2(r.Uy, r.Ux);
        b.Box(p.X, 0.5, p.Z, 0.8, 1.0, 0.8, 0xf4f1ea, GeoBuilder.Solid, 0, -turn, 0);
        if (pipe)
        {
            b.Box(p.X, 1.45, p.Z, 0.18, 0.9, 0.18, 0x2c5f8a, GeoBuilder.Solid, 0, -turn + 0.4, 0);
            b.Box(p.X, 1.95, p.Z, 0.5, 0.14, 0.14, 0xd9412b, GeoBuilder.Solid, 0.3, -turn, 0.2);
        }
        else b.Box(p.X, 1.25, p.Z, 0.5, 0.5, 0.5, 0xc9a04a, GeoBuilder.Solid, 0.6, -turn + 0.7, 0.4);
    }

    private static void Seat(GeoBuilder b, Room r, double a, double c)
    {
        var p = At(r, a, c, 0);
        var turn = Fdlibm.Atan2(r.Uy, r.Ux);
        b.Box(p.X, 0.42, p.Z, 2.0, 0.08, 0.5, 0x6b4a2e, GeoBuilder.Solid, 0, -turn, 0);
        foreach (var s in (double[])[-0.8, 0.8])
        {
            var q = At(r, a + s, c, 0);
            b.Box(q.X, 0.2, q.Z, 0.08, 0.4, 0.44, 0x2b2b2b, GeoBuilder.Solid, 0, -turn, 0);
        }
    }

    // the Gouden Eierbal case in zaal 3 (MUSEUM_CASE); glass and light beam are see-through and left out
    private static void Case(List<Vert> mesh)
    {
        var group = Mat4.Compose(86.64, 0, 819.62);
        void Part(IEnumerable<V3> triangles, double y, int color) => Shapes3.Flat(mesh, triangles, group * Mat4.Compose(0, y, 0), color);
        Part(Shapes3.Box(1.0, 1.0, 1.0), 0.5, Colour.World(0xd9d4c7));
        Part(Shapes3.Box(0.46, 0.08, 0.46), 1.04, Colour.World(0x9c1628));
        Part(Shapes3.Icosahedron(0.16, 2), 1.24, Colour.World(0xf0c24e));
        Part(Shapes3.Box(0.94, 0.05, 0.94), 1.77, Colour.World(0xb8a36a));
    }

    public static List<Vert> Museum(IReadOnlyList<Pt> outline)
    {
        var rooms = HallPlans.MuseumRooms;
        Room R(string id) => rooms.First(q => q.Id == id);
        var b = new GeoBuilder();
        for (var i = 0; i < rooms.Length; i++) Shell(b, outline, rooms[i], i, rooms);
        // zaal 1: Grunneger meesters and two sculptures
        var z1 = R("zaal1");
        (double A, int Side, double W, double H, int Color)[] first =
            [(-3.6, 1, 1.6, 1.1, 0x5f7f4a), (0, 1, 2.0, 1.3, 0x3d5d8a), (3.6, 1, 1.4, 1.0, 0xc9803a), (-3.4, -1, 1.8, 1.2, 0x8a3a3a), (0.4, -1, 1.2, 1.5, 0x2f6b6b), (3.8, -1, 1.5, 1.0, 0xd6b03a)];
        for (var k = 0; k < first.Length; k++) Painting(b, z1, first[k].A, first[k].Side, first[k].W, first[k].H, first[k].Color, k);
        Plinth(b, z1, -2.2, 2.5, true);
        Plinth(b, z1, 2.4, -2.8, false);
        Seat(b, z1, 0, 0);
        // zaal 3: the treasure room with gold framed portraits
        var z3 = R("zaal3");
        (double A, int Side, double W, double H, int Color)[] third = [(-3.2, 1, 1.2, 1.5, 0x2a2440), (3.2, 1, 1.2, 1.5, 0x40302a), (-3.2, -1, 1.4, 1.1, 0x5a4a2a), (3.4, -1, 1.2, 1.4, 0x2a3a40)];
        for (var k = 0; k < third.Length; k++) Painting(b, z3, third[k].A, third[k].Side, third[k].W, third[k].H, third[k].Color, k + 3);
        Seat(b, z3, 0, -5.2);
        // Entreehal: the desk and the shop shelves
        var hall = R("entreehal");
        var turn = -Fdlibm.Atan2(hall.Uy, hall.Ux);
        var desk = At(hall, -2, -2.4, 0);
        b.Box(desk.X, 0.55, desk.Z, 4.2, 1.1, 0.8, 0xe9e2d3, GeoBuilder.Solid, 0, turn, 0);
        foreach (var a in (double[])[4.5, 6.3, 8.1])
        {
            var p = At(hall, a, 3.6, 0);
            b.Box(p.X, 1.0, p.Z, 1.4, 2.0, 0.5, 0x7a5a3c, GeoBuilder.Solid, 0, turn, 0);
        }
        Seat(b, R("atrium"), 1.6, -5);
        Seat(b, R("atrium"), 1.6, 5);
        var mesh = new List<Vert>();
        b.Build(mesh);
        Case(mesh);
        return mesh;
    }
}
