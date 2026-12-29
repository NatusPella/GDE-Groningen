namespace Gde.Interiors;

/// <summary>A film room inside a real building: its centre, the way it looks (away from the front door) and its size.</summary>
public readonly record struct RealSet(long Building, double X, double Y, double Facing, double Width, double Depth, double Height);

/// <summary>
/// A scene that plays indoors plays in a real building near where it happens (game/js/realsets.js). The choice only
/// depends on the world, so every player gets the same building. Null when nothing near has a hall that is big enough.
/// </summary>
public static class RealSets
{
    public const double Reach = 60;
    private const int Candidates = 40;

    public static RealSet? Pick(double x, double y, IEnumerable<BuildingInfo> buildings, double width, double depth, double height)
    {
        static (double X, double Y) Middle(BuildingInfo b) => (b.Ring.Average(p => p.X), b.Ring.Average(p => p.Y));
        double Far(BuildingInfo b)
        {
            var (mx, my) = Middle(b);
            return Math.Sqrt((mx - x) * (mx - x) + (my - y) * (my - y));
        }
        foreach (var b in buildings.Where(b => b.Ring.Count > 2 && b.Height >= height && Far(b) <= Reach).OrderBy(Far).ThenBy(b => b.Id).Take(Candidates))
            foreach (var edge in Footprints.DoorEdges(b.Ring, b.Street, false, 2 * Footprints.DoorClear + 0.5).Take(4))
            {
                var frame = edge.Frame;
                if (Footprints.FindHall(b.Ring, frame, width, depth) is not { } hall) continue;
                var (u, v) = ((hall.U0 + hall.U1) / 2, (hall.V0 + hall.V1) / 2);
                var centre = frame.ToWorld(u, v);
                var inward = frame.ToWorld(u, v + 1);
                return new RealSet(b.Id, centre.X, centre.Y, Math.Atan2(inward.Y - centre.Y, inward.X - centre.X), hall.Width, hall.Depth, height);
            }
        return null;
    }
}
