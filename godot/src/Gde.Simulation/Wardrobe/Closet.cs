using System.Text.Json.Nodes;

namespace Gde.Wardrobe;

/// <summary>A saved outfit. An empty name means the default name ("Outfit n").</summary>
public sealed record OutfitPreset(string Name, Dictionary<string, string> Worn);

/// <summary>The wardrobe of one hero of one player.</summary>
public sealed class Closet
{
    public HashSet<string> Owned { get; private set; } = new(StringComparer.Ordinal);
    public HashSet<string> Seen { get; private set; } = new(StringComparer.Ordinal);
    public Dictionary<string, string> Worn { get; set; } = new(StringComparer.Ordinal);
    public string Hair { get; set; } = "";
    public string Body { get; set; } = "gemiddeld";
    public OutfitPreset?[] Presets { get; private set; } = [];
    internal (int Index, OutfitPreset Preset)? PresetUndo { get; set; }

    internal static Closet Start(WardrobeCatalog catalog, string hero)
    {
        var c = new Closet
        {
            Worn = new(catalog.Data.DefaultWorn[hero], StringComparer.Ordinal),
            Hair = catalog.Hair.DefaultHair[hero],
            Presets = new OutfitPreset?[catalog.Data.PresetCount],
        };
        c.Owned.UnionWith(c.Worn.Values);
        return c;
    }

    internal (HashSet<string> Owned, HashSet<string> Seen, Dictionary<string, string> Worn) Snapshot() =>
        (new(Owned, StringComparer.Ordinal), new(Seen, StringComparer.Ordinal), new(Worn, StringComparer.Ordinal));

    internal void Restore((HashSet<string> Owned, HashSet<string> Seen, Dictionary<string, string> Worn) s) => (Owned, Seen, Worn) = s;

    internal static bool HasTorso(IReadOnlyDictionary<string, string> worn) => worn.ContainsKey("top") || worn.ContainsKey("outer");

    /// <summary>Drops pieces that do not exist or sit in the wrong slot, keeps valid hair and body.</summary>
    internal static Dictionary<string, string> Clean(WardrobeCatalog catalog, IReadOnlyDictionary<string, string> worn)
    {
        var result = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var slot in catalog.Data.Slots)
            if (worn.GetValueOrDefault(slot) is { } piece && catalog.SlotOf(piece) == slot) result[slot] = piece;
        if (new OutfitCode(catalog).TryHair(worn.GetValueOrDefault("hair"), out _, out _)) result["hair"] = worn["hair"];
        if (worn.GetValueOrDefault("body") is { } body && catalog.Body(body) is not null) result["body"] = body;
        return result;
    }

    // The same block as in the JavaScript save ({o, w, p, s, h, b}), so old saves load without conversion.
    internal JsonObject Save(WardrobeCatalog catalog) => new()
    {
        ["o"] = Strings(Owned),
        ["w"] = Map(catalog, Worn),
        ["p"] = new JsonArray(Presets.Select(p => p is null ? null : (JsonNode)new JsonObject { ["n"] = p.Name, ["w"] = Map(catalog, p.Worn) }).ToArray()),
        ["s"] = Strings(Seen),
        ["h"] = Hair,
        ["b"] = Body,
    };

    internal static Closet Load(WardrobeCatalog catalog, string hero, JsonObject? data)
    {
        var c = Start(catalog, hero);
        c.Owned.Clear();
        c.Owned.UnionWith(Strings(data?["o"]).Where(catalog.Valid));
        c.Seen.UnionWith(Strings(data?["s"]).Where(catalog.Valid));
        var worn = Clean(catalog, Map(data?["w"]));
        worn.Remove("hair");
        worn.Remove("body");
        c.Owned.UnionWith(worn.Values);
        if (worn.Count == 0 || !HasTorso(worn) || !worn.ContainsKey("bottom") || !worn.ContainsKey("shoes"))
            foreach (var (slot, piece) in catalog.Data.DefaultWorn[hero]) worn.TryAdd(slot, piece);
        c.Worn = worn;
        c.Owned.UnionWith(worn.Values);
        if (Text(data?["b"]) is { } body && catalog.Body(body) is not null) c.Body = body;
        if (Text(data?["h"]) is { } hair && new OutfitCode(catalog).TryHair(hair, out _, out _)) c.Hair = hair;
        var presets = data?["p"] as JsonArray;
        for (var i = 0; i < c.Presets.Length; i++)
            if (presets is not null && i < presets.Count && presets[i] is JsonObject p)
                c.Presets[i] = new OutfitPreset(CleanName(catalog, Text(p["n"])), Clean(catalog, Map(p["w"])));
        return c;
    }

    internal static string CleanName(WardrobeCatalog catalog, string? name)
    {
        var t = new string((name ?? "").Where(ch => ch >= ' ' && ch != '<' && ch != '>').ToArray()).Trim();
        return t.Length > catalog.Data.PresetNameMax ? t[..catalog.Data.PresetNameMax] : t;
    }

    internal static string? Text(JsonNode? node) => node is JsonValue v && v.TryGetValue(out string? s) ? s : null;
    internal static IEnumerable<string> Strings(JsonNode? node) => node is JsonArray a ? a.Select(Text).OfType<string>() : [];
    private static JsonArray Strings(IEnumerable<string> values) => new(values.Order(StringComparer.Ordinal).Select(s => (JsonNode)JsonValue.Create(s)!).ToArray());

    private static Dictionary<string, string> Map(JsonNode? node)
    {
        var map = new Dictionary<string, string>(StringComparer.Ordinal);
        if (node is JsonObject o)
            foreach (var (key, value) in o)
                if (Text(value) is { } s) map[key] = s;
        return map;
    }

    private static JsonObject Map(WardrobeCatalog catalog, Dictionary<string, string> worn)
    {
        var o = new JsonObject();
        foreach (var key in catalog.Data.Slots.Append("hair").Append("body"))
            if (worn.TryGetValue(key, out var piece)) o[key] = piece;
        return o;
    }
}
