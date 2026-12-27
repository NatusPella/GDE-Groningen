namespace Gde.Moves;

/// <summary>Something a walker cannot stand in: the box of a vehicle. Heading in radians, atan2(dy, dx) in the world frame.</summary>
public readonly record struct Solid(double X, double Y, double Heading, double HalfLength, double HalfWidth, double Bottom, double Top);

/// <summary>Rules of moving on foot that need no engine: solid vehicles, walls and where the camera may hang.</summary>
public static class OnFoot
{
    public const double Radius = 0.3;
    private const double CameraMargin = 0.3, CameraStep = 0.2, CameraNearest = 0.6;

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
    /// <param name="opened">The story opened the place the step goes to.</param>
    /// <param name="clear">No wall in the way.</param>
    /// <param name="canWalk">No wall in the way and ground to stand on.</param>
    public static bool StepAllowed(bool opened, bool clear, bool canWalk, bool inBuildingNow, bool canStandThere) =>
        opened || canWalk || inBuildingNow && (clear || canStandThere);

    /// <summary>
    /// How far behind the focus and how steeply the camera hangs: never past a wall and never inside a vehicle (over
    /// one is fine). Where there is no room it rises to look from above before it comes close.
    /// </summary>
    /// <param name="open">No wall between the focus and this distance along the arm at this pitch.</param>
    /// <param name="occupied">The camera would be inside something there.</param>
    public static (double Distance, double Pitch) CameraArm(double distance, double pitch, Func<double, double, bool> open,
        Func<double, double, bool>? occupied = null)
    {
        var wanted = Math.Min(distance, 3);
        var best = (Distance: 0.0, Pitch: pitch);
        for (var p = pitch; ; p = Math.Min(1.45, p + 0.25))
        {
            double reach = 0, seat = 0;
            var walled = false;
            for (var d = CameraStep; d <= distance + CameraMargin + 1e-9; d += CameraStep)
            {
                if (walled = !open(d, p)) break;
                reach = d;
                if (d <= distance + 1e-9 && !(occupied?.Invoke(d, p) ?? false)) seat = d;
            }
            var room = walled ? Math.Max(0, Math.Min(seat, reach - CameraMargin)) : seat >= distance - CameraStep ? distance : seat;
            if (occupied?.Invoke(room, p) ?? false) room = 0;
            if (room > best.Distance) best = (room, p);
            if (best.Distance >= wanted || p >= 1.45) break;
        }
        return (Math.Max(CameraNearest, best.Distance), best.Pitch);
    }

    /// <summary>Whether a point lies in one of the vehicles.</summary>
    public static bool Inside(double x, double y, double z, ReadOnlySpan<Solid> solids, double margin = 0.2)
    {
        foreach (ref readonly var s in solids)
        {
            if (z > s.Top + margin || z < s.Bottom - margin) continue;
            double dx = x - s.X, dy = y - s.Y, c = Math.Cos(s.Heading), n = Math.Sin(s.Heading);
            if (Math.Abs(dx * c + dy * n) < s.HalfLength + margin && Math.Abs(dy * c - dx * n) < s.HalfWidth + margin) return true;
        }
        return false;
    }
}
