using System.Text.Json;

namespace Gde.Baker.Models;

/// <summary>Reading the data tables of the heritage and town packages: a missing field is the undefined of the JavaScript.</summary>
internal static class Table
{
    public static JsonElement Get(this JsonElement e, string name) =>
        e.ValueKind == JsonValueKind.Object && e.TryGetProperty(name, out var v) && v.ValueKind != JsonValueKind.Null ? v : default;

    public static double? Num(this JsonElement e, string name) => e.Get(name) is { ValueKind: JsonValueKind.Number } v ? v.GetDouble() : null;

    public static int? Int(this JsonElement e, string name) => e.Num(name) is { } v ? (int)v : null;

    public static string? Str(this JsonElement e, string name) => e.Get(name) is { ValueKind: JsonValueKind.String } v ? v.GetString() : null;

    public static bool? Flag(this JsonElement e, string name) =>
        e.Get(name).ValueKind switch { JsonValueKind.True => true, JsonValueKind.False => false, _ => null };

    public static bool Has(this JsonElement e, string name) => e.Get(name).ValueKind != JsonValueKind.Undefined;

    public static double[] Numbers(this JsonElement e) => e.EnumerateArray().Select(n => n.GetDouble()).ToArray();

    /// <summary>A list of [x, z] pairs.</summary>
    public static List<V2> Points(this JsonElement e) => e.EnumerateArray().Select(q => new V2(q[0].GetDouble(), q[1].GetDouble())).ToList();

    public static Opening? Kind(this JsonElement e, string name) => e.Str(name) switch
    {
        null => null,
        "round" => Opening.Round,
        "pointed" => Opening.Pointed,
        _ => Opening.Flat,
    };
}
