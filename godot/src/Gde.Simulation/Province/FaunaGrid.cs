using System.Text.Json;
using Gde.Core;

namespace Gde.Province;

public enum GridAnimal : byte { Lapwing, Godwit, Redshank, Oystercatcher, Stork, Spoonbill, Butterfly, Dragonfly, Bat }

[Flags]
public enum Habitat : byte { None = 0, Coast = 1, Meadow = 2, Water = 4, Ditch = 8, Village = 16, Mound = 32, Verge = 64 }

public readonly record struct GridSighting(GridAnimal Kind, double X, double Y);

/// <summary>
/// Which animals are seen where (game/js/faunagrid.js, game/data/fauna_grid.json: GBIF density per square kilometre). Only the
/// groups the game has no animal of its own for are planned; spot and game day decide, so everyone sees the same.
/// </summary>
public sealed class FaunaGrid
{
    public const double PlanSpacing = 48, Spread = 24;

    private sealed record Group(string Key, Habitat Habitats, GridAnimal[] Kinds, int Low, int High, double[] Chance, double From, double To);

    private static readonly Group[] Groups =
    [
        new("weidevogel", Habitat.Meadow, [GridAnimal.Lapwing, GridAnimal.Godwit, GridAnimal.Redshank, GridAnimal.Oystercatcher], 1, 5, [0.1, 0.22, 0.4, 0.6], 0, 24),
        new("ooievaar", Habitat.Village | Habitat.Meadow | Habitat.Mound, [GridAnimal.Stork], 1, 2, [0.1, 0.2, 0.35, 0.5], 6, 21),
        new("lepelaar", Habitat.Water | Habitat.Coast, [GridAnimal.Spoonbill], 1, 3, [0.1, 0.2, 0.35, 0.5], 6, 21),
        new("vleermuis", Habitat.Village | Habitat.Water, [GridAnimal.Bat], 2, 6, [0.15, 0.3, 0.5, 0.7], 21, 29),
        new("vlinder", Habitat.Verge | Habitat.Water, [GridAnimal.Butterfly], 2, 8, [0.15, 0.3, 0.5, 0.7], 10, 19),
        new("libel", Habitat.Water | Habitat.Ditch, [GridAnimal.Dragonfly], 1, 5, [0.15, 0.3, 0.5, 0.7], 10, 19),
    ];

    // per group: rows by cell y, each the first cell x and one digit 0..4 per cell
    private readonly Dictionary<string, Dictionary<int, (int From, string Digits)>> _rows = [];
    private double _cell = 1000;

    public static FaunaGrid Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        var root = document.RootElement;
        var grid = new FaunaGrid { _cell = root.GetProperty("celMeter").GetDouble() };
        foreach (var group in root.GetProperty("groepen").EnumerateObject())
        {
            var rows = grid._rows[group.Name] = [];
            foreach (var row in group.Value.GetProperty("rijen").EnumerateObject())
                rows[int.Parse(row.Name, System.Globalization.CultureInfo.InvariantCulture)] = (row.Value[0].GetInt32(), row.Value[1].GetString()!);
        }
        return grid;
    }

    public int Class(string group, double x, double y)
    {
        if (!_rows.TryGetValue(group, out var rows) || !rows.TryGetValue((int)Math.Floor(y / _cell), out var row)) return 0;
        var i = (int)Math.Floor(x / _cell) - row.From;
        return i >= 0 && i < row.Digits.Length ? row.Digits[i] - '0' : 0;
    }

    /// <summary>The data is thin, so a cell next to a busy one counts for a little.</summary>
    public int ClassWithHalo(string group, double x, double y)
    {
        var own = Class(group, x, y);
        if (own >= 4) return own;
        var next = 0;
        for (var dy = -1; dy <= 1; dy++)
        for (var dx = -1; dx <= 1; dx++)
            if (dx != 0 || dy != 0) next = Math.Max(next, Class(group, x + dx * _cell, y + dy * _cell));
        return Math.Max(own, next - 2);
    }

    /// <summary>The animals round one plan spot. Adds to the list; habitatAt decides which of them may stand where.</summary>
    public void Plan(double x, double y, Habitat habitat, int day, double hour, Func<double, double, Habitat> habitatAt, List<GridSighting> into)
    {
        var px = (int)Math.Floor(x / PlanSpacing);
        var py = (int)Math.Floor(y / PlanSpacing);
        var clock = (hour % 24 + 24) % 24;
        for (var g = 0; g < Groups.Length; g++)
        {
            var group = Groups[g];
            if ((group.Habitats & habitat) == 0) continue;
            if (!(clock >= group.From && clock < group.To) && !(clock + 24 >= group.From && clock + 24 < group.To)) continue;
            var known = ClassWithHalo(group.Key, x, y);
            if (known <= 0) continue;
            var random = new DeterministicRandom(unchecked((ulong)(((long)px * 73856093) ^ ((long)py * 19349663) ^ ((long)day * 83492791) ^ (g + 1L) * 2654435761L)));
            double chance = random.NextDouble(), kind = random.NextDouble(), size = random.NextDouble();
            if (chance >= group.Chance[known - 1]) continue;
            var count = (int)Math.Round(group.Low + (group.High - group.Low) * ((known - 1) / 3.0) * (0.5 + 0.5 * size));
            var animal = group.Kinds[Math.Min(group.Kinds.Length - 1, (int)(kind * group.Kinds.Length))];
            for (var i = 0; i < count; i++)
            {
                double angle = random.NextDouble() * Math.PI * 2, r = Math.Sqrt(random.NextDouble()) * Spread;
                double ax = x + Math.Cos(angle) * r, ay = y + Math.Sin(angle) * r;
                if ((habitatAt(ax, ay) & group.Habitats) != 0) into.Add(new GridSighting(animal, ax, ay));
            }
        }
    }
}
