using Gde.Baker.Interiors;

namespace Gde.Baker.Halls;

/// <summary>
/// The home of Tammo and Tessa from outside: the parking plinth with its bays, the lobby door and the bike rails. The layout
/// is that of game/js/home.js buildLayout (only what is drawn), the drawing that of game/js/home3d.js buildHomeExterior3D.
/// Boards with text and see-through glass are not triangles.
/// </summary>
internal static class Home
{
    // game/js/homefootprint.js (OSM, way 749915414): the tower and its parking plinth
    // a point inside the tower, to know its row in the tiles (homefootprint.js HOME_PROBE)
    public static readonly (double X, double Y) Probe = (-1289.19, -1082.05);
    public static readonly (double X, double Y)[] Tower =
        [(-1303.66, -1090.58), (-1291.84, -1097.21), (-1285.79, -1100.63), (-1272.27, -1076.59), (-1290.35, -1066.43)];

    private static readonly (double X, double Y)[] Plinth =
        [(-1319.65, -1081.66), (-1303.66, -1090.58), (-1290.35, -1066.43), (-1292.23, -1065.4), (-1293.33, -1064.77), (-1291.22, -1058.16), (-1290.79, -1056.76), (-1309.84, -1051.02)];

    private const double Height = 3.4, LobbyX = 4.2;

    private const int Floor = 0x5d6062, Wall = 0xd39b55, Roof = 0x80868c, Cement = 0xe8d9b8, Vent = 0x2a2622, Door = 0x5a5f64,
        Frame = 0x2b2d30, Brass = 0xd9a53a, LobbyFrame = 0x2f7f78, Hero = 0x8e2323, Steel = 0x8a9096;

    private static (double X, double Y) Sub((double X, double Y) a, (double X, double Y) b) => (a.X - b.X, a.Y - b.Y);

    private static double Length((double X, double Y) a) => Js.Hypot(a.X, a.Y);

    private static (double X, double Y) Unit((double X, double Y) a)
    {
        var l = Length(a);
        return (a.X / l, a.Y / l);
    }

    public static (double Cx, double Cy, List<Vert> Mesh, Board[] Boards) Bake()
    {
        var mesh = new List<Vert>();
        void Box(int hex, double x, double y, double z, double sx, double sy, double sz, double turn = 0) =>
            Shapes3.Flat(mesh, Shapes3.UnitBox, Mat4.Compose(x, y, z, 0, turn, 0, sx, sy, sz), hex);
        void Segment(int hex, (double X, double Y) a, (double X, double Y) b, double t, double y0, double h) =>
            Box(hex, (a.X + b.X) / 2, y0 + h / 2, (a.Y + b.Y) / 2, Js.Hypot(b.X - a.X, b.Y - a.Y), h, t, -Fdlibm.Atan2(b.Y - a.Y, b.X - a.X));
        var line = Colour.World(0xe9e6dc);

        // plinth frame: u along the west wall (A -> K), v across towards the door
        var origin = Plinth[0];
        var u = Unit(Sub(Plinth[7], origin));
        var v = (X: u.Y, Y: -u.X);
        (double X, double Y) Pw(double along, double across) => (origin.X + u.X * along + v.X * across, origin.Y + u.Y * along + v.Y * across);
        var angV = Fdlibm.Atan2(v.Y, v.X);
        // a gap in the wall H -> I for the door, running on past the corner I along the next wall
        (double X, double Y) h = Plinth[4], i = Plinth[5];
        var hi = Unit(Sub(i, h));
        var next = Unit(Sub(Plinth[6], i));
        var nextLength = Length(Sub(Plinth[6], i));
        var d0 = (X: h.X + hi.X * 0.8, Y: h.Y + hi.Y * 0.8);
        var d1 = (X: i.X + next.X * (nextLength - 0.5), Y: i.Y + next.Y * (nextLength - 0.5));
        var p = Plinth;
        ((double X, double Y) A, (double X, double Y) B)[] walls =
            [(p[0], p[1]), (p[1], p[2]), (p[2], p[3]), (p[3], p[4]), (h, d0), (d1, p[6]), (p[6], p[7]), (p[7], p[0])];

        mesh.AddRange(Flat(Shapes2.Flat(Plinth, 0.035), Floor));
        // the walls with brick lattice vents high up and a cemented string course
        foreach (var (a, b) in walls)
        {
            Segment(Wall, a, b, 0.3, 0, Height);
            var length = Js.Hypot(b.X - a.X, b.Y - a.Y);
            double tx = (b.X - a.X) / length, ty = (b.Y - a.Y) / length;
            var onTower = new[] { a, b }.All(q => Tower.Any(c => Js.Hypot(c.X - q.X, c.Y - q.Y) < 0.2));
            var n = onTower ? 0 : (int)Math.Floor(length / 3.2);
            for (var k = 0; k < n; k++)
            {
                var t = (length - n * 3.2) / 2 + 3.2 * (k + 0.5);
                Segment(Vent, (a.X + tx * (t - 1.05), a.Y + ty * (t - 1.05)), (a.X + tx * (t + 1.05), a.Y + ty * (t + 1.05)), 0.34, Height - 1.25, 0.7);
            }
            Segment(Cement, a, b, 0.38, Height - 0.4, 0.22);
        }
        // the roof with the parapet of the parking deck
        mesh.AddRange(Flat(Shapes2.Flat(Plinth, Height, 0.3), Roof));
        foreach (var (a, b) in walls.Append((d0, d1)))
        {
            Segment(Wall, a, b, 0.3, Height + 0.3, 1.0);
            Segment(Cement, a, b, 0.42, Height + 1.3, 0.12);
        }
        var lamp = Colour.World(0xfff1cf);
        var lampTurn = -Fdlibm.Atan2(u.Y, u.X);
        for (var along = 4; along < 31; along += 6)
        {
            var (x, y) = Pw(along, 9.2);
            Box(lamp, x, Height - 0.04, y, 2.2, 0.05, 0.25, lampTurn);
        }
        // bay markings: the west row nose to the aisle, the one opposite the door with a red floor
        var bays = Enumerable.Range(0, 11).Select(k => (At: Pw(2.0 + 2.8 * k, 3.15), Angle: angV, Hero: k == 10))
            .Concat(Enumerable.Range(0, 8).Select(k => (At: Pw(2.0 + 2.8 * k, 15.35), Angle: angV + Math.PI, Hero: false)));
        const double bayWidth = 2.8, bayDepth = 5.5;
        foreach (var bay in bays)
        {
            double fx = Fdlibm.Cos(bay.Angle), fy = Fdlibm.Sin(bay.Angle), sx = -fy, sy = fx;
            foreach (var s in (int[])[-1, 1])
                Box(line, bay.At.X + sx * s * bayWidth / 2, 0.045, bay.At.Y + sy * s * bayWidth / 2, bayDepth * 0.9, 0.01, 0.1, -bay.Angle);
            if (bay.Hero) Box(Hero, bay.At.X, 0.04, bay.At.Y, bayDepth * 0.85, 0.01, bayWidth - 0.3, -bay.Angle);
        }
        Segment(Door, d0, d1, 0.12, 0, Height - 0.1);
        var (px, py) = Pw(31.75, 15.5);
        var panel = Fdlibm.Atan2(-u.Y, -u.X);
        Box(Frame, px, 1.3, py, 0.5, 0.8, 0.12, -panel);
        Box(Colour.World(0x3fc97a), px + Fdlibm.Cos(panel) * 0.07, 1.4, py + Fdlibm.Sin(panel) * 0.07, 0.36, 0.4, 0.02, -panel);

        // the lobby on the back facade of the tower (F -> E): a teal door frame, the lit hall and a canopy
        (double X, double Y) bx = Tower[0], dx = Tower[2], ex = Tower[3];
        var alongTower = Unit(Sub(dx, bx));
        var inward = Unit(Sub(ex, dx));
        var depth = Length(Sub(ex, dx));
        (double X, double Y) Tp(double x, double y) => (bx.X + alongTower.X * x + inward.X * y, bx.Y + alongTower.Y * x + inward.Y * y);
        var angle = Fdlibm.Atan2(inward.Y, inward.X);
        var lobby = Tp(LobbyX, depth);
        double lx = Fdlibm.Cos(angle), ly = Fdlibm.Sin(angle), ax = -ly, ay = lx;
        Box(LobbyFrame, lobby.X + lx * 0.12, 1.35, lobby.Y + ly * 0.12, 0.2, 2.7, 2.6, -angle);
        Box(Colour.World(0xcfe3d8), lobby.X + lx * 0.3, 1.3, lobby.Y + ly * 0.3, 0.02, 2.4, 2.0, -angle);
        Box(Roof, lobby.X + lx * 1.2, 3.05, lobby.Y + ly * 1.2, 2.4, 0.16, 3.4, -angle);
        Box(Brass, lobby.X + lx * 0.18 + ax * 1.7, 1.0, lobby.Y + ly * 0.18 + ay * 1.7, 0.06, 0.12, 0.12, -angle);
        Box(lamp, lobby.X + lx * 0.45, 2.95, lobby.Y + ly * 0.45, 0.3, 0.12, 0.5, -angle);

        // the bike rails on either side of the door
        var rails = new (double From, double To)[] { (6.8, 12.8), (13.8, 19.8) }
            .Select(r => (A: Tp(r.From - 0.4, depth + 0.35), B: Tp(r.To + 0.4, depth + 0.35))).ToList();
        foreach (var (a, b) in rails) Segment(Steel, a, b, 0.06, 0.62, 0.06);
        foreach (var (a, b) in rails)
        {
            var n = Math.Max(2, (int)Js.Round(Js.Hypot(b.X - a.X, b.Y - a.Y) / 2));
            for (var k = 0; k <= n; k++)
            {
                var t = (double)k / n;
                Box(Steel, a.X + (b.X - a.X) * t, 0.33, a.Y + (b.Y - a.Y) * t, 0.06, 0.62, 0.06);
            }
        }

        var door = (X: (d0.X + d1.X) / 2, Y: (d0.Y + d1.Y) / 2);
        Board[] boards =
        [
            new(door.X + v.X * 0.22, door.Y + v.Y * 0.22, Height + 0.7, 4.2, v.X, v.Y, "Privégarage\nTammo & Tessa"),
            new(lobby.X + lx * 0.3, lobby.Y + ly * 0.3, 3.6, 2.6, lx, ly, "Voordeur\nLift naar de 11e"),
            new(lobby.X + lx * 0.24 + ax * 1.7, lobby.Y + ly * 0.24 + ay * 1.7, 1.45, 1.0, lx, ly, "11.03 Tammo & Tessa"),
        ];
        return (lobby.X, lobby.Y, mesh, boards);
    }

    private static List<Vert> Flat(List<V3> triangles, int hex)
    {
        var result = new List<Vert>();
        Shapes3.Flat(result, triangles, Mat4.Identity, hex);
        return result;
    }
}
