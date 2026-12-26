using System.Collections.Concurrent;
using System.Diagnostics;
using System.Text.Json;
using Gde.Baker;
using Gde.World;

var options = args.Where(a => a.StartsWith("--")).Select(a => a.Split('=', 2)).ToDictionary(a => a[0], a => a.Length > 1 ? a[1] : "");
var paths = args.Where(a => !a.StartsWith("--")).ToArray();
if (paths.Length != 2)
{
    Console.Error.WriteLine("usage: Gde.Baker <built world directory with index.json> <output directory> [--province] [--only=key,key] [--game=<game directory>]");
    return 1;
}

var (input, output) = (paths[0], paths[1]);
var game = options.GetValueOrDefault("--game") ?? FindGame();
if (game is null) Console.Error.WriteLine("warning: game directory not found, no measured facade colours and no landmark models (use --game=)");
var clock = Stopwatch.StartNew();
// --province bakes the city and the whole province (index-provincie.json), else only the city tiles
var source = new Source(input, options.ContainsKey("--province"));
var tiles = source.Tiles.ToList();
if (options.TryGetValue("--only", out var only)) tiles = tiles.Where(t => only.Split(',').Contains(t.Key)).ToList();
var heights = source.Heights(source.Tiles);
var style = new Style(game);
var tower = game is null ? null : Model.Load(Path.Combine(game, "models", "martinitoren.glb"), 95);
var far = Path.Combine(output, "far");
Directory.CreateDirectory(far);
var horizon = new ConcurrentDictionary<(int, int), (BakedMesh Land, BakedMesh Water)>();

long buildings = 0, roads = 0, trees = 0, vertices = 0, bytes = 0, farBytes = 0;
var routeRoads = new List<(string, Point[][])>();
var sync = new Lock();

Parallel.ForEach(tiles, tile =>
{
    var tables = source.Read(tile, out var terrain);
    double originX = 330 + 1000.0 * tile.I, originY = 75 + 1000.0 * tile.J;
    var baker = new TileBaker(originX, originY, terrain, heights, style, tower);
    baker.Bake(tables);
    horizon[(tile.I, tile.J)] = baker.Horizon(tables);

    var path = Path.Combine(output, tile.Key + ".gtl");
    BakedTileFile.Write(path, baker.Cells);
    var farPath = Path.Combine(far, tile.Key + ".gtl");
    BakedTileFile.Write(farPath, [baker.Far()]);

    // the drive test stays in and around the city, where the route has to start
    var drivable = new List<Point[]>();
    if (tile.City && tables.TryGetValue(Gdt.Roads, out var rd))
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

var horizonBytes = WriteHorizon(Path.Combine(output, "horizon"), horizon);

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
    buildingRowsInIndex = source.ExpectedBuildings,
    roads,
    trees,
    roadProfiles = heights.Count,
    measuredFacades = style.Landmarks,
    towerModel = tower is not null,
    routePoints = manifest.Route.Count,
    verticesBeforeIndexing = vertices,
    megabytes = Math.Round(bytes / 1048576.0, 1),
    farMegabytes = Math.Round(farBytes / 1048576.0, 1),
    horizonMegabytes = Math.Round(horizonBytes / 1048576.0, 1),
    seconds = Math.Round(clock.Elapsed.TotalSeconds, 1),
    peakMemoryMb = Process.GetCurrentProcess().PeakWorkingSet64 / 1048576,
}));
return 0;

// one file per block of tiles, one cell with at most a land and a water mesh, positions relative to the block
static long WriteHorizon(string directory, IReadOnlyDictionary<(int, int), (BakedMesh Land, BakedMesh Water)> tiles)
{
    Directory.CreateDirectory(directory);
    const int size = BakedTileFile.HorizonBlock;
    static int Block(int i) => (int)Math.Floor(i / (double)size);
    long bytes = 0;
    Parallel.ForEach(tiles.GroupBy(t => (X: Block(t.Key.Item1), Y: Block(t.Key.Item2))), block =>
    {
        var land = new BakedMesh { Kind = MeshKind.Ground };
        var water = new BakedMesh { Kind = MeshKind.Water };
        foreach (var ((i, j), meshes) in block.OrderBy(t => t.Key))
        {
            var shift = new System.Numerics.Vector3(1000 * (i - size * block.Key.X), 0, 1000 * (j - size * block.Key.Y));
            foreach (var (from, to) in new[] { (meshes.Land, land), (meshes.Water, water) })
            {
                to.Positions.AddRange(from.Positions.Select(p => p + shift));
                to.Normals.AddRange(from.Normals);
                to.Colors.AddRange(from.Colors);
                to.Uvs.AddRange(from.Uvs);
            }
        }
        var path = Path.Combine(directory, $"{block.Key.X}_{block.Key.Y}.gtl");
        BakedTileFile.Write(path, [new BakedCell { Meshes = new[] { land, water }.Where(m => m.Positions.Count > 0).ToList() }]);
        Interlocked.Add(ref bytes, new FileInfo(path).Length);
    });
    return bytes;
}

static string? FindGame()
{
    for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        if (File.Exists(Path.Combine(dir.FullName, "game", "models", "martinitoren.glb"))) return Path.Combine(dir.FullName, "game");
    return null;
}
