using System.Text.Json;
using Gde.World;

namespace Gde.Traffic;

/// <summary>Right of way of one road where it arrives at a junction (RULES in game/js/junctions.js).</summary>
public enum ArmRule : byte { Free, Signal, Priority, Yield, Exit, Right, Unknown = 255 }

/// <summary>
/// What the built tiles know about junctions and road classes and <see cref="NavGraph"/> does not carry:
/// the JUNCTIONS section (the model the JavaScript game's markings, lights and traffic share) joined to
/// the NAV rows on their road id. Without it the traffic falls back to right before left by speed class.
/// </summary>
public sealed class TrafficMap
{
    private readonly Dictionary<(long, long, long, long), (int Road, byte Rank)> _segments = [];
    private readonly Dictionary<((long, long), int), (ArmRule Rule, float Stop)> _arms = [];

    public static (long, long) Key(double x, double y) => ((long)Math.Round(x * 10), (long)Math.Round(y * 10));

    public void AddSegment(NavNode a, NavNode b, int road, byte rank)
    {
        var (p, q) = (Key(a.X, a.Y), Key(b.X, b.Y));
        _segments[(p.Item1, p.Item2, q.Item1, q.Item2)] = (road, rank);
        _segments[(q.Item1, q.Item2, p.Item1, p.Item2)] = (road, rank);
    }

    public void AddArm(NavNode node, int road, ArmRule rule, double stop) => _arms[(Key(node.X, node.Y), road)] = (rule, (float)stop);

    /// <summary>Road id and class rank (major 3, normal 2, minor 1, other 0) of a segment, or (-1, fallback).</summary>
    public (int Road, byte Rank) Segment(NavNode a, NavNode b, byte fallbackRank)
    {
        var (p, q) = (Key(a.X, a.Y), Key(b.X, b.Y));
        return _segments.TryGetValue((p.Item1, p.Item2, q.Item1, q.Item2), out var s) ? s : (-1, fallbackRank);
    }

    public (ArmRule Rule, float Stop) Arm(NavNode node, int road) =>
        _arms.TryGetValue((Key(node.X, node.Y), road), out var arm) ? arm : (ArmRule.Unknown, 4f);

    /// <summary>Adds the road classes and junction arms of one tile.</summary>
    public void Add(TileContent tile)
    {
        foreach (var row in tile.Roads) AddSegment(row.A, row.B, row.Road, row.Rank);
        if (tile.Junctions is not { } junctions) return;
        for (var r = 0; r < junctions.Rows; r++)
        {
            if (junctions.Points("p", r) is not [var p, ..] || junctions.Get("a", r) is not JsonElement arms) continue;
            foreach (var arm in arms.EnumerateArray())
            {
                // [road id, vertex, direction, rule, stop (m), enters]
                if (arm[5].GetInt32() == 0) continue;
                AddArm(new NavNode(p.X, p.Y), arm[0].GetInt32(), (ArmRule)arm[3].GetInt32(), arm[4].GetDouble());
            }
        }
    }

    public static TrafficMap Load(string worldDirectory, IEnumerable<string>? tileKeys = null)
    {
        var index = WorldIndex.Open(worldDirectory);
        var keys = tileKeys?.ToHashSet();
        var map = new TrafficMap();
        foreach (var tile in WorldIndex.Read((keys is null ? index.Core : index.Tiles.Values.Where(t => keys.Contains(t.Key))).OrderBy(t => (t.I, t.J))))
            map.Add(tile);
        return map;
    }
}
