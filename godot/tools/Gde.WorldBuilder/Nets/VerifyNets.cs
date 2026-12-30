namespace Gde.WorldBuilder.Nets;

/// <summary>The network and global layer parts against reference/nets.mjs, line by line, without tolerance.</summary>
internal static class VerifyNets
{
    public static int Run(string reference, IReadOnlyList<string> directories)
    {
        var lines = File.ReadAllLines(reference);
        var roads = new List<Row>();
        var far = new FarProps();
        var rails = new List<Row>();
        var coastWays = new OrderedDictionary<double, Row>();
        List<Row>? coast = null, borders = null;
        List<List<object?>>? tracks = null;
        int shore = 0, border = 0, track = 0;
        List<Row> Coast() => coast ??= Outlines.Coast(coastWays.Values);
        List<List<object?>> Tracks() => tracks ??= Outlines.RailLines(rails, (x, y) => JsMath.Hypot(x, y) < 2500,
            [.. rails.Where((_, i) => i % 7 == 0).Select(r => ((List<object?>)r["pts"]!).Cast<List<object?>>().Select(p => ((double)p[0]!, (double)p[1]!)).ToList())]);
        var bad = 0;
        var checkedRows = 0;
        void Same(string what, object? mine, string theirs)
        {
            checkedRows++;
            var text = Js.Stringify(mine);
            if (text == theirs || bad++ >= 3) return;
            var at = 0;
            while (at < Math.Min(text.Length, theirs.Length) && text[at] == theirs[at]) at++;
            string Cut(string s) => s.Substring(Math.Max(0, at - 60), Math.Min(160, s.Length - Math.Max(0, at - 60)));
            Console.WriteLine($"  {what}\n    c#: {Cut(text)}\n    js: {Cut(theirs)}");
        }
        List<Row>? edges = null, chains = null;
        int edge = 0, chain = 0;
        List<Row> lights = [], autos = [], nodes = [];
        int light = 0, auto = 0, node = 0, junctionNodes = 0;
        var gates = new List<LevelCrossings.Gate>();
        List<Row>? crossings = null;
        var crossing = 0;
        List<List<object?>>? net = null;
        var netted = 0;
        foreach (var line in lines)
        {
            var tab = line.IndexOf('\t');
            var (kind, data) = (line[..tab], line[(tab + 1)..]);
            switch (kind)
            {
                case "road": roads.Add((Row)Json.Parse(data)!); break;
                case "pack":
                    var file = Path.Combine(directories[data[0] - '0'], data[2..]);
                    var elements = ((List<object?>)Json.ReadGzip(file)["elements"]!).Cast<Row>().ToList();
                    far.Collect(elements);
                    foreach (var el in elements)
                        if ((el.Get("tags") as Row).Str("natural") == "coastline" && el.Get("g") is not null)
                            coastWays.TryAdd((double)el["id"]!, el);
                    break;
                case "far": Same("far props", far.Finish(), data); break;
                case "edge": Same($"edge {edge}", (edges ??= NavRows.Edges(roads)).ElementAtOrDefault(edge++), data); break;
                case "chain": Same($"chain {chain}", (chains ??= NavRows.GlobalChains(roads)).ElementAtOrDefault(chain++), data); break;
                case "counts":
                    Same("counts", new Row { ["edges"] = (double)(edges ??= NavRows.Edges(roads)).Count, ["chains"] = (double)(chains ??= NavRows.GlobalChains(roads)).Count }, data);
                    break;
                case "jfeats":
                    var feats = ((List<object?>)Json.Parse(data)!).Cast<List<object?>>().Select(f => new Feature((string)f[0]!, (Row)f[1]!)).ToList();
                    var (snapped, kept) = Junctions.SnapSignals(feats);
                    var (model, added, lanes) = Junctions.Of(snapped, kept);
                    var gid = lanes.Select((r, i) => (r, i)).ToDictionary(e => (object)e.r, e => (double)e.i, ReferenceEqualityComparer.Instance);
                    lights = kept;
                    autos = [.. added.Select(f => f.Row!)];
                    nodes = [.. model.Select(n => new Row
                    {
                        ["k"] = n.Key, ["x"] = n.X, ["y"] = n.Y, ["c"] = n.Control,
                        ["a"] = n.Arms.Select(a => (object?)new List<object?> { gid[a.Road], (double)a.Index, (double)a.Direction, a.Ux, a.Uy, (double)a.Rank, a.Enter ? 1.0 : 0.0, a.Rule, a.Stop }).ToList(),
                    })];
                    light = auto = node = 0;
                    break;
                case "light": Same($"light {light}", lights.ElementAtOrDefault(light++), data); break;
                case "auto": Same($"auto {auto}", autos.ElementAtOrDefault(auto++), data); break;
                case "node": Same($"node {node}", nodes.ElementAtOrDefault(node++), data); break;
                case "jdone":
                    junctionNodes += nodes.Count;
                    Same("junction counts", new Row { ["nodes"] = (double)nodes.Count, ["auto"] = (double)autos.Count, ["lights"] = (double)lights.Count }, data);
                    break;
                case "gate":
                    var g = (Row)Json.Parse(data)!;
                    gates.Add(LevelCrossings.Gate.Of((double)g["x"]!, (double)g["y"]!, (Row)g["tags"]!));
                    break;
                case "crossing":
                    crossings ??= LevelCrossings.Build(gates, rails, roads);
                    Same($"crossing {crossing}", crossings.ElementAtOrDefault(crossing++), data);
                    break;
                case "net": Same($"net {netted}", (net ??= NavRows.RoadNet(roads)).ElementAtOrDefault(netted++), data); break;
                case "rail": rails.Add((Row)Json.Parse(data)!); break;
                case "coast": Same($"coast {shore}", Coast().ElementAtOrDefault(shore++), data); break;
                case "border":
                    borders ??= Outlines.Borders((List<object?>)Json.ReadGzip(Path.Combine(directories[0], "province.json.gz"))["boundary"]!, 2500);
                    Same($"border {border}", borders.ElementAtOrDefault(border++), data);
                    break;
                case "railline": Same($"track {track}", Tracks().ElementAtOrDefault(track++), data); break;
                case "totals":
                    Same("totals", new Row { ["coast"] = (double)Coast().Count, ["rails"] = (double)rails.Count }, data);
                    Same("crossing count", (double)(crossings?.Count ?? 0), crossing.ToString());
                    Same("net count", (double)(net?.Count ?? 0), netted.ToString());
                    Same("track count", (double)Tracks().Count, track.ToString());
                    break;
            }
        }
        Console.WriteLine($"nets: {roads.Count} roads, {junctionNodes} junction nodes, {checkedRows} rows compared, {bad} differ");
        return bad == 0 ? 0 : 1;
    }
}
