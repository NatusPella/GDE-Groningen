using System.Diagnostics;
using System.Text.Json;
using Gde.Baker;
using Gde.World;

var options = args.Where(a => a.StartsWith("--")).Select(a => a.Split('=', 2)).ToDictionary(a => a[0], a => a.Length > 1 ? a[1] : "");
var paths = args.Where(a => !a.StartsWith("--")).ToArray();
if (paths.Length != 2)
{
    Console.Error.WriteLine("usage: Gde.Baker <built world directory with index.json> <output directory> [--all] [--only=key,key] [--game=<game directory>]");
    return 1;
}

var (input, output) = (paths[0], paths[1]);
var game = options.GetValueOrDefault("--game") ?? FindGame();
if (game is null) Console.Error.WriteLine("warning: game directory not found, no measured facade colours and no landmark models (use --game=)");
var clock = Stopwatch.StartNew();
var source = new Source(input);
// --all bakes every tile of the world (the whole province), else the city tiles
var tiles = source.Tiles.Where(t => options.ContainsKey("--all") || source.City.Contains(t.Key)).ToList();
if (options.TryGetValue("--only", out var only)) tiles = tiles.Where(t => only.Split(',').Contains(t.Key)).ToList();
var heights = source.Heights(source.Tiles);
var style = new Style(game);
var tower = game is null ? null : Model.Load(Path.Combine(game, "models", "martinitoren.glb"), 95);
var far = Path.Combine(output, "far");
Directory.CreateDirectory(far);

long buildings = 0, roads = 0, trees = 0, vertices = 0, bytes = 0, farBytes = 0;
var routeRoads = new List<(string, Point[][])>();
var sync = new Lock();

Parallel.ForEach(tiles, tile =>
{
    var tables = source.Read(tile, out var terrain);
    double originX = 330 + 1000.0 * tile.I, originY = 75 + 1000.0 * tile.J;
    var baker = new TileBaker(originX, originY, terrain, heights, style, tower);
    baker.Bake(tables);

    var path = Path.Combine(output, tile.Key + ".gtl");
    BakedTileFile.Write(path, baker.Cells);
    var farPath = Path.Combine(far, tile.Key + ".gtl");
    BakedTileFile.Write(farPath, [baker.Far()]);

    var drivable = new List<Point[]>();
    if (tables.TryGetValue(Gdt.Roads, out var rd))
        for (var r = 0; r < rd.Rows; r++)
        {
            var points = rd.Points("pts", r);
            if (points.Length == 0 || points[0].X < originX || points[0].X >= originX + 1000 || points[0].Y < originY || points[0].Y >= originY + 1000) continue;
            if (rd.Text("cat", r) is not ("major" or "normal") || rd.Get("tunnel", r) is true) continue;
            // the drive test keeps to street level
            if (heights.TryGetValue((long)rd.Number("gid", r, -1), out var profile) && profile.Z.Any(z => Math.Abs(z) > 0.5)) continue;
            drivable.Add(points);
        }

    lock (sync)
    {
        if (tables.TryGetValue(Gdt.Buildings, out var b)) buildings += b.Rows;
        if (tables.TryGetValue(Gdt.Roads, out var roadTable)) roads += roadTable.Rows;
        trees += baker.Trees_;
        bytes += new FileInfo(path).Length;
        farBytes += new FileInfo(farPath).Length;
        vertices += baker.Cells.Sum(c => c.Meshes.Sum(m => (long)m.Positions.Count));
        routeRoads.Add((tile.Key, drivable.ToArray()));
    }
});

// added in a fixed order, so the route does not depend on which thread finished first
var route = new Route();
foreach (var (_, list) in routeRoads.OrderBy(t => t.Item1, StringComparer.Ordinal))
    foreach (var points in list) route.Add(points);
var manifest = new BakedManifest(tiles.Select(t => new BakedTileEntry(t.Key, t.I, t.J)).ToList(), route.Drive(8000));
File.WriteAllText(Path.Combine(output, "manifest.json"), JsonSerializer.Serialize(manifest));
Console.WriteLine(JsonSerializer.Serialize(new
{
    tiles = tiles.Count,
    buildingRows = buildings,
    buildingRowsInIndex = source.ExpectedBuildings(tiles),
    roads,
    trees,
    roadProfiles = heights.Count,
    measuredFacades = style.Landmarks,
    towerModel = tower is not null,
    routePoints = manifest.Route.Count,
    verticesBeforeIndexing = vertices,
    megabytes = Math.Round(bytes / 1048576.0, 1),
    farMegabytes = Math.Round(farBytes / 1048576.0, 1),
    seconds = Math.Round(clock.Elapsed.TotalSeconds, 1),
    peakMemoryMb = Process.GetCurrentProcess().PeakWorkingSet64 / 1048576,
}));
return 0;

static string? FindGame()
{
    for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        if (File.Exists(Path.Combine(dir.FullName, "game", "models", "martinitoren.glb"))) return Path.Combine(dir.FullName, "game");
    return null;
}
