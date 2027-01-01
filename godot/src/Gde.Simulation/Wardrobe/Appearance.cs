using System.Text.Json.Nodes;

namespace Gde.Wardrobe;

/// <summary>
/// What the character creator chooses for one character: a value per field (see appearance.json, "lengte" is -2..2) and the
/// colours of the start clothes per slot. Always valid: whatever does not fit falls back to the default of the character.
/// </summary>
public sealed class Appearance
{
    private readonly Dictionary<string, string> _values, _startColors;

    private Appearance(Dictionary<string, string> values, Dictionary<string, string> startColors) => (_values, _startColors) = (values, startColors);

    public IReadOnlyDictionary<string, string> Values => _values;
    public IReadOnlyDictionary<string, string> StartColors => _startColors;
    public string this[string field] => _values[field];

    /// <summary>Height factor of the figure: 1.5% per step.</summary>
    public double HeightScale => 1 + int.Parse(_values["lengte"]) * 0.015;

    public string HairPiece => $"{_values["haarstijl"]}.{_values["haarkleur"]}";

    public static Appearance Default(WardrobeCatalog catalog, Hero hero) =>
        new(new Dictionary<string, string>(catalog.Appearance.Defaults[hero.Id()], StringComparer.Ordinal), new(StringComparer.Ordinal));

    public static Appearance Clean(WardrobeCatalog catalog, Hero hero, IEnumerable<KeyValuePair<string, string>>? values,
        IEnumerable<KeyValuePair<string, string>>? startColors = null)
    {
        var result = Default(catalog, hero);
        foreach (var (field, value) in values ?? [])
            if (catalog.Appearance.Fields.FirstOrDefault(f => f.Id == field) is { } f && f.Options.Any(o => o.Id == value)) result._values[field] = value;
        foreach (var (slot, color) in startColors ?? [])
            if (catalog.Appearance.StartColorSlots.Contains(slot) && StartPiece(catalog, hero, slot) is { } piece
                && catalog.Parse(piece)!.Value.Item.Colors.Contains(color))
                result._startColors[slot] = color;
        return result;
    }

    /// <summary>The same seed gives the same person as in the JavaScript game. Make-up and underwear stay default.</summary>
    public static Appearance Random(WardrobeCatalog catalog, Hero hero, int seed)
    {
        var h = 2166136261u;
        foreach (var c in $"{hero.Id()}:{seed}") h = unchecked((h ^ c) * 16777619u);
        var r = ShopStock.Mulberry(h);

        AppearanceOption[] Drawn(string field) => catalog.Appearance.Fields.First(f => f.Id == field).Options.Where(o => o.Drawn).ToArray();
        string Pick(IReadOnlyList<AppearanceOption> list) => list[(int)(r() * list.Count)].Id;

        var result = Default(catalog, hero);
        result._values["bouw"] = Pick(Drawn("bouw"));
        result._values["lengte"] = (-2 + (int)(r() * 5)).ToString();
        result._values["huid"] = Pick(Drawn("huid"));
        result._values["haarstijl"] = Pick(Drawn("haarstijl"));
        var colors = Drawn("haarkleur");
        var playful = r() < 0.12;
        result._values["haarkleur"] = Pick(colors.Where(c => c.Playful == playful).ToList());
        result._values["ogen"] = Pick(Drawn("ogen"));
        result._values["gezicht"] = Pick(Drawn("gezicht"));
        return result;
    }

    /// <summary>The start clothes of the character with the chosen colours.</summary>
    public Dictionary<string, string> StartClothes(WardrobeCatalog catalog, Hero hero)
    {
        var worn = new Dictionary<string, string>(catalog.Data.DefaultWorn[hero.Id()], StringComparer.Ordinal);
        // a colour chosen for something that hangs at home means it is put on
        foreach (var (slot, color) in _startColors) worn[slot] = $"{catalog.Parse(StartPiece(catalog, hero, slot))!.Value.Item.Id}.{color}";
        return worn;
    }

    private static string? StartPiece(WardrobeCatalog catalog, Hero hero, string slot) =>
        catalog.Data.DefaultWorn[hero.Id()].GetValueOrDefault(slot) ?? catalog.AtHome(hero).FirstOrDefault(p => catalog.SlotOf(p) == slot);

    internal JsonObject Write()
    {
        var o = new JsonObject();
        foreach (var (k, v) in _values) o[k] = v;
        var colors = new JsonObject();
        foreach (var (k, v) in _startColors) colors[k] = v;
        o["startkleur"] = colors;
        return o;
    }

    internal static Appearance Read(WardrobeCatalog catalog, Hero hero, JsonNode? node)
    {
        var o = node as JsonObject ?? [];
        // the JavaScript save holds the length as a number
        return Clean(catalog, hero,
            o.Where(p => p.Value is JsonValue).Select(p => KeyValuePair.Create(p.Key, p.Value!.ToString())),
            (o["startkleur"] as JsonObject)?.Where(p => p.Value is JsonValue).Select(p => KeyValuePair.Create(p.Key, p.Value!.ToString())));
    }
}
