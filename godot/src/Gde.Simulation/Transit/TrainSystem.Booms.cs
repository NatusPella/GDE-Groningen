using Gde.Vehicles;

namespace Gde.Transit;

/// <summary>What a shut crossing does to the road: its booms stand in the way and the traffic waits at them.</summary>
public sealed partial class TrainSystem
{
    private const double LoweredFrom = 0.6, BoomHeight = 1.4, BoomNear = 30, StopBefore = 3.4;

    private readonly Dictionary<int, List<CrossingPost>> _booms = [];
    private readonly List<int> _shut = [];

    /// <summary>The lowered booms around a spot, as walls; <paramref name="ground"/> gives the height of the road.</summary>
    public int Booms(double x, double y, double radius, Span<Obstacle> found, Func<double, double, double> ground)
    {
        var count = 0;
        foreach (var i in _shut)
        {
            var site = _plan.Crossings[i];
            if (_barriers[i].Boom < LoweredFrom || Math.Abs(site.X - x) > radius + BoomNear || Math.Abs(site.Y - y) > radius + BoomNear) continue;
            if (!_booms.TryGetValue(i, out var posts)) _booms[i] = posts = CrossingLayout.Posts(site).FindAll(p => p.Boom);
            foreach (var p in posts)
            {
                if (count == found.Length) return count;
                double ex = p.X + Math.Cos(p.BoomAngle) * p.BoomLength, ey = p.Y + Math.Sin(p.BoomAngle) * p.BoomLength;
                if (Math.Min(p.X, ex) > x + radius || Math.Max(p.X, ex) < x - radius || Math.Min(p.Y, ey) > y + radius || Math.Max(p.Y, ey) < y - radius) continue;
                found[count++] = new Obstacle(p.X, p.Y, ex, ey, 0.1, ground(p.X, p.Y) + BoomHeight);
            }
        }
        return count;
    }

    /// <summary>
    /// Metres from a spot on a road, heading (<paramref name="fx"/>, <paramref name="fy"/>), to the stop line of a shut
    /// crossing ahead on that road, at most <paramref name="reach"/>; <see cref="double.MaxValue"/> when the way is free.
    /// </summary>
    public double StopAhead(double x, double y, double fx, double fy, double reach)
    {
        var best = double.MaxValue;
        foreach (var i in _shut)
        {
            var site = _plan.Crossings[i];
            if (Math.Abs(site.X - x) > reach + BoomNear || Math.Abs(site.Y - y) > reach + BoomNear) continue;
            foreach (var road in site.Roads)
            {
                double dx = Math.Cos(road.Angle), dy = Math.Sin(road.Angle), ahead = fx * dx + fy * dy;
                if (Math.Abs(ahead) < 0.8 || Math.Abs((y - road.Y) * dx - (x - road.X) * dy) > road.Width / 2 + 1.5) continue;
                var sign = ahead > 0 ? 1 : -1;
                var line = sign > 0 ? road.From - StopBefore : road.To + StopBefore;
                var distance = (line - ((x - road.X) * dx + (y - road.Y) * dy)) * sign;
                // past the line: drive on and clear the track
                if (distance > -0.5 && distance <= reach && distance < best) best = distance;
            }
        }
        return best;
    }
}
