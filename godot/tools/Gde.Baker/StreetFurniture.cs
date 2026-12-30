using System.Globalization;
using Gde.Baker.Models;
using Gde.World;

namespace Gde.Baker;

/// <summary>A road as the furniture rules read it (streetfurniture.js). Z is the height profile, when the road has one.</summary>
internal sealed record FurnitureRoad(Point[] Points, double[]? Z, string Cat, string Type, double Width, string Ref, bool Oneway, bool Bridge, bool Tunnel);

/// <summary>A row of mapped furniture. Lines are the pieces a road cut a hedge into (tilegreenery.js trimHedgeRow).</summary>
internal sealed record MappedFurniture(string Kind, Point[] Points, double H = 0, Point[][]? Lines = null);

/// <summary>A place a gantry can sign to (worldplaces.js signs).</summary>
internal sealed record SignPlace(string Name, double X, double Y, double Weight, double Scale = 120000, double Max = 0);

/// <summary>One item: kind, place, angle and, per kind, length (S), height (H), height above the ground (Z) and text.</summary>
internal sealed record FurnitureItem(string Kind, double X, double Y, double A, double? S = null, double? H = null, double? Z = null,
    string[]? Text = null, bool Rule = false)
{
    /// <summary>The guardrail line a piece is part of; only pieces of different lines count as doubles.</summary>
    public int? Line { get; init; }
}

/// <summary>
/// The part of game/js/streetfurniture.js (furnitureForTileSteps) the bake takes: guard rails, noise screens, speed tables,
/// gantries, hectometre posts and the mapped hedges and fences (which the street detail is held against). The other
/// mapped things are in the tile tables, and lamps, bollards and place boards are made elsewhere.
/// </summary>
internal static class StreetFurniture
{
    private const double GuardrailPiece = 4, GuardrailOffset = 0.7, GuardrailGap = 18, GuardrailMaxZ = 1.2, GuardrailMinZ = -0.9,
        HectometerOffset = 1.8, GantryBefore = 140, GantryClear = 6.4, HedgeHeight = 1.4, RG = 24;

    // monument areas (heritagearea.js): none of these kinds there except the hedge and the fence
    private static readonly (double X, double Y, double Radius)[] Monuments = [(42470, 22800, 235), (19305, -11609, 150), (-50, 257, 80)];

    private static bool IsMain(FurnitureRoad r) => r.Type is "motorway" or "trunk";
    private static bool Link(FurnitureRoad r) => r.Type is "motorway_link" or "trunk_link";
    private static bool Car(FurnitureRoad r) => r.Cat is "major" or "normal" or "minor";

    private static double NodeKey(Point p) => Jm.Round(p.X * 100) * 1e7 + Jm.Round(p.Y * 100);

    private static double ZAt(FurnitureRoad r, int i, double t) =>
        r.Z is not { } z ? 0 : i + 1 < z.Length ? z[i] + (z[i + 1] - z[i]) * t : double.NaN;

    public static List<FurnitureItem> ForTile(double x0, double y0, double size, IReadOnlyList<FurnitureRoad> roads, IReadOnlyList<MappedFurniture> mapped,
        IReadOnlyList<Point[]> water, IReadOnlyList<Point[]> rails, IReadOnlyList<Point[]> buildings, IReadOnlyList<SignPlace> places)
    {
        var items = new List<(string Key, FurnitureItem Item)>();
        void Add(FurnitureItem it)
        {
            if (!(it.X >= x0 && it.X < x0 + size && it.Y >= y0 && it.Y < y0 + size)) return;
            var key = string.Create(CultureInfo.InvariantCulture, $"{it.Kind}@{(long)Jm.Round(it.X * 10)},{(long)Jm.Round(it.Y * 10)}");
            items.Add((key, it));
        }

        // the nodes shared by car roads
        var shared = new Dictionary<double, List<FurnitureRoad>>();
        foreach (var r in roads)
        {
            if (!Car(r)) continue;
            foreach (var p in ((Point[])[r.Points[0], r.Points[^1]]).Concat(r.Points))
            {
                var key = NodeKey(p);
                if (!shared.TryGetValue(key, out var list)) shared[key] = list = [];
                if (!list.Any(o => ReferenceEquals(o, r))) list.Add(r);
            }
        }
        var axes = RefAxes(roads);

        // carriageways and cycle paths by cell
        var cells = new Dictionary<(int, int), List<(FurnitureRoad Road, int Index)>>();
        foreach (var r in roads)
        {
            if (r.Cat == "foot") continue;
            var p = r.Points;
            var h = r.Width / 2 + 0.3;
            for (var i = 0; i < p.Length - 1; i++)
                for (var gx = (int)Math.Floor((Math.Min(p[i].X, p[i + 1].X) - h) / RG); gx <= (int)Math.Floor((Math.Max(p[i].X, p[i + 1].X) + h) / RG); gx++)
                    for (var gy = (int)Math.Floor((Math.Min(p[i].Y, p[i + 1].Y) - h) / RG); gy <= (int)Math.Floor((Math.Max(p[i].Y, p[i + 1].Y) + h) / RG); gy++)
                    {
                        if (!cells.TryGetValue((gx, gy), out var list)) cells[(gx, gy)] = list = [];
                        list.Add((r, i));
                    }
        }
        bool OnOtherRoad(FurnitureRoad? own, double x, double y)
        {
            if (!cells.TryGetValue(((int)Math.Floor(x / RG), (int)Math.Floor(y / RG)), out var list)) return false;
            foreach (var (r, i) in list)
            {
                var p = r.Points;
                double dx = p[i + 1].X - p[i].X, dy = p[i + 1].Y - p[i].Y, l2 = dx * dx + dy * dy;
                if (l2 == 0) l2 = 1e-9;
                var t = Math.Max(0, Math.Min(1, ((x - p[i].X) * dx + (y - p[i].Y) * dy) / l2));
                if (Math.Abs(ZAt(r, i, t)) > 3) continue;
                // (its own carriageway where a tight bend folds the offset line back onto it)
                if (Jm.Hypot(p[i].X + dx * t - x, p[i].Y + dy * t - y) < r.Width / 2 + (ReferenceEquals(r, own) ? -0.05 : 0.3)) return true;
            }
            return false;
        }

        var waterBoxes = water.Select(w => (Ring: w, Box: Outline(w))).ToList();
        bool Wet(double x, double y) => waterBoxes.Any(w => x >= w.Box.MinX && x <= w.Box.MaxX && y >= w.Box.MinY && y <= w.Box.MaxY && DetailMap.Inside(x, y, w.Ring));
        bool OnRail(double x, double y) => rails.Any(r => r.Length > 1 && SegNear(r, x, y, 2.1 + 0.4));
        var footways = roads.Where(r => r.Cat == "foot" && !r.Bridge).ToList();
        bool OnFoot(double x, double y) => footways.Any(r => SegNear(r.Points, x, y, Math.Max(0.6, (r.Width != 0 ? r.Width : 1.5) / 2)));
        var houses = buildings.Where(b => b.Length >= 3).Select(b => (Ring: b, Box: Outline(b))).ToList();
        bool InHouse(double x, double y) => houses.Any(h => x >= h.Box.MinX && x <= h.Box.MaxX && y >= h.Box.MinY && y <= h.Box.MaxY && DetailMap.Inside(x, y, h.Ring));
        bool PieceOnWayOrWater(double x, double y, double a, double s)
        {
            double hx = Jm.Cos(a) * s / 2, hy = Jm.Sin(a) * s / 2;
            foreach (var (px, py) in ((double, double)[])[(x, y), (x - hx, y - hy), (x + hx, y + hy)])
                if (OnOtherRoad(null, px, py) || Wet(px, py) || OnRail(px, py) || OnFoot(px, py) || InHouse(px, py)) return true;
            return false;
        }

        // mapped objects
        foreach (var m in mapped)
        {
            if (m.Points.Length > 1)
            {
                var kind = m.Kind switch { "guard_rail" => "guardrail", "noise_barrier" or "wall" => "noise", _ => m.Kind };
                if (kind is not ("guardrail" or "fence" or "noise" or "hedge")) continue;
                foreach (var line in kind == "hedge" && m.Lines is not null ? m.Lines : [m.Points])
                    foreach (var (x, y, a, s, _) in Pieces([.. line.Select(p => (p.X, p.Y, (double?)null))], kind == "guardrail" ? GuardrailPiece : 3))
                    {
                        if (kind is "fence" or "hedge" && PieceOnWayOrWater(x, y, a, s)) continue;
                        double? h = kind == "noise" ? (m.H != 0 ? m.H : 4) : kind == "hedge" ? (double.IsFinite(m.H) && m.H > 0 ? m.H : HedgeHeight) : null;
                        Add(new FurnitureItem(kind, x, y, a, s, h));
                    }
                continue;
            }
            if (m.Kind != "speedbump" || m.Points.Length == 0) continue;
            var at = m.Points[0];
            if (NearestRoad(roads, at.X, at.Y) is not { } near || near.D > near.Road.Width / 2 + 1 || !Car(near.Road)) continue;
            Add(new FurnitureItem("speedbump", at.X, at.Y, Jm.Atan2(near.Uy, near.Ux), near.Road.Width));
        }

        for (var index = 0; index < roads.Count; index++)
        {
            var r = roads[index];
            var p = r.Points;
            if (p.Length < 2) continue;
            // guard rails: motorway and trunk carriageways and their slip roads at street level
            if ((IsMain(r) || Link(r)) && !r.Bridge && !r.Tunnel)
            {
                var joins = JoinsOf(r, shared);
                foreach (var side in r.Oneway ? (IsMain(r) ? (int[])[1, -1] : [1]) : [1, -1])
                {
                    var offset = OffsetLine(p, side * (r.Width / 2 + GuardrailOffset));
                    var run = new List<(double X, double Y, double? Z)>();
                    var line = index * 2 + (side > 0 ? 0 : 1);
                    void Flush()
                    {
                        if (run.Count > 1)
                            foreach (var (x, y, a, s, z) in Pieces(Straighten(run), GuardrailPiece))
                                Add(new FurnitureItem("guardrail", x, y, a, s, null, z, null, true) { Line = line });
                        run.Clear();
                    }
                    for (var i = 0; i < offset.Length - 1; i++)
                    {
                        var n = (int)Math.Max(1, Math.Ceiling(Jm.Hypot(offset[i + 1].X - offset[i].X, offset[i + 1].Y - offset[i].Y) / 1));
                        for (var k = 0; k <= n; k++)
                        {
                            if (k == 0 && i > 0) continue;
                            var t = (double)k / n;
                            double x = offset[i].X + (offset[i + 1].X - offset[i].X) * t, y = offset[i].Y + (offset[i + 1].Y - offset[i].Y) * t;
                            double cx = p[i].X + (p[i + 1].X - p[i].X) * t, cy = p[i].Y + (p[i + 1].Y - p[i].Y) * t;
                            var z = ZAt(r, i, t);
                            var ok = z <= GuardrailMaxZ && z >= GuardrailMinZ && !joins.Any(j => Jm.Hypot(j.X - cx, j.Y - cy) < GuardrailGap) && !OnOtherRoad(r, x, y);
                            if (ok) run.Add((x, y, z));
                            else Flush();
                        }
                    }
                    Flush();
                }
            }
            // hectometre posts on the right verge of motorways and trunk roads with a ref
            if (IsMain(r) && r.Ref.Length > 0 && axes.TryGetValue(r.Ref, out var axis))
                Walk(p, 5, 0, (x, y, ux, uy, i, t) =>
                {
                    if (Math.Abs(ZAt(r, i, t)) > 0.3) return;
                    var hm = (x * axis.Ux + y * axis.Uy) / 100;
                    if (Math.Abs(hm - Jm.Round(hm)) > 0.025) return;
                    var off = r.Width / 2 + HectometerOffset;
                    double nx = -uy, ny = ux;
                    if (OnOtherRoad(r, x + nx * off, y + ny * off)) return;
                    var text = (axis.Base + Jm.Round(hm) / 10).ToString("F1", CultureInfo.InvariantCulture).Replace('.', ',');
                    Add(new FurnitureItem("hectometer", x + nx * off, y + ny * off, Jm.Atan2(uy, ux), Text: [text], Rule: true));
                });
            // gantries: where a slip road leaves a motorway or trunk carriageway
            if (Link(r) && r.Oneway) Gantry(r, shared, places, Add);
        }

        var kept = new List<FurnitureItem>();
        var seen = new HashSet<string>(StringComparer.Ordinal);
        var rails4 = new Dictionary<(int, int), List<FurnitureItem>>();
        foreach (var (key, it) in items.OrderBy(i => i.Key, StringComparer.Ordinal))
        {
            if (seen.Contains(key)) continue;
            if (it.Kind == "guardrail")
            {
                int cx = (int)Math.Floor(it.X / 4), cy = (int)Math.Floor(it.Y / 4);
                var dup = false;
                for (var gx = -1; gx <= 1 && !dup; gx++)
                    for (var gy = -1; gy <= 1 && !dup; gy++)
                        if (rails4.TryGetValue((cx + gx, cy + gy), out var near))
                            dup = near.Any(o => o.Line != it.Line && Jm.Hypot(o.X - it.X, o.Y - it.Y) < 1.2 && Math.Abs(Jm.Sin(o.A - it.A)) < 0.3);
                if (dup) continue;
                if (!rails4.TryGetValue((cx, cy), out var here)) rails4[(cx, cy)] = here = [];
                here.Add(it);
            }
            seen.Add(key);
            if (it.Kind is not ("hedge" or "fence") && Monuments.Any(m => Jm.Hypot(it.X - m.X, it.Y - m.Y) <= m.Radius)) continue;
            kept.Add(it);
        }
        return kept;
    }

    private static (double MinX, double MinY, double MaxX, double MaxY) Outline(Point[] p)
    {
        double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
        foreach (var q in p)
        {
            if (q.X < x0) x0 = q.X;
            if (q.X > x1) x1 = q.X;
            if (q.Y < y0) y0 = q.Y;
            if (q.Y > y1) y1 = q.Y;
        }
        return (x0, y0, x1, y1);
    }

    // tileplace.js segDistD
    private static double SegmentDistance(double x, double y, Point a, Point b)
    {
        double dx = b.X - a.X, dy = b.Y - a.Y, l2 = dx * dx + dy * dy;
        if (l2 == 0) l2 = 1e-9;
        var t = Math.Max(0, Math.Min(1, ((x - a.X) * dx + (y - a.Y) * dy) / l2));
        return Jm.Hypot(a.X + dx * t - x, a.Y + dy * t - y);
    }

    private static bool SegNear(Point[] p, double x, double y, double d)
    {
        for (var i = 0; i < p.Length - 1; i++)
        {
            Point a = p[i], b = p[i + 1];
            if ((x < a.X - d && x < b.X - d) || (x > a.X + d && x > b.X + d) || (y < a.Y - d && y < b.Y - d) || (y > a.Y + d && y > b.Y + d)) continue;
            if (SegmentDistance(x, y, a, b) < d) return true;
        }
        return false;
    }

    // calls at(x, y, ux, uy, segment, t) every `step` m along the line, from `start`
    private static void Walk(Point[] p, double step, double start, Action<double, double, double, double, int, double> at)
    {
        double s0 = 0, next = start;
        for (var i = 0; i < p.Length - 1; i++)
        {
            double ax = p[i].X, ay = p[i].Y, len = Jm.Hypot(p[i + 1].X - ax, p[i + 1].Y - ay);
            if (len < 1e-6) continue;
            double ux = (p[i + 1].X - ax) / len, uy = (p[i + 1].Y - ay) / len;
            while (next <= s0 + len)
            {
                at(ax + ux * (next - s0), ay + uy * (next - s0), ux, uy, i, (next - s0) / len);
                next += step;
            }
            s0 += len;
        }
    }

    // where a carriageway is joined by something other than its own carrying-on
    private static List<Point> JoinsOf(FurnitureRoad r, Dictionary<double, List<FurnitureRoad>> shared)
    {
        var joins = new List<Point>();
        foreach (var p in r.Points)
        {
            var key = NodeKey(p);
            if (!shared.TryGetValue(key, out var list) || list.Count < 2) continue;
            var other = list.Where(q => !ReferenceEquals(q, r)).ToList();
            var carryOn = other.Count == 1 && other[0].Type == r.Type && other[0].Ref == r.Ref
                && (NodeKey(other[0].Points[0]) == key || NodeKey(other[0].Points[^1]) == key);
            if (!carryOn) joins.Add(p);
        }
        return joins;
    }

    // the principal direction of the roads with one ref (for hectometre numbers)
    private static Dictionary<string, (double Ux, double Uy, double Base)> RefAxes(IReadOnlyList<FurnitureRoad> roads)
    {
        var sums = new OrderedDictionary<string, double[]>(StringComparer.Ordinal); // sx, sy, n, xx, xy, yy
        foreach (var r in roads)
        {
            if (r.Ref.Length == 0 || !IsMain(r)) continue;
            if (!sums.TryGetValue(r.Ref, out var a)) sums[r.Ref] = a = new double[6];
            foreach (var p in r.Points) { a[0] += p.X; a[1] += p.Y; a[2]++; }
        }
        foreach (var r in roads)
        {
            if (r.Ref.Length == 0 || !IsMain(r) || !sums.TryGetValue(r.Ref, out var a)) continue;
            double mx = a[0] / a[2], my = a[1] / a[2];
            foreach (var p in r.Points)
            {
                double dx = p.X - mx, dy = p.Y - my;
                a[3] += dx * dx;
                a[4] += dx * dy;
                a[5] += dy * dy;
            }
        }
        var axes = new Dictionary<string, (double, double, double)>(StringComparer.Ordinal);
        foreach (var (name, a) in sums)
        {
            var th = 0.5 * Jm.Atan2(2 * a[4], a[3] - a[5]);
            double ux = Jm.Cos(th), uy = Jm.Sin(th);
            if (ux + uy < 0) (ux, uy) = (-ux, -uy);
            var start = 0;
            foreach (var c in name) start = (start * 31 + c) % 600;
            axes[name] = (ux, uy, 20 + start / 10.0);
        }
        return axes;
    }

    private static string DestinationFor(double x, double y, double ux, double uy, IReadOnlyList<SignPlace> places)
    {
        SignPlace? best = null;
        var score = double.NegativeInfinity;
        foreach (var p in places)
        {
            double dx = p.X - x, dy = p.Y - y, d = Jm.Hypot(dx, dy);
            if (d < 4000 || (p.Max != 0 && d > p.Max)) continue;
            var s = (dx * ux + dy * uy) / d - d / (p.Scale != 0 ? p.Scale : 120000) + p.Weight;
            if (s > score) (score, best) = (s, p);
        }
        return best?.Name ?? "Centrum";
    }

    // a portal over the carriageway before the split, signing the exit and the way on
    private static void Gantry(FurnitureRoad r, Dictionary<double, List<FurnitureRoad>> shared, IReadOnlyList<SignPlace> places, Action<FurnitureItem> add)
    {
        var p = r.Points;
        var split = NodeKey(p[0]);
        // the main carriageway running into the split (it may end there)
        var main = shared.GetValueOrDefault(split)?.Find(q => !ReferenceEquals(q, r) && IsMain(q) && q.Oneway && NodeKey(q.Points[0]) != split);
        if (main is null) return;
        double s = 0, at = -1;
        for (var i = 0; i < main.Points.Length; i++)
        {
            if (i > 0) s += Jm.Hypot(main.Points[i].X - main.Points[i - 1].X, main.Points[i].Y - main.Points[i - 1].Y);
            if (NodeKey(main.Points[i]) == split) { at = s; break; }
        }
        var back = Math.Max(at - GantryBefore, Math.Min(at - 40, 10));
        if (at < 40) return;
        Walk(main.Points, 1e9, back, (x, y, ux, uy, i, t) =>
        {
            if (Math.Abs(ZAt(main, i, t)) > 0.3) return;
            double ex = p[^1].X - p[0].X, ey = p[^1].Y - p[0].Y, el = Jm.Hypot(ex, ey);
            if (el == 0) el = 1;
            var exitTo = DestinationFor(x, y, ex / el, ey / el, places);
            var onTo = DestinationFor(x, y, ux, uy, places);
            var number = main.Ref.Split(';')[0];
            var exit = r.Ref.Length > 0 ? r.Ref.Split(';')[0] + " " : "";
            add(new FurnitureItem("gantry", x, y, Jm.Atan2(uy, ux), main.Width + 3, GantryClear,
                Text: [$"{(number.Length > 0 ? number + " " : "")}{onTo}", exit + (exitTo == onTo ? "Centrum" : exitTo)], Rule: true));
        });
    }

    // the line offset by `off` m to the right of travel (y points south), mitred, the mitre held to 2x
    private static Point[] OffsetLine(Point[] p, double off)
    {
        var result = new Point[p.Length];
        for (var i = 0; i < p.Length; i++)
        {
            Point a = p[Math.Max(0, i - 1)], b = p[Math.Min(p.Length - 1, i + 1)];
            double nx = 0, ny = 0;
            foreach (var (from, to) in ((Point, Point)[])[(a, p[i]), (p[i], b)])
            {
                double dx = to.X - from.X, dy = to.Y - from.Y, l = Jm.Hypot(dx, dy);
                if (l > 1e-6) { nx += -dy / l; ny += dx / l; }
            }
            var n = Jm.Hypot(nx, ny);
            if (n < 1e-6)
            {
                double dx = b.X - a.X, dy = b.Y - a.Y, m = Jm.Hypot(dx, dy);
                if (m == 0) m = 1;
                (nx, ny) = (-dy / m, dx / m);
            }
            else (nx, ny) = (nx / n, ny / n);
            double k = 1;
            if (i > 0 && i < p.Length - 1)
            {
                double dx = p[i + 1].X - p[i].X, dy = p[i + 1].Y - p[i].Y, m = Jm.Hypot(dx, dy);
                if (m == 0) m = 1;
                k = Math.Min(2, 1 / Math.Max(0.5, -nx * dy / m + ny * dx / m));
            }
            result[i] = new Point(p[i].X + nx * off * k, p[i].Y + ny * off * k);
        }
        return result;
    }

    // drops the points of a densely sampled line that lie on a straight run (Douglas-Peucker, 3 cm)
    private static (double X, double Y, double? Z)[] Straighten(List<(double X, double Y, double? Z)> p, double tolerance = 0.03)
    {
        var keep = new bool[p.Count];
        keep[0] = keep[^1] = true;
        var stack = new Stack<(int, int)>();
        stack.Push((0, p.Count - 1));
        while (stack.TryPop(out var span))
        {
            var (a, b) = span;
            double ax = p[a].X, ay = p[a].Y, dx = p[b].X - ax, dy = p[b].Y - ay, l = Jm.Hypot(dx, dy);
            if (l == 0) l = 1e-9;
            var worst = -1;
            var most = tolerance;
            for (var i = a + 1; i < b; i++)
            {
                var d = Math.Abs((p[i].X - ax) * dy - (p[i].Y - ay) * dx) / l;
                if (d > most) (most, worst) = (d, i);
            }
            if (worst > 0)
            {
                keep[worst] = true;
                stack.Push((a, worst));
                stack.Push((worst, b));
            }
        }
        return [.. p.Where((_, i) => keep[i])];
    }

    // a line cut into straight pieces of at most `piece` m
    private static IEnumerable<(double X, double Y, double A, double S, double? Z)> Pieces((double X, double Y, double? Z)[] p, double piece)
    {
        for (var i = 0; i < p.Length - 1; i++)
        {
            double ax = p[i].X, ay = p[i].Y, len = Jm.Hypot(p[i + 1].X - ax, p[i + 1].Y - ay);
            if (len < 0.2) continue;
            var n = (int)Math.Max(1, Jm.Round(len / piece));
            var a = Jm.Atan2(p[i + 1].Y - ay, p[i + 1].X - ax);
            for (var k = 0; k < n; k++)
            {
                var t = (k + 0.5) / n;
                double? z = p[i].Z is { } za ? Jm.Round((za + (p[i + 1].Z!.Value - za) * t) * 100) / 100 : null;
                yield return (ax + (p[i + 1].X - ax) * t, ay + (p[i + 1].Y - ay) * t, a, len / n, z);
            }
        }
    }

    // util.js nearestOnRoadList: the first of equally near roads wins
    private static (FurnitureRoad Road, double D, double Ux, double Uy)? NearestRoad(IReadOnlyList<FurnitureRoad> roads, double x, double y)
    {
        var best = double.PositiveInfinity;
        FurnitureRoad? road = null;
        double bx = 0, by = 0;
        foreach (var r in roads)
        {
            if (r.Cat == "foot") continue;
            var p = r.Points;
            for (var i = 0; i < p.Length - 1; i++)
            {
                double ax = p[i].X, ay = p[i].Y, abx = p[i + 1].X - ax, aby = p[i + 1].Y - ay, len2 = abx * abx + aby * aby;
                var t = len2 > 1e-9 ? ((x - ax) * abx + (y - ay) * aby) / len2 : 0;
                t = t <= 0 ? 0 : t >= 1 ? 1 : t;
                double ex = x - (ax + abx * t), ey = y - (ay + aby * t), d2 = ex * ex + ey * ey;
                if (road is null || d2 < best) (best, road, bx, by) = (d2, r, abx, aby);
            }
        }
        if (road is null) return null;
        var len = Jm.Hypot(bx, by);
        if (len == 0) len = 1e-9;
        return (road, Math.Sqrt(best), bx / len, by / len);
    }
}
