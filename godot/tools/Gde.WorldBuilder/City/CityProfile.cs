using Gde.WorldBuilder.Derive;
using Gde.WorldBuilder.Profile;

namespace Gde.WorldBuilder.City;

/// <summary>
/// The roads and track of the city (stad_wegen.mjs profileCity): whole ways of the tile build cut to the cover,
/// widened and joined, then ring, road solver, rail profile, platforms and dry crossings.
/// </summary>
internal static class CityProfile
{
    private static List<Row> Rows(object? v) => v switch
    {
        List<Row> rows => rows,
        List<object?> list => list.Cast<Row>().ToList(),
        _ => [],
    };

    /// <param name="d">The city data (stad.json and the OSM layers); gets roads, rails, stations, perrons, meta.trafficLights.</param>
    /// <param name="ways">What collector() of stad_wegen.mjs gathered: roads, lights, elements.</param>
    /// <param name="extras">mapextras.json; its bus lanes and roadZ points move onto the OSM vertices.</param>
    public static Row Run(Row d, Row ways, Row extras, Func<double, double, bool> inside, bool ring = true,
        Func<double, double, double>? terrain = null)
    {
        terrain ??= static (_, _) => 0;
        var report = new Row { ["roads"] = 0.0, ["passes"] = 0.0 };
        var meta = (Row)d["meta"]!;
        var bounds = meta["bounds"] as double[] ?? ((List<object?>)meta["bounds"]!).Select(q => (double)q!).ToArray();
        bool InRect(double x, double y, double m = 0) => x >= bounds[0] - m && x <= bounds[2] + m && y >= bounds[1] - m && y <= bounds[3] + m;

        var cut = CityRoads.CutToCover(Rows(ways["roads"]).Select(CityRoads.CityRoadRow).ToList(), inside);
        report["chainDuals"] = (double)CityRoads.ChainDuals(cut);
        var gaps = CityRoads.CloseGaps(cut);
        // (narrower ribbons leave more way ends just beside another road: once more)
        var r = CityRoads.SeparateRibbons(cut);
        report["ribbons"] = new Row { ["pairs"] = (double)r.Pairs, ["narrowed"] = (double)r.Narrowed, ["left"] = (double)r.Left, ["smoothed"] = (double)r.Smoothed };
        report["gaps"] = (double)(gaps + CityRoads.CloseGaps(cut));
        var roads = BridgeDedupe.Drop(cut, _ => "roads", row => row);
        d["roads"] = roads;
        // the ring roads never open for boats
        var fixedBridges = 0;
        foreach (var road in roads)
            if (road.Has("movable") && road.Str("type") is "motorway" or "motorway_link" or "trunk" or "trunk_link" or "primary" or "primary_link")
            {
                road.Remove("movable");
                fixedBridges++;
            }
        if (fixedBridges > 0) report["ringBridgesFixed"] = (double)fixedBridges;
        var lights = Rows(ways["lights"]).Where(l => InRect((double)l["x"]!, (double)l["y"]!)).Select(l => new Row(l, StringComparer.Ordinal)).ToList();
        meta["trafficLights"] = lights;
        report["roads"] = (double)roads.Count;

        var elements = Rows(ways["elements"]);
        var geomElements = elements.Where(e => e.Str("type") == "way").Select(e =>
        {
            var copy = new Row(e, StringComparer.Ordinal);
            copy["geometry"] = (e.Get("g") is double[][] g ? g : []).Select(q => (object?)new Row { ["lat"] = q[0], ["lon"] = q[1] }).ToList();
            return copy;
        }).ToList();
        var railsRaw = RingElevation.RailItemsFrom(elements.Where(e => e.Str("type") == "way"), (la, lo) => { var (x, y) = RdNew.WgsToWorld(la, lo); return [x, y]; });
        // the bus lanes and protected roads of the handwork go along (profile.mjs main)
        var (moved, total) = CityRoads.SnapExtras(extras, roads);
        report["snapped"] = new Row { ["moved"] = (double)moved, ["total"] = (double)total };

        // one Way per row for as long as the run lasts: protect and pins name them
        var wayOf = new Dictionary<Row, Way>(ReferenceEqualityComparer.Instance);
        Way Of(Row row)
        {
            if (!wayOf.TryGetValue(row, out var w)) wayOf[row] = w = new Way(row);
            return w;
        }
        List<Way> Current() => roads.Select(Of).ToList();
        var busRoads = Rows(extras.Get("busRoads"));
        var bus = RoadSolver.BusRoadsOf(Current(), busRoads);
        var protect = RoadSolver.ProtectedRoads(Current(), Rows(extras.Get("busLanes")).Concat(busRoads).Select(b => (double[][])b["pts"]!));
        // the solver lifts a deck whose edge hangs over a path at its landing (#510)
        var pins = RoadSolver.DeckPins(Current());

        List<double[][]> Water() => Rows(d.Get("water")).Where(w => w.Get("pts") is double[][]).Select(w => (double[][])w["pts"]!).ToList();
        List<(double, double)> Crossings() => Rows(d.Get("levelCrossings")).Select(c => ((double)c["x"]!, (double)c["y"]!)).ToList();
        List<(double, double, double, double, double)> Lifts() => Rows(d.Get("railLifts"))
            .Select(c => ((double)c["x"]!, (double)c["y"]!, (double)c["h"]!, (double)c["plateau"]!, (double)c["ramp"]!)).ToList();
        var passes = 0;
        void SolveAll()
        {
            var all = Current();
            all.AddRange(bus.Select(b => b.Road));
            var data = new RoadData { Roads = all, Rails = Way.All(Rows(d.Get("rails")), rail: true), Water = Water(), LevelCrossings = Crossings(), RailLifts = Lifts() };
            for (var pass = 0; pass < 3; pass++)
            {
                var solution = RoadSolver.Solve(data, new SolveOptions { Terrain = terrain, Protect = protect, Pins = pins });
                var (changed, cleared) = RoadSolver.Apply(solution);
                passes++;
                if (changed == 0 && cleared == 0 && solution.Pts.Count == 0) break;
            }
        }

        if (ring)
        {
            var all = Current();
            var rep = RingElevation.RingHeights(all, Water(), railsRaw);
            report["ring"] = new Row { ["roads"] = (double)rep.Roads, ["crossings"] = (double)rep.Crossings, ["fallbacks"] = (double)rep.Fallbacks, ["lowClearance"] = (double)rep.LowClearance, ["filled"] = (double)rep.Filled };
        }
        // (the order of build_map.py: the first round without track)
        foreach (var key in new[] { "rails", "levelCrossings", "railLifts", "railPlatforms" }) d[key] = new List<Row>();
        SolveAll();

        var rail = CityRail.Build(elements, roads, bounds);
        report["stationsAnchored"] = (double)CityRoads.AnchorStations(rail.Stations, Rows(meta.Get("landmarks")));
        d["rails"] = rail.Rails;
        d["stations"] = rail.Stations;
        d["levelCrossings"] = rail.LevelCrossings;
        d["railRoutes"] = rail.RailRoutes;
        d["railLifts"] = rail.RailLifts;
        report["rails"] = new Row
        {
            ["rails"] = (double)rail.Rails.Count, ["stations"] = (double)rail.Stations.Count, ["levelCrossings"] = (double)rail.LevelCrossings.Count,
            ["routes"] = (double)rail.RailRoutes.Count, ["lifts"] = (double)rail.RailLifts.Count, ["cut"] = (double)rail.Cut,
        };
        report["railTags"] = (double)RailProfile.MatchRailTags(rail.Rails, geomElements);
        var platforms = RailProfile.PlatformsFrom(geomElements).Where(p =>
        {
            var q = p.Pts[p.Pts.Length / 2];
            return InRect(q[0], q[1], 150);
        }).ToList();
        var platformRows = platforms.Select(p =>
        {
            var row = new Row { ["pts"] = p.Pts, ["layer"] = (double)p.Layer };
            if (p.Ref is not null) row["ref"] = p.Ref;
            return row;
        }).ToList();
        d["railPlatforms"] = platformRows;

        void SolveRails()
        {
            var tracks = Way.All(rail.Rails, rail: true);
            var data = new RailData
            {
                Rails = tracks, Roads = Current(), RailLifts = Lifts(), LevelCrossings = Crossings(), RailPlatforms = platforms,
                RailRoutes = rail.RailRoutes.Select(route => new RailRoute((double[][])route["pts"]!,
                    Rows(route["stops"]).Select(s => new RailStop((double)s["s"]!, s.Has("offmap"))).ToList())).ToList(),
            };
            RailProfile.Apply(data, RailProfile.Solve(data, terrain));
        }
        SolveRails();
        SolveAll();
        SolveRails();
        // the platforms and their stairs (#436): at the solved track height, with roads and buildings as obstacles
        var perrons = Perrons.Derive(platformRows, rail.Rails, roads, Rows(d.Get("buildings")), Rows(d.Get("water")), rail.Stations);
        d["perrons"] = perrons.Rows;
        report["perrons"] = (double)perrons.Rows.Count;
        report["passes"] = (double)passes;
        if (bus.Count > 0) RoadSolver.RestoreBusRoads(bus);
        report["dry"] = (double)CityRoads.MarkDryRoads(roads, Rows(d.Get("water")));
        // a deck over a lane that runs under its edge keeps the audit's height (#501)
        report["deckFloors"] = (double)RoadSolver.ApplyDeckFloors(Current());
        return report;
    }
}
