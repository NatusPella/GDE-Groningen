namespace Gde.WorldBuilder;

/// <summary>`verify-canopy` and `verify-trees` against reference/trees.mjs.</summary>
internal static class VerifyTrees
{
    public static int Canopy(string chm, string reference)
    {
        var crownsFor = CanopyTrees.Load(chm)!;
        var tiles = (Row)((Row)Json.Parse(File.ReadAllBytes(Path.Combine(chm, "index.json")))!)["tiles"]!;
        var keys = tiles.Keys.Order(StringComparer.Ordinal).ToList();
        var lines = new string[keys.Count];
        var total = 0;
        Parallel.For(0, keys.Count, new ParallelOptions { MaxDegreeOfParallelism = 4 }, n =>
        {
            var parts = keys[n].Split('_');
            var crowns = crownsFor(int.Parse(parts[0]) - TileGrid.RdTileX0, TileGrid.RdTileY0 - int.Parse(parts[1]));
            if (crowns is not null) Interlocked.Add(ref total, crowns.Count);
            var json = crowns is null ? null : Js.Stringify(crowns.Select(c => new Row { ["x"] = c.X, ["y"] = c.Y, ["h"] = c.H, ["r"] = c.R }));
            lines[n] = Js.Stringify(new object?[] { keys[n], crowns is null ? null : (double)crowns.Count, json is null ? null : JsMath.Hash64(System.Text.Encoding.UTF8.GetBytes(json)) });
        });
        var bad = Compare.Lines(lines, File.ReadAllLines(reference));
        Console.WriteLine($"canopy: {keys.Count} tiles, {total} crowns, {bad} differ");
        return bad == 0 && total > 0 ? 0 : 1;
    }

    private static readonly string[] Kinds = ["water", "green", "roads", "rails", "groves", "buildings"];

    public static int Hook(string game, string chm, string pack, string reference)
    {
        var clearings = Clearings.Load(Gde.World.SharedData.File(Path.Combine(game, ".."), "vliegplekken.json"), Gde.World.SharedData.File(Path.Combine(game, ".."), "stad.json"));
        var lines = new List<string> { Js.Stringify(new object?[] { "clearings", clearings.Lines, clearings.Circles }) };
        var ctx = new OsmContext { Signs = true };
        var features = ((List<object?>)Json.ReadGzip(pack)["elements"]!).Cast<Row>().SelectMany(el => OsmAdapter.FromOsm(el, ctx)).ToList();
        var tiles = new OrderedDictionary<string, (GreeneryTile Tile, List<Tree> Trees)>(StringComparer.Ordinal);
        (GreeneryTile Tile, List<Tree> Trees) TileOf(int i, int j)
        {
            var key = TileGrid.Key(i, j);
            if (!tiles.TryGetValue(key, out var t)) tiles[key] = t = (new GreeneryTile { I = i, J = j }, []);
            return t;
        }
        foreach (var f in features)
        {
            double a = double.PositiveInfinity, b = double.PositiveInfinity, c = double.NegativeInfinity, d = double.NegativeInfinity;
            string? middle = null;
            if (f.Tree is { } tree) { a = c = tree.X; b = d = tree.Y; }
            else if (Kinds.Contains(f.Kind))
            {
                var p = (double[][])f.Row!["pts"]!;
                foreach (var q in p)
                {
                    if (q[0] < a) a = q[0];
                    if (q[1] < b) b = q[1];
                    if (q[0] > c) c = q[0];
                    if (q[1] > d) d = q[1];
                }
                if (f.Kind == "buildings")
                {
                    double x = 0, y = 0;
                    var n = p.Length - 1;
                    for (var q = 0; q < n; q++) { x += p[q][0]; y += p[q][1]; }
                    var (mi, mj) = TileGrid.IndexOf(x / n, y / n);
                    middle = TileGrid.Key(mi, mj);
                }
            }
            else continue;
            var (i0, j0) = TileGrid.IndexOf(a, b);
            var (i1, j1) = TileGrid.IndexOf(c, d);
            for (var i = i0; i <= i1; i++)
                for (var j = j0; j <= j1; j++)
                {
                    var (t, trees) = TileOf(i, j);
                    if (f.Tree is { } own) { trees.Add(own); continue; }
                    var list = f.Kind switch
                    {
                        "water" => t.Water,
                        "green" => t.Green,
                        "roads" => t.Roads,
                        "rails" => t.Rails,
                        "groves" => t.Groves,
                        _ => TileGrid.Key(i, j) == middle ? t.Buildings : t.EdgeBuildings,
                    };
                    list.Add(f.Row!);
                }
        }
        var crownsFor = CanopyTrees.Load(chm)!;
        var variants = new (Func<int, int, List<Crown>?>? CrownsFor, bool City)[] { (crownsFor, false), (null, false), (crownsFor, true) };
        static bool CoverAt(double x, double y) => (Math.Floor(x / 90) + Math.Floor(y / 90)) % 6 == 0;
        var count = 0;
        var total = 0;
        foreach (var (key, (t, mapped)) in tiles)
        {
            (t.X0, t.Y0) = TileGrid.Origin(t.I, t.J);
            t.Flags = count % 5 == 4 ? 64 : 0;
            for (var v = 0; v < variants.Length; v++)
            {
                t.Trees = mapped.Select(m => new TreeRow(m.X, m.Y) { RowSeed = m.RowSeed, Tags = m.Tags }).ToList();
                GreeneryHook.Run(t, new GreeneryContext { CrownsFor = variants[v].CrownsFor, City = variants[v].City, CoverAt = CoverAt, Clearings = clearings });
                total += t.Trees.Count;
                lines.Add(Js.Stringify(new object?[] { "tile", key, (double)v, (double)t.Trees.Count }));
                lines.AddRange(t.Trees.Select(q => Js.Stringify(new object?[] { q.X, q.Y, q.Species, q.Height, q.Flags, q.Gid })));
            }
            count++;
        }
        var want = File.ReadAllLines(reference);
        var bad = Compare.Lines(lines, want);
        Console.WriteLine($"trees {Path.GetFileName(pack)}: {tiles.Count} tiles, {total} trees, {want.Length} lines, {bad} differ");
        return bad == 0 && total > 0 ? 0 : 1;
    }
}
