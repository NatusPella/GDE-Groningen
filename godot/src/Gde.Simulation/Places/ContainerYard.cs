using Gde.Vehicles;

namespace Gde.Places;

/// <summary>
/// The container terminal of M13 in the Eemshaven (containerplan.js): the quay with its crane and a fenced yard of
/// containers in four rows, each with its gap on another side, container 4471 in the last one. Fixed to the map, so
/// every player sees and bumps into the same without a message. Metres from the anchor on the east quay.
/// </summary>
public sealed class ContainerYard(Func<double, double, double> ground) : IWallSource
{
    public const double AnchorX = 18939.66, AnchorY = -25249.9;
    public const double BoxWidth = 2.44, BoxHeight = 2.6, FenceHeight = 2.2;
    /// <summary>The yard between its fences, and the north fence.</summary>
    public const double West = 12.7, East = 30.3, North = -44.5;

    /// <param name="Level">0 on the ground, 1 on top of another.</param>
    public readonly record struct Box(double X, double Y, double Length, int Colour, int Level = 0);

    public static readonly Box[] Boxes =
    [
        new(18.8, -40, 12.2, 0x2d6a86), new(18.8, -43, 12.2, 0xd55e00), new(16.3, -40.4, 6.1, 0x34562c, 1),
        new(19.1, -10, 12.2, 0xb8703a), new(16.05, -10, 6.1, 0x7a8c3a, 1),
        new(23.9, -17, 12.2, 0x8f2f2a), new(23.9, -17, 12.2, 0x5d6f7a, 1),
        new(16.05, -24, 6.1, 0xc99a3a), new(26.95, -24, 6.1, 0x3f6d5a),
        new(19.1, -31, 12.2, 0x7a8c3a), new(19.1, -31, 12.2, 0x8f2f2a, 1),
    ];

    /// <summary>West, north and east are closed; the south side is the way in.</summary>
    public static readonly (double Ax, double Ay, double Bx, double By)[] Fences =
        [(West, North, West, -6), (West, North, East, North), (East, North, East, -6)];

    public int Walls(double x, double y, double radius, Span<Obstacle> found)
    {
        var (dx, dy) = (x - AnchorX - 21.5, y - AnchorY + 25);
        if (dx * dx + dy * dy > (radius + 30) * (radius + 30)) return 0;
        var count = 0;
        foreach (var box in Boxes)
        {
            if (box.Level > 0 || count >= found.Length) continue;
            double bx = AnchorX + box.X, by = AnchorY + box.Y, half = box.Length / 2;
            found[count++] = new Obstacle(bx - half, by, bx + half, by, BoxWidth / 2, ground(bx, by) + BoxHeight);
        }
        foreach (var (ax, ay, bx, by) in Fences)
            if (count < found.Length)
                found[count++] = new Obstacle(AnchorX + ax, AnchorY + ay, AnchorX + bx, AnchorY + by, 0.1, ground(AnchorX + ax, AnchorY + ay) + FenceHeight);
        return count;
    }
}
