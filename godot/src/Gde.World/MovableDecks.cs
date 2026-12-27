namespace Gde.World;

/// <summary>
/// Which roads belong to the leaf of a movable bridge (game/js/movablebridges.js): their deck is not part of the fixed
/// world, or it would stay where it is when the leaf opens.
/// </summary>
public static class MovableDecks
{
    private readonly record struct Span(Point A, double Ux, double Uy, double Length, double Half, string Kind)
    {
        public (double S, double O) Frame(double x, double y) => ((x - A.X) * Ux + (y - A.Y) * Uy, -(x - A.X) * Uy + (y - A.Y) * Ux);
    }

    private static (double Ux, double Uy, double Length, Point Middle) Line(Point[] p)
    {
        double dx = p[^1].X - p[0].X, dy = p[^1].Y - p[0].Y, length = Math.Sqrt(dx * dx + dy * dy);
        return length < 1e-6 ? (1, 0, 0, p[0]) : (dx / length, dy / length, length, new((p[0].X + p[^1].X) / 2, (p[0].Y + p[^1].Y) / 2));
    }

    private static bool Wide(string category) => category is "major" or "normal" or "minor";

    /// <summary>
    /// Per row of the ROADS table the kind of movable bridge it is ("" for a fixed road). A foot or cycle bridge beside a
    /// movable one (parallel, at most 12 m off) takes over its kind (adoptSideSpans).
    /// </summary>
    public static string[] Kinds(Table roads)
    {
        var kinds = new string[roads.Rows];
        var spans = new List<Span>();
        for (var r = 0; r < roads.Rows; r++)
        {
            kinds[r] = "";
            if (roads.Get("bridge", r) is null or false || roads.Get("movable", r) is null or false) continue;
            kinds[r] = roads.Get("movable", r) as string ?? "bascule";
            if (roads.Points("pts", r) is { Length: >= 2 } p && Line(p) is { Length: >= 3 } l)
                spans.Add(new(p[0], l.Ux, l.Uy, l.Length, roads.Number("width", r, 4) / 2 + (Wide(roads.Text("cat", r)) ? 1.8 : 0.15), kinds[r]));
        }
        if (spans.Count == 0) return kinds;
        for (var r = 0; r < roads.Rows; r++)
        {
            if (kinds[r] != "" || roads.Get("bridge", r) is null or false || roads.Text("cat", r) is not ("foot" or "cycle")) continue;
            if (roads.Points("pts", r) is not { Length: >= 2 } p || Line(p) is not { Length: >= 3 } l) continue;
            foreach (var q in spans)
            {
                var (s, o) = q.Frame(l.Middle.X, l.Middle.Y);
                if (Math.Abs(l.Ux * q.Uy - l.Uy * q.Ux) > 0.26 || s < 0 || s > q.Length || Math.Abs(o) > 12) continue;
                kinds[r] = q.Kind;
                break;
            }
        }
        return kinds;
    }

    /// <summary>
    /// The rows that are drawn by a leaf: the movable ones, and ways without a height profile that lie entirely on a span and
    /// run along it (ridesOnSpan).
    /// </summary>
    public static bool[] OnLeaf(Table roads, Func<int, bool> profiled)
    {
        var kinds = Kinds(roads);
        var result = Array.ConvertAll(kinds, k => k != "");
        var spans = new List<Span>();
        for (var r = 0; r < roads.Rows; r++)
            if (result[r] && roads.Points("pts", r) is { Length: >= 2 } p && Line(p) is { Length: >= 3 } l)
                spans.Add(new(p[0], l.Ux, l.Uy, l.Length, roads.Number("width", r, 4) / 2 + (Wide(roads.Text("cat", r)) ? 1.8 : 0.15), kinds[r]));
        if (spans.Count == 0) return result;
        for (var r = 0; r < roads.Rows; r++)
        {
            if (result[r] || roads.Get("tunnel", r) is true || profiled(r)) continue;
            if (roads.Points("pts", r) is not { Length: >= 2 } p || Line(p) is not { Length: >= 3 } l) continue;
            foreach (var q in spans)
            {
                if (l.Length > q.Length + 3 || Math.Abs(l.Ux * q.Ux + l.Uy * q.Uy) < 0.85) continue;
                var on = true;
                foreach (var point in p)
                {
                    var (s, o) = q.Frame(point.X, point.Y);
                    on &= s >= -2 && s <= q.Length + 2 && Math.Abs(o) <= q.Half + 2;
                }
                if (!on) continue;
                result[r] = true;
                break;
            }
        }
        return result;
    }
}
