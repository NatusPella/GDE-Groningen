namespace Gde.Traffic;

/// <summary>One road over the rails: the line of the road, the stretch From..To that the track takes, and its width.</summary>
public readonly record struct CrossingRoadArea(int Crossing, double X, double Y, double Angle, double From, double To, double Width);

/// <summary>The level crossings as whoever moves over a road sees them.</summary>
public interface ILevelCrossings
{
    IReadOnlyList<CrossingRoadArea> Roads { get; }
    /// <summary>Lamps flashing or booms not fully up: nobody may enter.</summary>
    bool Closed(int crossing);
}

public static class CrossingGate
{
    /// <summary>Metres before the track where the posts stand, plus room to stop in front of them.</summary>
    public const double StopBefore = 4.6;
    private const double Edge = 3, Beside = 3;

    /// <summary>Whether a step from one spot to the next goes into a closed crossing from outside it.</summary>
    public static bool Entering(ILevelCrossings crossings, double x, double y, double toX, double toY)
    {
        var roads = crossings.Roads;
        for (var i = 0; i < roads.Count; i++)
        {
            var r = roads[i];
            if (Math.Abs(r.X - x) > 150 || Math.Abs(r.Y - y) > 150) continue;
            var (dy, dx) = Math.SinCos(r.Angle);
            if (Inside(r, dx, dy, x, y) || !Inside(r, dx, dy, toX, toY) || !crossings.Closed(r.Crossing)) continue;
            return true;
        }
        return false;
    }

    private static bool Inside(in CrossingRoadArea r, double dx, double dy, double x, double y)
    {
        var u = (x - r.X) * dx + (y - r.Y) * dy;
        var v = (y - r.Y) * dx - (x - r.X) * dy;
        return u > r.From - Edge && u < r.To + Edge && Math.Abs(v) < r.Width / 2 + Beside;
    }
}
