using Gde.WorldBuilder.Derive;
using Gde.WorldBuilder.Profile;

namespace Gde.WorldBuilder.City;

/// <summary>
/// What game/js/mapdata.js new GameMap works out from the city's data before the tiles are written: doubled footprints,
/// canopies, moored houseboats, roof steps, the floor plans, ways cut at a wall, dry crossings, the track kept up between
/// two decks and the trees off the carriageway. Lookups the game builds for itself are not kept.
/// </summary>
internal sealed class CityMap
{
    private const double Cell = 80, HighGround = 0.5;

    public required Row Meta;
    public required List<Row> Roads, Buildings, Canopies, Water, Green, Rails, Furniture, PassageWays;
    public required List<double[]> Trees;
    public required object Stations, LevelCrossings, RailRoutes, RailLifts, Perrons;
    public int DryCrossings;
    public readonly List<Passages.Cut> Clipped = [];

    private static List<Row> Rows(object? v) => v switch
    {
        List<Row> rows => rows,
        List<object?> list => list.Cast<Row>().ToList(),
        _ => [],
    };

    private static SpatialGrid<Row> Grid(IEnumerable<Row> rows, double cell)
    {
        var grid = new SpatialGrid<Row>(cell);
        foreach (var r in rows)
        {
            var box = Geo2.Bounds(r.Pts());
            r["bounds"] = box;
            grid.Insert(r, box);
        }
        return grid;
    }

    // gridItems of spatialgrid.js: every row once, cell by cell in the order the cells first appear
    private static List<Row> GridOrder(IEnumerable<Row> rows, double cell)
    {
        var cells = new OrderedDictionary<(double, double), List<Row>>();
        foreach (var r in rows)
        {
            var box = Geo2.Bounds(r.Pts());
            for (var x = Math.Floor(box[0] / cell); x <= Math.Floor(box[2] / cell); x++)
                for (var y = Math.Floor(box[1] / cell); y <= Math.Floor(box[3] / cell); y++)
                {
                    if (!cells.TryGetValue((x, y), out var list)) cells[(x, y)] = list = [];
                    list.Add(r);
                }
        }
        var seen = new HashSet<Row>(ReferenceEqualityComparer.Instance);
        return cells.Values.SelectMany(c => c).Where(seen.Add).ToList();
    }

    /// <param name="data">The city's data after loadCityDataLaag, typed (points and number lists as arrays). Changed in place.</param>
    /// <param name="plans">godot/data-src/city/interiors.json.</param>
    public static CityMap Of(Row data, Row plans)
    {
        var roads = Rows(data["roads"]);
        var water = Rows(data["water"]);
        var rails = Rows(data.Get("rails"));
        var (buildings, canopies) = BuildingDerive.Derive(Rows(data["buildings"]), roads, Rows(data.Get("ringRoads") ?? roads), water, rails);
        var map = new CityMap
        {
            Meta = (Row)data["meta"]!, Roads = roads, Buildings = buildings, Canopies = canopies, Water = water, Green = Rows(data["green"]),
            Rails = rails, Furniture = Rows(data.Get("furniture")), Trees = CityBuild.Trees(data.Get("trees")),
            PassageWays = Rows(data.Get("passageWays")).Select(p => new Row(p, StringComparer.Ordinal) { ["bounds"] = Geo2.Bounds(p.Pts()) }).ToList(),
            Stations = data.Get("stations") ?? new List<object?>(), LevelCrossings = data.Get("levelCrossings") ?? new List<object?>(),
            RailRoutes = data.Get("railRoutes") ?? new List<object?>(), RailLifts = data.Get("railLifts") ?? new List<object?>(),
            Perrons = data.Get("perrons") ?? new List<object?>(),
        };

        var buildingGrid = Grid(buildings, Cell);
        BuildingDerive.LiftNestedRoofs(buildings, buildingGrid);
        AttachPlans(buildings, plans);

        var roadGrid = Grid(roads, Cell);
        var (after, cuts) = new Passages(roadGrid, map.PassageWays).Clip(roads, buildings, buildingGrid, map.Clipped);
        if (cuts > 0)
        {
            if (after.Count < roads.Count) throw new InvalidOperationException("a way was cut away whole: the JavaScript build stops on this too");
            map.Roads = after;
            roadGrid = Grid(after, Cell);
        }

        var waterGrid = Grid(water, Cell * 2);
        MarkDryCrossings(map, waterGrid);
        RailValley.Fill(GridOrder(map.Rails, Cell * 2), Obstacle(roadGrid, buildingGrid), Pins(map));

        var elevation = new CityElevation(map.Roads, map.Rails, Rows(map.RailLifts));
        var trees = map.Trees.Where(t => !OnCarriageway(roadGrid, t[0], t[1]) && !elevation.OffLevelAt(t[0], t[1])).ToList();
        var (kept, _, _) = TreeClear.Run(map.Roads, buildings, water, trees, Cell, (x, y) => OnBridge(roadGrid, x, y));
        map.Trees = trees.Where((_, i) => kept[i]).ToList();
        return map;
    }

    // attachMuseumPlan and attachInteriorPlans. "rooms" never reaches a tile; here it only says that there are some
    private static void AttachPlans(List<Row> buildings, Row plans)
    {
        if (buildings.FirstOrDefault(b => b.Str("landmark") == "Groninger Museum" && b.Has("parts")) is { } museum)
        {
            var own = (Row)plans["museum"]!;
            museum["rooms"] = true;
            museum["noPassages"] = true;
            museum["openAreas"] = own["openAreas"];
            museum["zones"] = own["zones"];
        }
        var interiors = ((List<object?>)plans["interiors"]!).Cast<Row>().ToList();
        foreach (var b in buildings)
        {
            if (b.Has("rooms") || b.Has("parts")) continue;
            foreach (var it in interiors)
            {
                var m = (Row)it["match"]!;
                if (!((m.Has("landmark") && b.Str("landmark") == m.Str("landmark")) || (m.Has("name") && b.Str("name") == m.Str("name")))) continue;
                if (m.Has("type") && b.Str("type") != m.Str("type")) continue;
                b["rooms"] = true;
                b["noPassages"] = true;
                b["interior"] = it;
                break;
            }
        }
    }

    private static bool Dry(Row r) => r.Str("cat") is "major" or "normal" or "minor" or "service";

    // markDryCrossings: a road on water without a height profile is a culvert with a deck
    private static void MarkDryCrossings(CityMap map, SpatialGrid<Row> waterGrid)
    {
        // rampartsynth.js raises footpaths round Vesting Bourtange only, far outside the city
        foreach (var r in map.Roads)
        {
            var p = r.Pts();
            if (r.Str("cat") is "foot" or "cycle" or "path" && !r.Has("z")
                && JsMath.Hypot(p.Sum(q => q[0]) / p.Length - 42470, p.Sum(q => q[1]) / p.Length - 22800) <= 235)
                throw new NotSupportedException("a path at Vesting Bourtange needs rampartsynth.js, which the city build does not have");
        }
        var n = 0;
        foreach (var r in map.Roads)
            if (MarkDryRoad(waterGrid, r)) n++;
        map.DryCrossings = n;
    }

    private static bool MarkDryRoad(SpatialGrid<Row> waterGrid, Row r)
    {
        if (r.Has("bridge") || !Dry(r)) return false;
        var p = r.Pts();
        var box = Geo2.Bounds(p);
        var polys = waterGrid.Query(box[0] - 0.5, box[1] - 0.5, box[2] + 0.5, box[3] + 0.5);
        if (polys.Count == 0) return false;
        var z = r.Get("z") as double[];
        var near = new List<Row>();
        for (var i = 0; i < p.Length - 1; i++)
        {
            double ax = p[i][0], ay = p[i][1], bx = p[i + 1][0], by = p[i + 1][1];
            double x0 = Math.Min(ax, bx), x1 = Math.Max(ax, bx), y0 = Math.Min(ay, by), y1 = Math.Max(ay, by);
            near.Clear();
            foreach (var w in polys)
            {
                var b = (double[])w["bounds"]!;
                if (x1 < b[0] || x0 > b[2] || y1 < b[1] || y0 > b[3]) continue;
                near.Add(w);
            }
            if (near.Count == 0) continue;
            var steps = Math.Max(1, Math.Ceiling(JsMath.Hypot(bx - ax, by - ay) / 2));
            for (var k = 0; k <= steps; k++)
            {
                double x = ax + (bx - ax) * k / steps, y = ay + (by - ay) * k / steps;
                if (Geo2.WaterPolyIn(near, x, y) is null) continue;
                if (z is not null)
                {
                    double za = i < z.Length ? z[i] : 0, zb = i + 1 < z.Length ? z[i + 1] : 0, height = za + (zb - za) * (k / steps);
                    if (height < -1 || height > 1.5) continue;
                }
                r["bridge"] = true;
                r["dryCrossing"] = true;
                return true;
            }
        }
        return false;
    }

    // kaartHindernis: what stands under a deck keeps the track from being filled up there
    private static Func<double, double, string?> Obstacle(SpatialGrid<Row> roads, SpatialGrid<Row> buildings) => (x, y) =>
    {
        if (OnGroundRoad(roads, x, y, 0.5)) return "weg op maaiveld onder het dek";
        return InBuilding(buildings, x, y, 1) ? "gebouw onder het dek" : null;
    };

    private static List<(double X, double Y, double R)> Pins(CityMap map)
    {
        var pins = new List<(double, double, double)>();
        foreach (var c in Rows(map.LevelCrossings)) pins.Add((c.N("x")!.Value, c.N("y")!.Value, 30));
        foreach (var s in Rows(map.Stations))
            if (s.N("x") is { } x && double.IsFinite(x)) pins.Add((x, s.N("y")!.Value, 60));
        foreach (var row in Rows(map.Perrons))
        {
            var p = row.Get("p") as double[][] ?? [];
            for (var i = 0; i < p.Length; i++)
            {
                var low = p[i][3] < 2;
                if (low ? i % 4 == 0 : i % 2 == 0) pins.Add((p[i][0], p[i][1], low ? 220 : 12));
            }
        }
        return pins;
    }

    private static bool OnGroundRoad(SpatialGrid<Row> roads, double x, double y, double margin)
    {
        foreach (var r in roads.Query(x - 12, y - 12, x + 12, y + 12))
        {
            var p = r.Pts();
            if (p.Length < 2 || r.Has("bridge") || r.Has("tunnel") || r.Str("cat") == "foot") continue;
            var room = (r.N("width") is { } w && w != 0 ? w : 4) / 2 + margin;
            var b = (double[])r["bounds"]!;
            if (x < b[0] - room || x > b[2] + room || y < b[1] - room || y > b[3] + room) continue;
            var z = r.Get("z") as double[];
            for (var i = 0; i + 1 < p.Length; i++)
            {
                var c = Geo2.Closest(x, y, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]);
                if (c.Dist2 > room * room) continue;
                if ((z is null || z.Length < i + 2 ? 0 : z[i] + (z[i + 1] - z[i]) * c.T) > HighGround) continue;
                return true;
            }
        }
        return false;
    }

    private static bool InBuilding(SpatialGrid<Row> buildings, double x, double y, double margin)
    {
        var r = margin + 1;
        foreach (var b in buildings.Query(x - r, y - r, x + r, y + r))
        {
            var p = b.Pts();
            if (p.Length < 3) continue;
            var q = (double[])b["bounds"]!;
            if (x < q[0] - margin || x > q[2] + margin || y < q[1] - margin || y > q[3] + margin) continue;
            if (InOpenArea(b, x, y, margin)) continue;
            if (Geo2.InRing(x, y, p) || (margin > 0 && EdgeDistance(p, x, y) <= margin)) return true;
        }
        return false;
    }

    private static bool InOpenArea(Row b, double x, double y, double margin)
    {
        if (b.Get("openAreas") is not List<object?> areas) return false;
        foreach (var a in areas.Cast<Row>())
        {
            var q = (double[])a["bounds"]!;
            var p = (double[][])a["pts"]!;
            if (x < q[0] || x > q[2] || y < q[1] || y > q[3] || !Geo2.InRing(x, y, p)) continue;
            if (margin > 0 && EdgeDistance(p, x, y) < margin) continue;
            return true;
        }
        return false;
    }

    private static double EdgeDistance(double[][] p, double x, double y)
    {
        var best = double.PositiveInfinity;
        for (int i = 0, j = p.Length - 1; i < p.Length; j = i++)
            best = Math.Min(best, Math.Sqrt(Geo2.Closest(x, y, p[j][0], p[j][1], p[i][0], p[i][1]).Dist2));
        return best;
    }

    // onCarriageway of mapdata.js: a mapped tree on the road itself, or on the verge of a raised or sunken one
    private static bool OnCarriageway(SpatialGrid<Row> roads, double x, double y)
    {
        foreach (var r in roads.Query(x - 14, y - 14, x + 14, y + 14))
        {
            if (!Dry(r)) continue;
            var hw = r.Has("z") ? CityElevation.SurfaceHalfWidth(r) + 1 : CityElevation.Width(r) / 2 - 0.3;
            if (hw <= 0) continue;
            var p = r.Pts();
            for (var i = 0; i < p.Length - 1; i++)
                if (Geo2.Closest(x, y, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]).Dist2 < hw * hw) return true;
        }
        return false;
    }

    private static bool OnBridge(SpatialGrid<Row> roads, double x, double y)
    {
        foreach (var road in roads.Query(x - 8, y - 8, x + 8, y + 8))
        {
            if (!road.Has("bridge") || road.Has("_open")) continue;
            var p = road.Pts();
            var reach = CityElevation.Width(road) / 2 + 1.5;
            for (var i = 0; i < p.Length - 1; i++)
                if (Geo2.Closest(x, y, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]).Dist2 <= reach * reach) return true;
        }
        return false;
    }
}
