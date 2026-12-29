using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// Runs StreetDetail on the input that street_detail_reference.mjs gave to game/js/streetdetail.js and holds the items
/// against what the game made: the same kinds, order and numbers, without tolerance.
/// </summary>
internal static class StreetDetailCompare
{
    public static int Run(string file)
    {
        int tiles = 0, items = 0, bad = 0;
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
            var first = Enumerable.Range(0, Math.Max(want.Count, made.Count)).FirstOrDefault(n => n >= want.Count || n >= made.Count || want[n] != made[n], -1);
            if (first < 0) continue;
            bad++;
            if (bad <= 5)
                Console.WriteLine($"tile {t.GetProperty("key").GetString()}: {want.Count} (game) / {made.Count} items, first difference at {first}: "
                    + $"{(first < want.Count ? want[first] : null)} / {(first < made.Count ? made[first] : null)}");
        }
        Console.WriteLine($"street detail: {tiles} tiles, {items} items, {bad} tiles differ");
        return bad == 0 && tiles > 0 ? 0 : 1;
    }

    private static Point[] Points(JsonElement list) => [.. list.EnumerateArray().Select(p => new Point(p[0].GetDouble(), p[1].GetDouble()))];

    private static string Text(JsonElement row, string name) =>
        row.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString()! : "";

    private static double Number(JsonElement row, string name) =>
        row.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDouble() : 0;

    private static bool Truthy(JsonElement v) => v.ValueKind == JsonValueKind.True || (v.ValueKind == JsonValueKind.Number && v.GetDouble() != 0)
        || (v.ValueKind == JsonValueKind.String && v.GetString()!.Length > 0);
}
