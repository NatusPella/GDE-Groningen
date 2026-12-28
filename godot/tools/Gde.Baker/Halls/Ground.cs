using Gde.Baker.Interiors;
using Gde.World;

namespace Gde.Baker.Halls;

/// <summary>
/// The roads, water and buildings of the tiles round a point, with the questions of the game about a spot: waterlevels.js
/// waterAt, wegvlak.js onRoadway and mapdata.js buildingsNear.
/// </summary>
internal sealed class Ground
{
    private sealed record Box(double X0, double Y0, double X1, double Y1)
    {
        public static Box Of(IReadOnlyList<Point> p) => new(p.Min(q => q.X), p.Min(q => q.Y), p.Max(q => q.X), p.Max(q => q.Y));
        public bool Meets(double x0, double y0, double x1, double y1) => X0 <= x1 && X1 >= x0 && Y0 <= y1 && Y1 >= y0;
    }

    private sealed class Way
    {
        public required long Gid { get; init; }
        public required Point[] Pts { get; init; }
        public required Box Box { get; init; }
        public required string Cat { get; init; }
        public required string Type { get; init; }
        public required double Width { get; init; }
        public bool Bridge { get; set; }
        public double[]? Z { get; set; }
    }

    private static readonly HashSet<string> Cars = ["major", "normal", "minor", "service"];
    private static readonly HashSet<string> Ring = ["motorway", "motorway_link", "trunk", "trunk_link"];
    private const double Reach = 320;
    // the cell of the building grid of the game: its buildingsNear answers with whole cells
    private const double BuildingCell = 80;

    private readonly List<Way> _roads = [];
    private readonly List<(Point[] Pts, Box Box)> _water = [];
    private readonly HashSet<(int, int)> _built = [];

    public Ground(string world, double x, double y)
    {
        var source = new Source(world);
        static int Tile(double v, double origin) => (int)Math.Floor((v - origin) / 1000);
        int i0 = Tile(x - Reach, 330), i1 = Tile(x + Reach, 330), j0 = Tile(y - Reach, 75), j1 = Tile(y + Reach, 75);
        var tiles = source.Tiles.Where(t => t.I >= i0 && t.I <= i1 && t.J >= j0 && t.J <= j1).OrderBy(t => t.I).ThenBy(t => t.J).ToList();
        var seen = new HashSet<(int Kind, long Gid)>();
        var roads = new Dictionary<long, Way>();
        foreach (var tile in tiles)
        {
            var tables = source.Read(tile, out _);
            foreach (var kind in (int[])[Gdt.Buildings, Gdt.Roads, Gdt.Water])
            {
                if (!tables.TryGetValue(kind, out var t)) continue;
                for (var row = 0; row < t.Rows; row++)
                {
                    var gid = (long)t.Number("gid", row, -1);
                    var pts = t.Points("pts", row);
                    if (pts.Length == 0 || !seen.Add((kind, gid))) continue;
                    var box = Box.Of(pts);
                    if (kind == Gdt.Buildings)
                    {
                        for (var cx = (int)Math.Floor(box.X0 / BuildingCell); cx <= (int)Math.Floor(box.X1 / BuildingCell); cx++)
                            for (var cy = (int)Math.Floor(box.Y0 / BuildingCell); cy <= (int)Math.Floor(box.Y1 / BuildingCell); cy++)
                                _built.Add((cx, cy));
                    }
                    else if (kind == Gdt.Water)
                    {
                        // water of an older tile that is only drawn flat is not in the water grid of the game
                        if (!(Truthy(t.Get("flat", row)) && t.Get("nav", row) is null)) _water.Add((pts, box));
                    }
                    else
                    {
                        roads[gid] = new()
                        {
                            Gid = gid, Pts = pts, Box = box, Cat = t.Text("cat", row), Type = t.Text("type", row),
                            Width = t.Number("width", row, double.NaN), Bridge = Truthy(t.Get("bridge", row)),
                        };
                        _roads.Add(roads[gid]);
                    }
                }
            }
        }
        foreach (var (gid, profile) in source.Heights(tiles).Heights)
            if (roads.TryGetValue(gid, out var road)) road.Z = profile.Z;
        foreach (var road in _roads) MarkDry(road);
    }

    private static bool Truthy(object? v) => v switch { null => false, bool b => b, double d => d != 0, string s => s.Length > 0, _ => true };

    private static bool InPolygon(double x, double y, Point[] ring)
    {
        var inside = false;
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
        {
            double xi = ring[i].X, yi = ring[i].Y, xj = ring[j].X, yj = ring[j].Y;
            if (yi > y != yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
        }
        return inside;
    }

    public bool Water(double x, double y) => _water.Any(w => x >= w.Box.X0 && x <= w.Box.X1 && y >= w.Box.Y0 && y <= w.Box.Y1 && InPolygon(x, y, w.Pts));

    // mapdata.js markDryRoad: a car road over water without a bridge tag is a dry deck
    private void MarkDry(Way r)
    {
        if (r.Bridge || !Cars.Contains(r.Cat)) return;
        for (var i = 0; i < r.Pts.Length - 1; i++)
        {
            Point a = r.Pts[i], b = r.Pts[i + 1];
            double x0 = Math.Min(a.X, b.X), x1 = Math.Max(a.X, b.X), y0 = Math.Min(a.Y, b.Y), y1 = Math.Max(a.Y, b.Y);
            if (!_water.Any(w => w.Box.Meets(x0, y0, x1, y1))) continue;
            var steps = Math.Max(1, (int)Math.Ceiling(Js.Hypot(b.X - a.X, b.Y - a.Y) / 2));
            for (var k = 0; k <= steps; k++)
            {
                if (!Water(a.X + (b.X - a.X) * k / steps, a.Y + (b.Y - a.Y) * k / steps)) continue;
                if (r.Z is { } z)
                {
                    double za = i < z.Length ? z[i] : 0, zb = i + 1 < z.Length ? z[i + 1] : 0, height = za + (zb - za) * ((double)k / steps);
                    if (height < -1 || height > 1.5) continue;
                }
                r.Bridge = true;
                return;
            }
        }
    }

    private static double Distance2(double x, double y, Point a, Point b)
    {
        double dx = b.X - a.X, dy = b.Y - a.Y, l2 = dx * dx + dy * dy;
        var t = l2 > 0 ? Math.Max(0, Math.Min(1, ((x - a.X) * dx + (y - a.Y) * dy) / l2)) : 0;
        double px = x - (a.X + dx * t), py = y - (a.Y + dy * t);
        return px * px + py * py;
    }

    private IEnumerable<Way> Near(double x, double y, double r) => _roads.Where(q => q.Box.Meets(x - r, y - r, x + r, y + r));

    // the carriageway, the slope of a raised road and the asphalt round a junction
    private bool Carriageway(double x, double y, double margin)
    {
        foreach (var r in Near(x, y, 14))
        {
            if (!Cars.Contains(r.Cat)) continue;
            var ring = Ring.Contains(r.Type) || r.Z is not null && r.Cat == "major";
            var half = (ring ? r.Width / 2 + (r.Cat is "major" or "normal" or "minor" ? 1.8 : 0.3) : r.Width / 2) + margin;
            if (!(half > 0)) continue;
            if (x < r.Box.X0 - half || x > r.Box.X1 + half || y < r.Box.Y0 - half || y > r.Box.Y1 + half) continue;
            for (var i = 0; i < r.Pts.Length - 1; i++)
                if (Distance2(x, y, r.Pts[i], r.Pts[i + 1]) < half * half) return true;
        }
        // wegvlak.js junctionNodes: three road ends within 2.5 m
        var ends = new List<(Point P, double W, Way R)>();
        foreach (var r in Near(x, y, 16))
        {
            if (!Cars.Contains(r.Cat) || r.Bridge || r.Z is not null || r.Pts.Length < 2) continue;
            var w = r.Width > 0 ? r.Width : 5;
            ends.Add((r.Pts[0], w, r));
            ends.Add((r.Pts[^1], w, r));
        }
        var nodes = new List<Point>();
        foreach (var e in ends)
        {
            if (nodes.Any(n => Js.Hypot(n.X - e.P.X, n.Y - e.P.Y) < 2.5)) continue;
            var arms = ends.Where(q => Js.Hypot(q.P.X - e.P.X, q.P.Y - e.P.Y) < 2.5).ToList();
            if (arms.Select(q => q.R).Distinct().Count() < 3) continue;
            nodes.Add(e.P);
            if (Js.Hypot(e.P.X - x, e.P.Y - y) < arms.Max(q => q.W) / 2 + 1.5 + margin) return true;
        }
        return false;
    }

    /// <summary>On a road or path, its half width plus 0.6 m of verge.</summary>
    public bool Road(double x, double y)
    {
        if (Carriageway(x, y, 0.6)) return true;
        foreach (var r in Near(x, y, 18))
        {
            var limit = Math.Max(1, (r.Width > 0 ? r.Width : 3) / 2) + 0.6;
            for (var i = 0; i < r.Pts.Length - 1; i++)
                if (r.Pts[i] != r.Pts[i + 1] && Math.Sqrt(Distance2(x, y, r.Pts[i], r.Pts[i + 1])) < limit) return true;
        }
        return false;
    }

    /// <summary>No water, no building in the cells round the spot and no road.</summary>
    public bool Free(double x, double y)
    {
        if (Water(x, y)) return false;
        for (var cx = (int)Math.Floor((x - 7) / BuildingCell); cx <= (int)Math.Floor((x + 7) / BuildingCell); cx++)
            for (var cy = (int)Math.Floor((y - 7) / BuildingCell); cy <= (int)Math.Floor((y + 7) / BuildingCell); cy++)
                if (_built.Contains((cx, cy))) return false;
        return !Road(x, y);
    }
}
