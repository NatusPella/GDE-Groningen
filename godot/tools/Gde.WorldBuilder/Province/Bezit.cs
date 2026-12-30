using System.Text;

namespace Gde.WorldBuilder.Province;

/// <summary>
/// The property index (scripts/world/bezit_index.mjs, #1096): the parcels that can be bought, the business buildings and
/// the parcel outlines, read back from the written province tiles.
/// </summary>
internal static class Bezit
{
    public const string ParcelFile = "bezit-percelen.json", BuildingFile = "bezit-panden.json", ShapeFile = "bezit-vormen.json";

    private const double MinHa = 0.5, Tl = 0.06, CellM = 100, ShapeStep = 5, ShapeTolerance = 8, HomeRadius = 4000, CityHomesEstimate = 50000;
    private const int ShapeMaxPoints = 24;
    private static readonly string[] Kinds = ["w", "a", "b"];
    private static readonly string[] Access = ["weg", "pad", "wegNabij", "padNabij", "geen"];
    private static readonly string[] Crops = ["aardappelen", "bieten", "graan", "uien", "mais", "koolzaad", "gras", "fruit", "overig"];
    private static readonly Dictionary<string, int> UseToKind = new(StringComparer.Ordinal) { ["weide"] = 0, ["akker"] = 1, ["boomgaard"] = 2 };
    private static readonly HashSet<string> Residential = ["yes", "house", "detached", "semidetached_house", "terrace", "residential", "apartments", "bungalow",
        "dormitory", "farm", "hut", "cabin", "static_caravan", "houseboat", "garage", "garages", "shed", "roof", "carport", "greenhouse", "barn", "stable",
        "cowshed", "farm_auxiliary", "service", "?"];
    private static readonly HashSet<string> HomeTypes = ["yes", "house", "detached", "semidetached_house", "terrace", "apartments"];

    private sealed record Piece(string Tile, string Use, double[][] Pts);

    private sealed class Parcel
    {
        public required string Id;
        public required string Use;
        public required double[] Anchor, Point;
        public required List<Piece> Pieces;
        public double M2;
        public string Access = "geen";
        public string? Crop;
    }

    private static double OffLine(double v, double origin)
    {
        var m = ((v - origin) % 1000 + 1000) % 1000;
        return Math.Min(m, 1000 - m);
    }

    private static bool OnTileX(double x) => OffLine(x, TileGrid.GridX0) < Tl;
    private static bool OnTileY(double y) => OffLine(y, TileGrid.GridY0) < Tl;

    private static double Area(double[][] p)
    {
        var s = 0.0;
        for (int i = 0, j = p.Length - 1; i < p.Length; j = i++) s += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]);
        return Math.Abs(s) / 2;
    }

    private static (List<List<Piece>> Groups, int Joins) Group(List<Piece> list)
    {
        var parent = Enumerable.Range(0, list.Count).ToArray();
        int Find(int i)
        {
            while (parent[i] != i) { parent[i] = parent[parent[i]]; i = parent[i]; }
            return i;
        }
        var buckets = new OrderedDictionary<(char, double, string), List<(int N, double Lo, double Hi)>>();
        for (var n = 0; n < list.Count; n++)
        {
            var p = list[n].Pts;
            for (var i = 0; i < p.Length - 1; i++)
            {
                double ax = p[i][0], ay = p[i][1], bx = p[i + 1][0], by = p[i + 1][1];
                (char, double, string) key;
                double lo, hi;
                if (Math.Abs(ax - bx) < Tl && OnTileX(ax)) { key = ('V', JsMath.Round((ax - TileGrid.GridX0) / 1000), list[n].Use); lo = Math.Min(ay, by); hi = Math.Max(ay, by); }
                else if (Math.Abs(ay - by) < Tl && OnTileY(ay)) { key = ('H', JsMath.Round((ay - TileGrid.GridY0) / 1000), list[n].Use); lo = Math.Min(ax, bx); hi = Math.Max(ax, bx); }
                else continue;
                if (!buckets.TryGetValue(key, out var bucket)) buckets[key] = bucket = [];
                bucket.Add((n, lo, hi));
            }
        }
        var joins = 0;
        foreach (var bucket in buckets.Values)
        {
            var b = bucket.OrderBy(q => q.Lo).ToList();
            for (var i = 0; i < b.Count; i++)
                for (var j = i + 1; j < b.Count && b[j].Lo < b[i].Hi - 0.5; j++)
                    if (b[i].N != b[j].N && list[b[i].N].Tile != list[b[j].N].Tile && Math.Min(b[i].Hi, b[j].Hi) - b[j].Lo > 0.5)
                    {
                        int x = Find(b[i].N), y = Find(b[j].N);
                        if (x != y) parent[Math.Max(x, y)] = Math.Min(x, y);
                        joins++;
                    }
        }
        var groups = new OrderedDictionary<int, List<Piece>>();
        for (var n = 0; n < list.Count; n++)
        {
            var root = Find(n);
            if (!groups.TryGetValue(root, out var group)) groups[root] = group = [];
            group.Add(list[n]);
        }
        return ([.. groups.Values], joins);
    }

    // the lowest corner of the group that is not on a tile edge; on an edge only when there is nothing else
    private static double[] Anchor(List<Piece> group)
    {
        double[]? best = null, edge = null;
        static bool Better(double[]? c, double x, double y) => c is null || y < c[1] || (y == c[1] && x < c[0]);
        foreach (var piece in group)
            foreach (var q in piece.Pts)
            {
                double x = JsMath.Round(q[0]), y = JsMath.Round(q[1]);
                if (OnTileX(q[0]) || OnTileY(q[1])) { if (Better(edge, x, y)) edge = [x, y]; }
                else if (Better(best, x, y)) best = [x, y];
            }
        return best ?? edge!;
    }

    private static double[] SurfacePoint(double[][] p)
    {
        var bounds = Derive.Geo2.Bounds(p);
        double x0 = bounds[0], y0 = bounds[1], x1 = bounds[2], y1 = bounds[3];
        foreach (var f in (ReadOnlySpan<double>)[0.5, 0.35, 0.65, 0.2, 0.8])
        {
            var y = y0 + (y1 - y0) * f;
            var xs = new List<double>();
            for (var i = 0; i < p.Length - 1; i++)
            {
                double[] a = p[i], b = p[i + 1];
                if (a[1] > y != b[1] > y) xs.Add(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
            }
            xs.Sort();
            var at = -1;
            var longest = 0.0;
            for (var i = 0; i + 1 < xs.Count; i += 2)
                if (xs[i + 1] - xs[i] > longest) { longest = xs[i + 1] - xs[i]; at = i; }
            if (at >= 0 && longest > 1) return [JsMath.Round((xs[at] + xs[at + 1]) / 2), JsMath.Round(y)];
        }
        return [JsMath.Round((x0 + x1) / 2), JsMath.Round((y0 + y1) / 2)];
    }

    private static Piece Biggest(List<Piece> pieces) => pieces.Aggregate((a, b) => Area(b.Pts) > Area(a.Pts) ? b : a);

    private static (List<Parcel> Parcels, int Joins, int Duplicates) Parcels(List<Piece> pieces)
    {
        var (groups, joins) = Group(pieces);
        var all = groups.Select(g =>
        {
            var anchor = Anchor(g);
            var use = g[0].Use;
            var point = SurfacePoint(Biggest(g).Pts);
            var text = $"{use}|{Js.Num(anchor[0])}|{Js.Num(anchor[1])}|{Js.Num(JsMath.Round(point[0] / 10))}|{Js.Num(JsMath.Round(point[1] / 10))}";
            return new Parcel
            {
                Id = "p" + JsMath.Hash64(Encoding.UTF8.GetBytes(text))[..12], Use = use, Anchor = anchor, Point = point, Pieces = g,
                M2 = g.Aggregate(0.0, (s, p) => s + Area(p.Pts)),
            };
        }).ToList();
        // an outline that is in OSM twice counts once
        var seen = new HashSet<(string, double)>();
        var unique = all.Where(p => seen.Add((p.Id, JsMath.Round(p.M2)))).ToList();
        return (unique, joins, all.Count - unique.Count);
    }

    // below half a hectare a parcel joins its biggest neighbour of the same use
    private static (List<Parcel> Parcels, int Merged) MergeSmall(List<Parcel> parcels)
    {
        static (double, double) Key(double[] q) => (JsMath.Round(q[0]) + 0.0, JsMath.Round(q[1]) + 0.0);
        var vertices = new Dictionary<(double, double), List<int>>();
        for (var n = 0; n < parcels.Count; n++)
            foreach (var piece in parcels[n].Pieces)
                foreach (var q in piece.Pts)
                {
                    if (OnTileX(q[0]) || OnTileY(q[1])) continue;
                    var key = Key(q);
                    if (!vertices.TryGetValue(key, out var set)) vertices[key] = set = [];
                    if (set.Count == 0 || set[^1] != n) set.Add(n);
                }
        var alive = parcels.Select(_ => true).ToArray();
        var into = Enumerable.Range(0, parcels.Count).ToArray();
        var m2 = parcels.Select(p => p.M2).ToArray();
        int Root(int i)
        {
            while (into[i] != i) i = into[i];
            return i;
        }
        var order = Enumerable.Range(0, parcels.Count).Where(i => parcels[i].M2 < MinHa * 10000)
            .OrderBy(i => parcels[i].M2).ThenBy(i => parcels[i].Id, StringComparer.Ordinal).ToList();
        var merged = 0;
        foreach (var i in order)
        {
            if (!alive[i]) continue;
            var near = new OrderedDictionary<int, bool>();
            foreach (var piece in parcels[i].Pieces)
                foreach (var q in piece.Pts)
                    if (vertices.TryGetValue(Key(q), out var set))
                        foreach (var n in set)
                        {
                            var r = Root(n);
                            if (r != i && alive[r] && parcels[r].Use == parcels[i].Use) near.TryAdd(r, true);
                        }
            if (near.Count == 0) continue;
            var best = -1;
            foreach (var r in near.Keys)
                if (best < 0 || m2[r] > m2[best] || (m2[r] == m2[best] && string.CompareOrdinal(parcels[r].Id, parcels[best].Id) < 0)) best = r;
            into[i] = best;
            alive[i] = false;
            m2[best] += m2[i];
            merged++;
            parcels[best].Pieces = [.. parcels[best].Pieces, .. parcels[i].Pieces];
        }
        var result = new List<Parcel>();
        for (var i = 0; i < parcels.Count; i++)
            if (alive[i]) { parcels[i].M2 = m2[i]; result.Add(parcels[i]); }
        return (result, merged);
    }

    private sealed class PointIndex
    {
        private readonly Dictionary<(double, double), List<double>> _cells = [];

        public void Add(double x, double y)
        {
            var key = (Math.Floor(x / CellM) + 0.0, Math.Floor(y / CellM) + 0.0);
            if (!_cells.TryGetValue(key, out var list)) _cells[key] = list = [];
            list.Add(x);
            list.Add(y);
        }

        public double Nearest(double x, double y, double reach)
        {
            var best = double.PositiveInfinity;
            for (var cx = Math.Floor((x - reach) / CellM); cx <= Math.Floor((x + reach) / CellM); cx++)
                for (var cy = Math.Floor((y - reach) / CellM); cy <= Math.Floor((y + reach) / CellM); cy++)
                {
                    if (!_cells.TryGetValue((cx + 0.0, cy + 0.0), out var a)) continue;
                    for (var i = 0; i < a.Count; i += 2)
                    {
                        var d = JsMath.Hypot(a[i] - x, a[i + 1] - y);
                        if (d < best) best = d;
                    }
                }
            return best <= reach ? best : double.PositiveInfinity;
        }
    }

    private static void SampleLine(double[][] p, double step, Action<double, double> at)
    {
        for (var i = 0; i < p.Length - 1; i++)
        {
            double ax = p[i][0], ay = p[i][1], bx = p[i + 1][0], by = p[i + 1][1];
            var n = Math.Max(1, Math.Ceiling(JsMath.Hypot(bx - ax, by - ay) / step));
            for (var t = 0; t < n; t++) at(ax + (bx - ax) * t / n, ay + (by - ay) * t / n);
        }
        at(p[^1][0], p[^1][1]);
    }

    private static string AccessOf(Parcel parcel, PointIndex cars, PointIndex paths)
    {
        double road = double.PositiveInfinity, path = double.PositiveInfinity;
        foreach (var piece in parcel.Pieces)
            SampleLine(piece.Pts, 25, (x, y) =>
            {
                if (OnTileX(x) || OnTileY(y)) return;
                road = Math.Min(road, cars.Nearest(x, y, 60));
                path = Math.Min(path, paths.Nearest(x, y, 60));
            });
        return road <= 12 ? "weg" : path <= 12 ? "pad" : road <= 60 ? "wegNabij" : path <= 60 ? "padNabij" : "geen";
    }

    private static List<double> CountHomes(List<(double X, double Y)> homes, List<(string Name, double X, double Y)> places)
    {
        const double cell = 2000;
        var counts = places.Select(_ => 0.0).ToList();
        var grid = new Dictionary<double, List<int>>();
        for (var i = 0; i < places.Count; i++)
        {
            var key = Math.Floor(places[i].X / cell) * 100003 + Math.Floor(places[i].Y / cell);
            if (!grid.TryGetValue(key, out var list)) grid[key] = list = [];
            list.Add(i);
        }
        var reach = (int)Math.Ceiling(HomeRadius / cell);
        foreach (var (hx, hy) in homes)
        {
            double cx = Math.Floor(hx / cell), cy = Math.Floor(hy / cell);
            var best = -1;
            var nearest = HomeRadius * HomeRadius;
            for (var ax = cx - reach; ax <= cx + reach; ax++)
                for (var ay = cy - reach; ay <= cy + reach; ay++)
                    foreach (var i in grid.GetValueOrDefault(ax * 100003 + ay) ?? [])
                    {
                        double dx = places[i].X - hx, dy = places[i].Y - hy, d = dx * dx + dy * dy;
                        if (d <= nearest) { nearest = d; best = i; }
                    }
            if (best >= 0) counts[best]++;
        }
        return counts;
    }

    // ---------------------------------------------------------------- outlines

    private static double SegmentDistance(double[] p, double[] a, double[] b)
    {
        double dx = b[0] - a[0], dy = b[1] - a[1], square = dx * dx + dy * dy;
        if (square == 0) return JsMath.Hypot(p[0] - a[0], p[1] - a[1]);
        var t = Math.Max(0, Math.Min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / square));
        return JsMath.Hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
    }

    private static bool[] Keep(List<double[]> points, double tolerance)
    {
        var keep = new bool[points.Count];
        keep[0] = keep[^1] = true;
        var stack = new Stack<(int, int)>();
        stack.Push((0, points.Count - 1));
        while (stack.Count > 0)
        {
            var (a, b) = stack.Pop();
            var at = -1;
            var most = tolerance;
            for (var i = a + 1; i < b; i++)
            {
                var d = SegmentDistance(points[i], points[a], points[b]);
                if (d > most) { most = d; at = i; }
            }
            if (at >= 0) { keep[at] = true; stack.Push((a, at)); stack.Push((at, b)); }
        }
        return keep;
    }

    private static List<double[]> SimplifyRing(List<double[]> ring, double tolerance)
    {
        var n = ring.Count;
        if (n <= 3) return [.. ring];
        var far = 1;
        var farthest = -1.0;
        for (var i = 1; i < n; i++)
        {
            var d = JsMath.Hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]);
            if (d > farthest) { farthest = d; far = i; }
        }
        var a = ring.GetRange(0, far + 1);
        List<double[]> b = [.. ring.Skip(far), ring[0]];
        bool[] ka = Keep(a, tolerance), kb = Keep(b, tolerance);
        var result = a.Where((_, i) => ka[i]).ToList();
        result.AddRange(b.Where((_, i) => kb[i] && i > 0 && i < b.Count - 1));
        return result;
    }

    // the outline of the biggest piece as deltas in steps of 5 m from the parcel's point
    private static List<object?>? Shape(Parcel p)
    {
        var ring = Biggest(p.Pieces).Pts.ToList();
        if (ring.Count > 1 && ring[0][0] == ring[^1][0] && ring[0][1] == ring[^1][1]) ring.RemoveAt(ring.Count - 1);
        if (ring.Count < 3) return null;
        for (var tolerance = ShapeTolerance; tolerance <= 200; tolerance = Math.Ceiling(tolerance * 1.5))
        {
            var q = new List<(double X, double Y)>();
            foreach (var r in SimplifyRing(ring, tolerance))
            {
                (double, double) c = (JsMath.Round((r[0] - p.Point[0]) / ShapeStep), JsMath.Round((r[1] - p.Point[1]) / ShapeStep));
                if (q.Count == 0 || q[^1] != c) q.Add(c);
            }
            while (q.Count > 1 && q[0] == q[^1]) q.RemoveAt(q.Count - 1);
            if (q.Count < 3) return null;
            if (q.Count > ShapeMaxPoints) continue;
            var area = 0.0;
            for (int i = 0, j = q.Count - 1; i < q.Count; j = i++) area += q[j].X * q[i].Y - q[i].X * q[j].Y;
            if (area == 0) return null;
            var flat = new List<object?>();
            double px = 0, py = 0;
            foreach (var (x, y) in q)
            {
                flat.Add(x - px);
                flat.Add(y - py);
                (px, py) = (x, y);
            }
            return flat;
        }
        return null;
    }

    // ---------------------------------------------------------------- the index

    /// <summary>Reads the province tiles in <paramref name="directory"/> and writes the three files beside them.</summary>
    public static void Write(string directory, string brp)
    {
        var layer = Layer.Read(directory, "index-provincie.json");
        var cars = new PointIndex();
        var paths = new PointIndex();
        var pieces = new List<Piece>();
        var buildings = new List<(double Osm, object?[] Row, string Type)>();
        var homes = new List<(double X, double Y)>();
        var tiles = 0;
        foreach (var (key, value) in layer.Tiles)
        {
            var blob = Gdt.Decode(layer.Raw((Row)value!));
            tiles++;
            foreach (var s in blob.Sections)
            {
                if (s.Rows is null) continue;
                if (s.Type == 16)
                {
                    foreach (var r in s.Rows.Cast<Row>())
                        if (Js.Points(r.Get("pts")) is { Length: >= 4 } p && r.Str("use") is { } use && UseToKind.ContainsKey(use)) pieces.Add(new Piece(key, use, p));
                }
                else if (s.Type == 2)
                {
                    foreach (var r in s.Rows.Cast<Row>())
                    {
                        var p = Js.Points(r.Get("pts"));
                        if (p.Length < 2 || Js.Truthy(r.Get("bridge")) || Js.Truthy(r.Get("tunnel"))) continue;
                        var index = r.Str("cat") is "major" or "normal" or "minor" ? cars : r.Str("cat") is "cycle" or "foot" ? paths : null;
                        if (index is not null) SampleLine(p, 10, index.Add);
                    }
                }
                else if (s.Type == 1)
                {
                    foreach (var r in s.Rows.Cast<Row>())
                    {
                        var p = Js.Points(r.Get("pts"));
                        if (p.Length < 3 || !Js.Truthy(r.Get("osm"))) continue;
                        double mx = 0, my = 0;
                        foreach (var q in p) { mx += q[0]; my += q[1]; }
                        var type = r.Str("type") is { Length: > 0 } t ? t : "?";
                        if (Residential.Contains(type))
                        {
                            if (HomeTypes.Contains(r.Str("type") ?? "") && Area(p) is >= 40 and <= 400) homes.Add((mx / p.Length, my / p.Length));
                            continue;
                        }
                        var osm = (double)r["osm"]!;
                        buildings.Add((osm,
                            [r["osm"], JsMath.Round(mx / p.Length), JsMath.Round(my / p.Length), JsMath.Round(Area(p)), null,
                                Js.Truthy(r.Get("h")) ? r["h"] : 0.0, Js.Truthy(r.Get("landmark")) ? 1.0 : 0.0], type));
                    }
                }
            }
        }
        var (built, joins, duplicates) = Parcels(pieces);
        var (parcels, merged) = MergeSmall(built);
        foreach (var p in parcels) p.Access = AccessOf(p, cars, paths);

        Row? cropStats = null;
        var year = 0.0;
        if (Brp.Crops(brp) is { } cropOf)
        {
            year = Json.ReadGzip(brp).Dbl("year") ?? 0;
            double matched = 0, none = 0;
            var byCrop = new Row();
            var hectares = new Row();
            foreach (var p in parcels)
            {
                var samples = p.Pieces.SelectMany(piece => Brp.Samples(piece.Pts, (int)Math.Max(4, JsMath.Round(36 * Area(piece.Pts) / Math.Max(1, p.M2))))).ToList();
                if (cropOf(samples) is not var (_, look)) { none++; continue; }
                p.Crop = look ?? "overig";
                matched++;
                byCrop[p.Crop] = (byCrop.Dbl(p.Crop) ?? 0) + 1;
                hectares[p.Crop] = JsMath.Round(((hectares.Dbl(p.Crop) ?? 0) + p.M2 / 10000) * 10) / 10;
            }
            cropStats = new Row { ["year"] = year != 0 ? year : null, ["matched"] = matched, ["none"] = none, ["byCrop"] = byCrop, ["haByCrop"] = hectares };
        }
        parcels = parcels.OrderBy(p => p.Id, StringComparer.Ordinal).ToList();
        var types = buildings.Select(b => b.Type).Distinct().OrderBy(t => t, StringComparer.Ordinal).ToList();
        var placeRows = ((layer.Index["global"] as Row)?.Get("places") as List<object?> ?? []).Cast<Row>()
            .Where(p => p.Str("kind") is "hamlet" or "village" or "town" or "city" && p.Str("name") is { Length: > 0 }).ToList();
        var places = placeRows.Select(p => (Name: p.Str("name")!, X: JsMath.Round((double)p["x"]!), Y: JsMath.Round((double)p["y"]!))).ToList();
        var houses = CountHomes(homes, places);
        // the city is not in the province's tiles: without measured homes it counts as a big town (an estimate)
        var placeList = places.Select((p, i) => (object?)new List<object?>
        {
            p.Name, p.X, p.Y, placeRows[i].Str("kind") == "city" && houses[i] < 100 ? CityHomesEstimate : houses[i],
        }).ToList();

        var parcelRows = parcels.Select(p =>
        {
            var row = new List<object?>
            {
                p.Id, p.Point[0], p.Point[1], Math.Max(1, JsMath.Round(p.M2 / 100)), (double)UseToKind[p.Use], (double)Array.IndexOf(Access, p.Access),
                p.Anchor[0], p.Anchor[1],
            };
            if (p.Crop is not null) row.Add((double)Array.IndexOf(Crops, p.Crop));
            return (object?)row;
        }).ToList();
        var stats = new Row
        {
            ["pieces"] = (double)pieces.Count, ["joins"] = (double)joins, ["duplicates"] = (double)duplicates, ["merged"] = (double)merged,
            ["tiles"] = (double)tiles, ["homes"] = (double)homes.Count,
        };
        if (cropStats is not null) stats["crops"] = cropStats;
        var parcelIndex = new Row { ["v"] = 1.0, ["kinds"] = Kinds.ToList<object?>(), ["access"] = Access.ToList<object?>() };
        if (cropStats is not null)
        {
            parcelIndex["crops"] = Crops.ToList<object?>();
            parcelIndex["cropSource"] = $"BRP {(year != 0 ? Js.Num(year) : "")}".Trim();
        }
        parcelIndex["places"] = placeList;
        parcelIndex["rows"] = parcelRows;
        parcelIndex["stats"] = stats;
        var buildingIndex = new Row
        {
            ["v"] = 1.0, ["types"] = types.ToList<object?>(),
            ["rows"] = buildings.OrderBy(b => b.Osm).Select(b =>
            {
                b.Row[4] = (double)types.IndexOf(b.Type);
                return (object?)b.Row.ToList();
            }).ToList(),
        };
        var shapes = parcels.Select(p => (p.Id, Shape: Shape(p))).Where(q => q.Shape is not null).OrderBy(q => q.Id, StringComparer.Ordinal)
            .Select(q => (object?)new List<object?> { q.Id, q.Shape }).ToList();
        File.WriteAllText(Path.Combine(directory, ParcelFile), Js.Stringify(parcelIndex));
        File.WriteAllText(Path.Combine(directory, BuildingFile), Js.Stringify(buildingIndex));
        File.WriteAllText(Path.Combine(directory, ShapeFile),
            Js.Stringify(new Row { ["v"] = 1.0, ["step"] = ShapeStep, ["tol"] = ShapeTolerance, ["rows"] = shapes }));
    }
}
