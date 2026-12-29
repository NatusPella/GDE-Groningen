using System.Text.Json;
using Gde.Core;

namespace Gde.Countryside;

public enum AnimalKind : byte { Cow, RedCow, Sheep, Horse, Goose, Donkey, Alpaca, Pig, Deer, Hare, Fox, Wolf, Cat, Dog }

public enum CropStage : byte { Young, Growing, Ripe, Stubble, Ploughed }

public enum FieldTask : byte { None, Plough, Spray, Mow, Harvest, Deliver }

public readonly record struct AnimalSpec(double Walk, double Run, double Scare, double Shoulder);

public readonly record struct PetSpec(long Price, long Care);

/// <summary>Rules and numbers from data-src/countryside (game/js dierenregister, dierenplan, ruralarea and cropcalendar).</summary>
public sealed class CountrysideData
{
    private readonly record struct Centre(string Region, double X, double Y, double Reach);

    private readonly List<Centre> _regions = [], _landscapes = [];
    private readonly Dictionary<string, Dictionary<string, double>> _mix = [];

    public Dictionary<string, string[]> Crops { get; } = [];
    public Dictionary<string, FieldTask[]> Tasks { get; } = [];
    public Dictionary<string, CropStage[]> Stages { get; } = [];
    public AnimalSpec[] Animals { get; } = new AnimalSpec[Enum.GetValues<AnimalKind>().Length];
    public PetSpec Dog { get; private set; }
    public PetSpec Cat { get; private set; }

    public static CountrysideData Load(string directory) => Parse(File.ReadAllText(Path.Combine(directory, "countryside.json")));

    public static CountrysideData Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        var root = document.RootElement;
        var data = new CountrysideData();
        foreach (var r in root.GetProperty("regions").EnumerateArray())
            data._regions.Add(new(r.GetProperty("id").GetString()!, r.GetProperty("x").GetDouble(), r.GetProperty("y").GetDouble(), r.GetProperty("reach").GetDouble()));
        foreach (var l in root.GetProperty("landscapes").EnumerateArray())
        foreach (var p in l.GetProperty("points").EnumerateArray())
            data._landscapes.Add(new(l.GetProperty("id").GetString()!, p[0].GetDouble(), p[1].GetDouble(), l.GetProperty("reach").GetDouble()));
        foreach (var region in root.GetProperty("mix").EnumerateObject())
            data._mix[region.Name] = region.Value.EnumerateObject().ToDictionary(p => p.Name, p => p.Value.GetDouble());
        foreach (var c in root.GetProperty("crops").EnumerateObject())
            data.Crops[c.Name] = c.Value.EnumerateArray().Select(v => v.GetString()!).ToArray();
        foreach (var c in root.GetProperty("tasks").EnumerateObject())
            data.Tasks[c.Name] = c.Value.EnumerateArray().Select(v => Enum.Parse<FieldTask>(v.GetString()!, true)).ToArray();
        foreach (var c in root.GetProperty("stages").EnumerateObject())
            data.Stages[c.Name] = c.Value.EnumerateArray().Select(v => Enum.Parse<CropStage>(v.GetString()!, true)).ToArray();
        foreach (var a in root.GetProperty("animals").EnumerateObject())
            data.Animals[(int)Enum.Parse<AnimalKind>(a.Name, true)] = new(a.Value.GetProperty("walk").GetDouble(), a.Value.GetProperty("run").GetDouble(),
                a.Value.GetProperty("scare").GetDouble(), a.Value.GetProperty("shoulder").GetDouble());
        var pets = root.GetProperty("pets");
        data.Dog = Pet(pets.GetProperty("dog"));
        data.Cat = Pet(pets.GetProperty("cat"));
        return data;

        static PetSpec Pet(JsonElement e) => new(e.GetProperty("price").GetInt64(), e.GetProperty("care").GetInt64());
    }

    /// <summary>Landscape region of a world point: a landscape line wins, else the nearest region centre within reach.</summary>
    public string RegionAt(double x, double y) => Nearest(_landscapes, x, y) ?? Nearest(_regions, x, y) ?? "default";

    private static string? Nearest(List<Centre> centres, double x, double y)
    {
        string? best = null;
        var bestDistance = double.MaxValue;
        foreach (var c in centres)
        {
            var d = Math.Sqrt((c.X - x) * (c.X - x) + (c.Y - y) * (c.Y - y));
            if (d <= c.Reach && d < bestDistance) (best, bestDistance) = (c.Region, d);
        }
        return best;
    }

    /// <summary>Spawn weight of a species (dierenregister.js id) in a region; 0 when it does not live there.</summary>
    public double Mix(string region, string species) =>
        (_mix.TryGetValue(region, out var m) ? m : _mix["default"]).GetValueOrDefault(species);

    /// <summary>The game year has 100 days in four equal summer periods (cropcalendar.js).</summary>
    public static int Period(int day) => Math.Min(3, Math.Max(0, day) % 100 / 25);
}
