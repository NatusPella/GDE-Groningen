namespace Gde.World;

/// <summary>One row of track: its points and the height of the rail above street level at each.</summary>
public sealed record RailRow(Point[] Points, double[] Heights);

/// <summary>
/// The continuous viaduct (game/js/railvalley.js): between two stretches of deck the profile lets the track sink to the
/// ground; a railway in a town does not, so such a dip is filled to one deck. Not where a platform, a crossing, a road at
/// street level or a building is in the way.
/// </summary>
public static class RailValleys
{
    public const double DeckZ = 2.6, LongestDip = 600, TopReach = 250;

    private sealed class Node(long key, double x, double y)
    {
        public readonly long Key = key;
        public readonly double X = x, Y = y;
        public readonly List<long> Neighbours = [];
        public readonly List<(RailRow Row, int Index)> Refs = [];
        public double Z => Refs.Max(r => r.Row.Heights[r.Index]);
    }

    private static long Key(Point p) => ((long)Math.Round(p.X * 2) << 32) ^ (uint)(int)Math.Round(p.Y * 2);

    /// <summary>Raises the heights in place and returns how many dips were filled. <paramref name="blocked"/>: something under the deck.</summary>
    public static int Fill(IReadOnlyList<RailRow> rows, Func<double, double, bool> blocked)
    {
        var total = 0;
        // the second track of a pair gets its high end only once the first is filled
        for (var round = 0; round < 4; round++)
        {
            var filled = Round(rows, blocked);
            total += filled;
            if (filled == 0) break;
        }
        return total;
    }

    private static int Round(IReadOnlyList<RailRow> rows, Func<double, double, bool> blocked)
    {
        var nodes = new Dictionary<long, Node>();
        Node At(Point p)
        {
            var key = Key(p);
            if (!nodes.TryGetValue(key, out var node)) nodes[key] = node = new Node(key, p.X, p.Y);
            return node;
        }
        foreach (var row in rows)
            for (var i = 0; i < row.Points.Length; i++)
            {
                var node = At(row.Points[i]);
                node.Refs.Add((row, i));
                if (i == 0) continue;
                var previous = At(row.Points[i - 1]);
                if (previous == node || node.Neighbours.Contains(previous.Key)) continue;
                node.Neighbours.Add(previous.Key);
                previous.Neighbours.Add(node.Key);
            }

        // chains from end to end; a switch ends a chain
        var walked = new HashSet<(long, long)>();
        static (long, long) Edge(long a, long b) => a < b ? (a, b) : (b, a);
        List<Node> Walk(Node start, long first)
        {
            var chain = new List<Node> { start };
            var previous = start;
            var node = nodes[first];
            walked.Add(Edge(start.Key, first));
            while (true)
            {
                chain.Add(node);
                if (node.Neighbours.Count != 2) break;
                var next = node.Neighbours[0] == previous.Key ? node.Neighbours[1] : node.Neighbours[0];
                if (!walked.Add(Edge(node.Key, next))) break;
                (previous, node) = (node, nodes[next]);
            }
            return chain;
        }
        var chains = new List<List<Node>>();
        foreach (var ends in (ReadOnlySpan<bool>)[true, false])
            foreach (var node in nodes.Values)
            {
                if (ends && node.Neighbours.Count == 2) continue;
                foreach (var next in node.Neighbours)
                    if (!walked.Contains(Edge(node.Key, next))) chains.Add(Walk(node, next));
            }

        var count = 0;
        foreach (var chain in chains)
        {
            var z = chain.Select(n => n.Z).ToArray();
            var s = new double[chain.Count];
            for (var i = 1; i < chain.Count; i++)
                s[i] = s[i - 1] + Math.Sqrt(Math.Pow(chain[i].X - chain[i - 1].X, 2) + Math.Pow(chain[i].Y - chain[i - 1].Y, 2));
            for (var i = 1; i < chain.Count - 1;)
            {
                if (z[i] >= DeckZ || z[i - 1] < DeckZ) { i++; continue; }
                var j = i;
                while (j < chain.Count - 1 && z[j] < DeckZ) j++;
                if (z[j] >= DeckZ && s[j] - s[i - 1] <= LongestDip && !Obstructed(chain, s, i, j - 1, blocked))
                {
                    // from the top on one side to the top on the other, so the deck does not sag to the threshold first
                    int left = i - 1, right = j;
                    while (left > 0 && z[left - 1] >= z[left] && s[i - 1] - s[left - 1] <= TopReach) left--;
                    while (right < chain.Count - 1 && z[right + 1] >= z[right] && s[right + 1] - s[j] <= TopReach) right++;
                    for (var q = left; q <= right; q++)
                    {
                        var t = (s[q] - s[left]) / (s[right] - s[left]);
                        var height = Math.Round(z[left] + (z[right] - z[left]) * t, 2);
                        if (height <= z[q]) continue;
                        foreach (var (row, index) in chain[q].Refs) row.Heights[index] = Math.Max(row.Heights[index], height);
                        z[q] = height;
                    }
                    count++;
                }
                i = j + 1;
            }
        }
        return count;
    }

    private static bool Obstructed(List<Node> chain, double[] s, int from, int to, Func<double, double, bool> blocked)
    {
        for (var q = from; q <= to; q++)
        {
            var steps = Math.Max(1, (int)Math.Ceiling((s[q + 1] - s[q]) / 6));
            for (var u = 0; u < steps; u++)
            {
                var t = u / (double)steps;
                if (blocked(chain[q].X + (chain[q + 1].X - chain[q].X) * t, chain[q].Y + (chain[q + 1].Y - chain[q].Y) * t)) return true;
            }
        }
        return false;
    }
}
