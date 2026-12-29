using Gde.World;

namespace Gde.Game.Living;

/// <summary>Where the benches of the loaded near tiles stand, for sitting down (world metres).</summary>
public sealed class BenchIndex
{
    // heading is the way somebody on the bench looks, as the walker turns
    private readonly Dictionary<object, (double X, double Y, double Heading)[]> _cells = [];

    public void Add(object cell, double x, double y, InstanceKind kind, Instance[] items)
    {
        if (kind == InstanceKind.Bench) _cells[cell] = [.. items.Select(i => (x + i.X, y + i.Z, (double)i.Yaw))];
    }

    public void Remove(object cell) => _cells.Remove(cell);

    public (double X, double Y, double Heading)? Nearest(double x, double y, double reach)
    {
        (double, double, double)? best = null;
        var closest = reach * reach;
        foreach (var benches in _cells.Values)
            foreach (var (bx, by, heading) in benches)
                if ((bx - x) * (bx - x) + (by - y) * (by - y) is var d && d <= closest) (best, closest) = ((bx, by, heading), d);
        return best;
    }
}
