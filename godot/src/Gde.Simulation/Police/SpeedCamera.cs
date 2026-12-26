using Gde.Core;
using Gde.World;

namespace Gde.Police;

public readonly record struct SpeedCamera(WorldPos Position, double LimitKmh);

public static class SpeedCameras
{
    private const int Count = 12;
    private const double Separation = 150, MinSpeedKmh = 50, MinLength = 20;

    /// <summary>Spreads cameras over the car roads. Depends on the roads only, so every session has the same posts.</summary>
    public static SpeedCamera[] Place(NavGraph graph)
    {
        var candidates = new List<(ulong Order, double X, double Y, double Limit)>();
        foreach (var e in graph.Edges)
        {
            if ((e.Access & Access.Car) == 0 || e.Bridge || e.AgainstOneWay || e.SpeedMps * 3.6 < MinSpeedKmh || e.Length < MinLength) continue;
            var (a, b) = (graph.Nodes[e.From], graph.Nodes[e.To]);
            var (x, y) = ((a.X + b.X) / 2, (a.Y + b.Y) / 2);
            var order = new DeterministicRandom(unchecked((ulong)((long)Math.Round(x) * 73856093 ^ (long)Math.Round(y) * 19349663))).Next();
            candidates.Add((order, x, y, Math.Round(e.SpeedMps * 3.6)));
        }
        candidates.Sort();
        var cameras = new List<SpeedCamera>(Count);
        foreach (var c in candidates)
        {
            if (cameras.Count == Count) break;
            var at = new WorldPos(c.X, c.Y);
            if (cameras.TrueForAll(o => o.Position.DistanceTo(at) >= Separation)) cameras.Add(new SpeedCamera(at, c.Limit));
        }
        return [.. cameras];
    }
}
