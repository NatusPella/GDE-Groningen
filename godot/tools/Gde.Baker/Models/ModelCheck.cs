using System.Text.Json;

namespace Gde.Baker.Models;

/// <summary>
/// "Gde.Baker models": builds every frozen model that has a C# builder and compares it with the frozen triangles, in order:
/// positions within 0.1 mm, colours the same. --only=&lt;key prefix&gt; narrows it, --list writes the inventory by key.
/// </summary>
internal static class ModelCheck
{
    private const double Tolerance = 1e-4;

    private sealed class Tally
    {
        public int Models, Same, Triangles;
        public string? Difference;
    }

    public static int Run(string landmarks, string? only, bool list)
    {
        using var inputs = ModelRegistry.Inputs(landmarks) ?? throw new InvalidOperationException("no inputs.json.gz next to " + landmarks);
        var frozen = Heroes.FrozenModels(landmarks);
        var all = inputs.RootElement;
        if (all.GetArrayLength() != frozen.Count)
            throw new InvalidDataException($"inputs.json.gz has {all.GetArrayLength()} models, the frozen file {frozen.Count}: run hero_export.mjs again");
        var keys = new SortedDictionary<string, Tally>(StringComparer.Ordinal);
        var registry = ModelRegistry.All;
        for (var m = 0; m < frozen.Count; m++)
        {
            var input = all[m];
            var key = ModelRegistry.KeyOf(input);
            if (only is not null && !key.StartsWith(only, StringComparison.Ordinal)) continue;
            if (!keys.TryGetValue(key, out var tally)) keys[key] = tally = new Tally();
            tally.Models++;
            tally.Triangles += frozen[m].Col.Count;
            if (list || !registry.Has(key)) continue;
            string? difference;
            try
            {
                difference = Difference(registry.Build(key, input), frozen[m]);
            }
            catch (Exception e)
            {
                difference = e.GetType().Name + ": " + e.Message;
            }
            if (difference is null) tally.Same++;
            else tally.Difference ??= $"model {m}: {difference}";
        }
        if (list)
        {
            foreach (var (key, t) in keys) Console.WriteLine($"{key}\t{t.Models}\t{t.Triangles}\t{(registry.Has(key) ? "c#" : "frozen")}");
            return 0;
        }
        var ported = keys.Where(k => registry.Has(k.Key)).ToList();
        foreach (var (key, t) in ported.Where(k => k.Value.Difference is not null))
            Console.WriteLine($"DIFFERS {key}: {t.Models - t.Same} of {t.Models}; {t.Difference}");
        // the path of the bake: the same models, loaded as Gde.Baker loads them
        var loadedFromCode = Heroes.Load(landmarks).FromCode;
        Console.WriteLine(JsonSerializer.Serialize(new
        {
            models = keys.Sum(k => k.Value.Models),
            keys = keys.Count,
            portedKeys = ported.Count,
            portedModels = ported.Sum(k => k.Value.Models),
            portedTriangles = ported.Sum(k => k.Value.Triangles),
            same = ported.Sum(k => k.Value.Same),
            loadedFromCode,
        }));
        return ported.All(k => k.Value.Same == k.Value.Models) ? 0 : 1;
    }

    private static string? Difference(Framing.Model made, Framing.Model wanted)
    {
        if (made.Col.Count != wanted.Col.Count) return $"{made.Col.Count} triangles, frozen {wanted.Col.Count}";
        for (var t = 0; t < made.Col.Count; t++)
        {
            for (var k = 9 * t; k < 9 * t + 9; k++)
                if (!(Math.Abs((float)made.Pos[k] - (float)wanted.Pos[k]) <= Tolerance))
                    return $"triangle {t}: position {made.Pos[k]:R}, frozen {wanted.Pos[k]:R}";
            if (made.Col[t] != wanted.Col[t]) return $"triangle {t}: colour {made.Col[t]:x8}, frozen {wanted.Col[t]:x8}";
        }
        return null;
    }
}
