using System.Text.Json;

namespace Gde.Shipping;

public enum ShipKind { Freighter, Container, Tanker, Tug }

public readonly record struct SeaShip(int Id, ShipKind Kind, double X, double Y, double Heading, double Length, double Width, int Colour);

/// <summary>
/// Sea going ships on the Wad and the Eems (game/js/zeeschepen.js). Unlike the JavaScript game they are no spawned
/// vehicles: each sails up and down a way of the water network by the clock, so nothing pops up in view and every
/// player sees the same ships without a message.
/// </summary>
public sealed class SeaShips
{
    public const double Speed = 4.5;
    private readonly (double[] X, double[] Y, double[] At)[] _lanes;

    private SeaShips((double[], double[], double[])[] lanes) => _lanes = lanes;

    public int Lanes => _lanes.Length;
    public double LaneLength(int lane) => _lanes[lane].At[^1];

    public static SeaShips Load(string vaarnetPath, string waysPath) => Parse(File.ReadAllText(vaarnetPath), File.ReadAllText(waysPath));

    /// <summary>The ways are pairs of harbour names of the network (data-src/shipping/ways.json).</summary>
    public static SeaShips Parse(string json, string ways)
    {
        using var document = JsonDocument.Parse(json);
        var root = document.RootElement;
        var nodes = root.GetProperty("nodes").EnumerateArray().Select(n => (X: n[0].GetDouble(), Y: n[1].GetDouble())).ToArray();
        var edges = new List<(int To, double Length, JsonElement Points, bool Back)>[nodes.Length];
        for (var i = 0; i < nodes.Length; i++) edges[i] = [];
        foreach (var e in root.GetProperty("edges").EnumerateArray())
        {
            int a = e[0].GetInt32(), b = e[1].GetInt32();
            var length = e[2].GetDouble();
            var points = e.GetArrayLength() > 5 ? e[5] : default;
            edges[a].Add((b, length, points, false));
            edges[b].Add((a, length, points, true));
        }

        var hubs = root.GetProperty("hubs");
        var lanes = new List<(double[], double[], double[])>();
        foreach (var way in JsonSerializer.Deserialize<string[][]>(ways)!)
        {
            string from = way[0], to = way[1];
            if (!hubs.TryGetProperty(from, out var a) || !hubs.TryGetProperty(to, out var b)) continue;
            int start = a.GetInt32(), goal = b.GetInt32();
            var cost = new double[nodes.Length];
            Array.Fill(cost, double.PositiveInfinity);
            var came = new (int Node, int Edge)[nodes.Length];
            var queue = new PriorityQueue<int, double>();
            cost[start] = 0;
            queue.Enqueue(start, 0);
            while (queue.TryDequeue(out var node, out var at) && node != goal)
            {
                if (at > cost[node]) continue;
                for (var i = 0; i < edges[node].Count; i++)
                {
                    var e = edges[node][i];
                    if (at + e.Length >= cost[e.To]) continue;
                    (cost[e.To], came[e.To]) = (at + e.Length, (node, i));
                    queue.Enqueue(e.To, cost[e.To]);
                }
            }
            if (double.IsPositiveInfinity(cost[goal])) continue;

            var path = new List<(double X, double Y)>();
            var steps = new Stack<(int Node, int Edge)>();
            for (var n = goal; n != start; n = came[n].Node) steps.Push(came[n]);
            foreach (var (node, index) in steps)
            {
                var e = edges[node][index];
                // delta encoded decimetres
                var points = new List<(double, double)>();
                if (e.Points.ValueKind == JsonValueKind.Array)
                {
                    double x = 0, y = 0;
                    for (var i = 0; i + 1 < e.Points.GetArrayLength(); i += 2)
                    {
                        x += e.Points[i].GetDouble();
                        y += e.Points[i + 1].GetDouble();
                        points.Add((x / 10, y / 10));
                    }
                }
                if (e.Back) points.Reverse();
                path.Add(nodes[node]);
                path.AddRange(points);
            }
            path.Add(nodes[goal]);
            var along = new double[path.Count];
            for (var i = 1; i < path.Count; i++)
                along[i] = along[i - 1] + Math.Sqrt(Math.Pow(path[i].X - path[i - 1].X, 2) + Math.Pow(path[i].Y - path[i - 1].Y, 2));
            lanes.Add(([.. path.Select(p => p.X)], [.. path.Select(p => p.Y)], along));
        }
        return new SeaShips([.. lanes]);
    }

    /// <summary>The ships within reach, one about every five kilometres of a way; returns how many were written.</summary>
    public int Near(int day, double daySeconds, double x, double y, double reach, Span<SeaShip> into)
    {
        var count = 0;
        for (var lane = 0; lane < _lanes.Length; lane++)
        {
            var (xs, ys, at) = _lanes[lane];
            var length = at[^1];
            if (length < 500) continue;
            var ships = Math.Max(1, (int)(length / 5000));
            for (var n = 0; n < ships && count < into.Length; n++)
            {
                var t = (day * 1440.0 + daySeconds) * Speed + 2 * length * (n + lane * 0.31) / ships;
                t %= 2 * length;
                var back = t > length;
                var along = back ? 2 * length - t : t;
                var i = Array.BinarySearch(at, along);
                if (i < 0) i = ~i;
                i = Math.Clamp(i, 1, at.Length - 1);
                var span = at[i] - at[i - 1];
                var k = span > 0 ? (along - at[i - 1]) / span : 0;
                double dx = xs[i] - xs[i - 1], dy = ys[i] - ys[i - 1];
                var id = lane * 10 + n;
                var kind = (ShipKind)((id * 7 + 1) % 4);
                var (ship, width) = kind switch { ShipKind.Container => (96.0, 15.0), ShipKind.Tanker => (80.0, 13.0), ShipKind.Tug => (22.0, 7.0), _ => (60.0, 10.0) };
                // ships that meet pass each other on the right
                var side = width * 0.8 * (back ? -1 : 1);
                var norm = Math.Max(1e-9, Math.Sqrt(dx * dx + dy * dy));
                var px = xs[i - 1] + dx * k - dy / norm * side;
                var py = ys[i - 1] + dy * k + dx / norm * side;
                if (Math.Abs(px - x) > reach || Math.Abs(py - y) > reach) continue;
                into[count++] = new SeaShip(id, kind, px, py, Math.Atan2(dy, dx) + (back ? Math.PI : 0), ship, width, (id * 3 + 2) % 5);
            }
        }
        return count;
    }
}
