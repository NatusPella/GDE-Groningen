using Gde.Core;

namespace Gde.Transit;

/// <summary>A door on the outside of a standing vehicle, with the direction out of it.</summary>
public readonly record struct Door(double X, double Y, double OutX, double OutY);

/// <summary>Where one traveller is: <see cref="Seen"/> false once inside the bus or gone.</summary>
public readonly record struct Traveller(double X, double Y, double Heading, bool Walking, bool Seen);

/// <summary>
/// People at stops and platforms who get on and off (game/js/boarding.js). Only picture, and all of it follows from
/// the place, the clock and the time the vehicle stands, so every player sees the same without anything sent.
/// </summary>
public static class Boarding
{
    public const double WalkSpeed = 1.5, Gap = 0.55, InAfter = 1.2, Away = 6, Lingers = 2.5;

    /// <summary>A number in [0, 1) that is fixed for this seed and index.</summary>
    public static double Roll(long seed, int index)
    {
        var x = unchecked((ulong)seed * 0x9E3779B97F4A7C15UL + (ulong)index * 0xBF58476D1CE4E5B9UL);
        x = unchecked((x ^ (x >> 30)) * 0xBF58476D1CE4E5B9UL);
        x = unchecked((x ^ (x >> 27)) * 0x94D049BB133111EBUL);
        return ((x ^ (x >> 31)) >> 11) * (1.0 / (1UL << 53));
    }

    /// <summary>The seed of a stop or platform during one quarter of an hour, so the number waiting does not jump.</summary>
    public static long Seed(double x, double y, int day, double hour) =>
        unchecked(((long)Math.Round(x) * 73_856_093) ^ ((long)Math.Round(y) * 19_349_663) ^ ((day * 96L + (int)(hour * 4)) * 83_492_791));

    public static int Waiting(long seed, int most) => (int)(Roll(seed, 0) * (most + 1));

    /// <summary>A waiting spot beside an anchor, along the kerb and away from it.</summary>
    public static (double X, double Y) Spot(long seed, int index, double x, double y, double alongX, double alongY, double awayX, double awayY)
    {
        var along = (index - 2) * 0.9 + (Roll(seed, 2 * index + 1) - 0.5) * 0.5;
        var away = 0.3 + Roll(seed, 2 * index + 2) * 1.1;
        return (x + alongX * along + awayX * away, y + alongY * along + awayY * away);
    }

    private static Traveller Walk(double fromX, double fromY, double toX, double toY, double time)
    {
        double dx = toX - fromX, dy = toY - fromY, length = Math.Sqrt(dx * dx + dy * dy);
        var k = length > 0 ? Math.Clamp(time * WalkSpeed / length, 0, 1) : 1;
        return new Traveller(fromX + dx * k, fromY + dy * k, Math.Atan2(dy, dx), k > 0 && k < 1, true);
    }

    /// <summary>Someone who walks from their spot into a door, <paramref name="since"/> seconds after the vehicle stopped.</summary>
    public static Traveller GettingOn(Door door, (double X, double Y) spot, int turn, double since)
    {
        var time = since - InAfter - turn * Gap;
        var walked = Walk(spot.X, spot.Y, door.X, door.Y, Math.Max(0, time));
        var there = Math.Sqrt((door.X - spot.X) * (door.X - spot.X) + (door.Y - spot.Y) * (door.Y - spot.Y)) / WalkSpeed;
        return walked with { Seen = time < there };
    }

    /// <summary>Someone who comes out of a door and walks off.</summary>
    public static Traveller GettingOff(Door door, long seed, int turn, double since)
    {
        var time = since - 0.3 - turn * Gap;
        var side = (Roll(seed, 100 + turn) - 0.5) * 3;
        var walked = Walk(door.X, door.Y, door.X + door.OutX * Away - door.OutY * side, door.Y + door.OutY * Away + door.OutX * side, Math.Max(0, time));
        return walked with { Seen = time >= 0 && time < Away / WalkSpeed + Lingers };
    }
}
