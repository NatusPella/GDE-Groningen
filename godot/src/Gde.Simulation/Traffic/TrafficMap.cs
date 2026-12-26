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
    private const int JunctionSection = 9, NavSection = 13;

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

    public static TrafficMap Load(string worldDirectory, IEnumerable<string>? tileKeys = null)
    {
        using var index = JsonDocument.Parse(File.ReadAllText(Path.Combine(worldDirectory, "index.json")));
        var root = index.RootElement;
        var map = new TrafficMap();
        foreach (var key in tileKeys ?? root.GetProperty("cityTiles").EnumerateArray().Select(k => k.GetString()!))
        {
            var tile = root.GetProperty("tiles").GetProperty(key);
            var pack = root.GetProperty("packs").GetProperty(tile.GetProperty("pack").GetString()!).GetProperty("file").GetString()!;
            var blob = new byte[tile.GetProperty("len").GetInt32()];
            using (var f = File.OpenRead(Path.Combine(worldDirectory, pack)))
            {
                f.Position = tile.GetProperty("off").GetInt64();
                f.ReadExactly(blob);
            }
            var tables = Gdt.ReadTile(blob);
            if (tables.TryGetValue(NavSection, out var nav))
                for (var r = 0; r < nav.Rows; r++)
                {
                    var p = nav.Points("p", r);
                    if (p.Length < 2) continue;
                    byte rank = nav.Text("cls", r) switch { "major" => 3, "normal" => 2, "minor" => 1, _ => 0 };
                    map.AddSegment(new NavNode(p[0].X, p[0].Y), new NavNode(p[^1].X, p[^1].Y), (int)nav.Number("g", r, -1), rank);
                }
            if (!tables.TryGetValue(JunctionSection, out var junctions)) continue;
            for (var r = 0; r < junctions.Rows; r++)
            {
                if (junctions.Points("p", r) is not [var p, ..] || junctions.Get("a", r) is not JsonElement arms) continue;
                foreach (var arm in arms.EnumerateArray())
                {
                    // [road id, vertex, direction, rule, stop (m), enters]
                    if (arm[5].GetInt32() == 0) continue;
                    map.AddArm(new NavNode(p.X, p.Y), arm[0].GetInt32(), (ArmRule)arm[3].GetInt32(), arm[4].GetDouble());
                }
            }
        }
        return map;
    }
}
