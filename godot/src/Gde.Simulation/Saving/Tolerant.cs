using System.Globalization;
using System.Text.Json.Nodes;

namespace Gde.Saving;

/// <summary>
/// Reading a saved section: a missing field or one of the wrong kind gives the fallback instead of making the whole
/// save unloadable. Works on parsed saves and on state still in memory.
/// </summary>
public static class Tolerant
{
    public static double Num(this JsonNode? node, double fallback = 0) =>
        node is JsonValue v && double.TryParse(v.ToJsonString(), CultureInfo.InvariantCulture, out var x) && double.IsFinite(x) ? x : fallback;

    public static long Long(this JsonNode? node, long fallback = 0) =>
        node is JsonValue v && long.TryParse(v.ToJsonString(), CultureInfo.InvariantCulture, out var x) ? x : fallback;

    public static int Int(this JsonNode? node, int fallback = 0) => (int)Math.Clamp(node.Long(fallback), int.MinValue, int.MaxValue);

    public static ulong ULong(this JsonNode? node, ulong fallback = 0) =>
        node is JsonValue v && ulong.TryParse(v.ToJsonString(), CultureInfo.InvariantCulture, out var x) ? x : fallback;

    public static bool Flag(this JsonNode? node, bool fallback = false) => node is JsonValue v && v.TryGetValue(out bool x) ? x : fallback;

    public static string Text(this JsonNode? node, string fallback = "") => node is JsonValue v && v.TryGetValue(out string? x) ? x : fallback;

    /// <summary>The entries of a list that are there.</summary>
    public static IEnumerable<JsonNode> Items(this JsonNode? node) => node is JsonArray a ? a.OfType<JsonNode>() : [];

    public static JsonNode? At(this JsonNode? node, int index) => node is JsonArray a && index >= 0 && index < a.Count ? a[index] : null;

    /// <summary>The objects of a list; anything else in it is left out.</summary>
    public static IEnumerable<JsonObject> Objects(this JsonNode? node) => node is JsonArray a ? a.OfType<JsonObject>() : [];
}
