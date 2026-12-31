using Gde.World;

namespace Gde.Baker;

/// <summary>
/// Water the world calls a natural pond while it cannot have a grassy bank with reed: a basin in a paved square (the Grote
/// Markt) and the small ends of a quayed canal beside a bridge or a building (round the museum). It gets a stone edge.
/// </summary>
internal static class StoneEdges
{
    private const double EndArea = 400, EndGap = 8;

    public static bool Has(string kind, Point[] pond, IEnumerable<Point[]> quays, IEnumerable<Point[]> squares)
    {
        if (kind != "vijver" || pond.Length < 3) return false;
        double x = pond.Average(p => p.X), y = pond.Average(p => p.Y);
        if (squares.Any(s => InSquare(s, x, y))) return true;
        return Area(pond) < EndArea && quays.Any(q => pond.Any(p => Near(q, p)));
    }

    /// <summary>Whether a point lies in a paved square: a pedestrian way that closes on itself.</summary>
    public static bool InSquare(Point[] way, double x, double y) => way.Length > 3 && way[0] == way[^1] && DetailMap.Inside(x, y, way);

    private static bool Near(Point[] ring, Point p)
    {
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
            if (DetailMap.SegmentDistance2(p.X, p.Y, ring[j], ring[i]) < EndGap * EndGap) return true;
        return false;
    }

    private static double Area(Point[] ring)
    {
        double sum = 0;
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++) sum += ring[j].X * ring[i].Y - ring[i].X * ring[j].Y;
        return Math.Abs(sum) / 2;
    }
}
