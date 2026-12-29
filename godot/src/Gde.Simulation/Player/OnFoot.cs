namespace Gde.Moves;

/// <summary>Something a walker cannot stand in: the box of a vehicle. Heading in radians, atan2(dy, dx) in the world frame.</summary>
public readonly record struct Solid(double X, double Y, double Heading, double HalfLength, double HalfWidth, double Bottom, double Top);

/// <summary>Rules of moving on foot that need no engine: solid vehicles, walls and where the camera may hang.</summary>
public static class OnFoot
{
    public const double Radius = 0.3;

    /// <summary>
    /// Moves a walker at height z out of every vehicle, by the shortest way. <paramref name="around"/> adds a small step
    /// sideways at the front or back of a vehicle, so that somebody who steers by a route walks round it.
    /// </summary>
    public static bool PushOut(ref double x, ref double y, double z, ReadOnlySpan<Solid> solids, double radius = Radius, double around = 0)
    {
        var pushed = false;
        // twice: between two vehicles the way out of one may lead into the other
        for (var pass = 0; pass < 2; pass++)
            foreach (ref readonly var s in solids)
            {
                double halfLength = s.HalfLength + radius, halfWidth = s.HalfWidth + radius;
                double dx = x - s.X, dy = y - s.Y;
                if (Math.Abs(dx) > halfLength + halfWidth || Math.Abs(dy) > halfLength + halfWidth || z > s.Top || z < s.Bottom - 1) continue;
                double c = Math.Cos(s.Heading), n = Math.Sin(s.Heading);
                double along = dx * c + dy * n, side = dy * c - dx * n;
                double inAlong = halfLength - Math.Abs(along), inSide = halfWidth - Math.Abs(side);
                if (inAlong <= 1e-9 || inSide <= 1e-9) continue;
                if (inSide <= inAlong) side = side < 0 ? -halfWidth : halfWidth;
                else
                {
                    along = along < 0 ? -halfLength : halfLength;
                    side += side < 0 ? -around : around;
                }
                (x, y) = (s.X + along * c - side * n, s.Y + along * n + side * c);
                pushed = true;
            }
        return pushed;
    }

    /// <summary>
    /// Whether a step is allowed. Walls stop everybody, also who stands in a footprint: a neighbouring or
    /// overlapping building at a front door counts as one, and that is no way into the house. In a footprint the
    /// ground itself is no obstacle, and whoever is in a building that a mission opened may walk out to open ground.
    /// </summary>
    /// <param name="clear">No wall in the way.</param>
    /// <param name="inBuildingNow">The walker stands in a footprint.</param>
    /// <param name="inBuildingAhead">The step ends, a little further on, in a footprint.</param>
    /// <param name="canStandAhead">Open ground there.</param>
    public static bool StepAllowed(bool clear, bool inBuildingNow, bool inBuildingAhead, bool canStandAhead) =>
        inBuildingNow ? clear || canStandAhead : clear && !inBuildingAhead;

    /// <summary>
    /// The height the camera has to be at: its own, or just above the vehicle it would otherwise hang in.
    /// </summary>
    public static double AboveVehicles(double x, double y, double z, ReadOnlySpan<Solid> solids, double margin = 0.35)
    {
        // twice: above one vehicle there may be a higher one
        for (var pass = 0; pass < 2; pass++)
            foreach (ref readonly var s in solids)
            {
                if (z >= s.Top + margin || z < s.Bottom - margin) continue;
                double dx = x - s.X, dy = y - s.Y, c = Math.Cos(s.Heading), n = Math.Sin(s.Heading);
                if (Math.Abs(dx * c + dy * n) < s.HalfLength + margin && Math.Abs(dy * c - dx * n) < s.HalfWidth + margin) z = s.Top + margin;
            }
        return z;
    }
}
