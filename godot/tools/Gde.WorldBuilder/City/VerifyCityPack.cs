namespace Gde.WorldBuilder.City;

/// <summary>The city's tiles against reference/citypack.mjs: every blob byte for byte, the index without the packing.</summary>
internal static class VerifyCityPack
{
    /// <param name="reference">The folder of reference/citypack.mjs.</param>
    public static int Run(string reference, string root, string world)
    {
        var built = CityPack.FromData(Path.Combine(reference, "data.json"), root, world);
        var mine = built.Tiles.ToDictionary(t => t.Key, t => t.Tile.Bytes, StringComparer.Ordinal);
        mine["global"] = built.Global;
        var want = Directory.GetFiles(Path.Combine(reference, "blobs"), "*.gdt").ToDictionary(f => Path.GetFileNameWithoutExtension(f), f => f, StringComparer.Ordinal);
        var bad = 0;
        foreach (var key in mine.Keys.Union(want.Keys).Order(StringComparer.Ordinal))
        {
            var have = mine.GetValueOrDefault(key);
            var theirs = want.TryGetValue(key, out var file) ? File.ReadAllBytes(file) : null;
            if (have is not null && theirs is not null && have.AsSpan().SequenceEqual(theirs)) continue;
            if (bad++ < 6) Console.WriteLine($"  {key}: {(have is null ? "not built" : theirs is null ? "not in the reference" : Difference(Gdt.Decode(have), Gdt.Decode(theirs)))}");
        }

        var work = Path.Combine(reference, "cs-world");
        var index = CityPack.Write(work, built);
        var other = (Row)Json.Parse(File.ReadAllBytes(Path.Combine(reference, "world", "index.json")))!;
        static string Unpacked(Row index)
        {
            var copy = (Row)Json.Parse(Js.Stringify(index))!;
            copy.Remove("packs");
            foreach (Row tile in ((Row)copy["tiles"]!).Values.Cast<Row>().Append((Row)copy["global"]!))
            {
                tile.Remove("off");
                tile.Remove("len");
            }
            return Js.Stringify(copy);
        }
        var same = Unpacked(index) == Unpacked(other);
        if (!same) Console.WriteLine("  index.json differs");
        Directory.Delete(work, true);
        Console.WriteLine($"city-pack: {built.Tiles.Count} tiles and the global blob, {bad} differ, index {(same ? "identical" : "differs")}");
        return bad == 0 && same ? 0 : 1;
    }

    private static string Difference(Blob a, Blob b)
    {
        if (a.Sections.Count != b.Sections.Count)
            return $"sections {string.Join(",", a.Sections.Select(s => s.Type))} against {string.Join(",", b.Sections.Select(s => s.Type))}";
        for (var n = 0; n < a.Sections.Count; n++)
        {
            Section x = a.Sections[n], y = b.Sections[n];
            if (x.Rows is not null && y.Rows is not null)
            {
                if (x.Rows.Count != y.Rows.Count) return $"section {x.Type}: {x.Rows.Count} rows against {y.Rows.Count}";
                for (var r = 0; r < x.Rows.Count; r++)
                    if (Cut(Js.Stringify(x.Rows[r]), Js.Stringify(y.Rows[r])) is { } d) return $"section {x.Type} row {r}: {d}";
            }
            else if (x.HasJson && Cut(Js.Stringify(x.Json), Js.Stringify(y.Json)) is { } d) return $"section {x.Type}: {d}";
            else if (x.Raster is not null && !x.Raster.Data.AsSpan().SequenceEqual(y.Raster!.Data)) return "raster";
        }
        return "bytes differ, the decoded values do not (column order or number form)";
    }

    private static string? Cut(string a, string b)
    {
        if (a == b) return null;
        var at = 0;
        while (at < Math.Min(a.Length, b.Length) && a[at] == b[at]) at++;
        string Part(string s) => s.Substring(Math.Max(0, at - 100), Math.Min(220, s.Length - Math.Max(0, at - 100)));
        return $"\n    c#: {Part(a)}\n    js: {Part(b)}";
    }
}
