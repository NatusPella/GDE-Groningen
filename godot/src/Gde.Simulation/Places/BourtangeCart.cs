using Gde.Vehicles;

namespace Gde.Places;

/// <summary>
/// The horse and cart on the market square of Bourtange (#1221): a slow round that follows from the tick count and the
/// hour, so it stands on the same spot for every player. Walkers and cars bump into it.
/// </summary>
public sealed class BourtangeCart(Func<long> tick, Func<double> hour) : IWallSource
{
    public const double X = 42470, Y = 22806, Round = 9.5;
    private const double Speed = 1.1, Rear = 2.4, Nose = 2.6, HalfWidth = 0.75;

    public static bool Out(double hour) => hour is >= 9 and <= 20;

    /// <summary>Where the pivot under the shafts is and which way the horse looks (radians, 0 is east).</summary>
    public static (double X, double Y, double Heading) At(long tick)
    {
        var angle = tick * Gde.Core.Simulation.TickSeconds * Speed / Round % Math.Tau;
        return (X + Math.Cos(angle) * Round, Y + Math.Sin(angle) * Round, angle + Math.PI / 2);
    }

    public int Walls(double x, double y, double radius, Span<Obstacle> found)
    {
        if (found.Length == 0 || Math.Abs(x - X) > Round + Nose + radius || Math.Abs(y - Y) > Round + Nose + radius || !Out(hour()))
            return 0;
        var (cx, cy, heading) = At(tick());
        double dx = Math.Cos(heading), dy = Math.Sin(heading);
        double ax = cx - dx * Rear, ay = cy - dy * Rear, bx = cx + dx * Nose, by = cy + dy * Nose;
        double sx = bx - ax, sy = by - ay, u = Math.Clamp(((x - ax) * sx + (y - ay) * sy) / (sx * sx + sy * sy), 0, 1);
        var reach = radius + HalfWidth;
        if (Math.Pow(x - ax - u * sx, 2) + Math.Pow(y - ay - u * sy, 2) > reach * reach) return 0;
        found[0] = new Obstacle(ax, ay, bx, by, HalfWidth, 2);
        return 1;
    }
}
