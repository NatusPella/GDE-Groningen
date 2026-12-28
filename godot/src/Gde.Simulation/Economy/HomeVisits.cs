using System.Text.Json;

namespace Gde.Economy;

public sealed record VisitFolk(string Id, double X0, double Z0, double X1, double Z1, double WaitMin, double WaitMax);

/// <summary>
/// A home of the story with its own inside (game/js/homeplans.js): the farm, the museum, Oma's house, the harbour office
/// and Tinus' barn. X and Y are its front door in the world; From is the step from which you may come in. Lights are
/// [x, height, z, strength] and Uses are the named things with their spot, all in the plan's own metres.
/// </summary>
public sealed record VisitPlan(string Id, double Width, double Depth, double Height, float[][] Walls, float[][] Solids, float[][] Lights,
    IReadOnlyDictionary<string, (double X, double Z)> Uses, (double X, double Z) Entry, VisitFolk[] Folk, double X, double Y, string From)
{
    /// <summary>The thing within reach of this spot, or null.</summary>
    public string? UseAt(double x, double z, double reach = 1.1) => Uses
        .Select(u => (u.Key, Square: (u.Value.X - x) * (u.Value.X - x) + (u.Value.Z - z) * (u.Value.Z - z)))
        .Where(u => u.Square <= reach * reach).OrderBy(u => u.Square).Select(u => u.Key).FirstOrDefault();
}

/// <summary>The homes of the story, from data-src/home/plans.json (tools/flat-bake). Every player visits in his own room.</summary>
public static class HomeVisits
{
    /// <summary>The visit plan that belongs to a home you can live in.</summary>
    public static string? Of(string homePlan) => homePlan switch { "hoeve" => "hoeve-woonkeuken", "museum" => "museum-zaal", _ => null };

    public static IReadOnlyDictionary<string, VisitPlan> Load(string homeDirectory)
    {
        using var file = JsonDocument.Parse(File.ReadAllText(Path.Combine(homeDirectory, "plans.json")));
        return file.RootElement.EnumerateObject().ToDictionary(p => p.Name, p =>
        {
            var o = p.Value;
            var entry = o.GetProperty("entry");
            return new VisitPlan(p.Name, o.GetProperty("w").GetDouble(), o.GetProperty("d").GetDouble(), o.GetProperty("height").GetDouble(),
                o.GetProperty("walls").Deserialize<float[][]>()!, o.GetProperty("solids").Deserialize<float[][]>()!, o.GetProperty("lights").Deserialize<float[][]>()!,
                o.GetProperty("uses").EnumerateObject().ToDictionary(u => u.Name, u => (u.Value[0].GetDouble(), u.Value[1].GetDouble())),
                (entry[0].GetDouble(), entry[1].GetDouble()),
                [.. o.GetProperty("folk").EnumerateArray().Select(f => new VisitFolk(f.GetProperty("id").GetString()!,
                    f.GetProperty("room")[0].GetDouble(), f.GetProperty("room")[1].GetDouble(), f.GetProperty("room")[2].GetDouble(), f.GetProperty("room")[3].GetDouble(),
                    f.GetProperty("wait")[0].GetDouble(), f.GetProperty("wait")[1].GetDouble()))],
                o.GetProperty("x").GetDouble(), o.GetProperty("y").GetDouble(), o.GetProperty("from").GetString()!);
        }, StringComparer.Ordinal);
    }
}
