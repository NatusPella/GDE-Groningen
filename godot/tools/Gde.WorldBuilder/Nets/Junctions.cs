using Gde.WorldBuilder.Derive;

namespace Gde.WorldBuilder.Nets;

/// <summary>
/// The build half of the junction model: scripts/world/junction_tiles.mjs (signals snapped onto their road, the model
/// of a pack) with the parts of game/js/junctions.js it asks for (arms, the lights of the rule, rule and stop per arm).
/// </summary>
internal static class Junctions
{
    private const double SnapCar = 2.5, SnapCycle = 1.5, AutoMinGap = 70, SignalReach = 30;

    private static readonly Dictionary<string, int> TypeRank = new(StringComparer.Ordinal)
    {
        ["motorway"] = 7, ["trunk"] = 7, ["primary"] = 6, ["secondary"] = 5, ["tertiary"] = 4,
        ["motorway_link"] = 5, ["trunk_link"] = 5, ["primary_link"] = 5, ["secondary_link"] = 4, ["tertiary_link"] = 3,
        ["unclassified"] = 2, ["residential"] = 2, ["busway"] = 2, ["living_street"] = 1, ["service"] = 0, ["track"] = 0,
    };

    internal sealed class Road(Row row)
    {
        public readonly Row Row = row;
        public readonly double[][] Points = [.. ((List<object?>)row["pts"]!).Cast<List<object?>>().Select(p => new[] { (double)p[0]!, (double)p[1]! })];
        public readonly string? Category = row.Str("cat"), Type = row.Str("type"), Name = row.Str("name");
        public readonly double Width = row.Dbl("width") ?? 0;
        public readonly bool Roundabout = Js.Truthy(row.Get("roundabout")), Oneway = Js.Truthy(row.Get("oneway"));
        public readonly List<object?>? Heights = row.Get("z") as List<object?>;
        public int Priority => Roundabout ? 9 : Type is not null && TypeRank.TryGetValue(Type, out var rank) ? rank : 1;
        public double HalfWidth => (Width != 0 ? Width : 6) / 2;
    }

    internal sealed record Arm(Road Road, int Index, int Direction, double Ux, double Uy, int Rank, bool Enter)
    {
        public string Rule { get; init; } = "free";
        public double Stop { get; init; }
    }

    internal sealed record Node(string Key, double X, double Y, List<Arm> Arms)
    {
        public string Control { get; init; } = "equal";
    }

    private static bool Car(string? category) => category is "major" or "normal" or "minor";

    private static (double X, double Y)? NearestOn(SpatialGrid<Road> grid, double x, double y, double reach, Func<string?, bool> categories)
    {
        (double, double)? best = null;
        var nearest = reach;
        foreach (var road in grid.Query(x - reach, y - reach, x + reach, y + reach))
        {
            if (!categories(road.Category)) continue;
            var p = road.Points;
            for (var i = 0; i < p.Length - 1; i++)
            {
                double dx = p[i + 1][0] - p[i][0], dy = p[i + 1][1] - p[i][1], square = dx * dx + dy * dy;
                if (square == 0) square = 1e-9;
                var t = Math.Max(0, Math.Min(1, ((x - p[i][0]) * dx + (y - p[i][1]) * dy) / square));
                double px = p[i][0] + dx * t, py = p[i][1] + dy * t, d = JsMath.Hypot(px - x, py - y);
                if (d < nearest) { nearest = d; best = (px, py); }
            }
        }
        return best;
    }

    /// <summary>The features of a pack with every signal moved onto its road or dropped, and the lights that stay.</summary>
    public static (List<Feature> Features, List<Row> Lights) SnapSignals(IReadOnlyList<Feature> features)
    {
        var grid = new SpatialGrid<Road>(80);
        foreach (var f in features)
            if (f.Kind == "roads" && (Car(f.Row!.Str("cat")) || f.Row!.Str("cat") == "cycle"))
            {
                var road = new Road(f.Row!);
                grid.Insert(road, Geo2.Bounds(road.Points));
            }
        var lights = new List<Row>();
        var result = new List<Feature>();
        foreach (var f in features)
        {
            if (f.Kind != "furniture" || f.Row!.Str("k") != "signals") { result.Add(f); continue; }
            var first = (List<object?>)((List<object?>)f.Row!["pts"]!)[0]!;
            double x = (double)first[0]!, y = (double)first[1]!;
            var car = NearestOn(grid, x, y, SnapCar, Car);
            if ((car ?? NearestOn(grid, x, y, SnapCycle, c => c == "cycle")) is not { } at) continue;
            var row = new Row();
            foreach (var (key, value) in f.Row) row[key] = value;
            row["pts"] = new List<object?> { new List<object?> { Js.R2(at.X), Js.R2(at.Y) } };
            if (car is null) row["bike"] = 1.0;
            var light = new Row { ["x"] = Js.R2(at.X), ["y"] = Js.R2(at.Y) };
            if (car is null) light["bike"] = 1.0;
            lights.Add(light);
            result.Add(f with { Row = row });
        }
        return (result, lights);
    }

    private static string Key(double[] p) => Js.Num(JsMath.Round(p[0] * 10)) + "," + Js.Num(JsMath.Round(p[1] * 10));

    /// <summary>The car junction nodes with their arms, in the order the road grid first names them.</summary>
    private static List<Node> Index(IReadOnlyList<Road> roads)
    {
        var grid = new SpatialGrid<Road>(80);
        var cells = new OrderedDictionary<(int, int), List<Road>>();
        foreach (var road in roads)
        {
            var b = Geo2.Bounds(road.Points);
            for (var x = (int)Math.Floor(b[0] / 80); x <= (int)Math.Floor(b[2] / 80); x++)
                for (var y = (int)Math.Floor(b[1] / 80); y <= (int)Math.Floor(b[3] / 80); y++)
                {
                    if (!cells.TryGetValue((x, y), out var list)) cells[(x, y)] = list = [];
                    list.Add(road);
                }
        }
        var seen = new HashSet<Road>(ReferenceEqualityComparer.Instance);
        var at = new OrderedDictionary<string, List<(Road Road, int Index)>>(StringComparer.Ordinal);
        foreach (var road in cells.Values.SelectMany(c => c))
        {
            if (!seen.Add(road) || !Car(road.Category) || road.Points.Length < 2) continue;
            for (var i = 0; i < road.Points.Length; i++)
            {
                var key = Key(road.Points[i]);
                if (!at.TryGetValue(key, out var list)) at[key] = list = [];
                list.Add((road, i));
            }
        }
        var nodes = new List<Node>();
        foreach (var (key, list) in at)
        {
            var count = list.Sum(e => (e.Index > 0 ? 1 : 0) + (e.Index < e.Road.Points.Length - 1 ? 1 : 0));
            if (count < 3) continue;
            var arms = new List<Arm>();
            foreach (var (road, index) in list)
                foreach (var direction in (int[])[-1, 1])
                {
                    var j = index + direction;
                    if (j < 0 || j >= road.Points.Length) continue;
                    var p = road.Points[index];
                    // direction a few metres out, so a tiny kink at the node does not skew it
                    var q = road.Points[j];
                    var length = JsMath.Hypot(q[0] - p[0], q[1] - p[1]);
                    var k = j;
                    while (length < 6 && k + direction >= 0 && k + direction < road.Points.Length)
                    {
                        k += direction;
                        length += JsMath.Hypot(road.Points[k][0] - road.Points[k - direction][0], road.Points[k][1] - road.Points[k - direction][1]);
                        q = road.Points[k];
                    }
                    var l = JsMath.Hypot(q[0] - p[0], q[1] - p[1]);
                    if (l == 0) l = 1;
                    arms.Add(new Arm(road, index, direction, (q[0] - p[0]) / l, (q[1] - p[1]) / l, road.Priority, !road.Oneway || direction < 0));
                }
            var node = list[0].Road.Points[list[0].Index];
            nodes.Add(new Node(key, node[0], node[1], arms));
        }
        return nodes;
    }

    private static bool Graded(Node node) =>
        node.Arms.Any(a => a.Road.Heights is { } z && a.Index < z.Count && z[a.Index] is double h && Math.Abs(h) > 0.3);

    private static bool Conflict(IEnumerable<Arm> arms)
    {
        var entering = arms.Where(a => a.Enter).ToList();
        for (var i = 0; i < entering.Count; i++)
            for (var j = i + 1; j < entering.Count; j++)
                if (Math.Abs(entering[i].Ux * entering[j].Uy - entering[i].Uy * entering[j].Ux) > 0.5) return true;
        return false;
    }

    // Main road crossings without signals: two main roads (secondary and up), or a main road crossed by a busy tertiary
    private static List<(double X, double Y)> AutoSignals(List<Node> nodes, IReadOnlyList<Row> lights)
    {
        var taken = lights.Where(l => !Js.Truthy(l.Get("bike"))).Select(l => (X: (double)l["x"]!, Y: (double)l["y"]!)).ToList();
        var candidates = new List<(double X, double Y, double Score)>();
        foreach (var node in nodes)
        {
            if (Graded(node) || node.Arms.Any(a => a.Road.Roundabout)) continue;
            var names = new HashSet<object>();
            int main = 0, tertiary = 0, links = 0, wide = 0;
            foreach (var road in node.Arms.Where(a => a.Road.Type is not ("service" or "track")).Select(a => a.Road).Distinct(ReferenceEqualityComparer.Instance).Cast<Road>())
            {
                object name = road.Name is { Length: > 0 } n ? n : road;
                if (!names.Add(name)) continue;
                if (road.Type?.EndsWith("_link", StringComparison.Ordinal) == true) links++;
                if (road.Priority >= 5) main++;
                else if (road.Priority == 4) tertiary++;
                if (road.Width >= 8) wide++;
            }
            if (links > 0 && main + tertiary <= links + 1) continue;
            var busy = main >= 2 || (main >= 1 && tertiary >= 1 && wide >= 1) || tertiary >= 3;
            if (!busy || !Conflict(node.Arms) || node.Arms.Count(a => a.Enter) < 3) continue;
            candidates.Add((node.X, node.Y, main * 2 + tertiary + wide * 0.5));
        }
        var result = new List<(double, double)>();
        foreach (var c in candidates.OrderByDescending(c => c.Score))
        {
            if (taken.Any(t => JsMath.Hypot(t.X - c.X, t.Y - c.Y) < AutoMinGap)) continue;
            taken.Add((c.X, c.Y));
            result.Add((c.X, c.Y));
        }
        return result;
    }

    private static Node Model(Node node, IReadOnlyList<(double X, double Y)> signals)
    {
        var graded = Graded(node);
        var signalised = !graded && signals.Any(l => JsMath.Hypot(l.X - node.X, l.Y - node.Y) < SignalReach);
        var ring = node.Arms.Any(a => a.Road.Roundabout);
        var cars = node.Arms.Where(a => a.Rank >= 2).ToList();
        var best = node.Arms.Select(a => a.Rank).Append(-1).Max();
        var worst = (cars.Count > 0 ? cars : node.Arms).Min(a => a.Rank);
        var control = graded ? "graded" : signalised ? "signals" : ring ? "roundabout" : best > worst ? "priority" : "equal";
        var arms = node.Arms.Select(a =>
        {
            var reach = 0.0;
            foreach (var o in node.Arms)
            {
                if (ReferenceEquals(o.Road, a.Road)) continue;
                var cos = a.Ux * o.Ux + a.Uy * o.Uy;
                if (Math.Abs(cos) > 0.9) continue;
                reach = Math.Max(reach, o.Road.HalfWidth / Math.Sqrt(1 - cos * cos) + a.Road.HalfWidth * Math.Abs(cos) + 1);
            }
            var rule = control switch
            {
                "graded" => "free",
                "signals" => "signal",
                "roundabout" => a.Road.Roundabout ? "priority" : a.Rank < 2 ? "exit" : "yield",
                "priority" => a.Rank >= best ? "priority" : a.Rank < 2 ? "exit" : "yield",
                _ => a.Rank < 2 && best >= 2 ? "exit" : "right",
            };
            return a with { Rule = rule, Stop = Math.Min(16, Math.Max(3, reach)) };
        }).ToList();
        return node with { Control = control, Arms = arms };
    }

    /// <summary>The junction model of a pack's roads with its lights, and the lights the rule adds, as furniture.</summary>
    public static (List<Node> Nodes, List<Feature> Auto, List<Road> Roads) Of(IReadOnlyList<Feature> features, IReadOnlyList<Row> lights)
    {
        var roads = features.Where(f => f.Kind == "roads").Select(f => new Road(f.Row!)).ToList();
        var index = Index(roads);
        var auto = AutoSignals(index, lights);
        var signals = lights.Where(l => !Js.Truthy(l.Get("bike"))).Select(l => ((double)l["x"]!, (double)l["y"]!)).Concat(auto).ToList();
        var furniture = auto.Select(l => new Feature("furniture", new Row
        {
            ["k"] = "signals", ["pts"] = new List<object?> { new List<object?> { Js.R2(l.X), Js.R2(l.Y) } }, ["auto"] = 1.0,
        })).ToList();
        return (index.Select(n => Model(n, signals)).ToList(), furniture, roads);
    }
}
