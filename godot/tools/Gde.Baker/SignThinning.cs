using System.Text.Json.Nodes;

namespace Gde.Baker;

/// <summary>
/// Takes the sign forest out of the planned signs: the rules and the street imagery each place their own, so one corner
/// got a dozen posts. One sign of a kind per direction within reach, one post per spot with the signs under each other,
/// and no more than three signs on a post. Entries are [x, y, angle, clear, id]; a plate (OB-) stays with its sign.
/// </summary>
internal static class SignThinning
{
    private const double PostSpacing = 5, SameRight = 12, SameKind = 25, Step = 0.65, LowestClear = 0.7, Overhead = 3;
    private const int PostSigns = 3;

    private sealed record Plate(double X, double Y, double Angle, double Clear, string Id);
    private sealed record Post(double X, double Y)
    {
        public readonly List<Plate> Signs = [];
    }

    // what stands where it stands: railway, distance and motorway furniture
    private static bool Fixed(Plate p) => p.Clear > Overhead || p.Id is "HECTO" or "KM-bord" or "FIETS-knooppunt" or "DRIP"
        || p.Id.StartsWith("SPOOR", StringComparison.Ordinal) || p.Id.StartsWith("NUM-", StringComparison.Ordinal) || p.Id.StartsWith("MSI-", StringComparison.Ordinal);

    private static int Priority(string id) => id switch
    {
        "B6" or "B7" => 0,
        _ => id[0] switch { 'B' => 1, 'C' or 'D' or 'F' => 2, 'A' => 3, 'J' => 4, 'E' => 5, 'G' or 'H' => 6, _ => 7 },
    };

    public static JsonArray Thin(JsonArray signs)
    {
        var groups = new List<List<Plate>>();
        foreach (var entry in signs)
        {
            var a = entry!.AsArray();
            var p = new Plate((double)a[0]!, (double)a[1]!, (double)a[2]!, (double)a[3]!, (string)a[4]!);
            if (p.Id.StartsWith("OB-", StringComparison.Ordinal) && groups.Count > 0 && groups[^1][0] is var main && main.X == p.X && main.Y == p.Y) groups[^1].Add(p);
            else groups.Add([p]);
        }

        var output = new JsonArray();
        var posts = new Dictionary<(int, int), List<Post>>();
        var order = new List<Post>();
        static (int, int) Cell(double x, double y) => ((int)Math.Floor(x / SameKind), (int)Math.Floor(y / SameKind));
        IEnumerable<Post> Near(double x, double y)
        {
            var (cx, cy) = Cell(x, y);
            for (var i = cx - 1; i <= cx + 1; i++)
                for (var j = cy - 1; j <= cy + 1; j++)
                    if (posts.TryGetValue((i, j), out var list))
                        foreach (var post in list) yield return post;
        }
        static double Away(Post post, Plate p) => JsMath.Hypot(post.X - p.X, post.Y - p.Y);

        // OrderBy is stable: within a priority the order of the planner stays
        foreach (var group in groups.OrderBy(g => Priority(g[0].Id)))
        {
            var sign = group[0];
            if (Fixed(sign))
            {
                foreach (var p in group) Write(p);
                continue;
            }
            var reach = sign.Id[0] is 'B' or 'C' ? SameRight : SameKind;
            if (Near(sign.X, sign.Y).Any(post => Away(post, sign) < reach && post.Signs.Any(o => o.Id == sign.Id && Math.Cos(o.Angle - sign.Angle) > 0.5))) continue;
            var at = Near(sign.X, sign.Y).Where(post => Away(post, sign) < PostSpacing).OrderBy(post => Away(post, sign)).FirstOrDefault();
            var shift = 0.0;
            if (at is null)
            {
                at = new Post(sign.X, sign.Y);
                if (!posts.TryGetValue(Cell(at.X, at.Y), out var list)) posts[Cell(at.X, at.Y)] = list = [];
                list.Add(at);
                order.Add(at);
            }
            else
            {
                if (at.Signs.Count(o => !o.Id.StartsWith("OB-", StringComparison.Ordinal)) >= PostSigns) continue;
                // under what hangs there, or above it when the post has no room below
                var below = at.Signs.Min(o => o.Clear) - Step;
                var clear = below >= LowestClear ? below : at.Signs.Max(o => o.Clear) + Step;
                shift = clear - sign.Clear;
            }
            foreach (var p in group)
                at.Signs.Add(p with { X = at.X, Y = at.Y, Clear = Math.Round(Math.Max(0.3, p.Clear + shift), 2) });
        }
        foreach (var post in order)
            foreach (var p in post.Signs) Write(p);
        return output;

        void Write(Plate p) => output.Add(new JsonArray(p.X, p.Y, p.Angle, p.Clear, p.Id));
    }

    /// <summary>For the report: signs, posts and the busiest spot (posts within 25 m of one post).</summary>
    public static string Count(JsonArray signs)
    {
        var posts = signs.Select(s => ((double)s![0]!, (double)s[1]!)).Distinct().ToList();
        var cells = posts.ToLookup(p => ((int)Math.Floor(p.Item1 / 25), (int)Math.Floor(p.Item2 / 25)));
        var worst = (N: 0, X: 0.0, Y: 0.0);
        var crowded = 0;
        foreach (var (x, y) in posts)
        {
            int cx = (int)Math.Floor(x / 25), cy = (int)Math.Floor(y / 25), n = 0;
            for (var i = cx - 1; i <= cx + 1; i++)
                for (var j = cy - 1; j <= cy + 1; j++) n += cells[(i, j)].Count(q => JsMath.Hypot(q.Item1 - x, q.Item2 - y) < 25);
            if (n > worst.N) worst = (n, x, y);
            if (n > 10) crowded++;
        }
        return $"{signs.Count} signs on {posts.Count} posts, {crowded} posts with more than 10 within 25 m, at most {worst.N} (at {worst.X:0}, {worst.Y:0})";
    }
}
