namespace Gde.WorldBuilder.Derive;

/// <summary>`verify-derive`: the derivation per pack against reference/derive.mjs, row for row.</summary>
internal static class VerifyDerive
{
    private static double[][] Points(object? v) => ((List<object?>)v!).Select(p => ((List<object?>)p!).Select(n => (double)n!).ToArray()).ToArray();

    private static PackFeature Parse(string text)
    {
        var a = (List<object?>)Json.Parse(System.Text.Encoding.UTF8.GetBytes(text))!;
        var kind = (string)a[0]!;
        if (kind == "trees")
        {
            var t = (List<object?>)a[1]!;
            return new PackFeature(kind, new Row { ["x"] = t[0], ["y"] = t[1] });
        }
        var row = (Row)a[1]!;
        if (row.Get("pts") is List<object?> p) row["pts"] = Points(p);
        var line = a.Count > 2 ? (Row)a[2]! : null;
        if (line is not null) line["pts"] = Points(line["pts"]);
        return new PackFeature(kind, row, line);
    }

    private static string Text(PackFeature f) => Js.Stringify(f.Line is not null ? [f.Kind, f.Row, f.Line]
        : f.Kind == "trees" ? [f.Kind, new[] { f.Row["x"], f.Row["y"] }] : new object?[] { f.Kind, f.Row });

    private static IEnumerable<string> Lines(string file)
    {
        using var reader = new StreamReader(new System.IO.Compression.GZipStream(File.OpenRead(file), System.IO.Compression.CompressionMode.Decompress));
        while (reader.ReadLine() is { } line) yield return line;
    }

    private static List<PackFeature> Read(string file) => Lines(file).Where(l => l.Length > 0).Select(Parse).ToList();

    public static int Run(string dir)
    {
        var packs = Directory.GetFiles(dir, "*.in.jsonl.gz").Select(f => Path.GetFileName(f)[..^".in.jsonl.gz".Length])
            .OrderBy(k => { var p = k.Split('_'); return int.Parse(p[0]) * 1000 + int.Parse(p[1]); }).ToList();
        var collect = new OrderedDictionary<string, List<Span>>(StringComparer.Ordinal);
        foreach (var pk in packs) Derivation.Run(Read(Path.Combine(dir, pk + ".in.jsonl.gz")), new Share(Collect: collect));
        var shared = new OrderedDictionary<string, List<Span>>(StringComparer.Ordinal);
        foreach (var (k, spans) in collect) shared[k] = spans.Distinct().ToList();
        var sharedText = Js.Stringify(shared.Select(p => new object?[] { p.Key, p.Value.Select(q => new Row { ["s0"] = q.S0, ["s1"] = q.S1, ["w"] = q.W }).ToList() }));
        var bad = 0;
        if (sharedText != File.ReadAllText(Path.Combine(dir, "shared.json"))) { bad++; Console.WriteLine("  shared.json differs"); }
        var rows = 0;
        var total = new OrderedDictionary<string, double>();
        foreach (var pk in packs)
        {
            var file = Path.Combine(dir, pk + ".in.jsonl.gz");
            var (feats, stats) = Derivation.Run(Read(file), new Share(Shared: shared));
            var trees = feats.Where(f => f.Kind == "trees").ToList();
            var points = trees.Select(f => new[] { (double)f.Row["x"]!, (double)f.Row["y"]! }).ToList();
            List<Row> Of(string kind) => feats.Where(f => f.Kind == kind).Select(f => f.Row).ToList();
            var (kept, moved, removed) = TreeClear.Run(Of("roads"), Of("buildings"), Of("water"), points);
            var gone = new HashSet<PackFeature>(ReferenceEqualityComparer.Instance);
            for (var i = 0; i < trees.Count; i++)
            {
                trees[i].Row["x"] = points[i][0];
                trees[i].Row["y"] = points[i][1];
                if (!kept[i]) gone.Add(trees[i]);
            }
            feats.RemoveAll(gone.Contains);
            var stale = WaterDerive.DropStaleBoxes(Read(file));
            var lines = new List<string> { Js.Stringify(new object?[] { "stats", stats, new Row { ["moved"] = (double)moved, ["removed"] = (double)removed }, (double)stale }) };
            lines.AddRange(feats.Select(Text));
            var want = Lines(Path.Combine(dir, pk + ".out.jsonl.gz")).ToArray();
            rows += want.Length - 1;
            foreach (var (k, v) in stats) total[k] = total.GetValueOrDefault(k) + (double)v!;
            total["treesMoved"] = total.GetValueOrDefault("treesMoved") + moved;
            total["treesRemoved"] = total.GetValueOrDefault("treesRemoved") + removed;
            total["staleBoxes"] = total.GetValueOrDefault("staleBoxes") + stale;
            var differ = 0;
            for (var i = 0; i < Math.Max(lines.Count, want.Length); i++)
            {
                var a = i < lines.Count ? lines[i] : "<missing>";
                var b = i < want.Length ? want[i] : "<missing>";
                if (a == b) continue;
                if (differ++ >= 3) continue;
                var at = 0;
                while (at < Math.Min(a.Length, b.Length) && a[at] == b[at]) at++;
                string Cut(string s) => s.Substring(Math.Max(0, at - 100), Math.Min(220, s.Length - Math.Max(0, at - 100)));
                Console.WriteLine($"  {pk} line {i + 1} ({lines.Count} c#, {want.Length} js)\n    c#: {Cut(a)}\n    js: {Cut(b)}");
            }
            if (differ > 0) Console.WriteLine($"  {pk}: {differ} lines differ");
            bad += differ;
        }
        Console.WriteLine($"derive: {packs.Count} packs, {rows} rows, {shared.Count} ways over a pack edge, {bad} differ");
        Console.WriteLine("  " + string.Join(", ", total.Select(p => $"{p.Key} {p.Value}")));
        return bad == 0 && packs.Count > 0 ? 0 : 1;
    }
}
