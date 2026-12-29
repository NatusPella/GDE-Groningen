using System.Globalization;
using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// Runs StreetDetail and StreetFurniture on the input that street_reference.mjs gave to game/js/streetdetail.js and streetfurniture.js and holds the items
/// against what the game made: the same kinds, order and numbers, without tolerance.
/// </summary>
internal static class StreetCompare
{
    public static int Run(string file)
    {
        int tiles = 0, items = 0, bad = 0, furniture = 0, badFurniture = 0;
        foreach (var line in File.ReadLines(file))
        {
            using var doc = JsonDocument.Parse(line);
            var t = doc.RootElement;
            var roads = t.GetProperty("roads").EnumerateArray().Select(r => new DetailRoad(Points(r.GetProperty("pts")), Text(r, "cat"), Text(r, "type"),
                Number(r, "width"), r.TryGetProperty("tunnel", out var u) && Truthy(u)));
            var buildings = t.GetProperty("buildings").EnumerateArray().Select(b => new DetailBuilding(Points(b.GetProperty("pts")), Number(b, "h"), Text(b, "kind"), Text(b, "type")));
            var made = StreetDetail.ForTile(t.GetProperty("x0").GetDouble(), t.GetProperty("y0").GetDouble(), 1000, roads, buildings,
                [.. t.GetProperty("water").EnumerateArray().Select(w => Points(w.GetProperty("pts")))],
                [.. t.GetProperty("rails").EnumerateArray().Select(w => Points(w.GetProperty("pts")))],
                Points(t.GetProperty("trees")), Points(t.GetProperty("meters")), t.GetProperty("realMeters").GetBoolean());
            var want = t.GetProperty("items").EnumerateArray().Select(i => new DetailItem(Text(i, "k"), Number(i, "x"), Number(i, "y"), Number(i, "a"),
                i.TryGetProperty("s", out var s) ? s.GetDouble() : null, i.TryGetProperty("h", out var h) ? h.GetDouble() : null)).ToList();
            tiles++;
            items += want.Count;
            var (count, difference) = Furniture(t);
            furniture += count;
            if (difference is not null && ++badFurniture <= 5) Console.WriteLine($"furniture of tile {t.GetProperty("key").GetString()}: {difference}");
            var first = Enumerable.Range(0, Math.Max(want.Count, made.Count)).FirstOrDefault(n => n >= want.Count || n >= made.Count || want[n] != made[n], -1);
            if (first < 0) continue;
            bad++;
            if (bad <= 5)
                Console.WriteLine($"tile {t.GetProperty("key").GetString()}: {want.Count} (game) / {made.Count} items, first difference at {first}: "
                    + $"{(first < want.Count ? want[first] : null)} / {(first < made.Count ? made[first] : null)}");
        }
        Console.WriteLine($"street detail: {tiles} tiles, {items} items, {bad} tiles differ");
        Console.WriteLine($"street furniture: {tiles} tiles, {furniture} items, {badFurniture} tiles differ");
        return bad == 0 && badFurniture == 0 && tiles > 0 ? 0 : 1;
    }

    private static (int Count, string? Difference) Furniture(JsonElement t)
    {
        var made = StreetFurniture.ForTile(t.GetProperty("x0").GetDouble(), t.GetProperty("y0").GetDouble(), 1000,
            [.. t.GetProperty("roads").EnumerateArray().Select(r => new FurnitureRoad(Points(r.GetProperty("pts")),
                r.TryGetProperty("z", out var z) && z.ValueKind == JsonValueKind.Array ? [.. z.EnumerateArray().Select(v => v.GetDouble())] : null,
                Text(r, "cat"), Text(r, "type"), Number(r, "width"), Text(r, "ref"), Flag(r, "oneway"), Flag(r, "bridge"), Flag(r, "tunnel")))],
            [.. t.GetProperty("mapped").EnumerateArray().Select(m => new MappedFurniture(Text(m, "k"), Points(m.GetProperty("pts")), Number(m, "h")))],
            [.. t.GetProperty("water").EnumerateArray().Select(w => Points(w.GetProperty("pts")))],
            [.. t.GetProperty("rails").EnumerateArray().Select(w => Points(w.GetProperty("pts")))],
            [.. t.GetProperty("buildings").EnumerateArray().Select(w => Points(w.GetProperty("pts")))],
            [.. t.GetProperty("places").EnumerateArray().Select(p => new SignPlace(Text(p, "n"), Number(p, "x"), Number(p, "y"), Number(p, "w"), Number(p, "scale"), Number(p, "max")))]);
        var want = t.GetProperty("furniture").EnumerateArray().Select(i => Line(Text(i, "k"), Number(i, "x"), Number(i, "y"), Number(i, "a"),
            Optional(i, "s"), Optional(i, "h"), Optional(i, "z"),
            !i.TryGetProperty("text", out var x) ? "" : x.ValueKind == JsonValueKind.Array ? string.Join('|', x.EnumerateArray().Select(v => v.GetString())) : x.GetString()!,
            Text(i, "src") == "rule")).ToList();
        var got = made.Select(i => Line(i.Kind, i.X, i.Y, i.A, i.S, i.H, i.Z, i.Text is null ? "" : string.Join('|', i.Text), i.Rule)).ToList();
        var first = Enumerable.Range(0, Math.Max(want.Count, got.Count)).FirstOrDefault(n => n >= want.Count || n >= got.Count || want[n] != got[n], -1);
        return (want.Count, first < 0 ? null
            : $"{want.Count} (game) / {got.Count} items, first difference at {first}: {(first < want.Count ? want[first] : null)} / {(first < got.Count ? got[first] : null)}");
    }

    private static string Line(string kind, double x, double y, double a, double? s, double? h, double? z, string text, bool rule) =>
        string.Create(CultureInfo.InvariantCulture, $"{kind} {x:R} {y:R} {a:R} s={s:R} h={h:R} z={z:R} {text} {rule}");

    private static double? Optional(JsonElement row, string name) =>
        row.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDouble() : null;

    private static bool Flag(JsonElement row, string name) => row.TryGetProperty(name, out var v) && Truthy(v);

    private static Point[] Points(JsonElement list) => [.. list.EnumerateArray().Select(p => new Point(p[0].GetDouble(), p[1].GetDouble()))];

    private static string Text(JsonElement row, string name) =>
        row.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString()! : "";

    private static double Number(JsonElement row, string name) =>
        row.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDouble() : 0;

    private static bool Truthy(JsonElement v) => v.ValueKind == JsonValueKind.True || (v.ValueKind == JsonValueKind.Number && v.GetDouble() != 0)
        || (v.ValueKind == JsonValueKind.String && v.GetString()!.Length > 0);
}
