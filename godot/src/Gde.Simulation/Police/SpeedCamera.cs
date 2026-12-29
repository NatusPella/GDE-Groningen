using Gde.Core;
using Gde.World;

namespace Gde.Police;

/// <summary>Position is where it measures, on the road; Post where its pole stands, beside the road.</summary>
public readonly record struct SpeedCamera(WorldPos Position, double LimitKmh, WorldPos? Post = null, double Heading = 0);

public static class SpeedCameras
{
    private const int Count = 12;
    private const double Separation = 150, MinSpeedKmh = 50, MinLength = 20;

    /// <summary>Spreads cameras over the car roads. Depends on the roads only, so every session has the same posts.</summary>
    public static SpeedCamera[] Place(NavGraph graph)
    {
        var candidates = new List<(ulong Order, double X, double Y, double Limit, double Heading)>();
        foreach (var e in graph.Edges)
        {
            if ((e.Access & Access.Car) == 0 || e.Bridge || e.AgainstOneWay || e.SpeedMps * 3.6 < MinSpeedKmh || e.Length < MinLength) continue;
            var (a, b) = (graph.Nodes[e.From], graph.Nodes[e.To]);
            var (x, y) = ((a.X + b.X) / 2, (a.Y + b.Y) / 2);
            var order = new DeterministicRandom(unchecked((ulong)((long)Math.Round(x) * 73856093 ^ (long)Math.Round(y) * 19349663))).Next();
            candidates.Add((order, x, y, Math.Round(e.SpeedMps * 3.6), Math.Atan2(b.Y - a.Y, b.X - a.X)));
        }
        candidates.Sort();
        var cameras = new List<SpeedCamera>(Count);
        foreach (var c in candidates)
        {
            if (cameras.Count == Count) break;
            var at = new WorldPos(c.X, c.Y);
            if (cameras.TrueForAll(o => o.Position.DistanceTo(at) >= Separation)) cameras.Add(new SpeedCamera(at, c.Limit, Kerb(graph, at, c.Heading), c.Heading));
        }
        return [.. cameras];
    }

    // beside the road, never in a lane: the right hand side first, then further out, then the other side (flitspaal.js)
    private static WorldPos? Kerb(NavGraph graph, WorldPos at, double heading)
    {
        var (rx, ry) = (Math.Sin(heading), -Math.Cos(heading));
        foreach (var side in (ReadOnlySpan<double>)[1, -1])
        foreach (var out_ in (ReadOnlySpan<double>)[5, 6.5, 8])
        {
            var post = new WorldPos(at.X + rx * side * out_, at.Y + ry * side * out_);
            if (!OnLane(graph, post)) return post;
        }
        return null;
    }

    private static bool OnLane(NavGraph graph, WorldPos at)
    {
        foreach (var e in graph.Edges)
        {
            if ((e.Access & Access.Car) == 0 || e.Bridge) continue;
            var (a, b) = (graph.Nodes[e.From], graph.Nodes[e.To]);
            double dx = b.X - a.X, dy = b.Y - a.Y, l = dx * dx + dy * dy;
            var t = l < 1e-9 ? 0 : Math.Clamp(((at.X - a.X) * dx + (at.Y - a.Y) * dy) / l, 0, 1);
            double ex = at.X - a.X - dx * t, ey = at.Y - a.Y - dy * t;
            if (ex * ex + ey * ey < 4.5 * 4.5) return true;
        }
        return false;
    }
}
