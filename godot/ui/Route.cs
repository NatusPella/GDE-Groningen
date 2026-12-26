using System;
using System.Collections.Generic;
using Godot;

// The route to the waypoint the player set on the map: A* over the road polylines. Per player.
// Driving direction (one way) is not taken into account yet; the exported roads do not carry it.
public static class Route
{
    private static readonly List<Vector2> Nodes = new();
    private static readonly List<List<int>> Edges = new();

    public static Vector2? Goal { get; private set; }
    public static Vector2[] Path { get; private set; } = Array.Empty<Vector2>();

    // roads that share a point (rounded to a metre) are connected there
    public static void Build(IEnumerable<float[][]> roads)
    {
        Nodes.Clear();
        Edges.Clear();
        Clear();
        var ids = new Dictionary<(int, int), int>();
        int Node(float[] p)
        {
            var key = (Mathf.RoundToInt(p[0]), Mathf.RoundToInt(p[1]));
            if (ids.TryGetValue(key, out var id)) return id;
            ids[key] = id = Nodes.Count;
            Nodes.Add(new Vector2(p[0], p[1]));
            Edges.Add(new List<int>());
            return id;
        }
        foreach (var road in roads)
            for (var i = 0; i + 1 < road.Length; i++)
            {
                int a = Node(road[i]), b = Node(road[i + 1]);
                if (a == b) continue;
                Edges[a].Add(b);
                Edges[b].Add(a);
            }
    }

    public static void Clear()
    {
        Goal = null;
        Path = Array.Empty<Vector2>();
    }

    public static bool Set(Vector2 from, Vector2 goal)
    {
        Clear();
        if (Nodes.Count == 0) return false;
        var start = Nearest(from);
        var end = start; // the reachable node closest to the goal: the graph has loose pieces (courtyards, the edge of the area)
        var cost = new Dictionary<int, float> { [start] = 0 };
        var came = new Dictionary<int, int>();
        var open = new PriorityQueue<int, float>();
        open.Enqueue(start, 0);
        while (open.TryDequeue(out var at, out _))
        {
            if (Nodes[at].DistanceSquaredTo(goal) < Nodes[end].DistanceSquaredTo(goal)) end = at;
            if (Nodes[at].DistanceTo(goal) < 10) break;
            foreach (var next in Edges[at])
            {
                var total = cost[at] + Nodes[at].DistanceTo(Nodes[next]);
                if (cost.TryGetValue(next, out var known) && known <= total) continue;
                cost[next] = total;
                came[next] = at;
                open.Enqueue(next, total + Nodes[next].DistanceTo(goal));
            }
        }
        if (end == start || Nodes[end].DistanceTo(goal) > 120) return false;
        var path = new List<Vector2> { Nodes[end] };
        for (var at = end; came.TryGetValue(at, out var previous); at = previous) path.Add(Nodes[previous]);
        path.Reverse();
        Goal = goal;
        Path = path.ToArray();
        return true;
    }

    // Metres still to go along the route; drops the part the player has passed and ends it on arrival.
    public static float Follow(Vector2 player)
    {
        if (Goal == null) return 0;
        var best = 0;
        for (var i = 1; i < Path.Length; i++)
            if (Path[i].DistanceSquaredTo(player) < Path[best].DistanceSquaredTo(player)) best = i;
        if (best > 0) Path = Path[best..];
        var length = player.DistanceTo(Path[0]);
        for (var i = 0; i + 1 < Path.Length; i++) length += Path[i].DistanceTo(Path[i + 1]);
        if (player.DistanceTo(Goal.Value) < 15 || (Path.Length == 1 && length < 15))
        {
            Clear();
            GameState.Say("Je bent er");
        }
        return length;
    }

    private static int Nearest(Vector2 point)
    {
        var best = 0;
        for (var i = 1; i < Nodes.Count; i++)
            if (Nodes[i].DistanceSquaredTo(point) < Nodes[best].DistanceSquaredTo(point)) best = i;
        return best;
    }
}
