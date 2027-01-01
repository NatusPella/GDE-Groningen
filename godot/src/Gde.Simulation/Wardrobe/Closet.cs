using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Wardrobe;

public sealed record Preset(string Name, IReadOnlyDictionary<string, string> Worn);

/// <summary>The wardrobe of one character of one player: what is owned and worn, the presets, hair, body and appearance.</summary>
internal sealed class Closet
{
    public readonly HashSet<string> Owned = new(StringComparer.Ordinal);
    public Dictionary<string, string> Worn = new(StringComparer.Ordinal);
    public string Hair = "", Body = ClothingRules.NormalBody;
    public readonly Preset?[] Presets;
    public (int Index, Preset Preset)? Overwritten;
    public Appearance Appearance;
    public bool Created;
    public readonly HashSet<string> HairStyles = new(StringComparer.Ordinal), HairColors = new(StringComparer.Ordinal);

    public Closet(WardrobeCatalog catalog, Hero hero)
    {
        foreach (var (slot, piece) in catalog.Data.DefaultWorn[hero.Id()])
        {
            Worn[slot] = piece;
            Owned.Add(piece);
        }
        Owned.UnionWith(catalog.AtHome(hero));
        Hair = catalog.Data.DefaultHair[hero.Id()];
        Presets = new Preset?[catalog.Rules.PresetCount];
        Appearance = Appearance.Default(catalog, hero);
    }

    public Dictionary<string, string> OwnOutfit() => new(Worn, StringComparer.Ordinal) { [ClothingRules.Hair] = Hair, [ClothingRules.Body] = Body };

    private static JsonObject Map(IReadOnlyDictionary<string, string> map)
    {
        var o = new JsonObject();
        foreach (var (k, v) in map.OrderBy(p => p.Key, StringComparer.Ordinal)) o[k] = v;
        return o;
    }

    private static JsonArray List(IEnumerable<string> values) => new(values.Order(StringComparer.Ordinal).Select(s => (JsonNode)JsonValue.Create(s)!).ToArray());

    /// <summary>The block of one character, in the shape of the JavaScript save.</summary>
    public JsonObject Write() => new()
    {
        ["o"] = List(Owned),
        ["w"] = Map(Worn),
        ["p"] = new JsonArray(Presets.Select(p => p is null ? null : (JsonNode)new JsonObject { ["n"] = p.Name, ["w"] = Map(p.Worn) }).ToArray()),
        ["h"] = Hair,
        ["b"] = Body,
    };

    public JsonObject WriteAppearance() => new() { ["u"] = Appearance.Write(), ["hs"] = List(HairStyles), ["hk"] = List(HairColors) };

    private static string? Text(JsonNode? node) => node is JsonValue v && v.TryGetValue(out string? s) ? s : null;

    private static IEnumerable<KeyValuePair<string, string>> Pairs(JsonNode? node) =>
        node is JsonObject o ? o.Where(p => Text(p.Value) is not null).Select(p => KeyValuePair.Create(p.Key, Text(p.Value)!)) : [];

    private static IEnumerable<string> Strings(JsonNode? node) => node is JsonArray a ? a.Select(Text).OfType<string>() : [];

    public void Read(WardrobeCatalog catalog, Hero hero, JsonNode? data)
    {
        if (data is not JsonObject o) return;
        var defaults = catalog.Data.DefaultWorn[hero.Id()];
        Owned.Clear();
        Owned.UnionWith(Strings(o["o"]).Where(p => catalog.Parse(p) is not null));
        var worn = ClothingRules.Clean(catalog, Pairs(o["w"]).Where(p => p.Key is not (ClothingRules.Hair or ClothingRules.Body)));
        // a save that does not add up is put right, not thrown away
        if (!ClothingRules.IsDressed(catalog, worn))
            worn = new Dictionary<string, string>(defaults.Concat(worn).GroupBy(p => p.Key).ToDictionary(g => g.Key, g => g.Last().Value), StringComparer.Ordinal);
        Worn = worn;
        Owned.UnionWith(worn.Values);
        if (catalog.ParseHair(Text(o["h"])) is not null) Hair = Text(o["h"])!;
        if (catalog.IsBody(Text(o["b"]))) Body = Text(o["b"])!;
        var presets = o["p"] as JsonArray;
        for (var i = 0; i < Presets.Length; i++)
            Presets[i] = presets is not null && i < presets.Count && presets[i] is JsonObject p
                ? new Preset(CleanName(catalog, Text(p["n"])), ClothingRules.Clean(catalog, Pairs(p["w"])))
                : null;
    }

    public void ReadAppearance(WardrobeCatalog catalog, Hero hero, JsonNode? data)
    {
        if (data is not JsonObject o) return;
        Appearance = Appearance.Read(catalog, hero, o["u"]);
        Created = true;
        HairStyles.UnionWith(Strings(o["hs"]).Where(catalog.Appearance.HairStyles.Contains));
        HairColors.UnionWith(Strings(o["hk"]).Where(c => catalog.HairColor(c) is not null));
        HairStyles.Add(Appearance["haarstijl"]);
        HairColors.Add(Appearance["haarkleur"]);
    }

    public static string CleanName(WardrobeCatalog catalog, string? name)
    {
        var clean = new string((name ?? "").Where(c => !char.IsControl(c) && c is not ('<' or '>')).ToArray()).Trim();
        return clean.Length > catalog.Rules.PresetNameMax ? clean[..catalog.Rules.PresetNameMax] : clean;
    }
}
