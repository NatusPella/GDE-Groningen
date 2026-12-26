using System.Diagnostics;
using System.Text.Json;
using Gde.Baker;
using Gde.World;

if (args.Length != 2)
{
    Console.Error.WriteLine("usage: Gde.Baker <built world directory with index.json> <output directory>");
    return 1;
}

var (input, output) = (args[0], args[1]);
var clock = Stopwatch.StartNew();
using var index = JsonDocument.Parse(File.ReadAllText(Path.Combine(input, "index.json")));
var root = index.RootElement;
var packs = root.GetProperty("packs");
var tiles = root.GetProperty("tiles");
Directory.CreateDirectory(output);

var entries = new List<BakedTileEntry>();
var route = new Route();
long buildings = 0, roads = 0, trees = 0, vertices = 0, bytes = 0, expectedBuildings = 0;

foreach (var keyElement in root.GetProperty("cityTiles").EnumerateArray())
{
    var key = keyElement.GetString()!;
    var tile = tiles.GetProperty(key);
    var (i, j) = (tile.GetProperty("i").GetInt32(), tile.GetProperty("j").GetInt32());
    var pack = packs.GetProperty(tile.GetProperty("pack").GetString()!).GetProperty("file").GetString()!;
    var blob = new byte[tile.GetProperty("len").GetInt32()];
    using (var f = File.OpenRead(Path.Combine(input, pack)))
    {
        f.Position = tile.GetProperty("off").GetInt64();
        f.ReadExactly(blob);
    }
    var tables = Gdt.ReadTile(blob);
    double originX = 330 + 1000.0 * i, originY = 75 + 1000.0 * j;
    var baker = new TileBaker(originX, originY);
    bool Inside(Point p) => p.X >= originX && p.X < originX + 1000 && p.Y >= originY && p.Y < originY + 1000;
    baker.Ground();

    if (tile.GetProperty("n").TryGetProperty("buildings", out var expected)) expectedBuildings += expected.GetInt32();
    if (tables.TryGetValue(Gdt.Buildings, out var b))
    {
        buildings += b.Rows;
        // a shape is written into every tile it touches; only the tile of its first point draws it
        for (var r = 0; r < b.Rows; r++)
            if (b.Points("pts", r) is [var first, ..] && Inside(first)) baker.Building(b, r);
    }
    if (tables.TryGetValue(Gdt.Green, out var g))
        for (var r = 0; r < g.Rows; r++)
            if (g.Points("pts", r) is [var first, ..] && Inside(first)) baker.Area(g, r, MeshKind.Ground, -0.15f, TileBaker.Rgb(0x6f, 0x93, 0x4a));
    if (tables.TryGetValue(Gdt.Water, out var w))
        for (var r = 0; r < w.Rows; r++)
            if (w.Points("pts", r) is [var first, ..] && Inside(first)) baker.Area(w, r, MeshKind.Water, -0.05f, TileBaker.Rgb(0x3d, 0x6f, 0x8e));
    if (tables.TryGetValue(Gdt.Roads, out var rd))
    {
        roads += rd.Rows;
        for (var r = 0; r < rd.Rows; r++)
        {
            var points = rd.Points("pts", r);
            if (points.Length == 0 || !Inside(points[0])) continue;
            baker.Road(rd, r);
            if (rd.Text("cat", r) is "major" or "normal" && rd.Get("tunnel", r) is not true) route.Add(points);
        }
    }
    if (tables.TryGetValue(Gdt.Trees, out var tr))
        for (var r = 0; r < tr.Rows; r++)
        {
            if (tr.Points("p", r) is not [var p, ..] || !Inside(p)) continue;
            trees++;
            baker.Instance(InstanceKind.Tree, p, (float)tr.Number("h", r, 120) / 120, (float)(tr.Number("g", r, r) % 6.28));
        }
    if (tables.TryGetValue(Gdt.Furniture, out var fu))
        for (var r = 0; r < fu.Rows; r++)
            if (fu.Text("k", r) == "lamp" && fu.Points("pts", r) is [var p, ..] && Inside(p)) baker.Instance(InstanceKind.Lamp, p, 1, 0);

    var path = Path.Combine(output, key + ".gtl");
    BakedTileFile.Write(path, baker.Cells);
    bytes += new FileInfo(path).Length;
    vertices += baker.Cells.Sum(c => c.Meshes.Sum(m => (long)m.Positions.Count));
    entries.Add(new BakedTileEntry(key, i, j));
}

var manifest = new BakedManifest(entries, route.Drive(8000));
File.WriteAllText(Path.Combine(output, "manifest.json"), JsonSerializer.Serialize(manifest));
Console.WriteLine(JsonSerializer.Serialize(new
{
    tiles = entries.Count,
    buildingRows = buildings,
    buildingRowsInIndex = expectedBuildings,
    roads,
    trees,
    routePoints = manifest.Route.Count,
    vertices,
    megabytes = Math.Round(bytes / 1048576.0, 1),
    seconds = Math.Round(clock.Elapsed.TotalSeconds, 1),
    peakMemoryMb = Process.GetCurrentProcess().PeakWorkingSet64 / 1048576,
}));
return 0;
