namespace Gde.WorldBuilder.Nets;

/// <summary>The network and global layer parts against reference/nets.mjs, line by line, without tolerance.</summary>
internal static class VerifyNets
{
    public static int Run(string reference, IReadOnlyList<string> directories)
    {
        var lines = File.ReadAllLines(reference);
        var roads = new List<Row>();
        var far = new FarProps();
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
        foreach (var line in lines)
        {
            var tab = line.IndexOf('\t');
            var (kind, data) = (line[..tab], line[(tab + 1)..]);
            switch (kind)
            {
                case "road": roads.Add((Row)Json.Parse(data)!); break;
                case "pack":
                    var file = Path.Combine(directories[data[0] - '0'], data[2..]);
                    far.Collect(((List<object?>)Json.ReadGzip(file)["elements"]!).Cast<Row>());
                    break;
                case "far": Same("far props", far.Finish(), data); break;
                case "edge": Same($"edge {edge}", (edges ??= NavRows.Edges(roads)).ElementAtOrDefault(edge++), data); break;
                case "chain": Same($"chain {chain}", (chains ??= NavRows.GlobalChains(roads)).ElementAtOrDefault(chain++), data); break;
                case "counts":
                    Same("counts", new Row { ["edges"] = (double)(edges ??= NavRows.Edges(roads)).Count, ["chains"] = (double)(chains ??= NavRows.GlobalChains(roads)).Count }, data);
                    break;
            }
        }
        Console.WriteLine($"nets: {roads.Count} roads, {checkedRows} rows compared, {bad} differ");
        return bad == 0 ? 0 : 1;
    }
}
