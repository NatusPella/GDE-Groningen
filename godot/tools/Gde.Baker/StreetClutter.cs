using Gde.World;
using Fd = Gde.WorldBuilder.FdLibm;
using Jm = Gde.Baker.JsMath;

namespace Gde.Baker;

/// <summary>One record of the street file: a world position, height above the ground, yaw (Godot: about up) and scale.</summary>
internal readonly record struct StreetRecord(string Kind, double X, double Y, float H, float Yaw, float Scale);

/// <summary>
/// The street clutter of one cell of 60 m: the part of game/js/cityprops.js (generateCell) that places things, with
/// game/js/streetclutter.js (generateClutter) and game/js/bridgerails.js. Every draw from the random generator is in the
/// order of the game; people (slots) are left out, the draws they took are not.
/// </summary>
internal sealed partial class StreetClutter
{
    public const double CellSize = 60;
    private const double CentreX = 191.86, CentreY = 138.11;

    // what an item looks like: kind of the street file and variant (-1: one look)
    private readonly record struct Look(string Kind, double Variant = -1);

    private struct Item
    {
        public Look Look;
        public double X, Y, H, Face, Axis, Tilt;
        public bool Prop;
    }

    private static readonly int[] BikeColours = [0, 0, 0, 1, 2, 3, 4, 5, 6, 7];
    private static readonly Look[] Bikes =
    [
        .. BikeColours.Select(c => new Look("Bike", c)), new("BikeCrate", 0), new("BikeCrate", 1), new("BikeBags", 2), new("BikeBasket", 6),
        new("BikeCrate", 0), new("BikeBags", 3),
    ];
    private static readonly Look[] Scooters = Looks("Scooter", 4);
    private static readonly Look[] Klikos = [new("Kliko", 1), new("Kliko", 2), new("Kliko", 0), new("Kliko", 1)];
    private static readonly Look[] Containers = Looks("WasteColumn", 4);
    private static readonly Look[] Bollards = Looks("StreetBollard", 3);
    private static readonly Look[] Planters = [new("Planter"), new("PlanterFlowers")];
    private static readonly Look[] ElecBoxes = Looks("Cabinet", 3);
    private static readonly Look[] Stoepborden = Looks("SandwichBoard", 3);
    private static readonly Look[] Butts = [new("Butts"), new("Butts"), new("Butts"), new("Butts")];
    private static readonly Look[] Cans = [.. Enumerable.Range(0, 10).Select(i => new Look("Can", i / 2))];
    private static readonly Look[] Flyers = Looks("Flyer", 3);
    private static readonly Look[] Wheels = Looks("BikeWheel", 2);
    private static readonly Look[] Stickers = Looks("Sticker", 5);
    private static readonly Look[] CityBikes = [new("Bike", 0), new("Bike", 0), new("Bike", 1), new("Bike", 2), new("Bike", 3), new("Bike", 4)];
    private static readonly Look[] Chairs = Looks("CafeChair", 3);
    private static readonly Look[] Parasols = Looks("Parasol", 4);
    private static readonly Look[] Stalls = Looks("MarketStall", 6);

    private static Look[] Looks(string kind, int n) => [.. Enumerable.Range(0, n).Select(i => new Look(kind, i))];

    private static readonly (double X, double Y, double R)[] Markets = [(162.77, 76.17, 34), (21.21, 245.59, 38), (290, 74, 24)];
    private static readonly (double X, double Y, double RMin, double RMax, int Benches)[] Parks =
        [(120.88, -725.14, 12, 55, 14), (261.5, -210.93, 6, 22, 5)];

    private static readonly Dictionary<string, string> Profiles = BuildProfiles();

    private static Dictionary<string, string> BuildProfiles()
    {
        var all = new Dictionary<string, string>();
        void Add(string profile, string names) { foreach (var n in names.Split('|')) all[n] = profile; }
        Add("student", "Selwerd|Selwerderwijk|Paddepoel|Paddepoel-Noord|Paddepoel-Zuid|Studentenbuurt|Bernoullipleinbuurt|Oppenheimbuurt|Professorenbuurt|Reitdiepswaard");
        Add("chic", "Sterrebosbuurt|Zuiderpark|Oranjebuurt|Grunobuurt|De Linie|Europapark|Noorderplantsoenbuurt");
        Add("bakfiets", "Oosterpoort|Schildersbuurt|Rivierenbuurt|Herewegbuurt|Zeeheldenbuurt|Hortusbuurt|Kostverloren|Florabuurt|Tuinwijk|Concordiabuurt|Ebbingekwartier");
        Add("industrie", "Martini Trade Park|Eemskanaal|Hoendiep|Peizerweg|Suikerfabriekterrein|Cortinghborg|Metalenkwartier|Kop van Oost|Westerhaven");
        Add("centrum", "Binnenstad|Binnenstad-Oost|A-kwartier|Stationsgebied|Bisschopskwartier");
        return all;
    }

    private sealed class Rng(uint seed)
    {
        private uint _s = seed != 0 ? seed : 1;

        public double Next()
        {
            _s ^= _s << 13;
            _s ^= _s >> 17;
            _s ^= _s << 5;
            return _s / 4294967296.0;
        }

        public double Range(double lo, double hi) => lo + Next() * (hi - lo);

        public int Index(int count) => (int)Math.Floor(Next() * count);

        public T Pick<T>(IReadOnlyList<T> list) => list[Index(list.Count)];
    }

    private readonly IStreetMap _map;
    private readonly Rng _rng;
    private readonly double _cx0, _cy0, _centre;
    private readonly IReadOnlyList<StreetRoad> _roads;
    private readonly List<Item> _items = [], _market = [];
    private readonly List<(double X, double Y, double R)> _taken = [];
    private double _roadHalf;

    private StreetClutter(IStreetMap map, int cx, int cy)
    {
        _map = map;
        _rng = new Rng(unchecked((uint)((cx * 73856093) ^ (cy * 19349663) ^ 0x5bd1e995)));
        (_cx0, _cy0) = (cx * CellSize, cy * CellSize);
        double mx = _cx0 + CellSize / 2, my = _cy0 + CellSize / 2;
        _centre = Jm.Hypot(mx - CentreX, my - CentreY);
        _roads = map.RoadsNear(mx, my, CellSize * 0.75);
    }

    /// <summary>The cells whose centre lies in a tile.</summary>
    public static IEnumerable<(int X, int Y)> CellsOf(double x0, double y0, double size)
    {
        for (var cx = (int)Math.Floor(x0 / CellSize); cx * CellSize < x0 + size; cx++)
            for (var cy = (int)Math.Floor(y0 / CellSize); cy * CellSize < y0 + size; cy++)
            {
                double x = (cx + 0.5) * CellSize, y = (cy + 0.5) * CellSize;
                if (x >= x0 && x < x0 + size && y >= y0 && y < y0 + size) yield return (cx, cy);
            }
    }

    /// <summary>The records of the cell, the market stalls last.</summary>
    public static IEnumerable<StreetRecord> Cell(IStreetMap map, int cx, int cy)
    {
        var c = new StreetClutter(map, cx, cy);
        c.City();
        c.Clutter();
        // nothing street-level on the ring's viaducts and cuttings, and nothing standing in a carriageway
        c._items.RemoveAll(i => map.OnCarriageway(i.X, i.Y, -0.4) || map.OffStreetLevel(i.X, i.Y));
        return c._items.Concat(c._market).Select(Record);
    }

    private static StreetRecord Record(Item it)
    {
        var (kind, variant) = (it.Look.Kind, it.Look.Variant);
        // the matrix the game built: rotation (tilt, -face, 0) in YXZ order, through a quaternion
        double x = it.Tilt / 2, y = -it.Face / 2;
        double c1 = Fd.Cos(x), c2 = Fd.Cos(y), s1 = Fd.Sin(x), s2 = Fd.Sin(y);
        double qx = s1 * c2, qy = c1 * s2, qz = -s1 * s2, qw = c1 * c2;
        double x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
        double e0 = 1 - (qy * y2 + qz * z2), e2 = qx * z2 - qw * y2, e5 = 1 - (qx * x2 + qz * z2);
        // the up axis of the prop: a bike lying flat has it near zero
        if (Math.Abs(e5) < 0.5 && kind.StartsWith("Bike", StringComparison.Ordinal)) kind = "BikeDown";
        var yaw = Fd.Atan2(-e2, e0);
        var face = it.Prop ? it.Face : -yaw;
        var h = (float)it.H;
        if (kind == "BikeRack") return new(kind, it.X, it.Y, h, (float)-it.Axis, (float)variant);
        if (kind is "Bench" or "Bin" or "Shelter")
            return new(kind, it.X, it.Y, h, (float)(kind == "Shelter" ? yaw + Math.PI / 2 : Math.PI / 2 - face), 1);
        return new(kind, it.X, it.Y, h, (float)yaw, (float)(variant < 0 ? 1 : 1 + variant));
    }

    // ---------------------------------------------------------------- shared

    private bool Clear(double x, double y, double r) => _taken.TrueForAll(t => Jm.Hypot(t.X - x, t.Y - y) > t.R + r);

    private void Take(double x, double y, double r) => _taken.Add((x, y, r));

    private bool InCell(double x, double y) => !(x < _cx0 || x >= _cx0 + CellSize || y < _cy0 || y >= _cy0 + CellSize);

    private void Put(Look look, double x, double y, double angle, double? axis = null, bool prop = true, double tilt = 0, double h = 0) =>
        _items.Add(new Item { Look = look, X = x, Y = y, Face = angle, Axis = axis ?? angle, Prop = prop, Tilt = tilt, H = h });

    // the items of streetclutter.js without a kind of breakable prop
    private void Litter(Look look, double x, double y, double angle, double h) => Put(look, x, y, angle, prop: false, h: h);

    private void Bike(double x, double y, double a, double tilt = 0) =>
        Put(_rng.Pick(Bikes), x, y, a, tilt: tilt, h: Math.Abs(tilt) > 1 ? 0.04 : 0);

    private void FallenBike(double x, double y, double a) => Bike(x, y, a, (_rng.Next() < 0.5 ? 1 : -1) * (Math.PI / 2 - 0.1));

    private static double LeanTilt(double a, double nx, double ny, double amount) => (-Fd.Sin(a) * nx + Fd.Cos(a) * ny) > 0 ? amount : -amount;

    private void RoadSamples(string[] cats, double spacing, Action<StreetRoad, double, double, double> fn) =>
        Samples(r => Array.IndexOf(cats, r.Cat) >= 0, spacing, fn, 4);

    private void Samples(Func<StreetRoad, bool> filter, double spacing, Action<StreetRoad, double, double, double> fn, double shortest = 3)
    {
        foreach (var r in _roads)
        {
            if (!filter(r)) continue;
            var p = r.Points;
            for (var i = 0; i < p.Length - 1; i++)
            {
                Point a = p[i], b = p[i + 1];
                var len = Jm.Hypot(b.X - a.X, b.Y - a.Y);
                if (len < shortest) continue;
                var along = Fd.Atan2(b.Y - a.Y, b.X - a.X);
                for (var t = _rng.Range(0, spacing); t < len; t += spacing)
                {
                    double x = a.X + (b.X - a.X) * (t / len), y = a.Y + (b.Y - a.Y) * (t / len);
                    if (!InCell(x, y)) continue;
                    fn(r, x, y, along);
                }
            }
        }
    }

    // ---------------------------------------------------------------- cityprops.js

    private bool Free(double x, double y, double r)
    {
        if (_map.InWater(x, y) || _map.InsideBuilding(x, y)) return false;
        foreach (var (dx, dy) in new[] { (r, 0.0), (-r, 0.0), (0.0, r), (0.0, -r) })
            if (_map.InsideBuilding(x + dx, y + dy) || _map.InWater(x + dx, y + dy)) return false;
        if (_map.OnRoad(x, y, r, "major", "normal", "minor", "cycle")) return false;
        foreach (var t in _map.TreesNear(x, y, r + 1))
            if (Jm.Hypot(t.X - x, t.Y - y) < r + 0.7) return false;
        return true;
    }

    private void City()
    {
        MarketStalls();
        ParkBenches();
        var horeca = _map.Horeca.Where(h => InCell(h.X, h.Y)).ToList();
        Terraces(horeca);
        Pavements();
        if (_centre < 900) Racks();
        if (_rng.Next() < 0.35 && QuaySpot(_cx0, _cy0) is var (qx, qy, _) && Clear(qx, qy, 1)) Take(qx, qy, 1);
        StreetFolk();
    }

    private void MarketStalls()
    {
        foreach (var (mx, my, mr) in Markets)
        {
            if (!InCell(mx, my)) continue;
            var rowA = _map.NearestRoadAngle(mx, my);
            double fx = Fd.Cos(rowA), fy = Fd.Sin(rowA), nx = -fy, ny = fx;
            var n = 0;
            foreach (var row in (int[])[0, 1, -1, 2, -2])
            {
                var inRow = 0;
                foreach (var col in (int[])[0, 1, -1, 2, -2, 3, -3, 4, -4])
                {
                    if (n >= 12 || inRow >= 5) break;
                    double x = mx + fx * col * 3.3 + nx * row * 6, y = my + fy * col * 3.3 + ny * row * 6;
                    if (Jm.Hypot(x - mx, y - my) > mr) continue;
                    if (!Free(x, y, 1.7) || !Clear(x, y, 1.6)) continue;
                    Take(x, y, 1.6);
                    var face = rowA + (row % 2 != 0 ? Math.PI / 2 : -Math.PI / 2);
                    // (in JavaScript -1 % 2 is -1, also true)
                    _market.Add(new Item { Look = _rng.Pick(Stalls), X = x, Y = y, Face = face, Axis = face + Math.PI / 2, Prop = true });
                    _rng.Next();
                    n++;
                    inRow++;
                }
            }
        }
    }

    private void ParkBenches()
    {
        foreach (var (px, py, rMin, rMax, benches) in Parks)
        {
            if (!InCell(px, py)) continue;
            for (var i = 0; i < benches; i++)
            {
                double a = (double)i / benches * Math.PI * 2 + i % 2 * 0.11, r = rMin + i * 0.618034 % 1 * (rMax - rMin);
                double x = px + Fd.Cos(a) * r, y = py + Fd.Sin(a) * r, angle = Fd.Atan2(py - y, px - x);
                if (!Free(x, y, 0.9) || !Clear(x, y, 1)) continue;
                Take(x, y, 1);
                Put(new("Bench"), x, y, angle, angle + Math.PI / 2);
                double bx = x + Fd.Cos(angle + Math.PI / 2) * 1.5, by = y + Fd.Sin(angle + Math.PI / 2) * 1.5;
                if (i % 3 == 0 && Free(bx, by, 0.35) && Clear(bx, by, 0.4))
                {
                    Take(bx, by, 0.4);
                    Put(new("Bin"), bx, by, angle);
                }
            }
        }
    }

    private (double X, double Y, double A)? TerraceSpot(Point h)
    {
        foreach (var r in (double[])[2.2, 3.2, 4.2, 5.5, 7])
            for (var k = 0; k < 16; k++)
            {
                var a = k / 16.0 * Math.PI * 2;
                double x = h.X + Fd.Cos(a) * r, y = h.Y + Fd.Sin(a) * r;
                if (!Free(x, y, 1.3) || !Clear(x, y, 2.2)) continue;
                double back = x - Fd.Cos(a) * 3.5, backY = y - Fd.Sin(a) * 3.5;
                if (!_map.InsideBuilding(back, backY) && !_map.InsideBuilding(h.X, h.Y)) continue;
                return (x, y, a);
            }
        return null;
    }

    private void Terraces(List<Point> horeca)
    {
        var terraces = 0;
        foreach (var h in horeca)
        {
            if (terraces >= 3 || Jm.Hypot(h.X - CentreX, h.Y - CentreY) > 1100) break;
            if (TerraceSpot(h) is not var (x, y, angle)) continue;
            terraces++;
            double px = -Fd.Sin(angle), py = Fd.Cos(angle);
            var sets = new[] { (X: x + px * 1.1, Y: y + py * 1.1), (X: x - px * 1.1, Y: y - py * 1.1) }.Where(s => Free(s.X, s.Y, 0.9)).ToList();
            if (sets.Count == 0) sets.Add((x, y));
            var chair = _rng.Pick(Chairs);
            foreach (var (sx, sy) in sets)
            {
                Take(sx, sy, 1.1);
                Put(new("CafeTable"), sx, sy, angle);
                foreach (var s in (int[])[1, -1])
                {
                    double cx = sx + Fd.Cos(angle) * 0.7 * s, cy = sy + Fd.Sin(angle) * 0.7 * s;
                    Put(chair, cx, cy, angle + (s > 0 ? 0 : Math.PI));
                    _rng.Next(); // whether someone sits there
                }
            }
            Put(_rng.Pick(Parasols), x, y, angle);
        }
    }

    private void Pavements() => RoadSamples(["foot"], 26, (r, x, y, segA) =>
    {
        if (_rng.Next() > 0.45) return;
        var side = _rng.Next() < 0.5 ? 1 : -1;
        var off = (r.Width != 0 ? r.Width : 4) / 2 + 0.9;
        double nx = -Fd.Sin(segA) * side, ny = Fd.Cos(segA) * side, bx = x + nx * off, by = y + ny * off;
        if (!Free(bx, by, 0.9) || !Clear(bx, by, 1)) return;
        Take(bx, by, 1);
        var face = Fd.Atan2(-ny, -nx);
        Put(new("Bench"), bx, by, face, face + Math.PI / 2);
        double tx = bx + Fd.Cos(segA) * 1.4, ty = by + Fd.Sin(segA) * 1.4;
        if (_rng.Next() < 0.6 && Free(tx, ty, 0.35) && Clear(tx, ty, 0.4))
        {
            Take(tx, ty, 0.4);
            Put(new("Bin"), tx, ty, face);
        }
    });

    private void Racks()
    {
        RoadSamples(["normal", "major", "minor"], 38, (r, x, y, segA) =>
        {
            if (_rng.Next() > (_centre < 450 ? 0.5 : 0.25)) return;
            var side = _rng.Next() < 0.5 ? 1 : -1;
            double nx = -Fd.Sin(segA) * side, ny = Fd.Cos(segA) * side;
            var off = (r.Width != 0 ? r.Width : 6) / 2 + 0.95; // on the pavement
            const double kerb = 0.135;
            double rx = x + nx * off, ry = y + ny * off;
            var n = 3 + _rng.Index(4);
            double len = n * 0.7, fx = Fd.Cos(segA), fy = Fd.Sin(segA);
            if (!Clear(rx, ry, len / 2 + 0.5)) return;
            if (!Free(rx + nx * 0.6, ry + ny * 0.6, 0.5) || !Free(rx - nx * 0.6, ry - ny * 0.6, 0.3)) return;
            if (!Free(rx + fx * len / 2, ry + fy * len / 2, 0.4) || !Free(rx - fx * len / 2, ry - fy * len / 2, 0.4)) return;
            if (_map.OnRoad(rx + nx * 0.9, ry + ny * 0.9, 0.05, "cycle", "foot") || _map.OnRoad(rx - nx * 0.9, ry - ny * 0.9, 0.05, "cycle", "foot")) return;
            Take(rx, ry, len / 2 + 0.5);
            Put(new("BikeRack", n * 0.7 / 2), rx, ry, segA + Math.PI / 2, segA, h: kerb);
            var bikeA = Fd.Atan2(ny, nx);
            for (var i = 0; i < n; i++)
            {
                if (_rng.Next() < 0.18) continue;
                var t = -len / 2 + 0.35 + i * 0.7;
                double bx = rx + fx * t, by = ry + fy * t;
                var look = _rng.Pick(CityBikes);
                var ba = bikeA + (i % 2 != 0 ? Math.PI : 0) + _rng.Range(-0.08, 0.08);
                Put(look, bx, by, ba, h: kerb);
            }
        });
        RoadSamples(["normal", "minor"], 55, (r, x, y, segA) =>
        {
            if (_rng.Next() > 0.35) return;
            var side = _rng.Next() < 0.5 ? 1 : -1;
            double nx = -Fd.Sin(segA) * side, ny = Fd.Cos(segA) * side;
            var off = (r.Width != 0 ? r.Width : 6) / 2 + 1.2;
            double bx = x + nx * off, by = y + ny * off;
            if (!Free(bx, by, 0.35) || !Clear(bx, by, 0.5)) return;
            Take(bx, by, 0.5);
            Put(new("Bin"), bx, by, segA);
        });
    }

    // a walkable point right at a quay edge, facing the water
    private (double X, double Y, double A)? QuaySpot(double cx0, double cy0)
    {
        foreach (var w in _map.WaterNear(cx0 + CellSize / 2, cy0 + CellSize / 2, CellSize / 2))
        {
            var p = w.Points;
            // a ditch under 2 m is no place to fish
            if (w.Kind == "sloot" && MeanWidth(p) < 2) continue;
            var start = _rng.Index(p.Length);
            for (var j = 0; j < Math.Min(p.Length, 60); j++)
            {
                var i = (start + j) % (p.Length - 1);
                Point a = p[i], b = p[i + 1];
                var len = Jm.Hypot(b.X - a.X, b.Y - a.Y);
                if (len < 4) continue;
                double mx = (a.X + b.X) / 2, my = (a.Y + b.Y) / 2;
                if (mx < cx0 || mx >= cx0 + CellSize || my < cy0 || my >= cy0 + CellSize) continue;
                double nx = -(b.Y - a.Y) / len, ny = (b.X - a.X) / len;
                foreach (var s in (int[])[1, -1])
                {
                    double ox = mx + nx * s * 0.7, oy = my + ny * s * 0.7, wx = mx - nx * s * 1.5, wy = my - ny * s * 1.5;
                    if (!_map.InWater(wx, wy) || _map.InWater(ox, oy)) continue;
                    if (!Free(ox + nx * s * 0.4, oy + ny * s * 0.4, 0.4) || _map.InsideBuilding(ox, oy)) continue;
                    return (ox, oy, Fd.Atan2(-ny * s, -nx * s));
                }
            }
        }
        return null;
    }

    // polygon.js polygonArea and waterlevels.js meanWidth
    private static double MeanWidth(Point[] p)
    {
        double area = 0, around = 0;
        for (int i = 0, j = p.Length - 1; i < p.Length; j = i++)
        {
            area += p[j].X * p[i].Y - p[i].X * p[j].Y;
            around += Jm.Hypot(p[i].X - p[j].X, p[i].Y - p[j].Y);
        }
        return 2 * Math.Abs(area / 2) / (around != 0 ? around : 1);
    }

    private string Profile()
    {
        double mx = _cx0 + CellSize / 2, my = _cy0 + CellSize / 2;
        // the game kept one profile per cell of 60 m, asked at the cell's centre
        var name = "";
        var nearest = double.PositiveInfinity;
        foreach (var h in _map.Neighbourhoods)
        {
            var d = (h.X - mx) * (h.X - mx) + (h.Y - my) * (h.Y - my);
            if (d < nearest) (nearest, name) = (d, h.Name);
        }
        return nearest < 1100.0 * 1100 && Profiles.TryGetValue(name, out var p) ? p : "standaard";
    }

    // the sellers, the people with a cup and the magnet fishers: only the room they take and the draws count
    private void StreetFolk()
    {
        var profile = Profile();
        var centre = _centre < 380;
        var density = 0.0;
        if (_centre <= 2200)
        {
            density = profile switch { "centrum" => 1, "student" => 0.9, "bakfiets" => 0.7, "chic" => 0.35, "industrie" => 0.15, _ => 0.35 };
            if (centre) density = Math.Max(density, 0.9);
            else if (_centre > 1500) density *= 0.35;
        }
        double Chance(double inner, double outer, double reach) => density <= 0 ? 0 : centre ? inner : _centre < reach ? outer : 0;
        void OnPavement(double chance, string[] cats, double off)
        {
            if (_rng.Next() >= chance) return;
            var done = false;
            RoadSamples(cats, 30, (r, x, y, segA) =>
            {
                if (done || _rng.Next() > 0.3) return;
                var side = _rng.Next() < 0.5 ? 1 : -1;
                double nx = -Fd.Sin(segA) * side, ny = Fd.Cos(segA) * side;
                var o = (r.Width != 0 ? r.Width : 4) / 2 + off;
                double bx = x + nx * o, by = y + ny * o;
                if (!Free(bx, by, 0.6) || !Clear(bx, by, 1.4)) return;
                Take(bx, by, 1.4);
                done = true;
            });
        }
        OnPavement(Chance(0.22, 0.05, 900), ["foot", "minor", "normal"], 0.9);
        OnPavement(Chance(0.18, 0.05, 900), ["foot", "minor"], 0.8);
        if (_rng.Next() < Chance(0.5, 0.2, 1100) && QuaySpot(_cx0, _cy0) is var (x, y, _) && Clear(x, y, 1.2)) Take(x, y, 1.2);
    }
}
