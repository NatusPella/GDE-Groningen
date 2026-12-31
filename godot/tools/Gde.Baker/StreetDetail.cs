using Gde.Baker.Models;
using Gde.World;

namespace Gde.Baker;

/// <summary>A road as the street detail rules read it (streetdetail.js).</summary>
internal sealed record DetailRoad(Point[] Points, string Cat, string Type, double Width, bool Tunnel);

/// <summary>A building as the street detail rules read it; H is the number of storeys (0: not known).</summary>
internal sealed record DetailBuilding(Point[] Points, double H, string Kind, string Type)
{
    public double MinX { get; } = Points.Length > 0 ? Points.Min(p => p.X) : 0;
    public double MinY { get; } = Points.Length > 0 ? Points.Min(p => p.Y) : 0;
    public double MaxX { get; } = Points.Length > 0 ? Points.Max(p => p.X) : 0;
    public double MaxY { get; } = Points.Length > 0 ? Points.Max(p => p.Y) : 0;
}

/// <summary>One piece of street detail: kind (DETAIL_KINDS), place, angle and, for some kinds, length (S) and height (H).</summary>
internal readonly record struct DetailItem(string Kind, double X, double Y, double A, double? S = null, double? H = null);

/// <summary>
/// The street detail of quarters and villages for one tile (game/js/streetdetail.js, #1353): front gardens, bins, bikes,
/// fences, cabinets, signs, hay bales and reeds. Deterministic: every seed comes from the place of a building or a road.
/// The port keeps the order of every random draw, so the same input gives the same items.
/// </summary>
internal sealed class StreetDetail
{
    private const double HouseMin = 25, HouseMax = 450, HouseLevels = 3, FlatMin = 450, YardMin = 180, YardMax = 1500,
        Sidewalk = 1.7, GardenMax = 6, StreetReach = 16, FacadePlant = 0.4, DoorBench = 0.16, FlatContainer = 0.22, WorksContainer = 0.5,
        CabinetEvery = 95, ChargerEvery = 120, MeterEvery = 90, SignEvery = 420, Verge = 52, DitchRiet = 11;
    private const double RG = 24;
    private static readonly string[] Bikes = ["fietszwart", "fietsrood", "fietsblauw"];

    private sealed record Box(double X, double Y, double W, double L, double A, double Lv);

    private sealed record Front(double Nx, double Ny, double Tx, double Ty, double Half, double HalfT, double Space);

    private sealed record Hit(double D, DetailRoad Road, double Px, double Py, double Ux, double Uy);

    private readonly List<DetailItem> _items = [];
    private readonly HashSet<(string, double, double)> _seen = [];
    private readonly Dictionary<(int, int), List<(DetailRoad Road, int Index)>> _roadCells = [];
    private readonly Dictionary<(int, int), List<DetailBuilding>> _buildingCells = [];
    private readonly Dictionary<(int, int), List<(double X, double Y)>> _spots = [];
    private readonly List<DetailRoad> _roads = [];
    // the pedestrian areas, which are no road to these rules
    private readonly List<Point[]> _squares = [];
    private List<DetailBuilding> _buildings = [];
    private readonly IReadOnlyList<Point[]> _water, _rails;
    private readonly double _x0, _y0, _size;
    private readonly bool _realMeters;

    private StreetDetail(double x0, double y0, double size, IReadOnlyList<Point[]> water, IReadOnlyList<Point[]> rails, bool realMeters)
    {
        (_x0, _y0, _size, _water, _rails, _realMeters) = (x0, y0, size, water, rails, realMeters);
    }

    /// <param name="meters">The parking meters of the municipality that lie in the tile, in the order of parkeerdata.js.</param>
    /// <param name="realMeters">The municipality's data is there: no invented meters.</param>
    public static List<DetailItem> ForTile(double x0, double y0, double size, IEnumerable<DetailRoad> roads, IEnumerable<DetailBuilding> buildings,
        IReadOnlyList<Point[]> water, IReadOnlyList<Point[]> rails, IReadOnlyList<Point> trees, IReadOnlyList<Point> meters, bool realMeters)
    {
        var d = new StreetDetail(x0, y0, size, water, rails, realMeters);
        d.Index(roads, buildings);
        d.Run(trees, meters);
        return d._items;
    }

    private static uint SeedOf(double a, double b, int c = 0) => unchecked((uint)(
        (int)(long)Jm.Round(a * 10) * 73856093 ^ (int)(long)Jm.Round(b * 10) * 19349663 ^ c * 83492791));

    private bool InTile(double x, double y) => x >= _x0 && x < _x0 + _size && y >= _y0 && y < _y0 + _size;

    private bool Put(string kind, double x, double y, double a, double? s = null, double? h = null)
    {
        if (!InTile(x, y)) return false;
        if (!_seen.Add((kind, Jm.Round(x * 10), Jm.Round(y * 10)))) return false;
        _items.Add(new DetailItem(kind, x, y, a, s, h));
        return true;
    }

    private static int Cell(double v) => (int)Math.Floor(v / RG);

    private static void Add<T>(Dictionary<(int, int), List<T>> cells, (int, int) key, T value)
    {
        if (!cells.TryGetValue(key, out var list)) cells[key] = list = [];
        list.Add(value);
    }

    private void Index(IEnumerable<DetailRoad> roads, IEnumerable<DetailBuilding> buildings)
    {
        foreach (var r in roads)
        {
            if (r.Type == "pedestrian") _squares.Add(r.Points);
            if (r.Points.Length < 2 || r.Tunnel || r.Cat == "foot") continue;
            _roads.Add(r);
            var h = HalfWidth(r) + 2;
            for (var i = 0; i < r.Points.Length - 1; i++)
            {
                Point a = r.Points[i], b = r.Points[i + 1];
                for (var gx = Cell(Math.Min(a.X, b.X) - h); gx <= Cell(Math.Max(a.X, b.X) + h); gx++)
                    for (var gy = Cell(Math.Min(a.Y, b.Y) - h); gy <= Cell(Math.Max(a.Y, b.Y) + h); gy++)
                        Add(_roadCells, (gx, gy), (r, i));
            }
        }
        foreach (var b in buildings)
        {
            if (b.Points.Length < 4) continue;
            _buildings.Add(b);
            for (var gx = Cell(b.MinX - 1); gx <= Cell(b.MaxX + 1); gx++)
                for (var gy = Cell(b.MinY - 1); gy <= Cell(b.MaxY + 1); gy++)
                    Add(_buildingCells, (gx, gy), b);
        }
    }

    private static double HalfWidth(DetailRoad r) => (r.Width != 0 ? r.Width : r.Cat == "cycle" ? 2 : 5) / 2;

    private static double Width(DetailRoad r, double otherwise) => r.Width != 0 ? r.Width : otherwise;

    private static double SegDist(double x, double y, double ax, double ay, double bx, double by)
    {
        double dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
        var t = Math.Max(0, Math.Min(1, ((x - ax) * dx + (y - ay) * dy) / (l != 0 ? l : 1)));
        return Jm.Hypot(ax + dx * t - x, ay + dy * t - y);
    }

    private Hit? Nearest(double x, double y, double reach)
    {
        Hit? best = null;
        var bd = reach;
        int gx0 = Cell(x - reach), gx1 = Cell(x + reach), gy0 = Cell(y - reach), gy1 = Cell(y + reach);
        for (var gx = gx0; gx <= gx1; gx++)
            for (var gy = gy0; gy <= gy1; gy++)
            {
                if (!_roadCells.TryGetValue((gx, gy), out var list)) continue;
                foreach (var (r, i) in list)
                {
                    if (!IsStreet(r)) continue;
                    Point a = r.Points[i], b = r.Points[i + 1];
                    var d = SegDist(x, y, a.X, a.Y, b.X, b.Y);
                    if (d >= bd) continue;
                    double dx = b.X - a.X, dy = b.Y - a.Y, len = Jm.Hypot(dx, dy);
                    if (len == 0) len = 1;
                    var t = Math.Max(0, Math.Min(1, ((x - a.X) * dx + (y - a.Y) * dy) / (len * len)));
                    bd = d;
                    best = new Hit(d, r, a.X + dx * t, a.Y + dy * t, dx / len, dy / len);
                }
            }
        return best;
    }

    private static bool IsStreet(DetailRoad r) =>
        r.Cat != "cycle" && r.Type is "residential" or "living_street" or "unclassified" or "tertiary" or "secondary" or "primary" && !r.Tunnel;

    private static bool IsHome(string type) => type is "residential" or "living_street";

    private double BuildingGap(double x, double y, double reach = 3)
    {
        var best = double.PositiveInfinity;
        int gx0 = Cell(x - reach), gx1 = Cell(x + reach), gy0 = Cell(y - reach), gy1 = Cell(y + reach);
        var seen = new HashSet<DetailBuilding>(ReferenceEqualityComparer.Instance);
        for (var gx = gx0; gx <= gx1; gx++)
            for (var gy = gy0; gy <= gy1; gy++)
            {
                if (!_buildingCells.TryGetValue((gx, gy), out var list)) continue;
                foreach (var b in list)
                {
                    if (!seen.Add(b)) continue;
                    if (x < b.MinX - reach || x > b.MaxX + reach || y < b.MinY - reach || y > b.MaxY + reach) continue;
                    if (DetailMap.Inside(x, y, b.Points)) return 0;
                    for (var i = 0; i < b.Points.Length - 1; i++)
                        best = Math.Min(best, SegDist(x, y, b.Points[i].X, b.Points[i].Y, b.Points[i + 1].X, b.Points[i + 1].Y));
                }
            }
        return best;
    }

    private static (double MinX, double MinY, double MaxX, double MaxY) Bounds(Point[] p)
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

    private List<(Point[] Points, (double MinX, double MinY, double MaxX, double MaxY) Box)>? _waterBoxes;

    private bool InWater(double x, double y)
    {
        _waterBoxes ??= [.. _water.Where(w => w.Length >= 4).Select(w => (w, Bounds(w)))];
        foreach (var (points, q) in _waterBoxes)
        {
            if (x < q.MinX - 0.4 || x > q.MaxX + 0.4 || y < q.MinY - 0.4 || y > q.MaxY + 0.4) continue;
            if (DetailMap.Inside(x, y, points)) return true;
        }
        return false;
    }

    private bool OnRail(double x, double y)
    {
        foreach (var p in _rails)
            for (var i = 0; i < p.Length - 1; i++)
            {
                Point a = p[i], b = p[i + 1];
                if ((x < a.X - 2.6 && x < b.X - 2.6) || (x > a.X + 2.6 && x > b.X + 2.6) || (y < a.Y - 2.6 && y < b.Y - 2.6) || (y > a.Y + 2.6 && y > b.Y + 2.6)) continue;
                if (SegDist(x, y, a.X, a.Y, b.X, b.Y) < 2.6) return true;
            }
        return false;
    }

    // free: not on a carriageway or cycle path (edge + road), not in a building, not in water and not on the track
    private bool Clear(double x, double y, double house = 0.45, double road = 0.35)
    {
        if (BuildingGap(x, y, house) < house) return false;
        if (_roadCells.TryGetValue((Cell(x), Cell(y)), out var list))
            foreach (var (r, i) in list)
            {
                Point a = r.Points[i], b = r.Points[i + 1];
                if (SegDist(x, y, a.X, a.Y, b.X, b.Y) < HalfWidth(r) + road) return false;
            }
        return !InWater(x, y) && !OnRail(x, y);
    }

    private bool Clear((double X, double Y) p, double house = 0.45, double road = 0.35) => Clear(p.X, p.Y, house, road);

    private bool Taken(double x, double y, double r = 0.7)
    {
        int g = (int)Math.Floor(x / 2), h = (int)Math.Floor(y / 2), n = (int)Math.Ceiling(r / 2);
        for (var a = g - n; a <= g + n; a++)
            for (var b = h - n; b <= h + n; b++)
                if (_spots.TryGetValue((a, b), out var list))
                    foreach (var p in list)
                        if ((p.X - x) * (p.X - x) + (p.Y - y) * (p.Y - y) < r * r) return true;
        return false;
    }

    private void Claim(double x, double y) => Add(_spots, ((int)Math.Floor(x / 2), (int)Math.Floor(y / 2)), (x, y));

    private void Run(IReadOnlyList<Point> trees, IReadOnlyList<Point> meters)
    {
        // the parking meters of the municipality stand on their real places
        foreach (var m in meters)
        {
            var n = Nearest(m.X, m.Y, 14);
            if (Put("parkeerautomaat", m.X, m.Y, n is null ? 0 : Jm.Atan2(n.Py - m.Y, n.Px - m.X))) Claim(m.X, m.Y);
        }

        // a fixed order, so the result does not depend on the order in which the map gives the rows
        _buildings = [.. _buildings.OrderBy(b => b.MinX).ThenBy(b => b.MinY)];
        var roads = _roads.OrderBy(r => r.Points[0].X).ThenBy(r => r.Points[0].Y).ToList();

        foreach (var b in _buildings) Building(b);
        SiteFences();
        Streets(roads);
        TreeBeds(trees);
        Reeds();
    }

    // tileplace.js boxOf: a building's oriented box on its longest wall
    private static Box BoxOf(DetailBuilding b)
    {
        var p = b.Points;
        double best = 0, a = 0;
        for (var i = 0; i < p.Length - 1; i++)
        {
            var len = Jm.Hypot(p[i + 1].X - p[i].X, p[i + 1].Y - p[i].Y);
            if (len > best) { best = len; a = Jm.Atan2(p[i + 1].Y - p[i].Y, p[i + 1].X - p[i].X); }
        }
        double c = Jm.Cos(a), s = Jm.Sin(a);
        double u0 = double.PositiveInfinity, u1 = double.NegativeInfinity, v0 = double.PositiveInfinity, v1 = double.NegativeInfinity;
        foreach (var q in p)
        {
            double u = q.X * c + q.Y * s, v = -q.X * s + q.Y * c;
            if (u < u0) u0 = u;
            if (u > u1) u1 = u;
            if (v < v0) v0 = v;
            if (v > v1) v1 = v;
        }
        double cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
        return new Box(cu * c - cv * s, cu * s + cv * c, u1 - u0, v1 - v0, a, b.H != 0 ? b.H : 1);
    }

    // the signed area (positive: counter-clockwise)
    private static double SignedArea(Point[] p)
    {
        double s = 0;
        for (int i = 0, j = p.Length - 1; i < p.Length; j = i++) s += p[j].X * p[i].Y - p[i].X * p[j].Y;
        return s / 2;
    }

    private void Building(DetailBuilding b)
    {
        double cx = (b.MinX + b.MaxX) / 2, cy = (b.MinY + b.MaxY) / 2;
        if (cx < _x0 - 14 || cx >= _x0 + _size + 14 || cy < _y0 - 14 || cy >= _y0 + _size + 14) return;
        double lv = b.H != 0 ? b.H : 1, ar = Math.Abs(SignedArea(b.Points));
        if (ar < HouseMin || b.Kind == "church") return;
        var box = BoxOf(b);
        var rnd = new Models.Mulberry32(SeedOf(box.X, box.Y));
        var house = ar <= HouseMax && lv <= HouseLevels;
        var flat = ar > FlatMin && lv > 2.5 && lv <= 12;
        var works = ar > FlatMin && lv <= 2.5;
        // the facade to the street: of the four sides of the box the one with the shortest distance to a street
        double ca = Jm.Cos(box.A), sa = Jm.Sin(box.A);
        Front? front = null;
        ReadOnlySpan<(double Nx, double Ny, double Half, double Tx, double Ty, double HalfT)> sides =
        [
            (ca, sa, box.W / 2, -sa, ca, box.L / 2), (-ca, -sa, box.W / 2, sa, -ca, box.L / 2),
            (-sa, ca, box.L / 2, ca, sa, box.W / 2), (sa, -ca, box.L / 2, -ca, -sa, box.W / 2),
        ];
        foreach (var (nx, ny, half, tx, ty, halfT) in sides)
        {
            double mx = box.X + nx * (half + 0.2), my = box.Y + ny * (half + 0.2);
            if (Nearest(mx, my, StreetReach) is not { } hit) continue;
            // the street has to lie in front of the facade, not beside it
            double vx = hit.Px - mx, vy = hit.Py - my, vl = Jm.Hypot(vx, vy);
            if (vl == 0) vl = 1;
            if ((vx * nx + vy * ny) / vl < 0.5) continue;
            var space = hit.D - Width(hit.Road, 6) / 2 - 0.2;
            if (front is null || space < front.Space) front = new Front(nx, ny, tx, ty, half, halfT, space);
        }
        if (flat) Flat(box, front, rnd);
        else if (works) Works(box, front, rnd);
        else if (!house) return;
        else if (front is null) Yard(b, box, rnd);
        else House(box, front, rnd);
    }

    private void House(Box box, Front f, Models.Mulberry32 rnd)
    {
        double nx = f.Nx, ny = f.Ny, tx = f.Tx, ty = f.Ty, half = f.Half, halfT = f.HalfT, space = f.Space;
        var faceA = Jm.Atan2(ny, nx);
        var tAng = Jm.Atan2(ty, tx);
        (double X, double Y) At(double u, double d) => (box.X + nx * (half + d) + tx * u, box.Y + ny * (half + d) + ty * u);
        bool RowOk(double u, double d, double house = 0.45, double road = 0.35) => Clear(At(u, d), house, road);
        var doorU = Jm.Round((rnd.Next() - 0.5) * halfT * 0.9 * 2 * 2) / 2;
        var gd = Math.Min(space - Sidewalk, GardenMax);
        var style = rnd.Next();
        // the house number beside the front door
        if (halfT >= 2 && rnd.Next() < 0.85)
        {
            var u = doorU + (doorU > 0 ? -0.8 : 0.8);
            var (x, y) = At(u, 0.5);
            if (Math.Abs(u) < halfT - 0.2 && RowOk(u, 0.5, 0.2, 0.4) && !Taken(x, y, 0.6)) { Put("huisnummer", x, y, faceA); Claim(x, y); }
        }
        if (gd >= 1.5 && halfT >= 2)
        {
            // front garden: hedge or picket fence at gd from the facade, with a gap at the garden path
            double u0 = -halfT - 0.1, u1 = halfT + 0.1;
            const double gate = 0.65;
            var hedgeH = 0.62 + Jm.Round(rnd.Next() * 4) * 0.08;
            var kind = style < 0.5 ? "hedge" : style < 0.82 ? "lattenhek" : null;
            if (kind is not null)
            {
                foreach (var (a0, a1) in ((double, double)[])[(u0, doorU - gate), (doorU + gate, u1)])
                {
                    if (a1 - a0 < 0.8) continue;
                    if (!RowOk(a0, gd, 0.5, 0.5) || !RowOk(a1, gd, 0.5, 0.5) || !RowOk((a0 + a1) / 2, gd, 0.5, 0.5)) continue;
                    var n = (int)Math.Max(1, Jm.Round((a1 - a0) / 2));
                    var len = (a1 - a0) / n;
                    for (var i = 0; i < n; i++)
                    {
                        var (x, y) = At(a0 + len * (i + 0.5), gd);
                        if (kind == "hedge") Put("tuinhaag", x, y, tAng, len / 2, hedgeH);
                        else Put("lattenhek", x, y, FaceTo(tAng, faceA), len / 2);
                    }
                }
            }
            // garden path from the facade through the gap to the edge of the pavement
            var reach = Math.Min(gd + 1.2, space - 0.9);
            if (reach >= 1.2 && Clear(At(doorU, reach), 0.1))
                for (var d = 1.1; d - 1 < reach; d += 2)
                {
                    var (x, y) = At(doorU, d);
                    Put("tuinpad", x, y, faceA);
                }
            if (rnd.Next() < 0.3 && gd >= 2)
            {
                var side = rnd.Next() < 0.5 ? -1 : 1;
                var u = doorU + side * 1.5;
                var (x, y) = At(u, 0.4);
                if (Math.Abs(u) < halfT - 0.4 && RowOk(u, 0.4, 0.2) && !Taken(x, y, 0.9)) { Put("plantenbak", x, y, faceA); Claim(x, y); }
            }
            // letter box on a post at the edge of the garden
            if (rnd.Next() < 0.45)
            {
                var side = rnd.Next() < 0.5 ? -1 : 1;
                double u = doorU + side * 1.2, d = gd - 0.35;
                var (x, y) = At(u, d);
                if (Math.Abs(u) < halfT && RowOk(u, d, 0.4, 0.4) && !Taken(x, y, 0.8)) { Put("brievenbus", x, y, faceA); Claim(x, y); }
            }
            if (space >= 4 && halfT >= 3 && rnd.Next() < 0.18)
            {
                var side = rnd.Next() < 0.5 ? -1 : 1;
                double u = side * (halfT + 2.1), d = -1.8;
                var (x, y) = At(u, d);
                var ok = Clear(x, y, 0.5, 0.6);
                foreach (var (cu, cv) in ((double, double)[])[(-2.6, -1.4), (-2.6, 1.4), (2.6, -1.4), (2.6, 1.4)])
                    ok = ok && Clear(x + nx * cu + tx * cv, y + ny * cu + ty * cv, 0.5, 0.6);
                if (ok && !Taken(x, y, 3)) { Put("carport", x, y, faceA); Claim(x, y); }
            }
            // one or two wheelie bins on the side of the facade without the door
            var kn = rnd.Next() < 0.78 ? (rnd.Next() < 0.42 ? 2 : 1) : 0;
            for (var i = 0; i < kn; i++)
            {
                var side = doorU > 0 ? -1 : 1;
                var u = side * (halfT * (0.45 + rnd.Next() * 0.4)) + (i != 0 ? side * 0.85 : 0);
                var d = 0.65 + rnd.Next() * Math.Max(0, Math.Min(gd - 1.3, 1.6));
                var (x, y) = At(u, d);
                if (Math.Abs(u) > halfT - 0.3 || !RowOk(u, d, 0.25) || Taken(x, y)) continue;
                var bin = i == 0 ? (rnd.Next() < 0.7 ? "klikogrijs" : "klikogroen") : (rnd.Next() < 0.5 ? "klikoblauw" : "klikogroen");
                Put(bin, x, y, faceA + (rnd.Next() - 0.5) * 0.5);
                Claim(x, y);
            }
            // a bike by the door, along the facade
            if (rnd.Next() < 0.38)
            {
                var side = rnd.Next() < 0.5 ? -1 : 1;
                var u = doorU + side * (1.5 + rnd.Next() * 1.2);
                var d = 0.55 + rnd.Next() * 0.5;
                var (x, y) = At(u, d);
                if (Math.Abs(u) < halfT - 0.9 && RowOk(u, d, 0.2) && !Taken(x, y, 1.2))
                {
                    var bike = Bikes[(int)Math.Floor(rnd.Next() * 3)];
                    var turned = tAng + (rnd.Next() < 0.5 ? 0 : Math.PI);
                    Put(bike, x, y, turned + (rnd.Next() - 0.5) * 0.2);
                    Claim(x, y);
                }
            }
        }
        else if (space >= 2.4)
        {
            // the facade stands on the pavement: a bin or a bike against it
            if (rnd.Next() < 0.3)
            {
                var u = (rnd.Next() - 0.5) * halfT * 1.4;
                var (x, y) = At(u, 0.5);
                if (RowOk(u, 0.5, 0.2) && !Taken(x, y)) { Put(rnd.Next() < 0.7 ? "klikogrijs" : "klikogroen", x, y, faceA); Claim(x, y); }
            }
            if (rnd.Next() < 0.25)
            {
                var u = (rnd.Next() - 0.5) * halfT * 1.4;
                var (x, y) = At(u, 0.55);
                if (RowOk(u, 0.55, 0.2) && !Taken(x, y, 1.2))
                {
                    var bike = Bikes[(int)Math.Floor(rnd.Next() * 3)];
                    Put(bike, x, y, tAng + (rnd.Next() < 0.5 ? 0 : Math.PI));
                    Claim(x, y);
                }
            }
        }
        // planting against the facade and a bench by the door (#1353); its own generator
        var rx = new Models.Mulberry32(SeedOf(box.X, box.Y, 77));
        if (halfT >= 2.5 && space >= 1.6 && rx.Next() < FacadePlant)
        {
            var side = rx.Next() < 0.5 ? -1 : 1;
            var u = doorU + side * (2 + rx.Next() * 1.2);
            var (x, y) = At(u, 0.3);
            if (Math.Abs(u) < halfT - 0.5 && RowOk(u, 0.3, 0.1, 0.4) && !Taken(x, y, 0.8)) { Put("gevelplant", x, y, faceA); Claim(x, y); }
        }
        if (gd >= 2 && halfT >= 3 && rx.Next() < DoorBench)
        {
            var side = rx.Next() < 0.5 ? -1 : 1;
            var u = doorU + side * 2.6;
            var (x, y) = At(u, 0.5);
            if (Math.Abs(u) < halfT - 0.7 && RowOk(u, 0.5, 0.2, 0.4) && !Taken(x, y, 1.1)) { Put("deurbankje", x, y, faceA); Claim(x, y); }
        }
    }

    // the angle with which a piece of fence looks at the street
    private static double FaceTo(double tAng, double faceA) =>
        Jm.Sin(tAng) * Jm.Cos(faceA) - Jm.Cos(tAng) * Jm.Sin(faceA) > 0 ? tAng : tAng + Math.PI;

    private void Flat(Box box, Front? f, Models.Mulberry32 rnd)
    {
        if (f is null) return;
        double nx = f.Nx, ny = f.Ny, tx = f.Tx, ty = f.Ty, half = f.Half, halfT = f.HalfT, space = f.Space;
        (double X, double Y) At(double u, double d) => (box.X + nx * (half + d) + tx * u, box.Y + ny * (half + d) + ty * u);
        // a row of bikes against the facade, never two of the same colour beside each other
        if (space >= 3 && rnd.Next() < 0.85)
        {
            var n = 2 + (int)Math.Floor(rnd.Next() * 4);
            var u0 = (rnd.Next() - 0.5) * Math.Max(0, halfT * 1.2 - n * 0.35);
            var last = -1;
            for (var i = 0; i < n; i++)
            {
                var u = u0 + (i - n / 2.0) * 0.72;
                var (x, y) = At(u, 0.95);
                if (Math.Abs(u) > halfT - 0.5 || !Clear(x, y, 0.15) || Taken(x, y, 0.5)) continue;
                var k = (int)Math.Floor(rnd.Next() * 3);
                if (k == last) k = (k + 1) % 3;
                last = k;
                Put(Bikes[k], x, y, Jm.Atan2(-ny, -nx) + (rnd.Next() - 0.5) * 0.35);
                Claim(x, y);
            }
        }
        if (space >= 6 && rnd.Next() < 0.55)
        {
            var side = rnd.Next() < 0.5 ? -1 : 1;
            var u = side * Math.Min(halfT - 1.5, 4 + rnd.Next() * 4);
            var (x, y) = At(u, space - 3.2);
            if (Clear(x, y, 1, 0.8) && !Taken(x, y, 2)) { Put("afvalzuil", x, y, Jm.Atan2(ny, nx)); Claim(x, y); }
        }
        var rx = new Models.Mulberry32(SeedOf(box.X, box.Y, 78));
        for (var i = 0; i < 2 && space >= 2.4; i++)
        {
            if (rx.Next() > FacadePlant) continue;
            var u = (rx.Next() - 0.5) * Math.Max(0, halfT * 1.6);
            var (x, y) = At(u, 0.3);
            if (Math.Abs(u) < halfT - 0.6 && Clear(x, y, 0.1, 0.4) && !Taken(x, y, 1.1)) { Put("gevelplant", x, y, Jm.Atan2(ny, nx)); Claim(x, y); }
        }
        if (space >= 3 && rx.Next() < DoorBench)
        {
            var u = (rx.Next() - 0.5) * Math.Max(0, halfT * 1.4);
            var (x, y) = At(u, 0.5);
            if (Math.Abs(u) < halfT - 0.8 && Clear(x, y, 0.2, 0.4) && !Taken(x, y, 1.4)) { Put("deurbankje", x, y, Jm.Atan2(ny, nx)); Claim(x, y); }
        }
        if (space >= 7 && rx.Next() < FlatContainer)
        {
            var side = rx.Next() < 0.5 ? -1 : 1;
            var u = side * Math.Min(halfT - 2, 6 + rx.Next() * 4);
            var (x, y) = At(u, space - 4.2);
            if (Clear(x, y, 1.2, 1.2) && !Taken(x, y, 2.4)) { Put("afvalcontainer", x, y, Jm.Atan2(ny, nx)); Claim(x, y); }
        }
        if (space >= 11 && halfT >= 6 && rnd.Next() < 0.3)
        {
            var side = rnd.Next() < 0.5 ? -1 : 1;
            var u = side * (2 + rnd.Next() * Math.Max(0, halfT - 6));
            var (x, y) = At(u, 5.2);
            var ok = Clear(x, y, 1.5, 1.5);
            foreach (var (cu, cv) in ((double, double)[])[(-1.8, -0.9), (-1.8, 0.9), (1.8, -0.9), (1.8, 0.9)])
                ok = ok && Clear(x + nx * cu + tx * cv, y + ny * cu + ty * cv, 1.2, 1.2);
            if (ok && !Taken(x, y, 3)) { Put("speeltoestel", x, y, Jm.Atan2(ny, nx)); Claim(x, y); }
        }
    }

    private void Works(Box box, Front? f, Models.Mulberry32 rnd)
    {
        if (f is null || f.Space < 5.5 || f.HalfT < 5) return;
        double nx = f.Nx, ny = f.Ny, tx = f.Tx, ty = f.Ty, half = f.Half, halfT = f.HalfT, space = f.Space;
        (double X, double Y) At(double u, double d) => (box.X + nx * (half + d) + tx * u, box.Y + ny * (half + d) + ty * u);
        var d = space - 2.4;
        const double gate = 3.2;
        var tAng = Jm.Atan2(ty, tx);
        if (d < 2.5) return;
        var stacks = rnd.Next() < 0.7 ? 1 + (int)Math.Floor(rnd.Next() * 3) : 0;
        for (var i = 0; i < stacks; i++)
        {
            var side = rnd.Next() < 0.5 ? -1 : 1;
            var u = side * (gate + 1.2 + rnd.Next() * Math.Max(0, halfT - gate - 2.4));
            var dd = 1.4 + rnd.Next() * Math.Max(0, d - 3);
            var (x, y) = At(u, dd);
            if (Math.Abs(u) > halfT - 0.4 || !Clear(x, y, 0.7, 0.8) || Taken(x, y, 1.6)) continue;
            Put("pallets", x, y, tAng + (rnd.Next() - 0.5) * 0.3);
            Claim(x, y);
        }
        var rx = new Models.Mulberry32(SeedOf(box.X, box.Y, 79));
        if (rx.Next() < WorksContainer)
        {
            var side = rx.Next() < 0.5 ? -1 : 1;
            var u = side * (gate + 2.4 + rx.Next() * Math.Max(0, halfT - gate - 4.8));
            var dd = 1.8 + rx.Next() * Math.Max(0, d - 3.6);
            var (x, y) = At(u, dd);
            if (Math.Abs(u) < halfT - 1.2 && Clear(x, y, 1.2, 1.2) && !Taken(x, y, 2.6)) { Put("afvalcontainer", x, y, Jm.Atan2(ny, nx)); Claim(x, y); }
        }
        foreach (var (a0, a1) in ((double, double)[])[(-halfT - 0.5, -gate), (gate, halfT + 0.5)])
        {
            if (a1 - a0 < 3) continue;
            var n = (int)Math.Ceiling((a1 - a0) / 4);
            var len = (a1 - a0) / n;
            for (var i = 0; i < n; i++)
            {
                var u = a0 + len * (i + 0.5);
                var (x, y) = At(u, d);
                if (!Clear(x, y, 0.6, 0.6) || !Clear(At(u - len / 2, d)) || !Clear(At(u + len / 2, d))) continue;
                Put("fence", x, y, tAng, len);
            }
        }
    }

    // a barn or farm with few neighbours: hay bales beside it and a wind hedge round the yard
    private void Yard(DetailBuilding b, Box box, Models.Mulberry32 rnd)
    {
        if (box.Lv > 2.5) return;
        var ar = box.W * box.L;
        if (ar < YardMin || ar > YardMax) return;
        var near = 0;
        foreach (var o in _buildings)
            if (!ReferenceEquals(o, b) && Math.Abs(o.MinX - box.X) < 70 && Math.Abs(o.MinY - box.Y) < 70) near++;
        if (near > 6 || rnd.Next() > 0.45) return;
        double ca = Jm.Cos(box.A), sa = Jm.Sin(box.A);
        var side = rnd.Next() < 0.5 ? 1 : -1;
        var count = 1 + (int)Math.Floor(rnd.Next() * 3);
        for (var i = 0; i < count; i++)
        {
            var u = box.W / 2 + 2 + i * 2.9 * (rnd.Next() < 0.5 ? 1 : 0.9);
            var v = (rnd.Next() - 0.5) * box.L * 0.5;
            double x = box.X + ca * u * side - sa * v, y = box.Y + sa * u * side + ca * v;
            if (!Clear(x, y, 1.1, 1.2) || Taken(x, y, 1.6)) continue;
            Put("hooibaal", x, y, rnd.Next() * Math.PI * 2);
            Claim(x, y);
        }
        var rs = new Models.Mulberry32(SeedOf(box.X, box.Y, 41));
        var open = (int)Math.Floor(rs.Next() * 4);
        double hw = box.W / 2 + 9, hl = box.L / 2 + 9;
        ReadOnlySpan<(double U0, double V0, double U1, double V1)> lines = [(hw, -hl, hw, hl), (-hw, -hl, -hw, hl), (-hw, hl, hw, hl), (-hw, -hl, hw, -hl)];
        (double X, double Y) World(double u, double v) => (box.X + ca * u - sa * v, box.Y + sa * u + ca * v);
        var hedges = 0;
        for (var z = 0; z < 4 && hedges < 40; z++)
        {
            if (z == open) continue;
            var (u0, v0, u1, v1) = lines[z];
            var length = Jm.Hypot(u1 - u0, v1 - v0);
            var n = (int)Math.Max(1, Jm.Round(length / 4));
            var len = length / n;
            var along = z < 2 ? box.A + Math.PI / 2 : box.A;
            for (var i = 0; i < n; i++)
            {
                var t = (i + 0.5) / n;
                var (x, y) = World(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t);
                double dx = (u1 - u0) / n / 2, dv = (v1 - v0) / n / 2;
                var e0 = World(u0 + (u1 - u0) * t - dx, v0 + (v1 - v0) * t - dv);
                var e1 = World(u0 + (u1 - u0) * t + dx, v0 + (v1 - v0) * t + dv);
                if (rs.Next() < 0.12) continue;
                if (!Clear(x, y, 0.8, 1.2) || !Clear(e0, 0.8, 1.2) || !Clear(e1, 0.8, 1.2) || Taken(x, y, 1.2)) continue;
                if (Put("tuinhaag", x, y, along, len / 2, 1.5)) { Claim(x, y); hedges++; }
            }
        }
    }

    // building sites: a row of fence panels round the outline, with a gap for the gate (#1694)
    private void SiteFences()
    {
        foreach (var b in _buildings)
        {
            if (b.Type != "construction" && b.Kind != "construction") continue;
            var p = b.Points;
            var ccw = SignedArea(p) > 0;
            var rb = new Models.Mulberry32(SeedOf(p[0].X, p[0].Y, 31));
            var gate = (int)Math.Floor(rb.Next() * Math.Max(1, p.Length - 1));
            var placed = 0;
            for (var i = 0; i < p.Length - 1 && placed < 60; i++)
            {
                Point a = p[i], c = p[i + 1];
                var length = Jm.Hypot(c.X - a.X, c.Y - a.Y);
                if (length < 2) continue;
                double ux = (c.X - a.X) / length, uy = (c.Y - a.Y) / length, nx = ccw ? uy : -uy, ny = ccw ? -ux : ux;
                var n = (int)Math.Max(1, Jm.Round(length / 3.5));
                var len = length / n;
                for (var k = 0; k < n; k++)
                {
                    if (i == gate && k == n / 2) continue;
                    var t = (k + 0.5) * len;
                    double x = a.X + ux * t + nx * 1.2, y = a.Y + uy * t + ny * 1.2;
                    if (!Clear(x, y, 0.5, 0.5) || Taken(x, y, 1.2)) continue;
                    if (Put("bouwhek", x, y, Jm.Atan2(uy, ux), len / 2)) { Claim(x, y); placed++; }
                }
            }
        }
    }

    // walks a line: at(t along the segment) every time the next distance falls on it
    private static IEnumerable<(double Length, double Before, Point Start, double Ux, double Uy)> Segments(Point[] p)
    {
        double total = 0;
        for (var i = 0; i < p.Length - 1; i++)
        {
            var len = Jm.Hypot(p[i + 1].X - p[i].X, p[i + 1].Y - p[i].Y);
            if (len < 0.5) continue;
            yield return (len, total, p[i], (p[i + 1].X - p[i].X) / len, (p[i + 1].Y - p[i].Y) / len);
            total += len;
        }
    }

    private static double EndKey(Point p) => Jm.Round(p.X) * 100003 + Jm.Round(p.Y);

    // cabinets, verge posts, chargers, meters, signposts and the signs at the ends
    private void Streets(List<DetailRoad> roads)
    {
        var ends = new Dictionary<double, int>();
        foreach (var r in roads)
            foreach (var p in (Point[])[r.Points[0], r.Points[^1]])
                ends[EndKey(p)] = ends.GetValueOrDefault(EndKey(p)) + 1;
        foreach (var r in roads)
        {
            if (!IsStreet(r)) continue;
            var points = r.Points;
            var hw = Width(r, 6) / 2;
            var rnd = new Models.Mulberry32(SeedOf(points[0].X, points[0].Y, 7));
            var next = CabinetEvery * (0.3 + rnd.Next() * 0.7);
            var nextPost = Verge * (0.3 + rnd.Next());
            foreach (var (length, total, start, ux, uy) in Segments(points))
            {
                while (total + length > next)
                {
                    var t = next - total;
                    double x = start.X + ux * t, y = start.Y + uy * t;
                    var side = rnd.Next() < 0.5 ? -1 : 1;
                    next += CabinetEvery * (0.8 + rnd.Next() * 0.5);
                    if (!IsHome(r.Type) || (r.Type == "living_street" && rnd.Next() < 0.5)) continue;
                    var off = hw + 1.45;
                    double px = x - uy * side * off, py = y + ux * side * off;
                    if (Clear(px, py, 1.0, 0.6) && BuildingGap(px, py, 6) < 6 && !Taken(px, py, 2)) { Put("kabelkast", px, py, Jm.Atan2(-side * ux, side * uy)); Claim(px, py); }
                }
                while (!IsHome(r.Type) && total + length > nextPost)
                {
                    var t = nextPost - total;
                    double x = start.X + ux * t, y = start.Y + uy * t;
                    var side = ((int)Jm.Round(nextPost / Verge) & 1) != 0 ? -1 : 1;
                    nextPost += Verge;
                    if (r.Type is "primary" or "secondary" || BuildingGap(x, y, 40) < 40) continue;
                    var off = hw + 1.2;
                    double px = x - uy * side * off, py = y + ux * side * off;
                    if (Clear(px, py, 2, 0.8)) Put("bermpaal", px, py, Jm.Atan2(uy, ux) + (side > 0 ? 0 : Math.PI));
                }
            }
            Chargers(r, hw);
            if (r.Type is "secondary" or "tertiary") Signposts(r, hw);
            // signs at the ends of a home street (30 zone) and on side roads (priority)
            foreach (var (idx, other) in ((int, int)[])[(0, 1), (points.Length - 1, points.Length - 2)])
            {
                Point p = points[idx], q = points[other];
                if (ends.GetValueOrDefault(EndKey(p)) < 2) continue;
                var len = Jm.Hypot(q.X - p.X, q.Y - p.Y);
                if (len == 0) len = 1;
                double ux = (q.X - p.X) / len, uy = (q.Y - p.Y) / len;
                var off = hw + 0.9;
                double x = p.X + ux * 7 + uy * off, y = p.Y + uy * 7 - ux * off;
                if (!Clear(x, y, 0.6, 0.5) || Taken(x, y, 2)) continue;
                var faceAng = Jm.Atan2(-uy, -ux);
                if (IsHome(r.Type) && len >= 20) { Put("bord30", x, y, faceAng); Claim(x, y); }
                else if (r.Type is "tertiary" or "unclassified" && len >= 20) { Put("voorrangsbord", x, y, faceAng); Claim(x, y); }
            }
        }
    }

    // chargers along home streets, parking meters along busier streets between buildings (#1663)
    private void Chargers(DetailRoad r, double hw)
    {
        var rl = new Models.Mulberry32(SeedOf(r.Points[0].X, r.Points[0].Y, 11));
        var home = IsHome(r.Type);
        var every = home ? ChargerEvery : MeterEvery;
        var next = every * (0.3 + rl.Next() * 0.7);
        foreach (var (length, total, start, ux, uy) in Segments(r.Points))
            while (total + length > next)
            {
                var t = next - total;
                double x = start.X + ux * t, y = start.Y + uy * t;
                var side = rl.Next() < 0.5 ? -1 : 1;
                next += every * (0.8 + rl.Next() * 0.5);
                if (r.Type == "living_street" || rl.Next() < 0.4) continue;
                if (!home && _realMeters) continue;
                var off = hw + (home ? 0.9 : 1.1);
                double px = x - uy * side * off, py = y + ux * side * off;
                if (!home && BuildingGap(px, py, 10) >= 10) continue;
                if (Clear(px, py, 1.0, 0.5) && !Taken(px, py, 2.5)) { Put(home ? "laadpaal" : "parkeerautomaat", px, py, Jm.Atan2(-side * ux, side * uy)); Claim(px, py); }
            }
    }

    private void Signposts(DetailRoad r, double hw)
    {
        var rw = new Models.Mulberry32(SeedOf(r.Points[0].X, r.Points[0].Y, 12));
        var next = SignEvery * (0.3 + rw.Next() * 0.7);
        foreach (var (length, total, start, ux, uy) in Segments(r.Points))
            while (total + length > next)
            {
                var t = next - total;
                double x = start.X + ux * t, y = start.Y + uy * t;
                var side = rw.Next() < 0.5 ? -1 : 1;
                next += SignEvery * (0.8 + rw.Next() * 0.5);
                if (BuildingGap(x, y, 40) < 40) continue;
                var off = hw + 1.6;
                double px = x - uy * side * off, py = y + ux * side * off;
                if (Clear(px, py, 2, 0.8) && !Taken(px, py, 2.5)) { Put("wegwijzer", px, py, Jm.Atan2(-side * ux, side * uy)); Claim(px, py); }
            }
    }

    // a tree beside a home street in a built-up area stands in a tree bed
    private void TreeBeds(IReadOnlyList<Point> trees)
    {
        var rnd = new Models.Mulberry32(SeedOf(_x0, _y0, 5));
        foreach (var tree in trees)
        {
            if (!double.IsFinite(tree.X) || !InTile(tree.X, tree.Y)) continue;
            var hit = Nearest(tree.X, tree.Y, 9);
            if (hit is null || hit.D < Width(hit.Road, 6) / 2 + 0.6 || hit.D > Width(hit.Road, 6) / 2 + 5.5) continue;
            if (BuildingGap(tree.X, tree.Y, 30) >= 30) continue;
            if (rnd.Next() < 0.15 || !Clear(tree.X, tree.Y, 0.5, 0.3)) continue;
            Put("boomspiegel", tree.X, tree.Y, Jm.Atan2(hit.Uy, hit.Ux));
        }
    }

    // reeds along ditches and ponds
    private void Reeds()
    {
        var reeds = 0;
        foreach (var water in _water)
        {
            if (water.Length < 4) continue;
            var q = Bounds(water);
            if (q.MaxX < _x0 - 20 || q.MinX > _x0 + _size + 20 || q.MaxY < _y0 - 20 || q.MinY > _y0 + _size + 20) continue;
            if (Math.Abs(SignedArea(water)) > 6000) continue;
            var rnd = new Models.Mulberry32(SeedOf(q.MinX, q.MinY, 11));
            var next = rnd.Next() * DitchRiet;
            double total = 0;
            for (var i = 0; i < water.Length - 1; i++)
            {
                var len = Jm.Hypot(water[i + 1].X - water[i].X, water[i + 1].Y - water[i].Y);
                if (len < 0.3) continue;
                double ux = (water[i + 1].X - water[i].X) / len, uy = (water[i + 1].Y - water[i].Y) / len;
                while (total + len > next)
                {
                    var t = next - total;
                    double bx = water[i].X + ux * t, by = water[i].Y + uy * t;
                    next += DitchRiet * (0.7 + rnd.Next() * 0.9);
                    if (rnd.Next() < 0.45) continue;
                    // towards the bank: the side outside the water
                    double px = bx - uy * 0.9, py = by + ux * 0.9;
                    if (DetailMap.Inside(px, py, water)) (px, py) = (bx + uy * 0.9, by - ux * 0.9);
                    if (!InTile(px, py) || reeds >= 100) continue;
                    // the edge of a basin in a paved square is stone (StoneEdges)
                    if (Clear(px, py, 1.4, 0.9) && !Taken(px, py, 2) && !_squares.Exists(s => StoneEdges.InSquare(s, px, py))) { Put("rietpol", px, py, rnd.Next() * Math.PI * 2); Claim(px, py); reeds++; }
                }
                total += len;
            }
        }
    }
}
