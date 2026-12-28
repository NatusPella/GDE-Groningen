namespace Gde.WorldBuilder.Profile;

/// <summary>Every step of package P7 against reference/profile.mjs, on the same rows.</summary>
internal static class VerifyProfile
{
    // the value model the builder has in memory: number lists and points as arrays
    private static object? Typed(object? v)
    {
        switch (v)
        {
            case Row row:
                foreach (var key in row.Keys.ToList()) row[key] = Typed(row[key]);
                return row;
            case List<object?> list:
                var items = list.Select(Typed).ToList();
                if (items.Count > 0 && items.All(x => x is double)) return items.Select(x => (double)x!).ToArray();
                if (items.Count > 0 && items.All(x => x is double[])) return items.Cast<double[]>().ToArray();
                return items;
            default: return v;
        }
    }

    private static List<Row> Rows(object? v) => (v as List<object?> ?? []).Cast<Row>().ToList();
    private static object?[] Geometry(IEnumerable<Row> rows) => rows.Select(r => (object?)new[] { r["pts"], r.Get("z") }).ToArray();
    private static List<Row> Clone(IEnumerable<Row> rows) => rows.Select(r => (Row)Copy(r)!).ToList();

    private static object? Copy(object? v) => v switch
    {
        Row row => CopyRow(row),
        double[] a => a.ToArray(),
        double[][] p => p.Select(q => q.ToArray()).ToArray(),
        List<object?> l => l.Select(Copy).ToList(),
        _ => v,
    };

    private static Row CopyRow(Row row)
    {
        var copy = new Row();
        foreach (var (key, value) in row) copy[key] = Copy(value);
        return copy;
    }

    private static double Terrain(double x, double y) => ((Math.Floor(x / 60) + Math.Floor(y / 60)) % 3 + 3) % 3 * 0.4;

    public static int Run(string reference)
    {
        var seen = new Dictionary<object, List<(double[][] Pts, double[] Z)>>();
        var want = File.ReadLines(reference).GetEnumerator();
        int steps = 0, bad = 0, packs = 0;
        var totals = new OrderedDictionary<string, long>();
        while (want.MoveNext())
        {
            var line = want.Current;
            if (!line.StartsWith("input ", StringComparison.Ordinal)) throw new InvalidDataException("expected an input line: " + line[..Math.Min(60, line.Length)]);
            var input = (Row)Typed(Json.Parse(line[6..]))!;
            var name = (string)input["name"]!;
            packs++;
            void Check(string tag, object? got)
            {
                if (!want.MoveNext()) throw new InvalidDataException("the reference ends early at " + tag);
                var a = tag + " " + Js.Stringify(got);
                var b = want.Current;
                steps++;
                totals[tag] = totals.GetValueOrDefault(tag) + b.Length;
                if (a == b) return;
                if (bad++ >= 6) return;
                var at = 0;
                while (at < Math.Min(a.Length, b.Length) && a[at] == b[at]) at++;
                string Cut(string s) => s.Substring(Math.Max(0, at - 100), Math.Min(220, s.Length - Math.Max(0, at - 100)));
                Console.WriteLine($"  {name} {tag}\n    c#: {Cut(a)}\n    js: {Cut(b)}");
            }
            Pack(input, seen, Check);
        }
        Console.WriteLine($"profile: {packs} packs, {steps} steps, {bad} differ ({totals.Values.Sum() / 1e6:F1} MB compared)");
        return bad == 0 && packs > 0 ? 0 : 1;
    }

    private static void Pack(Row input, Dictionary<object, List<(double[][] Pts, double[] Z)>> seen, Action<string, object?> check)
    {
        List<Row> roads0 = Rows(input["roads"]), rails0 = Rows(input["rails"]), water = Rows(input["water"]), railEls = Rows(input["railEls"]);
        var levelCrossings = Rows(input["levelCrossings"]).Select(c => ((double)c["x"]!, (double)c["y"]!)).ToList();
        var lifts = Rows(input["railLifts"]).Select(c => ((double)c["x"]!, (double)c["y"]!, (double)c["h"]!, (double)c["plateau"]!, (double)c["ramp"]!)).ToList();
        List<(double, double, double, double, string)> Spots(object? v) => (v as List<object?> ?? []).Cast<List<object?>>()
            .Select(q => ((double)q[0]!, (double)q[1]!, (double)q[2]!, (double)q[3]!, (string)q[4]!)).ToList();
        var water0 = water.Select(w => (double[][])w["pts"]!).ToList();

        // ---- the province
        var feats = roads0.Select(r => (Kind: "roads", Row: CopyRow(r))).ToList();
        var kept = BridgeDedupe.Drop(feats, f => f.Kind, f => f.Row).Select(f => f.Row).ToList();
        check("dedupe", kept.Select(r => new[] { ((double[][])r["pts"]!)[0], r.Get("movable") }).ToArray());
        check("profile", ProvinceProfile.ProfileFeats(kept, Clone(rails0), water));
        check("profiled", Geometry(kept));
        check("shared", (double)ProvinceProfile.SameProfileAcrossPacks(kept, seen));
        check("sharedz", Geometry(kept));
        check("cut", kept.Where(r => r.Get("z") is double[]).Select(r =>
        {
            var pts = (double[][])r["pts"]!;
            var piece = pts.Take(Math.Max(2, pts.Length >> 1)).Select(p => new[] { p[0] + 0.3, p[1] - 0.2 }).ToArray();
            var z = ProvinceProfile.CutZ(r, piece)!;
            var w = new Way(r);
            // (segmentStructures walks the road's own points; beyond the piece the profile is undefined and reads as ground)
            var padded = new double[pts.Length];
            Array.Fill(padded, double.NaN);
            z.CopyTo(padded, 0);
            return (object?)new object?[] { z, ProvinceProfile.IsFlat(z), RoadNet.SegmentStructures(w.Tunnel, w.Bridge, padded, pts.Length), (double)RoadNet.GradeOrder(w) };
        }).ToArray());
        check("heights", RoadNet.HeightRows(Way.All(kept)).Values.ToArray());
        var cut = kept.Select((r, n) => { var c = new Row(); foreach (var (k, v) in r) c[k] = v; c["sp"] = n % 7 == 0 ? 1.0 : 0.0; return c; }).ToList();
        var way = Seams.WholeWay(cut);
        check("ways", kept.Select(r => (double)way(r).Count).ToArray());

        // ---- the city's solver
        var busLanes = Rows(input["busLanes"]);
        var busRoads = Rows(input["busRoads"]);
        var roads = Way.All(Clone(roads0));
        var bus = RoadSolver.BusRoadsOf(roads, Clone(busRoads));
        roads.AddRange(bus.Select(b => b.Road));
        var data = new RoadData { Roads = roads, Rails = Way.All(Clone(rails0), rail: true), Water = water0, LevelCrossings = levelCrossings, RailLifts = lifts };
        var protect = RoadSolver.ProtectedRoads(roads, busLanes.Concat(busRoads).Select(b => (double[][])b["pts"]!));
        check("bus", new object?[] { (double)bus.Count, roads.Select((r, i) => protect.Contains(r) ? (double)i : -1).Where(i => i >= 0).ToArray() });
        check("audit0", RoadSolver.Audit(data));
        for (var pass = 0; pass < 3; pass++)
        {
            var opts = pass == 0 ? new SolveOptions { Terrain = Terrain, Protect = protect, Pins = RoadSolver.DeckPins(data.Roads, Spots(input["pins"])) }
                : pass == 1 ? new SolveOptions { Paths = true, CoupleAll = true }
                : new SolveOptions { Couple = false, Clear = false, Iters = 100 };
            var sol = RoadSolver.Solve(data, opts);
            var (changed, cleared) = RoadSolver.Apply(sol);
            var stats = new Row { ["nodes"] = (double)sol.Nodes, ["free"] = (double)sol.Free, ["movers"] = (double)sol.Movers, ["couples"] = (double)sol.Couples, ["active"] = (double)sol.Active };
            check("solve" + pass, new object?[] { stats, new Row { ["changed"] = (double)changed, ["cleared"] = (double)cleared }, (double)sol.Pts.Count });
            check("solved" + pass, Geometry(data.Roads.Select(r => r.Row!)));
        }
        check("floors", (double)RoadSolver.ApplyDeckFloors(data.Roads, Spots(input["floors"])));
        check("flat", (double)RoadSolver.FlattenBusLaneCrossings(data.Roads, maxRise: 3));
        check("flatz", Geometry(data.Roads.Select(r => r.Row!)));
        check("restore", new object?[] { (double)RoadSolver.RestoreBusRoads(bus), bus.Select(b => new[] { b.Entry["pts"], b.Entry.Get("z") }).ToArray() });
        check("audit1", RoadSolver.Audit(data));

        // ---- the city's track
        var railRows = Clone(rails0);
        var track = new RailData
        {
            Roads = data.Roads, RailLifts = lifts, LevelCrossings = levelCrossings,
            RailPlatforms = Rows(input["railPlatforms"]).Select(p => new Platform((double[][])p["pts"]!, (int)(double)p["layer"]!)).ToList(),
            RailRoutes = Rows(input["railRoutes"]).Select(r => new RailRoute((double[][])r["pts"]!,
                Rows(r["stops"]).Select(s => new RailStop((double)s["s"]!, (bool)s["offmap"]!)).ToList())).ToList(),
        };
        var geom = railEls.Select(e =>
        {
            var c = CopyRow(e);
            c["geometry"] = (e["g"] is double[][] g ? g : []).Select(q => (object?)new Row { ["lat"] = q[0], ["lon"] = q[1] }).ToList();
            return c;
        }).ToList();
        check("platforms", RailProfile.PlatformsFrom(geom).Select(p =>
        {
            var row = new Row { ["pts"] = p.Pts, ["layer"] = (double)p.Layer };
            if (p.Ref is not null) row["ref"] = p.Ref;
            return row;
        }).ToArray());
        check("tags", new object?[] { (double)RailProfile.MatchRailTags(railRows, geom), railRows });
        track.Rails = Way.All(railRows, rail: true);
        var rs = RailProfile.Solve(track, Terrain);
        check("rail", new object?[]
        {
            (double)rs.Nodes, (double)rs.Networks, (double)rs.ExceptionalEdges, (double)rs.Lc, (double)rs.Platform, (double)rs.Under, (double)rs.Over,
            rs.Shortfall.Select(q => new Row { ["x"] = q.X, ["y"] = q.Y, ["z"] = q.Z, ["need"] = q.Need }).ToArray(),
        });
        check("railed", new object?[] { (double)RailProfile.Apply(track, rs), railRows });
        data.Rails = Way.All(railRows, rail: true);
        RoadSolver.Apply(RoadSolver.Solve(data, new SolveOptions()));
        check("resolved", Geometry(data.Roads.Select(r => r.Row!)));
        check("audit2", RoadSolver.Audit(data));

        // ---- the ring
        var ring = Way.All(Clone(roads0));
        var items = RingElevation.RailItemsFrom(railEls, (la, lo) => { var (x, y) = RdNew.WgsToWorld(la, lo); return [x, y]; });
        var rep = RingElevation.RingHeights(ring, water0, items);
        check("ring", new[] { (double)rep.Roads, rep.Crossings, rep.Fallbacks, rep.LowClearance, rep.Filled });
        check("ringz", Geometry(ring.Select(r => r.Row!)));

        // ---- valleys, piers and the deck terrain
        var v = Clone(rails0);
        for (var n = 0; n < v.Count; n++)
        {
            var k = n;
            v[n]["z"] = ((double[][])v[n]["pts"]!).Select((_, i) => (k + i) % 11 < 7 ? 3 + i * 7 % 5 / 10.0 : 0.5).ToArray();
        }
        var fill = RailValley.Fill(v,
            (x, y) => ((Math.Floor(x / 40) * 7 + Math.Floor(y / 40)) % 23 + 23) % 23 == 0 ? "weg" : null,
            levelCrossings.Select(c => (c.Item1, c.Item2, 30.0)).ToList());
        check("valleys", new object?[]
        {
            (double)fill.Chains, fill.Filled.Select(q => new[] { q.X, q.Y, q.ToX, q.ToY, q.Length }).ToArray(),
            fill.Blocked.Select(q => new object?[] { q.X, q.Y, q.Reason }).ToArray(), fill.DeckBefore, fill.DeckAfter,
        });
        check("valleyz", v.Select(r => r["z"]).ToArray());
        check("piers", v.Select(r => RailValley.PierSpots((double[][])r["pts"]!, i => i % 5 == 2, i => i % 13 == 7).Select(i => (double)i).ToArray()).ToArray());
        check("deck", roads0.Where(r => Js.Truthy(r.Get("bridge")) && !Js.Truthy(r.Get("tunnel"))).Select(r =>
        {
            var pts = (double[][])r["pts"]!;
            var m = pts[pts.Length / 2];
            double x = m[0] + 3, y = m[1] - 2;
            static double H(double a, double b) => Terrain(a, b) * 3;
            var profile = DeckTerrain.Of(pts, H);
            return (object?)new object?[]
            {
                DeckTerrain.DeckTerrainAt(pts, profile, x, y, H(x, y)), DeckTerrain.RoadTerrainAt(pts, pts.Select(p => H(p[0], p[1])).ToArray(), x, y),
                DeckTerrain.DeckRefs(pts, H), DeckTerrain.ArcPosition(pts, profile.Cum, x, y),
            };
        }).ToArray());
    }
}
