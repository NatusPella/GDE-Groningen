using Gde.Transit;

namespace Gde.Kade;

/// <summary>
/// The way of one shift over the water network (game/vaarnet.json): from where the boat lies to a place 220 to 2200 m
/// away, with three quays at equal stretches of it (game/js/simdienst.js kadesLangsRoute).
/// </summary>
public sealed class KadeRoute
{
    public const int Quays = 3;
    private const double OnNet = 150, Shortest = 220, Longest = 2200;

    private readonly (double X, double Y)[] _nodes;
    private readonly List<(int To, double Length, List<(double, double)> Points)>[] _edges;

    private KadeRoute(string json) => (_nodes, _edges) = TourBoat.Graph(json);

    public static KadeRoute Load(string vaarnetPath) => new(File.ReadAllText(vaarnetPath));

    public static KadeRoute Parse(string json) => new(json);

    /// <summary>The quays in sailing order; none when no water of this kind lies near.</summary>
    public (double X, double Y)[] From(double x, double y, Random random)
    {
        var start = TourBoat.Nearest(_nodes, _edges, (x, y));
        if (start < 0 || Far(_nodes[start], x, y) > OnNet) return [];
        var ends = new List<int>();
        for (var i = 0; i < _nodes.Length; i++)
        {
            var d = Far(_nodes[i], x, y);
            if (d >= Shortest && d <= Longest && _edges[i].Count > 0) ends.Add(i);
        }
        for (var attempt = 0; attempt < 12 && ends.Count > 0; attempt++)
        {
            var pick = random.Next(ends.Count);
            var path = new List<(double, double)>();
            try { TourBoat.Append(path, _nodes, _edges, start, ends[pick]); }
            catch (InvalidDataException) { ends.RemoveAt(pick); continue; }
            path.Insert(0, (x, y));
            var quays = Along(path);
            if (quays.Length > 0) return quays;
            ends.RemoveAt(pick);
        }
        return [];
    }

    private static double Far((double X, double Y) p, double x, double y) => Math.Sqrt((p.X - x) * (p.X - x) + (p.Y - y) * (p.Y - y));

    private static (double X, double Y)[] Along(List<(double X, double Y)> path)
    {
        var lengths = new double[path.Count];
        for (var i = 1; i < path.Count; i++) lengths[i] = lengths[i - 1] + Far(path[i], path[i - 1].X, path[i - 1].Y);
        var total = lengths[^1];
        if (total < 60 * Quays || total > Longest * 1.5) return [];
        var quays = new (double, double)[Quays];
        for (var k = 1; k <= Quays; k++)
        {
            var goal = total * k / Quays;
            var i = 1;
            while (i < path.Count - 1 && lengths[i] < goal) i++;
            var t = Math.Clamp((goal - lengths[i - 1]) / Math.Max(1e-6, lengths[i] - lengths[i - 1]), 0, 1);
            quays[k - 1] = (path[i - 1].X + (path[i].X - path[i - 1].X) * t, path[i - 1].Y + (path[i].Y - path[i - 1].Y) * t);
        }
        return quays;
    }
}
