namespace Gde.Vehicles;

/// <summary>What a triangle of the drawn garage belongs to: what stays, what hides when one is inside, or the door.</summary>
public enum GaragePart { Shell, Lid, Door }

/// <summary>
/// The private garage in the plinth of the home flat that one walks and drives into (game/js/home.js buildLayout,
/// homefootprint.js). World metres. The baker draws the same outline (tools/Gde.Baker/Halls/Home.cs).
/// </summary>
public static class HomeGaragePlan
{
    public const double Height = 3.4, DoorReach = 14, BayWidth = 2.8, BayDepth = 5.5;

    /// <summary>A point inside the tower, to know its row in the tiles.</summary>
    public const double ProbeX = -1289.19, ProbeY = -1082.05;

    public static readonly (double X, double Y)[] Tower =
        [(-1303.66, -1090.58), (-1291.84, -1097.21), (-1285.79, -1100.63), (-1272.27, -1076.59), (-1290.35, -1066.43)];

    public static readonly (double X, double Y)[] Plinth =
        [(-1319.65, -1081.66), (-1303.66, -1090.58), (-1290.35, -1066.43), (-1292.23, -1065.4), (-1293.33, -1064.77), (-1291.22, -1058.16), (-1290.79, -1056.76), (-1309.84, -1051.02)];

    // u along the west wall, v across towards the door
    private static readonly (double X, double Y) U = Unit(Plinth[7].X - Plinth[0].X, Plinth[7].Y - Plinth[0].Y);
    private static readonly (double X, double Y) V = (U.Y, -U.X);

    public static (double X, double Y) At(double along, double across) =>
        (Plinth[0].X + U.X * along + V.X * across, Plinth[0].Y + U.Y * along + V.Y * across);

    /// <summary>The two posts of the door: a gap in the front that runs on past the corner along the next wall.</summary>
    public static readonly ((double X, double Y) A, (double X, double Y) B) Door = MakeDoor();

    public static readonly (double X, double Y) DoorCentre = ((Door.A.X + Door.B.X) / 2, (Door.A.Y + Door.B.Y) / 2);

    public static readonly ((double X, double Y) A, (double X, double Y) B)[] Walls =
    [
        (Plinth[0], Plinth[1]), (Plinth[1], Plinth[2]), (Plinth[2], Plinth[3]), (Plinth[3], Plinth[4]),
        (Plinth[4], Door.A), (Door.B, Plinth[6]), (Plinth[6], Plinth[7]), (Plinth[7], Plinth[0]),
    ];

    /// <summary>The bay of the story, straight behind the door (the Escapade).</summary>
    public static readonly (double X, double Y, double Heading) HeroBay = Bay(2.0 + BayWidth * 10, 3.15, 0);

    /// <summary>The other bays: the west row nose to the aisle, the row opposite facing it.</summary>
    public static readonly (double X, double Y, double Heading)[] Bays =
    [
        .. Enumerable.Range(0, 10).Select(k => Bay(2.0 + BayWidth * k, 3.15, 0)),
        .. Enumerable.Range(0, 8).Select(k => Bay(2.0 + BayWidth * k, 15.35, Math.PI)),
    ];

    public static bool Inside(double x, double y)
    {
        var inside = false;
        for (int i = 0, j = Plinth.Length - 1; i < Plinth.Length; j = i++)
            if (Plinth[i].Y > y != Plinth[j].Y > y && x < (Plinth[j].X - Plinth[i].X) * (y - Plinth[i].Y) / (Plinth[j].Y - Plinth[i].Y) + Plinth[i].X)
                inside = !inside;
        return inside;
    }

    /// <summary>The door goes up for who is near it or in the garage.</summary>
    public static bool OpensFor(double x, double y)
    {
        double dx = x - DoorCentre.X, dy = y - DoorCentre.Y;
        return dx * dx + dy * dy < DoorReach * DoorReach || Inside(x, y);
    }

    /// <summary>
    /// Sorts a triangle of the baked outside (world metres, height above the ground): the roof with its parapet and
    /// lamps is the lid, the thin leaf between the two door posts is the door.
    /// </summary>
    public static GaragePart PartOf((double X, double Y, double H) a, (double X, double Y, double H) b, (double X, double Y, double H) c)
    {
        if (Math.Min(a.H, Math.Min(b.H, c.H)) >= Height - 0.1)
            return NearPlinth(a.X, a.Y) && NearPlinth(b.X, b.Y) && NearPlinth(c.X, c.Y) ? GaragePart.Lid : GaragePart.Shell;
        return OnDoor(a.X, a.Y) && OnDoor(b.X, b.Y) && OnDoor(c.X, c.Y) ? GaragePart.Door : GaragePart.Shell;
    }

    private static bool NearPlinth(double x, double y)
    {
        if (Inside(x, y)) return true;
        for (int i = 0, j = Plinth.Length - 1; i < Plinth.Length; j = i++)
            if (Distance(x, y, Plinth[j], Plinth[i]) < 0.6) return true;
        return false;
    }

    // the leaf is 0.12 thick; the walls beside it are 0.3
    private static bool OnDoor(double x, double y) => Distance(x, y, Door.A, Door.B) < 0.09;

    private static double Distance(double x, double y, (double X, double Y) a, (double X, double Y) b)
    {
        double dx = b.X - a.X, dy = b.Y - a.Y;
        var t = Math.Clamp(((x - a.X) * dx + (y - a.Y) * dy) / (dx * dx + dy * dy), 0, 1);
        double px = a.X + dx * t - x, py = a.Y + dy * t - y;
        return Math.Sqrt(px * px + py * py);
    }

    private static (double X, double Y, double Heading) Bay(double along, double across, double turn)
    {
        var (x, y) = At(along, across);
        return (x, y, Math.Atan2(V.Y, V.X) + turn);
    }

    private static ((double X, double Y) A, (double X, double Y) B) MakeDoor()
    {
        var (h, i) = (Plinth[4], Plinth[5]);
        var front = Unit(i.X - h.X, i.Y - h.Y);
        var (nx, ny) = (Plinth[6].X - i.X, Plinth[6].Y - i.Y);
        var next = Unit(nx, ny);
        var past = Math.Sqrt(nx * nx + ny * ny) - 0.5;
        return ((h.X + front.X * 0.8, h.Y + front.Y * 0.8), (i.X + next.X * past, i.Y + next.Y * past));
    }

    private static (double X, double Y) Unit(double x, double y)
    {
        var length = Math.Sqrt(x * x + y * y);
        return (x / length, y / length);
    }
}

/// <summary>The walls of the garage as low obstacles. The door is left open: it is up whenever somebody is near.</summary>
public sealed class HomeGarageWalls(Func<double, double, double> height) : IWallSource
{
    private const double Middle = 50;
    private Obstacle[]? _walls;

    public int Walls(double x, double y, double radius, Span<Obstacle> found)
    {
        var (cx, cy) = HomeGaragePlan.Plinth[3];
        if (Math.Abs(x - cx) > radius + Middle || Math.Abs(y - cy) > radius + Middle) return 0;
        if (_walls is null)
        {
            var top = height(cx, cy) + HomeGaragePlan.Height;
            _walls = [.. HomeGaragePlan.Walls.Select(w => new Obstacle(w.A.X, w.A.Y, w.B.X, w.B.Y, 0, top))];
        }
        var count = 0;
        foreach (var w in _walls)
        {
            if (count == found.Length) break;
            double dx = w.Bx - w.Ax, dy = w.By - w.Ay;
            var t = Math.Clamp(((x - w.Ax) * dx + (y - w.Ay) * dy) / (dx * dx + dy * dy), 0, 1);
            double px = w.Ax + dx * t - x, py = w.Ay + dy * t - y;
            if (px * px + py * py <= radius * radius) found[count++] = w;
        }
        return count;
    }
}
