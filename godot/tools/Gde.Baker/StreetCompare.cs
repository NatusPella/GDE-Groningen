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
        int tiles = 0, items = 0, bad = 0, furniture = 0, badFurniture = 0, clutter = 0, badClutter = 0;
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
            var (records, clutterDifference) = Clutter(t);
            clutter += records;
            if (clutterDifference is not null && ++badClutter <= 5) Console.WriteLine($"clutter of tile {t.GetProperty("key").GetString()}: {clutterDifference}");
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
        Console.WriteLine($"street clutter: {tiles} tiles, {clutter} records, {badClutter} tiles differ");
        return bad == 0 && badFurniture == 0 && badClutter == 0 && tiles > 0 ? 0 : 1;
    }

    private static (int Count, string? Difference) Clutter(JsonElement t)
    {
        double x0 = t.GetProperty("x0").GetDouble(), y0 = t.GetProperty("y0").GetDouble();
        var map = new InputMap(t);
        var got = new List<string>();
        foreach (var (cx, cy) in StreetClutter.CellsOf(x0, y0, 1000))
            got.AddRange(StreetClutter.Cell(map, cx, cy).Select(r => Row(r.Kind, r.X, r.Y, r.H, r.Yaw, r.Scale)));
        var want = t.GetProperty("clutter").EnumerateArray()
            .Select(r => Row(r[0].GetString()!, r[1].GetDouble(), r[2].GetDouble(), (float)r[3].GetDouble(), (float)r[4].GetDouble(), (float)r[5].GetDouble())).ToList();
        var first = Enumerable.Range(0, Math.Max(want.Count, got.Count)).FirstOrDefault(n => n >= want.Count || n >= got.Count || want[n] != got[n], -1);
        return (want.Count, first < 0 ? null
            : $"{want.Count} (game) / {got.Count} records, first difference at {first}: {(first < want.Count ? want[first] : null)} / {(first < got.Count ? got[first] : null)}");
    }

    // -0 and 0 are the same number in the game
    private static string Row(string kind, double x, double y, float h, float yaw, float scale) =>
        string.Create(CultureInfo.InvariantCulture, $"{kind} {x:R} {y:R} {h + 0f:R} {yaw + 0f:R} {scale:R}");

    /// <summary>The map of street_reference.mjs: everything whose box touches the question, in the order of the rows.</summary>
    private sealed class InputMap : IStreetMap
    {
        private readonly List<StreetRoad> _roads;
        private readonly List<StreetShape> _water, _buildings;
        private readonly Point[] _trees;

        public InputMap(JsonElement t)
        {
            _roads = [.. t.GetProperty("roads").EnumerateArray().Select(r => new StreetRoad
            {
                Points = Points(r.GetProperty("pts")), Cat = Text(r, "cat"), Type = Text(r, "type"), Width = Number(r, "width"),
                Bridge = Flag(r, "bridge"), Tunnel = Flag(r, "tunnel"), Movable = Flag(r, "movable"), Bus = Flag(r, "bus"),
                Z = r.TryGetProperty("z", out var z) && z.ValueKind == JsonValueKind.Array ? [.. z.EnumerateArray().Select(v => v.GetDouble())] : null,
            })];
            _water = [.. t.GetProperty("water").EnumerateArray().Select(w => new StreetShape { Points = Points(w.GetProperty("pts")), Kind = Text(w, "kind") })];
            _buildings = [.. t.GetProperty("buildings").EnumerateArray().Select(w => new StreetShape { Points = Points(w.GetProperty("pts")) })];
            _trees = Points(t.GetProperty("allTrees"));
            Horeca = [.. t.GetProperty("horeca").EnumerateArray().Select(h => new Point(Number(h, "x"), Number(h, "y")))];
            Neighbourhoods = [.. t.GetProperty("neighbourhoods").EnumerateArray().Select(h => (Text(h, "name"), Number(h, "x"), Number(h, "y")))];
        }

        public IReadOnlyList<Point> Horeca { get; }
        public IReadOnlyList<(string Name, double X, double Y)> Neighbourhoods { get; }

        private static bool Touches((double MinX, double MinY, double MaxX, double MaxY) b, double x, double y, double r) =>
            b.MaxX >= x - r && b.MinX <= x + r && b.MaxY >= y - r && b.MinY <= y + r;

        public IReadOnlyList<StreetRoad> RoadsNear(double x, double y, double r) => _roads.FindAll(o => Touches(o.Box, x, y, r));
        public IReadOnlyList<StreetShape> WaterNear(double x, double y, double r) => _water.FindAll(o => Touches(o.Box, x, y, r));
        public IReadOnlyList<StreetShape> BuildingsNear(double x, double y, double r) => _buildings.FindAll(o => Touches(o.Box, x, y, r));
        public IReadOnlyList<Point> TreesNear(double x, double y, double r) =>
            [.. _trees.Where(t => t.X >= x - r && t.X <= x + r && t.Y >= y - r && t.Y <= y + r)];
        public bool OffStreetLevel(double x, double y) => false;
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

    /// <summary>JavaScript truthiness of a value of a tile row.</summary>
    public static bool Truthy(object? value) => value switch
    {
        null => false,
        bool b => b,
        double d => d != 0,
        string t => t.Length > 0,
        JsonElement { ValueKind: JsonValueKind.Object or JsonValueKind.Array } => true,
        JsonElement e => Truthy(e),
        _ => true,
    };

    private static bool Truthy(JsonElement v) => v.ValueKind == JsonValueKind.True || (v.ValueKind == JsonValueKind.Number && v.GetDouble() != 0)
        || (v.ValueKind == JsonValueKind.String && v.GetString()!.Length > 0);
}
