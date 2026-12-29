using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

internal sealed record Arm(SignRoad Road, int Index, int Direction, double Ux, double Uy, int Rank, bool Enter);

internal sealed record Node(string Key, double X, double Y, List<Arm> Arms);

internal sealed record YieldArm(Node Node, Arm Arm, double J, bool Roundabout, bool Stop);

/// <summary>A planned sign. ArmIndex, ArmUx, ArmUy and Node describe the arm it belongs to (extra plates).</summary>
internal sealed record Sign(string Id, double X, double Y, double Angle, double Clear)
{
    public SignRoad? Road { get; init; }
    public (double Ux, double Uy)? Direction { get; init; }
    /// <summary>The point of the arm: the junction vertex of its road, or the start of a cycle path.</summary>
    public Point? Spot { get; init; }
    public bool Real { get; init; }
}

internal sealed record Crossing(double X, double Y, List<(double X, double Y, double Angle, double From, double To, bool Oneway)> Roads);

/// <summary>Which traffic sign stands where (game/js/junctions.js and roadsigns/placement.js). The junctions are those of
/// the roads that were loaded when the first block was planned: the game builds them once and keeps them.</summary>
internal sealed class SignRules
{
    private const double SignHalf = 0.3, Lateral = 0.6 + SignHalf, ClearFoot = 2.2, ClearVerge = 1.5, SignalReach = 30, AutoGap = 70;
    private static readonly HashSet<string> NoSignTypes = ["service", "track", "living_street", "busway", "motorway_link", "trunk_link",
        "primary_link", "secondary_link", "tertiary_link"];

    private readonly HashSet<string> _catalog;
    private readonly List<(double X, double Y, bool Bike)> _lights;
    private OrderedDictionary<string, Node>? _nodes;
    private List<(double X, double Y)> _auto = [];
    private List<YieldArm> _yields = [];

    public SignRules(HashSet<string> catalog, List<(double X, double Y, bool Bike)> lights) => (_catalog, _lights) = (catalog, lights);

    private static double Hypot(double x, double y) => JsMath.Hypot(x, y);

    private static string Key(Point p) => $"{(long)JsMath.Round(p.X * 10)},{(long)JsMath.Round(p.Y * 10)}";

    private static int Priority(SignRoad r) => r.Roundabout ? 9 : r.Type switch
    {
        "motorway" or "trunk" => 7,
        "primary" => 6,
        "secondary" or "motorway_link" or "trunk_link" or "primary_link" => 5,
        "tertiary" or "secondary_link" => 4,
        "tertiary_link" => 3,
        "unclassified" or "residential" or "busway" => 2,
        "living_street" => 1,
        "service" or "track" => 0,
        _ => 1,
    };

    // ---------------------------------------------------------------- junctions.js

    private static OrderedDictionary<string, Node> Junctions(IReadOnlyList<SignRoad> roads)
    {
        var at = new OrderedDictionary<string, List<(SignRoad Road, int Index)>>(StringComparer.Ordinal);
        foreach (var r in roads)
        {
            if (!r.Car || r.P.Length < 2) continue;
            for (var i = 0; i < r.P.Length; i++)
            {
                var k = Key(r.P[i]);
                if (!at.TryGetValue(k, out var list)) at.Add(k, list = []);
                list.Add((r, i));
            }
        }
        var nodes = new OrderedDictionary<string, Node>(StringComparer.Ordinal);
        foreach (var (k, list) in at)
        {
            var n = list.Sum(e => (e.Index > 0 ? 1 : 0) + (e.Index < e.Road.P.Length - 1 ? 1 : 0));
            if (n < 3) continue;
            var arms = new List<Arm>();
            foreach (var (r, index) in list)
                foreach (var d in (ReadOnlySpan<int>)[-1, 1])
                {
                    var j = index + d;
                    if (j < 0 || j >= r.P.Length) continue;
                    var p = r.P[index];
                    // the direction a few metres out, so that a tiny kink at the node does not skew it
                    Point q = r.P[j];
                    var acc = Hypot(q.X - p.X, q.Y - p.Y);
                    var jj = j;
                    while (acc < 6 && jj + d >= 0 && jj + d < r.P.Length)
                    {
                        jj += d;
                        acc += Hypot(r.P[jj].X - r.P[jj - d].X, r.P[jj].Y - r.P[jj - d].Y);
                        q = r.P[jj];
                    }
                    var length = Hypot(q.X - p.X, q.Y - p.Y) is var l && l != 0 ? l : 1;
                    arms.Add(new Arm(r, index, d, (q.X - p.X) / length, (q.Y - p.Y) / length, Priority(r), !r.Oneway || d < 0));
                }
            var at0 = list[0].Road.P[list[0].Index];
            nodes.Add(k, new Node(k, at0.X, at0.Y, arms));
        }
        return nodes;
    }

    private static bool Graded(Node node) => node.Arms.Any(a => a.Road.Z is { } z && a.Index < z.Length && Math.Abs(z[a.Index]) > 0.3);

    private static bool Conflict(List<Arm> arms)
    {
        var entering = arms.Where(a => a.Enter).ToList();
        for (var i = 0; i < entering.Count; i++)
            for (var j = i + 1; j < entering.Count; j++)
                if (Math.Abs(entering[i].Ux * entering[j].Uy - entering[i].Uy * entering[j].Ux) > 0.5) return true;
        return false;
    }

    private List<(double X, double Y)> AutoSignals()
    {
        var taken = _lights.Where(l => !l.Bike).Select(l => (l.X, l.Y)).ToList();
        var candidates = new List<(double X, double Y, double Score)>();
        foreach (var node in _nodes!.Values)
        {
            if (Graded(node) || node.Arms.Any(a => a.Road.Roundabout)) continue;
            var roads = node.Arms.Where(a => a.Road.Type is not ("service" or "track")).Select(a => a.Road).Distinct().ToList();
            var names = new HashSet<object>();
            int main = 0, tertiary = 0, links = 0, wide = 0;
            foreach (var r in roads)
            {
                if (!names.Add(r.Name.Length > 0 ? r.Name : r)) continue;
                if (r.Type.EndsWith("_link", StringComparison.Ordinal)) links++;
                var rank = Priority(r);
                if (rank >= 5) main++;
                else if (rank == 4) tertiary++;
                if (r.Width >= 8) wide++;
            }
            if (links != 0 && main + tertiary <= links + 1) continue;
            var busy = main >= 2 || (main >= 1 && tertiary >= 1 && wide >= 1) || tertiary >= 3;
            if (!busy || !Conflict(node.Arms) || node.Arms.Count(a => a.Enter) < 3) continue;
            candidates.Add((node.X, node.Y, main * 2 + tertiary + wide * 0.5));
        }
        var result = new List<(double, double)>();
        foreach (var (x, y, _) in candidates.OrderByDescending(c => c.Score))
        {
            if (taken.Any(t => Hypot(t.X - x, t.Y - y) < AutoGap)) continue;
            taken.Add((x, y));
            result.Add((x, y));
        }
        return result;
    }

    // one light per node of the junction rows with a signal arm; only roads the map holds count as arms
    private static List<(double X, double Y)> TileSignals(DetailMap map, IReadOnlyList<SignRoad> roads)
    {
        var known = roads.Select(r => r.Gid).ToHashSet();
        var result = new List<(double, double)>();
        foreach (var (t, row) in map.JunctionRows())
        {
            if (t.Get("p", row) is not Point[] { Length: > 0 } p || t.Get("a", row) is not JsonElement { ValueKind: JsonValueKind.Array } arms) continue;
            var signal = false;
            var any = false;
            foreach (var a in arms.EnumerateArray())
            {
                if (!known.Contains(a[0].GetInt64())) continue;
                any = true;
                signal |= a[3].GetInt32() == 1;
            }
            if (any && (signal || t.Text("c", row) == "signals")) result.Add((p[0].X, p[0].Y));
        }
        return result;
    }

    private List<(double X, double Y)> AllSignals(DetailMap map, IReadOnlyList<SignRoad> roads) =>
        [.. _lights.Select(l => (l.X, l.Y)), .. _auto, .. TileSignals(map, roads)];

    private static int Hash(string key)
    {
        var h = 0;
        foreach (var c in key) h = unchecked(h * 31 + c);
        return Math.Abs(h);
    }

    /// <summary>The junctions, the extra lights and the arms that give way: built once, from the roads loaded then.</summary>
    public void Prepare(DetailMap map, IReadOnlyList<SignRoad> roads)
    {
        _nodes = Junctions(roads);
        _auto = AutoSignals();
        var signals = _lights.Where(l => !l.Bike).Select(l => (l.X, l.Y)).Concat(_auto).Concat(TileSignals(map, roads)).ToList();
        var grid = signals.ToLookup(s => ((int)Math.Floor(s.X / 50), (int)Math.Floor(s.Y / 50)));
        bool Signalised(double x, double y)
        {
            for (var i = (int)Math.Floor((x - SignalReach) / 50); i <= (int)Math.Floor((x + SignalReach) / 50); i++)
                for (var j = (int)Math.Floor((y - SignalReach) / 50); j <= (int)Math.Floor((y + SignalReach) / 50); j++)
                    foreach (var l in grid[(i, j)])
                        if (Hypot(l.X - x, l.Y - y) < SignalReach) return true;
            return false;
        }
        _yields = [];
        foreach (var node in _nodes.Values)
        {
            if (Graded(node) || Signalised(node.X, node.Y)) continue;
            foreach (var a in node.Arms)
            {
                if (!a.Enter || a.Rank < 2 || a.Road.Roundabout) continue;
                var best = -1;
                double j = 0;
                foreach (var o in node.Arms)
                {
                    if (o.Road == a.Road) continue;
                    best = Math.Max(best, o.Rank);
                    var cos = a.Ux * o.Ux + a.Uy * o.Uy;
                    if (Math.Abs(cos) > 0.9) continue;
                    j = Math.Max(j, o.Road.WidthOr(6) / 2 / Math.Sqrt(1 - cos * cos) + a.Road.WidthOr(6) / 2 * Math.Abs(cos) + 1);
                }
                if (best <= a.Rank) continue;
                var stop = best >= 5 && a.Rank <= 2 && best != 9 && node.Arms.Count >= 4 && Hash(node.Key) % 4 == 0;
                _yields.Add(new YieldArm(node, a, Math.Min(16, Math.Max(3, j)), best == 9, stop));
            }
        }
    }

    // ---------------------------------------------------------------- roadsigns/placement.js

    public static bool OnCarriageway(DetailMap map, double x, double y, double margin = 0.3)
    {
        foreach (var s in map.RoadsNear(x, y, 14))
        {
            if (s.Kind is not ("major" or "normal" or "minor" or "cycle")) continue;
            var half = (s.Width != 0 ? s.Width : 5) / 2 + margin;
            var p = s.Points;
            for (var i = 0; i + 1 < p.Length; i++)
            {
                Point a = p[i], b = p[i + 1];
                if ((a.X < x - half && b.X < x - half) || (a.X > x + half && b.X > x + half) || (a.Y < y - half && b.Y < y - half) || (a.Y > y + half && b.Y > y + half)) continue;
                double dx = b.X - a.X, dy = b.Y - a.Y, l2 = dx * dx + dy * dy is var l && l != 0 ? l : 1;
                var t = Math.Max(0, Math.Min(1, ((x - a.X) * dx + (y - a.Y) * dy) / l2));
                if (Hypot(x - (a.X + dx * t), y - (a.Y + dy * t)) < half) return true;
            }
        }
        return false;
    }

    private static double ClearOf(SignRoad road) => road.Cat is "major" or "normal" && SpeedLimit.Legal(road.Limit) <= 50 ? ClearFoot : ClearVerge;

    private readonly record struct Spot(double X, double Y, double A);

    private static Spot OnArm(Node node, Arm a, int travel, double along)
    {
        double ux = a.Ux * travel, uy = a.Uy * travel, off = a.Road.WidthOr(6) / 2 + Lateral;
        return new(node.X + a.Ux * along - uy * off, node.Y + a.Uy * along + ux * off, Math.Atan2(-uy, -ux));
    }

    private static double Mouth(Node node, Arm a)
    {
        double m = 0;
        foreach (var o in node.Arms)
            if (o.Road != a.Road) m = Math.Max(m, o.Road.WidthOr(6) / 2);
        return Math.Max(8, m + 5);
    }

    private static (double X, double Y, double Ux, double Uy)? Along(Arm a, double s)
    {
        var p = a.Road.P;
        var i = a.Index;
        double acc = 0;
        while (i + a.Direction >= 0 && i + a.Direction < p.Length)
        {
            Point from = p[i], to = p[i + a.Direction];
            var length = Hypot(to.X - from.X, to.Y - from.Y);
            var safe = length != 0 ? length : 1;
            if (acc + length >= s)
            {
                var t = (s - acc) / safe;
                return (from.X + (to.X - from.X) * t, from.Y + (to.Y - from.Y) * t, (to.X - from.X) / safe, (to.Y - from.Y) / safe);
            }
            acc += length;
            i += a.Direction;
        }
        return null;
    }

    private static int Limit(Arm a, double s = 25) => Along(a, s) is null ? 0 : SpeedLimit.Legal(a.Road.Limit);

    private static string? SpeedSign(int kmh) => "A1-" + kmh;

    /// <summary>The signs of the rules for the roads of the block, in the order the game plans them.</summary>
    public List<Sign> Plan(DetailMap map, IReadOnlyList<SignRoad> roads, IReadOnlyList<Crossing> crossings,
        Func<DetailMap.Shape, SignRoad> of)
    {
        var list = new List<Sign>();
        var taken = new Dictionary<(long, long), List<(double X, double Y)>>();
        static (long, long) Cell(double x, double y) => ((long)Math.Floor(x), (long)Math.Floor(y));
        bool Near(double x, double y)
        {
            var (cx, cy) = Cell(x, y);
            for (var i = -1; i <= 1; i++)
                for (var j = -1; j <= 1; j++)
                    if (taken.TryGetValue((cx + i, cy + j), out var at) && at.Any(t => Hypot(t.X - x, t.Y - y) < 0.6)) return true;
            return false;
        }
        bool Push(string? id, Spot sp, SignRoad road, (double, double)? direction, Point? spot)
        {
            if (id is null || !_catalog.Contains(id)) return false;
            if (Near(sp.X, sp.Y)) sp = new(sp.X + Math.Cos(sp.A) * 1.2, sp.Y + Math.Sin(sp.A) * 1.2, sp.A);
            if (OnCarriageway(map, sp.X, sp.Y)) return false;
            var key = Cell(sp.X, sp.Y);
            if (!taken.TryGetValue(key, out var at)) taken[key] = at = [];
            at.Add((sp.X, sp.Y));
            list.Add(new Sign(id, sp.X, sp.Y, sp.A, ClearOf(road)) { Road = road, Direction = direction, Spot = spot });
            return true;
        }
        bool PushArm(string? id, Spot sp, Arm a) => Push(id, sp, a.Road, (a.Ux, a.Uy), a.Road.P[a.Index]);

        var nodes = _nodes!;
        foreach (var node in nodes.Values)
        {
            foreach (var a in node.Arms)
            {
                var r = a.Road;
                if (!r.Car || NoSignTypes.Contains(r.Type) || r.Roundabout || r.Length < 40) continue;
                var leaves = !r.Oneway || a.Direction > 0;
                var m = Mouth(node, a);
                // speed: where the limit changes, the entrance of a 30 zone, and a repeat of an odd limit
                if (leaves)
                {
                    var mine = Limit(a);
                    var on = node.Arms.FirstOrDefault(c => c != a && c.Enter && c.Ux * a.Ux + c.Uy * a.Uy < -0.85 && c.Road.Car);
                    var reference = 0;
                    if (on is not null) reference = Limit(on);
                    else if (mine <= 30 && a.Rank <= 2) reference = node.Arms.Where(o => o.Road != r && o.Enter && o.Rank >= 3).Select(o => Limit(o)).Append(0).Max();
                    if (mine != 0 && reference != 0 && reference != mine)
                    {
                        var zone = mine == 30 && a.Rank <= 2 && on is null;
                        PushArm(zone ? "A1-30-ZB" : SpeedSign(mine), OnArm(node, a, 1, m + 3), a);
                    }
                    else if (mine != 0 && mine == reference && a.Rank >= 4 && node.Arms.Count >= 3 && mine != 50 && mine != 80 && r.Length > 300)
                        PushArm(SpeedSign(mine), OnArm(node, a, 1, m + 25), a);
                }
                // the end of a 30 zone
                if (a.Enter && a.Rank <= 2)
                {
                    var mine = Limit(a);
                    var big = node.Arms.Any(o => o.Road != r && o.Rank >= 3 && Limit(o) > 30);
                    var noOn = !node.Arms.Any(c => c != a && c.Ux * a.Ux + c.Uy * a.Uy < -0.85 && c.Rank <= 2);
                    if (mine == 30 && big && noOn) PushArm("A2-30-ZE", OnArm(node, a, -1, m + 2), a);
                }
                // one way: no entry at the far end, the one way board at the start
                if (r.Oneway && r.Length >= 25 && !r.Bridge)
                {
                    if (a.Index == r.P.Length - 1 && a.Direction < 0) PushArm("C2", OnArm(node, a, 1, m - 1.5), a);
                    if (a.Index == 0 && a.Direction > 0 && r.Cat != "major") PushArm("C3", OnArm(node, a, 1, m + 4), a);
                }
                // dead end
                if (leaves && r.Type is "residential" or "unclassified" && r.Length > 60)
                {
                    var far = a.Direction > 0 ? r.P[^1] : r.P[0];
                    if ((a.Direction > 0 ? a.Index == 0 : a.Index == r.P.Length - 1) && !nodes.ContainsKey(Key(far))
                        && !map.RoadsNear(far.X, far.Y, 3).Any(o => o.Gid != r.Gid && o.Kind is "major" or "normal" or "minor" && o.Points.Any(p => Hypot(p.X - far.X, p.Y - far.Y) < 1)))
                        PushArm("L8", OnArm(node, a, 1, m + 2), a);
                }
            }
        }

        // priority: B6 or B7, D1 above it at a roundabout, B1 on the priority road (once per node)
        var done = new HashSet<Node>();
        foreach (var y in _yields)
        {
            var (node, a) = (y.Node, y.Arm);
            double half = a.Road.WidthOr(6) / 2, along = y.J + 1.4, off = half + Lateral;
            var sp = new Spot(node.X + a.Ux * along + a.Uy * off, node.Y + a.Uy * along - a.Ux * off, Math.Atan2(a.Uy, a.Ux));
            var pushed = PushArm(y.Stop ? "B7" : "B6", sp, a);
            if (y.Roundabout && pushed) list.Add(list[^1] with { Id = "D1", Clear = list[^1].Clear + 0.95 });
            if (y.Roundabout || !done.Add(node)) continue;
            foreach (var o in node.Arms)
            {
                if (!o.Enter || o.Road == a.Road || o.Rank < 2 || o.Rank <= a.Rank || o.Road.Roundabout) continue;
                var side = o.Road.WidthOr(6) / 2 + Lateral;
                PushArm("B1", new Spot(node.X + o.Ux * (half + 9) + o.Uy * side, node.Y + o.Uy * (half + 9) - o.Ux * side, Math.Atan2(o.Uy, o.Ux)), o);
            }
        }

        // zebra: a foot path that crosses a through road half way
        static (long, long) Vertex(Point p) => ((long)JsMath.Round(p.X * 10), (long)JsMath.Round(p.Y * 10));
        var possible = new HashSet<(long, long)>();
        foreach (var r in roads)
        {
            if (r.Cat is not ("normal" or "major") || NoSignTypes.Contains(r.Type)) continue;
            for (var i = 1; i < r.P.Length - 1; i++) possible.Add(Vertex(r.P[i]));
        }
        var meeting = new OrderedDictionary<(long, long), List<(SignRoad Road, int Index)>>();
        foreach (var r in roads)
        {
            if (r.P.Length < 2 || r.Cat is not ("foot" or "normal" or "major" or "cycle")) continue;
            for (var i = 0; i < r.P.Length; i++)
            {
                var k = Vertex(r.P[i]);
                if (!possible.Contains(k)) continue;
                if (!meeting.TryGetValue(k, out var l)) meeting.Add(k, l = []);
                l.Add((r, i));
            }
        }
        foreach (var at in meeting.Values)
        {
            if (at.Count < 2) continue;
            foreach (var (r, i) in at)
            {
                if (r.Cat is not ("normal" or "major") || NoSignTypes.Contains(r.Type) || i <= 0 || i >= r.P.Length - 1) continue;
                if (!at.Any(o => o.Road != r && o.Road.Cat == "foot" && o.Index > 0 && o.Index < o.Road.P.Length - 1)) continue;
                Point p = r.P[i], before = r.P[i - 1], after = r.P[i + 1];
                double fx = after.X - before.X, fy = after.Y - before.Y;
                var fl = Hypot(fx, fy) is var h && h != 0 ? h : 1;
                fx /= fl;
                fy /= fl;
                var half = r.WidthOr(6) / 2;
                foreach (var travel in r.Oneway ? (int[])[1] : [1, -1])
                {
                    double ux = fx * travel, uy = fy * travel;
                    Push("L2", new Spot(p.X - ux * 3 - uy * (half + Lateral), p.Y - uy * 3 + ux * (half + Lateral), Math.Atan2(-uy, -ux)), r, (fx, fy), p);
                }
            }
        }

        // motorway and trunk road: begin and end at the slip roads
        foreach (var node in nodes.Values)
        {
            var links = node.Arms.Where(a => a.Road.Type is "motorway_link" or "trunk_link").ToList();
            var plain = node.Arms.Any(a => a.Road.Car && !a.Road.Type.Contains("motorway", StringComparison.Ordinal) && !a.Road.Type.Contains("trunk", StringComparison.Ordinal));
            if (links.Count == 0 || !plain) continue;
            foreach (var a in links)
            {
                var motorway = a.Road.Type == "motorway_link";
                if (a.Road.Oneway && a.Direction > 0 && a.Index == 0) PushArm(motorway ? "G1" : "G3", OnArm(node, a, 1, 12), a);
                if (a.Road.Oneway && a.Direction < 0 && a.Index == a.Road.P.Length - 1) PushArm(motorway ? "G2" : "G4", OnArm(node, a, -1, 14), a);
            }
        }

        // level crossings: J10, outside town with the countdown markers
        var fallback = new LimitTags("minor", "", 0, null, "", 0, 0, "", "");
        foreach (var c in crossings)
        {
            foreach (var rr in c.Roads)
            {
                double ux = Math.Cos(rr.Angle), uy = Math.Sin(rr.Angle), mid = (rr.From + rr.To) / 2;
                double cx = rr.X + ux * mid, cy = rr.Y + uy * mid, half = (rr.To - rr.From) / 2;
                var road = map.RoadsInOrder(cx, cy, 6).FirstOrDefault(o => o.Kind is "major" or "normal" or "minor") is { } found ? of(found)
                    : new SignRoad { Shape = new DetailMap.Shape([], 0, 0, 0, 0) { Kind = "minor", Width = 6 }, Limit = fallback };
                foreach (var travel in rr.Oneway ? (int[])[1] : [1, -1])
                {
                    double tx = ux * travel, ty = uy * travel, off = road.WidthOr(6) / 2 + Lateral;
                    Spot At(double d) => new(cx - tx * (half + d) - ty * off, cy - ty * (half + d) + tx * off, Math.Atan2(-ty, -tx));
                    if (SpeedLimit.Legal(road.Limit) <= 50)
                    {
                        Push("J10", At(60), road, null, null);
                        continue;
                    }
                    Push("J10", At(242), road, null, null);
                    foreach (var (d, n) in ((double, int)[])[(240, 3), (160, 2), (80, 1)]) Push("SPOOR-baken-" + n, At(d), road, null, null);
                }
            }
        }

        // traffic lights outside town
        foreach (var (x, y) in AllSignals(map, roads))
        {
            if (!nodes.TryGetValue(Key(new Point(x, y)), out var node)) continue;
            foreach (var a in node.Arms)
            {
                if (!a.Enter || !a.Road.Car || NoSignTypes.Contains(a.Road.Type)) continue;
                if (Limit(a, 150) < 70 || Along(a, 150) is not { } p) continue;
                var off = a.Road.WidthOr(6) / 2 + Lateral;
                PushArm("J32", new Spot(p.X + p.Uy * off, p.Y - p.Ux * off, Math.Atan2(p.Uy, p.Ux)), a);
            }
        }

        // cycle paths that leave a fast road
        foreach (var r in roads)
        {
            if (r.Cat != "cycle" || r.Type != "cycleway" || r.P.Length < 2 || r.Length < 80 || r.Bridge || r.Tunnel) continue;
            foreach (var start in (bool[])[true, false])
            {
                Point e = start ? r.P[0] : r.P[^1], n = start ? r.P[1] : r.P[^2];
                var host = map.RoadsNear(e.X, e.Y, 5).Any(s => s.Kind is "major" or "normal" or "minor" && of(s) is var o
                    && !NoSignTypes.Contains(o.Type) && !o.Type.Contains("motorway", StringComparison.Ordinal) && !o.Type.Contains("trunk", StringComparison.Ordinal)
                    && SpeedLimit.Legal(o.Limit) >= 60);
                if (!host) continue;
                var dl = Hypot(n.X - e.X, n.Y - e.Y);
                if (dl < 3) continue;
                double ux = (n.X - e.X) / dl, uy = (n.Y - e.Y) / dl, off = r.WidthOr(2) / 2 + Lateral;
                if (Push("G11", new Spot(e.X + ux * 3 - uy * off, e.Y + uy * 3 + ux * off, Math.Atan2(-uy, -ux)), r, (ux, uy), e))
                    list[^1] = list[^1] with { Clear = 2.2 };
            }
        }
        return list;
    }
}
