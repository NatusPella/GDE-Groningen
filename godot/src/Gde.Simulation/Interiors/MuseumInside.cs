namespace Gde.Interiors;

/// <summary>A spot inside the museum: on the map and above (or below) the deck.</summary>
public readonly record struct MuseumSpot(double X, double Y, double Z);

/// <summary>
/// The floors of the Groninger Museum above and below the deck (#1976): the spiral stair in the entrance hall, the
/// galleries and corridors under water and the room up in the tower. Fixed data, the same for everyone, so nothing goes
/// over the wire: a player's height travels with the position. The ground floor itself is the hall of halls.bin.
/// Heights are metres above the deck.
/// </summary>
public static class MuseumInside
{
    /// <summary>One turn of the stair, so also the height between two floors.</summary>
    public const double Storey = 6.5;

    public const double Inner = 0.8, Outer = 2.5;

    /// <summary>Height of the rooms under water and of the room in the tower.</summary>
    public const double LowerHeight = 3.1, UpperHeight = 4.2;

    private const double Turn = -0.0806, Margin = 0.2, Level = 0.1, Reach = 0.7, Stride = 0.12;
    private static readonly double Ux = Math.Cos(Turn), Uy = Math.Sin(Turn);

    /// <summary>The entrance hall on the deck (HallPlans.MuseumRooms), where the stair starts.</summary>
    public static readonly HallRoom Entrance = new(86.25, 802.11, Ux, Uy, 9.5, 4.8, 6, false, "Entreehal");

    /// <summary>The axis of the stair.</summary>
    public static readonly (double X, double Y) Stair = (Entrance.X + 4.5 * Ux, Entrance.Y + 4.5 * Uy);

    /// <summary>A spot given from the stair axis: u metres east and v metres south, along the walls of the museum.</summary>
    public static (double X, double Y) At(double u, double v) => (Stair.X + u * Ux - v * Uy, Stair.Y + u * Uy + v * Ux);

    private static HallRoom Room(string name, double u0, double u1, double v0, double v1, double height)
    {
        var (x, y) = At((u0 + u1) / 2, (v0 + v1) / 2);
        return new HallRoom(x, y, Ux, Uy, (u1 - u0) / 2, (v1 - v0) / 2, height, false, name);
    }

    /// <summary>Under water: from the stair to the brick pavilion in the west and the pavilion in the east.</summary>
    public static readonly HallRoom[] Lower =
    [
        Room("Trappenhuis", -5, 5, -5, 5, LowerHeight),
        Room("Gang west", -50, -4, -2, 2, LowerHeight),
        Room("Waterzaal", -76, -49, -8, 8, LowerHeight),
        Room("Gang oost", 4, 33, -2, 2, LowerHeight),
        Room("Paviljoenzaal", 32, 56, -9, 9, LowerHeight),
    ];

    public static readonly HallRoom[] Upper = [Room("Torenzaal", -12, 5.5, -5.3, 5.3, UpperHeight)];

    /// <summary>The rooms of the floor at this height; none when it is no floor.</summary>
    public static IReadOnlyList<HallRoom> Rooms(double level) => level < -1 ? Lower : level > 1 ? Upper : [Entrance];

    /// <summary>The floor a height belongs to: under water, the deck or the tower.</summary>
    public static double Floor(double z) => Math.Clamp(Math.Round(z / Storey), -1, 1) * Storey;

    /// <summary>Somebody standing on a floor of the museum other than the deck, or on the stair between floors.</summary>
    public static bool Away(double x, double y, double z) =>
        Math.Abs(z) > Level && (OnStair(x, y, z) || Math.Abs(z - Floor(z)) <= Level && Has(Floor(z), x, y, 0));

    /// <summary>Whether the museum is under the water at this spot, so that whoever is deep down there is not swimming.</summary>
    public static bool Covers(double x, double y) => Radius(x, y) <= Outer || Has(-Storey, x, y, 0);

    public static bool OnStair(double x, double y, double z) =>
        Radius(x, y) <= Outer && Height(x, y, z) is { } h && Math.Abs(h - z) <= Reach;

    private static double Radius(double x, double y) =>
        Math.Sqrt((x - Stair.X) * (x - Stair.X) + (y - Stair.Y) * (y - Stair.Y));

    private static bool Has(double level, double x, double y, double margin)
    {
        foreach (var room in Rooms(level))
            if (room.Has(x, y, margin)) return true;
        return false;
    }

    /// <summary>
    /// The height of the stair at a spot: two turns, the mouth to the west on every floor, going down with the angle.
    /// Of the turns above each other the one nearest to <paramref name="near"/>; null past the top or the bottom.
    /// </summary>
    public static double? Height(double x, double y, double near)
    {
        double dx = x - Stair.X, dy = y - Stair.Y;
        var turn = Math.Atan2(-(dy * Ux - dx * Uy), -(dx * Ux + dy * Uy)) / Math.Tau;
        turn -= Math.Floor(turn);
        double? best = null;
        for (var k = -2; k <= 1; k++)
        {
            var h = -Storey * (turn + k);
            // a flat bit of landing past the top and the bottom step
            if (Math.Abs(h) > Storey + Reach) continue;
            h = Math.Clamp(h, -Storey, Storey);
            if (best is not { } b || Math.Abs(h - near) < Math.Abs(b - near)) best = h;
        }
        return best;
    }

    /// <summary>
    /// One step of a walker. Null: not the museum's business, the hall and the street decide. Otherwise where the walker
    /// ends up, which is where it was when a wall or a railing is in the way.
    /// </summary>
    /// <param name="open">Whether the stair may be taken from the deck.</param>
    public static MuseumSpot? Step(double x, double y, double z, double dx, double dy, bool open)
    {
        var stair = OnStair(x, y, z);
        var deck = !stair && Math.Abs(z) <= Level;
        if (deck && Radius(x + dx, y + dy) > Outer && Radius(x, y) > Outer) return null;
        // a swimmer in the canal or somebody on the roof is no visitor
        if (!stair && !deck && !(Math.Abs(z - Floor(z)) <= Level && Has(Floor(z), x, y, 0))) return null;

        var at = new MuseumSpot(x, y, z);
        // in small strides: near the axis the stair climbs fast
        var strides = Math.Max(1, (int)Math.Ceiling(Math.Sqrt(dx * dx + dy * dy) / Stride));
        double sx = dx / strides, sy = dy / strides;
        for (var i = 0; i < strides; i++)
            // sliding along what is in the way
            at = Move(at, sx, sy, open) ?? Move(at, sx, 0, open) ?? Move(at, 0, sy, open) ?? at;
        return at;
    }

    private static MuseumSpot? Move(MuseumSpot from, double dx, double dy, bool open)
    {
        if (dx == 0 && dy == 0) return null;
        double x = from.X + dx, y = from.Y + dy;
        var stair = OnStair(from.X, from.Y, from.Z);
        var radius = Radius(x, y);
        if (radius <= Outer)
        {
            if (radius < Inner || Height(x, y, from.Z) is not { } h || Math.Abs(h - from.Z) > Reach) return null;
            if (!stair && !open && Math.Abs(from.Z) <= Level) return null;
            return new MuseumSpot(x, y, h);
        }
        var level = Floor(from.Z);
        if (Math.Abs(from.Z - level) > (stair ? Reach : Level) || !Has(level, x, y, level == 0 ? 0.15 : Margin)) return null;
        return new MuseumSpot(x, y, level);
    }

    /// <summary>
    /// The camera behind a walker above or below the deck: as far back as the rooms let it (inside the stair well for
    /// somebody on the stair), and never through a floor.
    /// </summary>
    public static MuseumSpot Camera(double x, double y, double z, double yaw, double arm)
    {
        var stair = OnStair(x, y, z);
        var level = Floor(z);
        double bx = -Math.Sin(yaw), by = -Math.Cos(yaw), reach = 0;
        for (var d = 0.2; d <= arm; d += 0.2)
        {
            double px = x + bx * d, py = y + by * d;
            if (stair ? Radius(px, py) > Outer - 0.1 : !Has(level, px, py, 0.15)) break;
            reach = d;
        }
        var up = stair ? z + 2.6 : level + Math.Min(2.6, (level < 0 ? LowerHeight : UpperHeight) - 0.3);
        return new MuseumSpot(x + bx * reach, y + by * reach, up);
    }
}
