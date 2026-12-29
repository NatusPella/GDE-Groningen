using System.IO.Compression;
using System.Text;
using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// What stands along the roads in the BGT and the built world does not keep: noise screens and the lamp posts
/// along motorways and trunk roads. Read from a BGT download that is already on disk (data/cache/bgt, nothing is
/// fetched) into data-src/roads/roadside.json, in world metres. Run "Gde.Baker roadside [bgt] [world] [out]".
/// </summary>
internal static class RoadsideExport
{
    private const double Reach = 14, Cell = 40;

    public static void Run(string bgt, string world, string output)
    {
        var roads = BigRoads(world);
        var screens = new List<double[][]>();
        var lamps = new List<double[]>();
        foreach (var layer in new[] { "scheiding", "paal" })
            foreach (var file in Directory.EnumerateFiles(Path.Combine(bgt, layer), "*.json.gz").Order(StringComparer.Ordinal))
            {
                using var stream = new GZipStream(File.OpenRead(file), CompressionMode.Decompress);
                using var json = JsonDocument.Parse(stream);
                foreach (var feature in json.RootElement.GetProperty("features").EnumerateArray())
                {
                    var kind = feature.GetProperty("f").GetString();
                    var lamp = feature.TryGetProperty("pv", out var pv) && pv.ValueKind == JsonValueKind.String && pv.GetString() == "lichtmast";
                    if (kind != "geluidsscherm" && !lamp) continue;
                    var points = feature.GetProperty("p")[0].EnumerateArray().Select(p => new[] { Round(p[0]), Round(p[1]) }).ToArray();
                    var centre = new[] { points.Average(p => p[0]), points.Average(p => p[1]) };
                    if (kind == "geluidsscherm") { if (points.Length > 1) screens.Add(points); }
                    else if (NearRoad(roads, centre[0], centre[1])) lamps.Add(points[0]);
                }
            }
        static double[][] Sorted(List<double[]> list) => [.. list.OrderBy(p => p[0]).ThenBy(p => p[1])];
        var data = new
        {
            source = "BGT (PDOK, CC0): scheiding geluidsscherm, paal lichtmast",
            screens = screens.OrderBy(s => s[0][0]).ThenBy(s => s[0][1]).ToArray(),
            lamps = Sorted(lamps),
        };
        File.WriteAllText(output, JsonSerializer.Serialize(data), new UTF8Encoding(false));
        Console.WriteLine($"roadside: {screens.Count} screens, {lamps.Count} lamps");
    }

    private static double Round(JsonElement e) => Math.Round(e.GetDouble(), 1);

    private static bool NearRoad(Dictionary<(int, int), List<(Point A, Point B, double Half)>> roads, double x, double y)
    {
        if (!roads.TryGetValue(((int)Math.Floor(x / Cell), (int)Math.Floor(y / Cell)), out var list)) return false;
        foreach (var (a, b, half) in list)
        {
            double dx = b.X - a.X, dy = b.Y - a.Y, length = dx * dx + dy * dy;
            var t = length > 0 ? Math.Clamp(((x - a.X) * dx + (y - a.Y) * dy) / length, 0, 1) : 0;
            var reach = half + Reach;
            if (Math.Pow(a.X + dx * t - x, 2) + Math.Pow(a.Y + dy * t - y, 2) <= reach * reach) return true;
        }
        return false;
    }

    private static Dictionary<(int, int), List<(Point, Point, double)>> BigRoads(string world)
    {
        var source = new Source(world);
        var grid = new Dictionary<(int, int), List<(Point, Point, double)>>();
        foreach (var tile in source.Tiles)
        {
            if (!source.Read(tile, out _).TryGetValue(Gdt.Roads, out var t)) continue;
            for (var r = 0; r < t.Rows; r++)
            {
                if (t.Text("type", r) is not ("motorway" or "trunk" or "motorway_link" or "trunk_link")) continue;
                var points = t.Points("pts", r);
                var half = t.Number("width", r, 4) / 2;
                for (var i = 1; i < points.Length; i++)
                {
                    Point a = points[i - 1], b = points[i];
                    for (var x = (int)Math.Floor((Math.Min(a.X, b.X) - 25) / Cell); x <= (int)Math.Floor((Math.Max(a.X, b.X) + 25) / Cell); x++)
                    for (var y = (int)Math.Floor((Math.Min(a.Y, b.Y) - 25) / Cell); y <= (int)Math.Floor((Math.Max(a.Y, b.Y) + 25) / Cell); y++)
                    {
                        if (!grid.TryGetValue((x, y), out var list)) grid[(x, y)] = list = [];
                        list.Add((a, b, half));
                    }
                }
            }
        }
        return grid;
    }
}
