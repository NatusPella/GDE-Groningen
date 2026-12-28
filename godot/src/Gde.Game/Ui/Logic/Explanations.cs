using System.Text.Json;

namespace Gde.Ui;

public sealed record ExplainStep(string[] Keys, string? Icon, string Motion);
public sealed record Explanation(bool Title, bool More, ExplainStep[]? Steps, string? Same = null);

/// <summary>The explanations with icons and movement (game/js/uitlegdata.js, data-src/ui/explain.json) and when each belongs.</summary>
public sealed class Explanations
{
    private readonly Dictionary<string, Explanation> _all;

    private Explanations(Dictionary<string, Explanation> all) => _all = all;

    public IEnumerable<string> Ids => _all.Keys;

    public static Explanations Parse(string json) =>
        new(JsonSerializer.Deserialize<Dictionary<string, Explanation>>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!);

    /// <summary>The explanation behind an id and the id its texts are under; null when there is none.</summary>
    public (string Id, Explanation Of)? Find(string id)
    {
        if (!_all.TryGetValue(id, out var found)) return null;
        if (found.Same is { } same) return Find(same);
        return (id, found);
    }

    /// <summary>Which explanation belongs to a vehicle one gets into for the first time.</summary>
    public static string ForVehicle(string family, string model) => model switch
    {
        "fatbike" => "v-fatbike", "quad" => "v-quad", "fjordfrituur" => "v-foodtruck",
        _ => family switch
        {
            "Car" => "v-auto", "Truck" => "v-vracht", "Bus" => "v-bus", "Tractor" => "v-trekker", "Motorcycle" => "v-motor",
            "Scooter" => "v-scooter", "Bicycle" => "v-fiets", "Boat" => "v-boot", "Plane" => "v-vliegtuig", "Helicopter" => "v-heli", _ => "",
        },
    };
}
