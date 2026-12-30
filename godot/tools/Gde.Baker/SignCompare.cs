using System.Text.Json;

namespace Gde.Baker;

/// <summary>Holds the signs, place boards and decor of the C# rules against those of scenery_export.mjs (of before the port).
/// Entries match on their text with a position within the tolerance; every entry without a partner is printed. With a file
/// of known differences only a difference that is not in it fails.</summary>
internal static class SignCompare
{
    private const double Reach = 0.05, Turn = 0.02;

    private sealed record Entry(string Key, double X, double Y, double Angle, double Extra);

    public static int Run(string expected, string actual, string? knownFile = null)
    {
        var known = knownFile is null ? [] : File.ReadLines(knownFile).Where(l => l.StartsWith("  ", StringComparison.Ordinal)).ToHashSet(StringComparer.Ordinal);
        using var a = JsonDocument.Parse(File.ReadAllBytes(expected));
        using var b = JsonDocument.Parse(File.ReadAllBytes(actual));
        var differences = 0;
        // signs [x, y, angle, clear, id], places [x, y, angle, name, end], decor [kind, x, y, angle]
        differences += List("signs", Read(a, "signs", s => new(s[4].GetString()!, D(s[0]), D(s[1]), D(s[2]), D(s[3]))),
            Read(b, "signs", s => new(s[4].GetString()!, D(s[0]), D(s[1]), D(s[2]), D(s[3]))), known);
        differences += List("places", Read(a, "places", s => new($"{s[3].GetString()} {s[4].GetInt32()}", D(s[0]), D(s[1]), D(s[2]), 0)),
            Read(b, "places", s => new($"{s[3].GetString()} {s[4].GetInt32()}", D(s[0]), D(s[1]), D(s[2]), 0)), known);
        differences += List("decor", Read(a, "decor", s => new(s[0].GetString()!, D(s[1]), D(s[2]), D(s[3]), 0)),
            Read(b, "decor", s => new(s[0].GetString()!, D(s[1]), D(s[2]), D(s[3]), 0)), known);
        foreach (var count in a.RootElement.GetProperty("realSigns").EnumerateObject())
        {
            var other = b.RootElement.GetProperty("realSigns").GetProperty(count.Name).GetInt64();
            if (other == count.Value.GetInt64()) continue;
            differences++;
            Console.WriteLine($"realSigns.{count.Name}: {count.Value.GetInt64()} expected, {other}");
        }
        Console.WriteLine(differences == 0 ? "signs: equal" : $"signs: {differences} {(known.Count > 0 ? "unknown " : "")}differences");
        return differences == 0 ? 0 : 1;
    }

    private static double D(JsonElement e) => e.GetDouble();

    private static List<Entry> Read(JsonDocument file, string name, Func<JsonElement, Entry> entry) =>
        [.. file.RootElement.GetProperty(name).EnumerateArray().Select(entry)];

    private static int List(string name, List<Entry> expected, List<Entry> actual, HashSet<string> known)
    {
        var cells = actual.Select((e, i) => (e, i)).ToLookup(p => ((long)Math.Floor(p.e.X), (long)Math.Floor(p.e.Y)));
        var used = new bool[actual.Count];
        var missing = new List<Entry>();
        foreach (var e in expected)
        {
            var found = -1;
            for (var x = -1; x <= 1 && found < 0; x++)
                for (var y = -1; y <= 1 && found < 0; y++)
                    foreach (var (o, i) in cells[((long)Math.Floor(e.X) + x, (long)Math.Floor(e.Y) + y)])
                    {
                        if (used[i] || o.Key != e.Key || Math.Abs(o.X - e.X) > Reach || Math.Abs(o.Y - e.Y) > Reach || Math.Abs(o.Extra - e.Extra) > Reach
                            || Math.Abs(Math.IEEERemainder(o.Angle - e.Angle, Math.Tau)) > Turn) continue;
                        found = i;
                        break;
                    }
            if (found < 0) missing.Add(e);
            else used[found] = true;
        }
        var extra = actual.Where((_, i) => !used[i]).ToList();
        Console.WriteLine($"{name}: {expected.Count} expected, {actual.Count} made, {missing.Count} missing, {extra.Count} extra");
        var unknown = 0;
        foreach (var (label, list) in ((string, List<Entry>)[])[("missing", missing), ("extra", extra)])
            foreach (var e in list)
            {
                var line = FormattableString.Invariant($"  {label} {name} {e.Key} {e.X:0.00} {e.Y:0.00} {e.Angle:0.00} {e.Extra:0.00}");
                if (known.Contains(line)) continue;
                unknown++;
                Console.WriteLine(line);
            }
        return unknown;
    }
}
