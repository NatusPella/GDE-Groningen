using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Economy;

/// <summary>Per-player save sections. Values are read through a re-parse, so numbers load whether or not the save went through text.</summary>
internal static class SaveJson
{
    public static JsonObject Players<T>(Dictionary<PlayerId, T> map, Func<T, JsonNode> write)
    {
        var result = new JsonObject();
        foreach (var (player, state) in map.OrderBy(p => p.Key.Value))
            result[player.Value.ToString(CultureInfo.InvariantCulture)] = write(state);
        return result;
    }

    public static void Players<T>(JsonNode? data, Dictionary<PlayerId, T> map, Func<JsonObject, T> read)
    {
        map.Clear();
        if (data is not JsonObject players) return;
        foreach (var (key, value) in players)
            if (int.TryParse(key, CultureInfo.InvariantCulture, out var id) && value is JsonObject state)
                map[new PlayerId(id)] = read(state);
    }

    public static JsonObject Reparse(JsonNode data) => JsonNode.Parse(data.ToJsonString())!.AsObject();

    public static long Long(JsonNode? node, long fallback = 0) => node is JsonValue v && v.TryGetValue(out long x) ? x : fallback;
    public static int Int(JsonNode? node, int fallback = 0) => (int)Math.Clamp(Long(node, fallback), int.MinValue, int.MaxValue);
    public static double Double(JsonNode? node, double fallback = 0) => node is JsonValue v && v.TryGetValue(out double x) && double.IsFinite(x) ? x : fallback;
    public static bool Bool(JsonNode? node) => node is JsonValue v && v.TryGetValue(out bool x) && x;
    public static string? String(JsonNode? node) => node is JsonValue v && v.TryGetValue(out string? x) ? x : null;

    public static JsonArray Strings(IEnumerable<string> values) => new(values.Order(StringComparer.Ordinal).Select(s => (JsonNode)JsonValue.Create(s)!).ToArray());

    public static IEnumerable<string> Strings(JsonNode? node) =>
        node is JsonArray list ? list.Select(String).OfType<string>() : [];
}
