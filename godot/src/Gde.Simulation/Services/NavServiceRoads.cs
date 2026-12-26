using Gde.Core;
using Gde.Police;
using Gde.World;

namespace Gde.Services;

/// <summary>Emergency routes over the road graph of the built world.</summary>
public sealed class NavServiceRoads(NavGraph graph) : IServiceRoads
{
    private readonly RoadRouter _router = new(graph);
    private readonly int[] _nodes = new int[256];

    public int Route(WorldPos from, WorldPos to, Span<WorldPos> points)
    {
        var start = _router.Nearest(from.X, from.Y, Access.Car);
        var goal = _router.Nearest(to.X, to.Y, Access.Car);
        if (start < 0 || goal < 0) return 0;
        var count = Math.Min(_router.Route(start, goal, Access.Car, _nodes), points.Length);
        for (var i = 0; i < count; i++)
        {
            var node = _router.Node(_nodes[i]);
            points[i] = new WorldPos(node.X, node.Y);
        }
        return count;
    }

    public bool TryRoadPoint(WorldPos near, out WorldPos point)
    {
        var id = _router.Nearest(near.X, near.Y, Access.Car);
        var node = id < 0 ? default : _router.Node(id);
        point = new WorldPos(node.X, node.Y);
        return id >= 0;
    }
}
