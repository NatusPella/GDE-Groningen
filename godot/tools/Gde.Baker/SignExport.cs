using System.IO.Compression;
using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The traffic signs, place name boards and the decor of the fortress town, put into the scenery file (format: Scenery.cs).
/// The port of that part of scenery_export.mjs: the same rules, on the same blocks of tiles.
/// </summary>
internal static class SignExport
{
    private const int Block = 6;
    private const double VergeReach = 14, ParkingMinArea = 400;
    private const double OriginX = 330, OriginY = 75;

    private sealed record Town(string Name, double X, double Y, string Kind, double? Radius);

    private static readonly Dictionary<string, double> Entry = new() { ["city"] = 2600, ["town"] = 900, ["village"] = 420, ["hamlet"] = 190 };
    private static readonly Dictionary<string, int> Rank = new() { ["city"] = 0, ["town"] = 1, ["village"] = 2, ["hamlet"] = 3 };

    private static double Hypot(double x, double y) => JsMath.Hypot(x, y);
    private static double Round(double v) => JsMath.Round(v * 100) / 100;

    /// <param name="file">The scenery file; made when it is not there.</param>
    /// <param name="firstBlockJunctions">As the old script did: build the junctions once, from the roads of the first block, so
    /// that the signs of the junction rules are missing outside it. Only to compare with that script.</param>
    public static void Write(string file, string jsWorld, string game, bool firstBlockJunctions = false, bool thin = true)
    {
        var scenery = File.Exists(file) && new FileInfo(file).Length > 0 ? JsonNode.Parse(File.ReadAllBytes(file))!.AsObject() : [];
        var catalog = JsonNode.Parse(File.ReadAllBytes(Path.Combine(game, "..", "godot", "data-src", "scenery", "signs.json")))!.AsObject()
            .Select(p => p.Key).ToHashSet(StringComparer.Ordinal);
        var map = new DetailMap(jsWorld);
        var towns = Towns(jsWorld);
        var crossings = Crossings(jsWorld);
        var lights = map.Places("trafficLights").Select(l => (Number(l["x"]), Number(l["y"]), l.GetValueOrDefault("bike") is true or JsonElement { ValueKind: JsonValueKind.True })).ToList();
        var facilities = new Facilities(game, map.Bounds, Built(jsWorld));
        var real = Mapillary.Load(Path.Combine(game, "..", "godot", "data-src", "scenery", "mapillary_borden.json.gz"));

        var all = map.AllTiles().ToHashSet();
        var blocks = map.AllTiles().Select(t => (I: (int)Math.Floor(t.I / (double)Block), J: (int)Math.Floor(t.J / (double)Block))).Distinct().ToList();

        var rules = new SignRules(catalog, lights);
        var roadCache = new Dictionary<DetailMap.Shape, SignRoad>(ReferenceEqualityComparer.Instance);
        SignRoad Of(DetailMap.Shape s) => roadCache.TryGetValue(s, out var r) ? r : roadCache[s] = SignRoad.Of(s);

        var signs = new JsonArray();
        var places = new JsonArray();
        var decor = new JsonArray();
        int placed = 0, aside = 0, dropped = 0, unknown = 0, twice = 0;
        var taken = new Dictionary<(int, int), List<(string Id, double X, double Y, double A)>>();
        var posts = new List<(string Id, double X, double Y, double A)>();
        var fort = MonumentDecor.Items();

        if (firstBlockJunctions && blocks.Count > 0)
        {
            map.Block(blocks[0].I * Block, blocks[0].J * Block, Block, withPinned: true);
            rules.Prepare(map, map.Roads().Select(Of).ToList());
        }

        foreach (var (bi, bj) in blocks)
        {
            roadCache.Clear();
            map.Block(bi * Block, bj * Block, Block, withPinned: true);
            var roads = map.Roads().Select(Of).ToList();
            // the junctions of the roads of this block
            if (!firstBlockJunctions) rules.Prepare(map, roads);
            bool Inside(double x, double y) => Math.Floor(Math.Floor((x - OriginX) / 1000) / Block) == bi && Math.Floor(Math.Floor((y - OriginY) / 1000) / Block) == bj;

            var planned = rules.Plan(map, roads, crossings, Of);
            // the rules give the signs where no picture saw one; every real board stands on its own spot
            var merged = real?.Merge(planned) ?? planned;
            void Put(Sign s)
            {
                if (Doubled(s)) return;
                var clear = s.Clear != 0 ? s.Clear : 2.2;
                signs.Add(new JsonArray(Round(s.X), Round(s.Y), Round(s.Angle), Round(clear), s.Id));
                foreach (var e in Extra(map, Of, s))
                    if (catalog.Contains(e.Id)) signs.Add(new JsonArray(Round(e.X), Round(e.Y), Round(e.Angle), Round(e.Clear), e.Id));
            }
            // one road at a crossing is named up to three times in the data: one post per sign and direction
            bool Doubled(Sign s)
            {
                if (!s.Id.StartsWith("J10", StringComparison.Ordinal) && !s.Id.StartsWith("SPOOR-baken", StringComparison.Ordinal)) return false;
                if (posts.Any(o => o.Id == s.Id && Hypot(o.X - s.X, o.Y - s.Y) < 12 && Math.Cos(o.A - s.Angle) > 0.8)) return true;
                posts.Add((s.Id, s.X, s.Y, s.Angle));
                return false;
            }
            foreach (var s in merged)
                if (!s.Real && catalog.Contains(s.Id) && Inside(s.X, s.Y)) Put(s);
            if (real is not null)
            {
                double x0 = OriginX + 1000 * Block * bi, y0 = OriginY + 1000 * Block * bj, size = 1000 * Block;
                var matched = new Dictionary<(double, double), Sign>();
                foreach (var s in merged)
                    if (s.Real) matched[(s.X, s.Y)] = s;
                foreach (var it in real.Items)
                {
                    if (it.X < x0 || it.Y < y0 || it.X >= x0 + size || it.Y >= y0 + size || !Inside(it.X, it.Y)) continue;
                    var plan = matched.GetValueOrDefault((it.X, it.Y));
                    var a = it.A ?? plan?.Angle ?? 0;
                    if (KeepReal(it, a) is not { } at) continue;
                    var clear = plan is { Clear: not 0 } ? plan.Clear : 2.2;
                    Put((plan ?? new Sign(it.Id, 0, 0, 0, 0)) with { Id = it.Id, X = at.X, Y = at.Y, Angle = a, Clear = clear });
                }
            }
            foreach (var lot in facilities.Of("parking"))
            {
                if (!Inside(lot.X, lot.Y)) continue;
                if (ParkingSign(map, Of, lot) is not { } s || !Inside(s.X, s.Y) || merged.Any(o => Hypot(o.X - s.X, o.Y - s.Y) < 2)) continue;
                signs.Add(new JsonArray(Round(s.X), Round(s.Y), Round(s.A), 2.2, "E4"));
            }
            {
                double x0 = OriginX + 1000 * Block * bi, y0 = OriginY + 1000 * Block * bj, size = 1000 * Block;
                var near = towns.Where(t =>
                {
                    var r = EntryOf(t) ?? 0;
                    return t.X + r > x0 && t.X - r < x0 + size && t.Y + r > y0 && t.Y - r < y0 + size;
                }).ToList();
                if (near.Count > 0)
                    foreach (var (x, y, a, name, end) in PlaceBoards(roads, near))
                        if (Inside(x, y)) places.Add(new JsonArray(Round(x), Round(y), Round(a), name, end ? 1 : 0));
            }
            if (fort.Count > 0 && Inside(fort[0].X, fort[0].Y))
                foreach (var it in MonumentDecor.Fit(map, fort)) decor.Add(new JsonArray(it.Kind, it.X, it.Y, it.A));

            // A sign stands where street imagery saw it; one that lands on the asphalt steps aside to the nearest verge
            (double X, double Y)? KeepReal(Mapillary.Item it, double a)
            {
                int cx = (int)Math.Floor(it.X / 8), cy = (int)Math.Floor(it.Y / 8);
                for (var dx = -1; dx <= 1; dx++)
                    for (var dy = -1; dy <= 1; dy++)
                        if (taken.TryGetValue((cx + dx, cy + dy), out var near)
                            && near.Any(o => o.Id == it.Id && Hypot(o.X - it.X, o.Y - it.Y) < 2 && Math.Cos(o.A - a) > 0.7))
                        {
                            twice++;
                            return null;
                        }
                if (!catalog.Contains(it.Id))
                {
                    unknown++;
                    return null;
                }
                if (Verge(map, it.X, it.Y, a) is not { } at)
                {
                    dropped++;
                    return null;
                }
                if (at.X == it.X && at.Y == it.Y) placed++;
                else aside++;
                if (!taken.TryGetValue((cx, cy), out var cell)) taken[(cx, cy)] = cell = [];
                cell.Add((it.Id, it.X, it.Y, a));
                return at;
            }
        }

        if (thin)
        {
            var thinned = SignThinning.Thin(signs);
            Console.WriteLine($"signs before thinning: {SignThinning.Count(signs)}\nsigns after thinning: {SignThinning.Count(thinned)}");
            signs = thinned;
        }
        scenery["signs"] = signs;
        scenery["realSigns"] = new JsonObject
        {
            ["total"] = real?.Items.Count ?? 0, ["placed"] = placed, ["aside"] = aside, ["dropped"] = dropped, ["unknown"] = unknown, ["twice"] = twice,
        };
        scenery["places"] = places;
        scenery["decor"] = decor;
        File.WriteAllText(file, scenery.ToJsonString());
        Console.WriteLine($"signs: {signs.Count} traffic signs, {places.Count} place boards, {decor.Count} decor");
    }

    private static double Number(object? v) => v is JsonElement e ? e.GetDouble() : Convert.ToDouble(v, System.Globalization.CultureInfo.InvariantCulture);

    private static (double X, double Y)? Verge(DetailMap map, double x, double y, double a)
    {
        if (!SignRules.OnCarriageway(map, x, y)) return (x, y);
        // right of the traffic that reads the board
        double rx = Math.Sin(a), ry = -Math.Cos(a);
        for (var d = 0.5; d <= VergeReach; d += 0.5)
            foreach (var side in (double[])[d, -d])
                if (!SignRules.OnCarriageway(map, x + rx * side, y + ry * side)) return (x + rx * side, y + ry * side);
        // a corner of a wide junction: nothing free beside it, so the nearest free spot in any direction
        for (var d = 2.0; d <= VergeReach; d += 0.5)
            for (var turn = 0; turn < 16; turn++)
            {
                double x1 = x + Gde.WorldBuilder.FdLibm.Cos(turn * Math.PI / 8) * d, y1 = y + Gde.WorldBuilder.FdLibm.Sin(turn * Math.PI / 8) * d;
                if (!SignRules.OnCarriageway(map, x1, y1)) return (x1, y1);
            }
        return null;
    }

    // the sign at the way into a car park, on the right of the nearest street, facing who drives up to it
    private static (double X, double Y, double A)? ParkingSign(DetailMap map, Func<DetailMap.Shape, SignRoad> of, Facility lot)
    {
        if (lot.Outline is not { Length: >= 3 } p) return null;
        double area = 0;
        for (int i = 0, j = p.Length - 1; i < p.Length; j = i++) area += p[j].X * p[i].Y - p[i].X * p[j].Y;
        if (Math.Abs(area) / 2 < ParkingMinArea) return null;
        double cx = p.Sum(q => q.X) / p.Length, cy = p.Sum(q => q.Y) / p.Length;
        (double D, double X, double Y, double Ux, double Uy, SignRoad Road)? best = null;
        foreach (var shape in map.RoadsInOrder(cx, cy, 50))
        {
            var r = of(shape);
            if (!r.Car || r.Type.Contains("motorway", StringComparison.Ordinal) || r.Type.Contains("trunk", StringComparison.Ordinal)
                || r.Type.Contains("service", StringComparison.Ordinal) || r.Type.Contains("track", StringComparison.Ordinal) || r.Bridge || r.Tunnel) continue;
            for (var i = 1; i < r.P.Length; i++)
            {
                Point a = r.P[i - 1], b = r.P[i];
                double dx = b.X - a.X, dy = b.Y - a.Y, length = Hypot(dx, dy);
                if (length < 1) continue;
                var t = Math.Max(0, Math.Min(1, ((cx - a.X) * dx + (cy - a.Y) * dy) / (length * length)));
                double x = a.X + dx * t, y = a.Y + dy * t, d = Hypot(cx - x, cy - y);
                if (best is null || d < best.Value.D) best = (d, x, y, dx / length, dy / length, r);
            }
        }
        if (best is not { } n || n.D > 50) return null;
        // drive so that the lot lies on the right
        var side = -n.Uy * (cx - n.X) + n.Ux * (cy - n.Y) >= 0 || n.Road.Oneway ? 1 : -1;
        double ux = n.Ux * side, uy = n.Uy * side, off = n.Road.WidthOr(6) / 2 + 0.9;
        double px = n.X - uy * off, py = n.Y + ux * off;
        return SignRules.OnCarriageway(map, px, py) ? null : (px, py, Math.Atan2(-uy, -ux));
    }

    // Signs and plates that hang on the planned ones: the end of a mandatory cycle path (G12), "except cyclists" under a
    // one way sign, and the bend of a priority road under B1
    private static IEnumerable<Sign> Extra(DetailMap map, Func<DetailMap.Shape, SignRoad> of, Sign s)
    {
        Sign Plate(string id, double height) => new(id, s.X, s.Y, s.Angle, Math.Max(0.3, (s.Clear != 0 ? s.Clear : 2.2) - height));
        if (s.Id == "G11" && s is { Direction: { } u, Spot: { } node, Road: { } road })
        {
            var off = road.WidthOr(2) / 2 + 0.6;
            double x = node.X + u.Ux * 3 + u.Uy * off, y = node.Y + u.Uy * 3 - u.Ux * off;
            if (!SignRules.OnCarriageway(map, x, y)) yield return new Sign("G12", x, y, Math.Atan2(u.Uy, u.Ux), 2.2);
        }
        if (s.Id is "C2" or "C3" && s.Road is { BikeBothWays: true }) yield return Plate("OB-uitgezonderd-fiets", 0.33);
        if (s.Id == "B1" && s is { Road: { Name.Length: > 0 } main, Direction: { } arm, Spot: { } at })
        {
            var bend = PriorityBend(map, of, main, at, arm);
            if (bend != 0) yield return Plate(bend > 0 ? "OB-voorrangsweg-rechts" : "OB-voorrangsweg-links", 0.53);
        }
    }

    // 1 when the priority road of this arm turns right at the junction, -1 left, 0 when it (also) goes straight on
    private static int PriorityBend(DetailMap map, Func<DetailMap.Shape, SignRoad> of, SignRoad road, Point node, (double Ux, double Uy) arm)
    {
        double ix = -arm.Ux, iy = -arm.Uy;
        (double Straight, double Cross)? best = null;
        foreach (var shape in map.RoadsInOrder(node.X, node.Y, 3))
        {
            var r = of(shape);
            if (r.Name != road.Name) continue;
            for (var k = 0; k < r.P.Length; k++)
            {
                if (Hypot(r.P[k].X - node.X, r.P[k].Y - node.Y) > 0.5) continue;
                foreach (var d in (int[])[-1, 1])
                {
                    if (k + d < 0 || k + d >= r.P.Length) continue;
                    var q = r.P[k + d];
                    var length = Hypot(q.X - node.X, q.Y - node.Y) is var l && l != 0 ? l : 1;
                    double ox = (q.X - node.X) / length, oy = (q.Y - node.Y) / length;
                    // the arm itself
                    if (ox * arm.Ux + oy * arm.Uy > 0.95) continue;
                    var straight = ix * ox + iy * oy;
                    if (best is null || straight > best.Value.Straight) best = (straight, ix * oy - iy * ox);
                }
            }
        }
        return best is not { } b || b.Straight > Math.Cos(55 * Math.PI / 180) ? 0 : Math.Sign(b.Cross);
    }

    // ---------------------------------------------------------------- placesigns.js

    private static double? EntryOf(Town t) => t.Radius is > 50 and < 6000 ? t.Radius : Entry.TryGetValue(t.Kind, out var r) ? r : null;

    private static List<(double X, double Y, double A, string Name, bool End)> PlaceBoards(List<SignRoad> roads, List<Town> towns)
    {
        var result = new List<(double, double, double, string, bool)>();
        var circles = towns.Where(t => Entry.ContainsKey(t.Kind)).ToList();
        foreach (var t in circles)
        {
            var radius = EntryOf(t)!.Value;
            var rank = Rank[t.Kind];
            var seen = new List<(double X, double Y, double Ux, double Uy)>();
            foreach (var r in roads)
            {
                if (r.P.Length < 2 || !r.Car || r.Type is "motorway" or "trunk" or "motorway_link" or "trunk_link" || r.Bridge || r.Tunnel) continue;
                if (!r.P.Any(p => Math.Abs(p.X - t.X) < radius + 400 && Math.Abs(p.Y - t.Y) < radius + 400)) continue;
                foreach (var e0 in Entries(r, t.X, t.Y, radius))
                {
                    if (Math.Abs(r.Z is { } z ? z[e0.I] + (z[e0.I + 1] - z[e0.I]) * e0.T : 0) > 1.5) continue;
                    // inside a bigger place's own circle the board would be a second one
                    if (circles.Any(o => Rank[o.Kind] < rank && Hypot(o.X - e0.X, o.Y - e0.Y) < EntryOf(o))) continue;
                    foreach (var end in (bool[])[false, true])
                    {
                        if (r.Oneway && (end ? e0.Forward : !e0.Forward)) continue;
                        double ux = end ? -e0.Ux : e0.Ux, uy = end ? -e0.Uy : e0.Uy;
                        if (seen.Any(s => Hypot(s.X - e0.X, s.Y - e0.Y) < 30 && s.Ux * ux + s.Uy * uy > 0.5)) continue;
                        seen.Add((e0.X, e0.Y, ux, uy));
                        var off = r.Width / 2 + 2.2;
                        result.Add((e0.X - uy * off, e0.Y + ux * off, Math.Atan2(uy, ux), t.Name, end));
                    }
                }
            }
        }
        return result;
    }

    // where the road crosses the circle of the place going in
    private static IEnumerable<(double X, double Y, double Ux, double Uy, bool Forward, int I, double T)> Entries(SignRoad r, double cx, double cy, double radius)
    {
        var p = r.P;
        for (var i = 0; i + 1 < p.Length; i++)
        {
            double ax = p[i].X, ay = p[i].Y, dx = p[i + 1].X - ax, dy = p[i + 1].Y - ay, l2 = dx * dx + dy * dy;
            if (l2 < 1e-9) continue;
            double fx = ax - cx, fy = ay - cy, b = 2 * (fx * dx + fy * dy), c = fx * fx + fy * fy - radius * radius;
            var disc = b * b - 4 * l2 * c;
            if (disc < 0) continue;
            var root = Math.Sqrt(disc);
            foreach (var t in (double[])[(-b - root) / (2 * l2), (-b + root) / (2 * l2)])
            {
                if (t < 0 || t >= 1) continue;
                double length = Math.Sqrt(l2), x = ax + dx * t, y = ay + dy * t;
                var along = (dx * (cx - x) + dy * (cy - y)) / length;
                if (Math.Abs(along) < 0.05 * length) continue;
                var forward = along > 0;
                yield return (x, y, (forward ? dx : -dx) / length, (forward ? dy : -dy) / length, forward, i, t);
            }
        }
    }

    // ---------------------------------------------------------------- the built world

    private static JsonDocument Index(string jsWorld, string name) => JsonDocument.Parse(File.ReadAllBytes(Path.Combine(jsWorld, name)));

    // facilities.js: what lies in a built-up tile of the province layer is the built world too
    private static Func<double, double, bool> Built(string jsWorld)
    {
        var tiles = new HashSet<(int, int)>();
        foreach (var name in (string[])["index.json", "index-provincie.json"])
        {
            using var index = Index(jsWorld, name);
            foreach (var t in index.RootElement.GetProperty("tiles").EnumerateObject())
                if (t.Value.TryGetProperty("flags", out var flags) && (flags.GetInt32() & 4) != 0)
                    tiles.Add((t.Value.GetProperty("i").GetInt32(), t.Value.GetProperty("j").GetInt32()));
        }
        return (x, y) => tiles.Contains(((int)Math.Floor((x - OriginX) / 1000), (int)Math.Floor((y - OriginY) / 1000)));
    }

    // worldplaces.js worldTownSigns: the places of the province layer that a board names
    private static List<Town> Towns(string jsWorld)
    {
        using var index = Index(jsWorld, "index-provincie.json");
        var result = new List<Town>();
        if (!index.RootElement.GetProperty("global").TryGetProperty("places", out var places)) return result;
        var density = new Dictionary<string, double> { ["city"] = 2200, ["town"] = 2000, ["village"] = 1500, ["hamlet"] = 1200 };
        foreach (var p in places.EnumerateArray())
        {
            var kind = p.TryGetProperty("kind", out var k) ? k.GetString() ?? "" : "";
            var name = p.TryGetProperty("name", out var n) ? n.GetString() ?? "" : "";
            if (kind is not ("city" or "town" or "village" or "hamlet") || name.Length == 0) continue;
            double x = p.GetProperty("x").GetDouble(), y = p.GetProperty("y").GetDouble();
            var district = p.TryGetProperty("of", out var of) && of.ValueKind == JsonValueKind.String && of.GetString()!.Length > 0;
            // ankerpunten.js
            if (name == "Delfzijl" && !district) (x, y) = (23852, -13004);
            double? radius = p.TryGetProperty("pop", out var pop) && pop.ValueKind == JsonValueKind.Number && pop.GetDouble() > 0
                ? JsMath.Round(Math.Max(120, Math.Min(3200, Math.Sqrt(pop.GetDouble() / density[kind] / Math.PI) * 1000))) : null;
            result.Add(new Town(name, x, y, kind, radius));
        }
        return result;
    }

    // the level crossings of the city and of the land file of the province, without the roads of cyclists and walkers
    private static List<Crossing> Crossings(string jsWorld)
    {
        var rows = new List<JsonElement>();
        using (var index = Index(jsWorld, "index.json"))
        {
            var global = index.RootElement.GetProperty("global");
            var pack = index.RootElement.GetProperty("packs").GetProperty(global.GetProperty("pack").GetString()!).GetProperty("file").GetString()!;
            var bytes = new byte[global.GetProperty("len").GetInt32()];
            using (var f = File.OpenRead(Path.Combine(jsWorld, pack)))
            {
                f.Position = global.GetProperty("off").GetInt64();
                f.ReadExactly(bytes);
            }
            foreach (var meta in Gdt.ReadMeta(bytes))
                foreach (var holder in (JsonElement?[])[meta, meta.TryGetProperty("meta", out var m) ? m : null])
                    if (holder is { } h && h.TryGetProperty("levelCrossings", out var list) && list.ValueKind == JsonValueKind.Array)
                        rows.AddRange(list.EnumerateArray().Select(e => e.Clone()));
        }
        var own = rows.Count;
        using (var index = Index(jsWorld, "index-provincie.json"))
            if (index.RootElement.GetProperty("global").TryGetProperty("landFile", out var name))
            {
                using var land = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(jsWorld, name.GetString()!)));
                if (land.RootElement.TryGetProperty("levelCrossings", out var list))
                    foreach (var c in list.EnumerateArray())
                    {
                        double x = c.GetProperty("x").GetDouble(), y = c.GetProperty("y").GetDouble();
                        if (!rows.Take(own).Any(o => Hypot(o.GetProperty("x").GetDouble() - x, o.GetProperty("y").GetDouble() - y) < 30)) rows.Add(c.Clone());
                    }
            }
        return rows.Select(c => new Crossing(c.GetProperty("x").GetDouble(), c.GetProperty("y").GetDouble(),
            !c.TryGetProperty("roads", out var roads) ? [] : roads.EnumerateArray()
                .Where(r => !(r.TryGetProperty("cat", out var cat) && cat.GetString() is "cycle" or "foot"))
                .Select(r => (r.GetProperty("x").GetDouble(), r.GetProperty("y").GetDouble(), r.GetProperty("angle").GetDouble(),
                    r.GetProperty("t0").GetDouble(), r.GetProperty("t1").GetDouble(),
                    r.TryGetProperty("oneway", out var o) && o.ValueKind is JsonValueKind.True or JsonValueKind.Number)).ToList())).ToList();
    }
}
