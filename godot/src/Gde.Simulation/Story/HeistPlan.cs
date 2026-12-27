namespace Gde.Story;

/// <summary>One guard or camera at one moment. <see cref="Angle"/>: 0 east, towards positive Y.</summary>
public readonly record struct HeistWatcher(double X, double Y, double Angle, double Range, double Half, bool Camera, bool Asleep, double Speed);

/// <summary>A row of beams across zaal 3. <see cref="Gap"/> above 0: an opening that moves from side to side.</summary>
public readonly record struct HeistRow(double C, double On, double Off, double Shift, double Gap, double Period);

/// <summary>
/// The museum of M06 (game/js/museumplan.js and heist.js): rooms, posts and lasers. Everything that moves is a
/// function of the time, so every screen sees the same without sending it.
/// </summary>
public static class HeistPlan
{
    public const string Mission = "M06";
    public const int Outside = 3, Fuse = 4, Lock = 6, Zaal1 = 7, Pickpocket = 8, Entrance = 10, Lasers = 11, Crack = 12, Alarm = 14;
    public const int MaxWatchers = 3;
    public const double Disguise = 0.55, DistractSeconds = 11, WalkToWindow = 1.6, CornerWait = 1.4;
    public const double LaserBand = 0.22, CaseX = 86.64, CaseY = 819.62;

    private const double Turn = -0.0806;
    public static readonly double Ux = Math.Cos(Turn), Uy = Math.Sin(Turn);
    public static double RoomAngle => Turn;

    public readonly record struct Room(string Id, double X, double Y, double HalfLength, double HalfWidth);

    private static Room R(string id, double x, double y, double length, double width) => new(id, x, y, length / 2, width / 2);

    public static readonly Room[] Rooms =
    [
        R("noord", 62.44, 786.8, 4.2, 15.4), R("atrium", 64.82, 803.57, 6, 20.4), R("atriumW", 61.92, 803.62, 2.4, 12),
        R("zuid", 64.4, 820.49, 4, 15.4), R("gang", 72.33, 802.74, 10.2, 3.2), R("entreehal", 86.25, 802.11, 19, 9.6),
        R("zaal1", 84.4, 787.04, 11.6, 16), R("zaal3", 86.59, 816.6, 10.6, 15.6), R("deur1", 83.95, 796.41, 2.4, 3.2),
        R("deur3", 85.14, 807.77, 2.4, 3.2), R("achterdeur", 71.54, 785.24, 15.6, 2.2),
    ];

    private const int Entreehal = 5, Hall1 = 6, Hall3 = 7, Atrium = 1;

    public static readonly HeistRow[] Rows =
    [
        new(-4.0, 1.8, 1.4, 0, 0, 0), new(-2.3, 2.0, 1.6, 1.1, 0, 0), new(-0.6, 1, 0, 0, 2.6, 10), new(0.9, 1.2, 1.4, 0.4, 0, 0),
    ];

    public static double LaserHalf => Rooms[Hall3].HalfLength - 0.06;

    public static (double X, double Y) At(Room room, double a, double c) => (room.X + a * Ux - c * Uy, room.Y + a * Uy + c * Ux);

    private static (double X, double Y) At(int room, double a, double c) => At(Rooms[room], a, c);

    public static (double A, double C) Local(Room room, double x, double y)
    {
        double dx = x - room.X, dy = y - room.Y;
        return (dx * Ux + dy * Uy, -dx * Uy + dy * Ux);
    }

    public static Room Zaal3 => Rooms[Hall3];
    public static (double X, double Y) LaserStart => At(Hall3, -1.3, -6.7);

    public static bool Inside(Room room, double x, double y, double margin = 0)
    {
        var (a, c) = Local(room, x, y);
        return Math.Abs(a) <= room.HalfLength + margin && Math.Abs(c) <= room.HalfWidth + margin;
    }

    public static bool InMuseum(double x, double y)
    {
        foreach (var room in Rooms)
            if (Inside(room, x, y)) return true;
        return false;
    }

    /// <summary>Where someone seen in this stage starts over.</summary>
    public static (double X, double Y) Back(int stage, bool disguised) => stage switch
    {
        Outside => (29.31, 740.73),
        Zaal1 => (62.57, 785.96),
        Pickpocket => (54.35, 764.56),
        Entrance => disguised ? (66.35, 803.22) : (83.98, 796.81),
        _ => LaserStart,
    };

    public static bool RowActive(HeistRow row, double seconds) => row.Off <= 0 || (seconds + row.Shift) % (row.On + row.Off) < row.On;

    /// <summary>The middle of the opening of a sweeping row, along the room.</summary>
    public static double GapAt(HeistRow row, double seconds) =>
        row.Gap <= 0 ? 0 : Math.Sin(seconds / row.Period * Math.PI * 2) * (LaserHalf - row.Gap / 2 - 0.3);

    /// <summary>
    /// The guards and cameras that watch this stage; returns how many were written.
    /// <paramref name="distracted"/> is the moment the companion tapped the window, negative when it did not.
    /// </summary>
    public static int Watchers(int stage, double seconds, double distracted, Span<HeistWatcher> into)
    {
        switch (stage)
        {
            case Outside:
                into[0] = Camera(0.25, 1, seconds);
                into[1] = Camera(0.5, -1, seconds + 1.7);
                var (qx, qy, tx, ty) = Walk(0.72);
                var (gx, gy) = (qx - ty * 3, qy + tx * 3);
                into[2] = new(gx, gy, Sweep(Math.Atan2(qy - gy, qx - gx), 1.1, 7, seconds + 3.4), 8.5, 0.5, false, false, 0);
                return 3;
            case Zaal1:
                into[0] = Patrol(Hall1, [(-3.4, -5.4), (3.4, -5.4), (3.4, 5.4), (-3.4, 5.4)], 1.15, 5.8, 0.9, seconds);
                return 1;
            case Entrance:
                into[0] = Distractable(seconds, distracted, At(Entreehal, 8.4, -3.9), Turn + Math.PI * 1.5,
                    t => Patrol(Entreehal, [(-7, 1.6), (7.5, 1.6)], 1.2, 6.2, 0.9, t));
                into[1] = Distractable(seconds, distracted, At(Entreehal, -2, -3.3), Turn + Math.PI * 1.5, Dozer);
                return 2;
            case Pickpocket:
                var (px, py) = At(Atrium, 1.0, 2.3);
                into[0] = new(px, py, Sweep(Turn + Math.PI, 1.4, 8, seconds), 5.5, 0.5, false, false, 0);
                return 1;
            default:
                return 0;
        }
    }

    private static double Sweep(double centre, double amplitude, double period, double seconds) =>
        centre + amplitude * Math.Sin(seconds * Math.PI * 2 / period);

    // the walk from the start of the mission to the fuse box, with the direction there
    private static (double X, double Y, double Tx, double Ty) Walk(double share)
    {
        const double ax = 29.31, ay = 740.73, dx = 54.35 - ax, dy = 764.56 - ay;
        var length = Math.Sqrt(dx * dx + dy * dy);
        return (ax + dx * share, ay + dy * share, dx / length, dy / length);
    }

    private static HeistWatcher Camera(double share, int side, double seconds)
    {
        var (qx, qy, tx, ty) = Walk(share);
        var (x, y) = (qx - ty * 5 * side, qy + tx * 5 * side);
        return new(x, y, Sweep(Math.Atan2(qy - y, qx - x), 0.95, 6, seconds), 10, 0.38, true, false, 0);
    }

    private static HeistWatcher Patrol(int room, ReadOnlySpan<(double A, double C)> points, double speed, double range, double look, double seconds)
    {
        var total = 0.0;
        for (var i = 0; i < points.Length; i++) total += Leg(points, i) / speed + CornerWait;
        var t = Math.Max(0, seconds) % total;
        for (var i = 0; ; i++)
        {
            var (fa, fc) = points[i % points.Length];
            var (ta, tc) = points[(i + 1) % points.Length];
            var (fx, fy) = At(room, fa, fc);
            var (tx, ty) = At(room, ta, tc);
            var heading = Math.Atan2(ty - fy, tx - fx);
            var walking = Leg(points, i % points.Length) / speed;
            if (t < walking)
                return new(fx + (tx - fx) * t / walking, fy + (ty - fy) * t / walking, heading, range, 0.5, false, false, speed);
            t -= walking;
            if (t < CornerWait || i >= points.Length) return new(tx, ty, heading + Math.Sin(t * 1.9) * look, range, 0.5, false, false, 0);
            t -= CornerWait;
        }
    }

    private static double Leg(ReadOnlySpan<(double A, double C)> points, int from)
    {
        var (a, b) = (points[from], points[(from + 1) % points.Length]);
        return Math.Sqrt((b.A - a.A) * (b.A - a.A) + (b.C - a.C) * (b.C - a.C));
    }

    // behind the desk: awake 3.4 s, then dozing 6.5 s
    private static HeistWatcher Dozer(double seconds)
    {
        var (x, y) = At(Entreehal, -2, -3.3);
        return new(x, y, Sweep(Turn + Math.PI / 2, 0.6, 7, seconds), 5.2, 0.55, false, Math.Max(0, seconds) % 9.9 >= 3.4, 0);
    }

    // to the window, look out, and back; the round goes on where it stopped
    private static HeistWatcher Distractable(double seconds, double at, (double X, double Y) window, double outward, Func<double, HeistWatcher> round)
    {
        if (at < 0 || seconds < at) return round(seconds);
        var start = round(at);
        double dx = window.X - start.X, dy = window.Y - start.Y, walk = Math.Sqrt(dx * dx + dy * dy) / WalkToWindow;
        var since = seconds - at;
        if (since >= DistractSeconds + walk) return round(seconds - DistractSeconds - walk);
        var back = since >= DistractSeconds;
        var share = walk <= 0 ? 1 : back ? 1 - (since - DistractSeconds) / walk : Math.Min(1, since / walk);
        var moving = back || since < walk;
        var heading = back ? Math.Atan2(-dy, -dx) : moving ? Math.Atan2(dy, dx) : outward;
        return start with { X = start.X + dx * share, Y = start.Y + dy * share, Angle = heading, Asleep = false, Speed = moving ? WalkToWindow : 0 };
    }

    public static bool Sees(in HeistWatcher w, double x, double y, bool disguised)
    {
        if (w.Asleep) return false;
        double dx = x - w.X, dy = y - w.Y, d = Math.Sqrt(dx * dx + dy * dy);
        if (d > w.Range * (disguised && !w.Camera ? Disguise : 1) || d < 0.5) return false;
        if (Math.Abs(Math.IEEERemainder(Math.Atan2(dy, dx) - w.Angle, Math.PI * 2)) > w.Half) return false;
        // inside the museum a guard does not look through a wall
        if (w.Camera || !InMuseum(w.X, w.Y)) return true;
        for (var k = 1; k <= 6; k++)
            if (!InMuseum(w.X + dx * k / 6, w.Y + dy * k / 6)) return false;
        return true;
    }
}
