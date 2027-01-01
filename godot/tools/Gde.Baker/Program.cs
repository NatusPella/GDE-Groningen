using System.Collections.Concurrent;
using System.Diagnostics;
using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Baker;
using Gde.World;

// the parts of the scenery file the baker makes itself, on their own (to compare or inspect)
if (args is ["scenery", var oneWorld, var sceneryFile])
{
    SceneryExport.Complete(sceneryFile, oneWorld, FindGame() ?? throw new InvalidOperationException("game directory not found"));
    return 0;
}

// the street furniture, detail and clutter on their own (StreetExport.cs)
if (args is ["street", var streetWorld, var streetOne, var streetFile])
{
    StreetExport.Write(streetFile, streetWorld, streetOne, FindGame() ?? throw new InvalidOperationException("game directory not found"));
    return 0;
}

// the traffic signs, place boards and fortress decor on their own (SignExport.cs, to compare with the script of before the port)
if (args is ["signs", var signWorld, var signOne, var signFile, .. var signOptions])
{
    SignExport.Write(signFile, signWorld, signOne, FindGame() ?? throw new InvalidOperationException("game directory not found"),
        signOptions.Contains("--first-block-junctions"), thin: !signOptions.Contains("--unthinned"));
    return 0;
}

if (args is ["compare-signs", var expectedSigns, var madeSigns, .. var knownSigns]) return SignCompare.Run(expectedSigns, madeSigns, knownSigns.FirstOrDefault());

// StreetDetail.cs and StreetFurniture.cs against the game modules on the same rows (street_reference.mjs)
if (args is ["compare-street-rules", var streetCases]) return StreetCompare.Run(streetCases);

// data-src/roads from an OpenStreetMap extract that is on disk already (OsmRoadFeatures.cs)
if (args is ["osm-roads", var extract, var features])
{
    OsmRoadFeatures.Run(extract, features);
    return 0;
}

// what stands along the roads, from a BGT download that is on disk already (RoadsideExport.cs)
if (args is ["roadside", var bgt, var roadWorld, var roadsideFile])
{
    RoadsideExport.Run(bgt, roadWorld, roadsideFile);
    return 0;
}

// do the baked tiles hold the noise screens (ScreenAudit.cs)
if (args is ["screen-audit", var screenWorld, var screenBaked]) return ScreenAudit.Run(screenWorld, screenBaked);

// grass above the paving and sign posts on a carriageway, over the whole baked world (SurfaceAudit.cs)
if (args is ["surface-audit", var surfaceWorld, .. var surfaceOptions])
    return SurfaceAudit.Run(surfaceWorld, surfaceOptions.FirstOrDefault(a => a.StartsWith("--scenery="))?["--scenery=".Length..],
        surfaceOptions.FirstOrDefault(a => a.StartsWith("--only="))?["--only=".Length..].Split(',').ToHashSet(StringComparer.Ordinal),
        surfaceOptions.FirstOrDefault(a => a.StartsWith("--out="))?["--out=".Length..],
        surfaceOptions.FirstOrDefault(a => a.StartsWith("--baked="))?["--baked=".Length..]);

// the last step of the world build: ground colour, paving and fences into the built world (WorldExport.cs)
if (args is ["ground", var groundWorld])
{
    Gde.Baker.WorldExport.Ground(groundWorld);
    return 0;
}

// the first step of the bake: the two indices of the built world become the one world (WorldExport.cs)
if (args is ["world", var built, var merged])
{
    WorldExport.Run(built, merged, FindGame() ?? throw new InvalidOperationException("game directory not found"));
    return 0;
}

// the details on their own, or some parts of them: to look at what they give
if (args is ["detail-parts", var world, var file, .. var chosen])
{
    var written = DetailParts.Write(world, FindGame() ?? throw new InvalidOperationException("game directory not found"), file, file + ".flats.json", file + ".rotors.json",
        chosen.Length > 0 ? chosen[0].Split(',') : null);
    Console.WriteLine(string.Join(", ", written.Counts.Select(c => $"{c.Key} {c.Value}")));
    return 0;
}

// the C# port of the interiors against a trace of the JavaScript game (tools/interior-bake/trace.mjs)
if (args is ["interior-check", var trace]) return Gde.Baker.Interiors.Check.Run(trace);
// where the safehouses and terraces stand (PlaceSpots.cs)
if (args is ["place-spots", var spotWorld, var placesData]) return PlaceSpots.Run(spotWorld, placesData);
// every door against the meshes on screen (DoorAudit.cs)
if (args is ["door-audit", var auditWorld, .. var auditOptions])
    return DoorAudit.Run(auditWorld, auditOptions.FirstOrDefault(a => a.StartsWith("--out="))?["--out=".Length..],
        auditOptions.FirstOrDefault(a => a.StartsWith("--only="))?["--only=".Length..].Split(',').ToHashSet(StringComparer.Ordinal));
// the interiors of the one world: every building, shapes.bin and halls.bin
if (args is ["interiors", var interiorWorld, var interiorOut, .. var area])
    return Gde.Baker.Interiors.InteriorBake.Run(interiorWorld, interiorOut, FindGame() ?? throw new InvalidOperationException("game directory not found"),
        area.FirstOrDefault(a => a.StartsWith("--only="))?["--only=".Length..].Split(',').ToHashSet(StringComparer.Ordinal));
// the hand made halls, the flat of Tammo and Tessa and the house of Beppe: halls.bin
if (args is ["halls", var hallWorld, var hallOut, .. var hallReference])
    return Gde.Baker.Halls.HallsBake.Run(hallWorld, hallOut, FindGame() ?? throw new InvalidOperationException("game directory not found"), hallReference.FirstOrDefault());

// the model builders against the frozen models (Models/ModelCheck.cs)
if (args is ["models", ..])
{
    var flags = args.Skip(1).Select(a => a.Split('=', 2)).ToDictionary(a => a[0], a => a.Length > 1 ? a[1] : "");
    var frozen = flags.GetValueOrDefault("--landmarks")
        ?? DataSrc.Landmarks(FindGame() ?? throw new InvalidOperationException("game directory not found"), "landmarks.bin");
    return Gde.Baker.Models.ModelCheck.Run(frozen, flags.GetValueOrDefault("--only"), flags.ContainsKey("--list"));
}

// the horizon blocks on their own: minutes instead of a whole bake, for work on the skyline
if (args is ["horizon", var horizonWorld, var horizonOut, .. var horizonArea])
{
    var from = new Source(horizonWorld);
    var rulesGame = FindGame() ?? throw new InvalidOperationException("game directory not found");
    var (roadHeights, terrainRasters) = from.Heights(from.Tiles);
    var bridges = Viaducts.Fill(from, roadHeights);
    var facadeRules = new BuildingRules(rulesGame);
    var waterFile = DataSrc.Shared(rulesGame, "vaarnet_fixes.json");
    IReadOnlyList<Gde.World.WaterPatch> waterPatches = File.Exists(waterFile) ? WaterFixes.Read(waterFile) : [];
    Directory.CreateDirectory(horizonOut);
    var landmarkModels = LoadLandmarks(null, rulesGame, horizonOut);
    var only2 = horizonArea.FirstOrDefault(a => a.StartsWith("--only="))?["--only=".Length..].Split(',').ToHashSet(StringComparer.Ordinal);
    // for the sea, which no table of the tiles holds
    var parts = LoadDetails(rulesGame, horizonArea.FirstOrDefault(a => a.StartsWith("--js-world="))?["--js-world=".Length..] ?? horizonWorld, horizonOut);
    var blocks = new ConcurrentDictionary<(int, int), (BakedMesh Land, BakedMesh Water)>();
    Parallel.ForEach(from.Tiles.Where(t => only2 is null || only2.Contains(t.Key)), new ParallelOptions { MaxDegreeOfParallelism = 4 }, tile =>
    {
        var tables = from.Read(tile, out var terrain);
        var photo = from.Section(tile, GroundCover.PhotoBlob);
        var baker = new TileBaker(330 + 1000.0 * tile.I, 75 + 1000.0 * tile.J, terrain, roadHeights, facadeRules, landmarkModels, null!, parts, terrainRasters)
        { Photo = photo is null ? null : GroundCover.Colour(photo, EeldeRunway.Around(tile.I, tile.J)), Decks = bridges, Patches = waterPatches };
        baker.ReadForHorizon(tables);
        blocks[(tile.I, tile.J)] = baker.Horizon(tables);
    });
    Console.WriteLine($"horizon {WriteHorizon(Path.Combine(horizonOut, "horizon"), blocks) / 1048576.0:0.0} MB from {blocks.Count} tiles");
    return 0;
}

var options = args.Where(a => a.StartsWith("--")).Select(a => a.Split('=', 2)).ToDictionary(a => a[0], a => a.Length > 1 ? a[1] : "");
var paths = args.Where(a => !a.StartsWith("--")).ToArray();
if (paths.Length != 2)
{
    Console.Error.WriteLine("usage: Gde.Baker <world of the step \"world\"> <output directory> --js-world=<built world of the JavaScript game> [--only=key,key] [--game=<game directory>] [--landmarks=<frozen landmark models>] [--scenery=<file of scenery_export.mjs>]");
    return 1;
}

var (input, output) = (paths[0], paths[1]);
var game = options.GetValueOrDefault("--game") ?? FindGame();
if (game is null) Console.Error.WriteLine("warning: game directory not found, no measured facade colours (use --game=)");
var clock = Stopwatch.StartNew();
var source = new Source(input);
// the exporters run the rules of the JavaScript game, so they read its own build of the world
var jsWorld = options.GetValueOrDefault("--js-world") ?? input;
var tiles = source.Tiles.ToList();
var present = source.Tiles.Select(t => (t.I, t.J)).ToHashSet();
// --only is a test area for a developer: the same code and output, only fewer tiles, and the manifest says so
if (options.TryGetValue("--only", out var only)) tiles = tiles.Where(t => only.Split(',').Contains(t.Key)).ToList();
var (heights, rasters) = source.Heights(source.Tiles);
var viaducts = Viaducts.Fill(source, heights);
var rules = new BuildingRules(game);
// the water the built world misses, as the game lays it at run time (WaterFixes)
var fixes = game is null ? null : DataSrc.Shared(game, "vaarnet_fixes.json");
var patches = fixes is not null && File.Exists(fixes) ? WaterFixes.Read(fixes) : [];
var far = Path.Combine(output, "far");
Directory.CreateDirectory(far);
var heroes = LoadLandmarks(options.GetValueOrDefault("--landmarks"), game, output);
var perrons = Stations.Perrons(new DetailMap(jsWorld), jsWorld);
heroes.AddPlatformSets(perrons);
// where the canopies stand, for the departure boards the game hangs under them (PlatformBoards.cs, #1740)
File.WriteAllText(Path.Combine(output, "platforms.json"), JsonSerializer.Serialize(PlatformSets.On(perrons.Select(r => (r.Id, r.Line)))
    .Select(p => new[] { Math.Round(p.X, 2), Math.Round(p.Y, 2), Math.Round(p.Z, 2), Math.Round(p.Angle, 3) })));
// the two large exports of the whole map read the world and nothing of each other: side by side
// the fuel stations: their canopies get a forecourt with pumps (Forecourts.cs), and one without a canopy gets a forecourt
// where there is room (ForecourtPlan.cs); the sheds of the garages stay clear of those
var fuelStations = game is null || !File.Exists(DataSrc.Place(game, "facilities.json")) ? []
    : new Facilities(game, [double.MinValue, double.MinValue, double.MaxValue, double.MaxValue], (_, _) => true).Of("fuel");
var forecourts = PlanForecourts(source, fuelStations, Path.Combine(output, "forecourts.json"));
var detailsTask = Task.Run(() => LoadDetails(game, jsWorld, output, forecourts));
var scenery = LoadScenery(options.GetValueOrDefault("--scenery"), game, jsWorld, input, output);
var details = detailsTask.GetAwaiter().GetResult();
// the parking bays along the street, in world metres: the kerb is flush there
var streetParking = game is null || !File.Exists(DataSrc.Place(game, "facilities.json")) ? []
    : new Facilities(game, [double.MinValue, double.MinValue, double.MaxValue, double.MaxValue], (_, _) => true)
        .Of("streetpark").Where(f => f.Outline is { Length: > 2 }).Select(f => f.Outline!).ToList();
var matrixFile = game is null ? null : DataSrc.Shared(game, "data", "msi_groningen.json");
var matrixPortals = new List<(double X, double Y)>();
if (matrixFile is not null && File.Exists(matrixFile))
{
    using var msi = System.Text.Json.JsonDocument.Parse(File.ReadAllText(matrixFile));
    matrixPortals.AddRange(msi.RootElement.GetProperty("portalen").EnumerateArray().Select(p => (p.GetProperty("x").GetDouble(), p.GetProperty("y").GetDouble())));
}
// where the land goes on beyond the province and the built world does not
var worldBorder = Gde.Places.BorderLines.Parse(File.ReadAllText(Path.Combine(input, "index.json"))).Border;
var horizon = new ConcurrentDictionary<(int, int), (BakedMesh Land, BakedMesh Water)>();

long treesInBuildings = 0, treesOverCuttings = 0;
long buildings = 0, roads = 0, trees = 0, vertices = 0, bytes = 0, farBytes = 0;
var routeRoads = new List<(string, Point[][])>();
var outerRoads = new List<(string, Point[][])>();
var photos = new ConcurrentDictionary<(int, int), byte[]>();
var shade = new ConcurrentDictionary<(int, int), List<(Point[] Ring, double Height)>>();
var sync = new Lock();
Directory.CreateDirectory(Path.Combine(output, "doors"));
Gde.Baker.Interiors.Spots? spots = null;
if (game is not null)
{
    using var index = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(input, "index.json")));
    spots = new(game, index.RootElement.GetProperty("tiles").EnumerateObject()
        .Where(t => t.Value.TryGetProperty("flags", out var flags) && (flags.GetInt32() & 4) != 0).Select(t => t.Name).ToHashSet(StringComparer.Ordinal));
}

Parallel.ForEach(tiles, tile =>
{
    var tables = source.Read(tile, out var terrain);
    double originX = 330 + 1000.0 * tile.I, originY = 75 + 1000.0 * tile.J;
    var photo = source.Section(tile, GroundCover.PhotoBlob);
    var colour = photo is null ? null : GroundCover.Colour(photo, EeldeRunway.Around(tile.I, tile.J));
    if (colour is not null) photos[(tile.I, tile.J)] = photo!;
    if (tables.TryGetValue(Gdt.Buildings, out var shading))
        shade[(tile.I, tile.J)] = TileBaker.Shading(shading);
    var baker = new TileBaker(originX, originY, terrain, heights, rules, heroes, scenery, details, rasters) { Photo = colour, Decks = viaducts, Patches = patches, Spots = spots, Features = RoadFeatures.Shipped, MatrixPortals = matrixPortals, Border = worldBorder, NeighbourTile = (i, j) => present.Contains((tile.I + i, tile.J + j)),
        Fuel = fuelStations.Where(f => f.X > originX - 100 && f.X < originX + 1100 && f.Y > originY - 100 && f.Y < originY + 1100)
            .Select(f => new System.Numerics.Vector2((float)(f.X - originX), (float)(f.Y - originY))).ToList(),
        Sites = forecourts.Made.Where(f => f.X > originX - 100 && f.X < originX + 1100 && f.Y > originY - 100 && f.Y < originY + 1100).ToList(),
        Paved = forecourts.Paved.Where(f => f.X > originX - 100 && f.X < originX + 1100 && f.Y > originY - 100 && f.Y < originY + 1100).ToList(),
        Drives = forecourts.Drives.Where(f => f.X0 > originX - 100 && f.X0 < originX + 1100 && f.Y0 > originY - 100 && f.Y0 < originY + 1100).ToList(),
        StreetParking = streetParking.Where(o => o[0].X > originX - 100 && o[0].X < originX + 1100 && o[0].Y > originY - 100 && o[0].Y < originY + 1100)
            .Select(o => o.Select(p => new System.Numerics.Vector2((float)(p.X - originX), (float)(p.Y - originY))).ToArray()).ToList() };
    baker.Bake(tables);
    horizon[(tile.I, tile.J)] = baker.Horizon(tables);

    var path = Path.Combine(output, tile.Key + ".gtl");
    BakedTileFile.Write(path, baker.Cells);
    var farPath = Path.Combine(far, tile.Key + ".gtl");
    BakedTileFile.Write(farPath, [baker.Far()]);
    DoorFile.Write(Path.Combine(output, "doors", tile.Key + ".bin"), baker.Doors);

    // the drive test stays round the middle, where the route has to start
    var drivable = new List<Point[]>();
    var core = WorldIndex.InCore(tile.I, tile.J);
    if ((core || tiles.Count < source.Tiles.Count) && tables.TryGetValue(Gdt.Roads, out var rd))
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
        treesInBuildings += baker.TreesInBuildings;
        treesOverCuttings += baker.TreesOverCuttings;
        bytes += new FileInfo(path).Length;
        farBytes += new FileInfo(farPath).Length;
        vertices += baker.Cells.Sum(c => c.Meshes.Sum(m => (long)m.Positions.Count));
        (core ? routeRoads : outerRoads).Add((tile.Key, drivable.ToArray()));
    }
});

// frozen models on footprints that moved would stand beside their building: say so instead of baking that
var (wanted, found) = heroes.Matched(tiles.Select(t => (t.I, t.J)).ToHashSet());
if (found < wanted * 0.99)
    throw new InvalidOperationException($"the landmark models no longer fit this world ({found} of {wanted} buildings found): run tools/Gde.Baker/hero_export.mjs again");

// second pass: a building just over the border shades this tile too
var ground = Path.Combine(output, "ground");
Directory.CreateDirectory(ground);
long groundTiles = 0, groundBytes = 0;
Parallel.ForEach(tiles, tile =>
{
    var near = new List<(Point[], double)>();
    for (var i = tile.I - 1; i <= tile.I + 1; i++)
    for (var j = tile.J - 1; j <= tile.J + 1; j++)
        if (shade.TryGetValue((i, j), out var list)) near.AddRange(list);
    var photo = photos.GetValueOrDefault((tile.I, tile.J));
    var cover = GroundCover.Combine(GroundCover.Occlusion(near, tile.I, tile.J), photo is null ? null : GroundCover.Colour(photo, EeldeRunway.Around(tile.I, tile.J)));
    var path = Path.Combine(ground, tile.Key + ".bin");
    if (cover is null)
    {
        File.Delete(path);
        return;
    }
    GroundCover.Write(path, cover);
    Interlocked.Increment(ref groundTiles);
    Interlocked.Add(ref groundBytes, new FileInfo(path).Length);
});

var horizonBytes = WriteHorizon(Path.Combine(output, "horizon"), horizon);

// added in a fixed order, so the route does not depend on which thread finished first
if (routeRoads.All(t => t.Item2.Length == 0)) routeRoads = outerRoads;
var route = new Route();
foreach (var (_, list) in routeRoads.OrderBy(t => t.Item1, StringComparer.Ordinal))
    foreach (var points in list) route.Add(points);
var manifest = new BakedManifest(tiles.Select(t => new BakedTileEntry(t.Key, t.I, t.J)).ToList(), route.DriveOrStand(8000, tiles[0].I, tiles[0].J), tiles.Count < source.Tiles.Count);
File.WriteAllText(Path.Combine(output, "manifest.json"), JsonSerializer.Serialize(manifest));
Console.WriteLine(JsonSerializer.Serialize(new
{
    tiles = tiles.Count,
    buildingRows = buildings,
    buildingRowsInIndex = source.ExpectedBuildings,
    details = details.Summary,
    roads,
    trees,
    treesInBuildings,
    treesOverCuttings,
    roadProfiles = heights.Count,
    viaductDips = viaducts.Filled,
    groundTiles,
    photoTiles = photos.Count,
    groundMegabytes = Math.Round(groundBytes / 1048576.0, 1),
    measuredFacades = rules.Landmarks,
    streetViewFacades = rules.StreetViews,
    listedBuildings = heroes.ListedCount,
    landmarkModels = heroes.Models.Count,
    landmarkModelsFromCode = heroes.FromCode,
    landmarkPlaces = heroes.Places,
    landmarkBuildings = $"{found} of {wanted}",
    scenery = scenery.Summary,
    routePoints = manifest.Route.Count,
    verticesBeforeIndexing = vertices,
    megabytes = Math.Round(bytes / 1048576.0, 1),
    farMegabytes = Math.Round(farBytes / 1048576.0, 1),
    horizonMegabytes = Math.Round(horizonBytes / 1048576.0, 1),
    seconds = Math.Round(clock.Elapsed.TotalSeconds, 1),
    memoryMb = Environment.WorkingSet / 1048576,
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
                to.Trims.AddRange(from.Trims);
            }
        }
        var path = Path.Combine(directory, $"{block.Key.X}_{block.Key.Y}.gtl");
        BakedTileFile.Write(path, [new BakedCell { Meshes = new[] { land, water }.Where(m => m.Positions.Count > 0).ToList() }]);
        Interlocked.Add(ref bytes, new FileInfo(path).Length);
    });
    return bytes;
}

// the landmark models are frozen data (ADR 0118); counts.json of that data goes with the bake, for the coverage test
static Heroes LoadLandmarks(string? file, string? game, string output)
{
    var counts = Path.GetFullPath(Path.Combine(output, "heroes.counts.json"));
    File.Delete(counts);
    file ??= game is null ? null : Path.GetFullPath(DataSrc.Landmarks(game, "landmarks.bin"));
    if (file is null || !File.Exists(file)) throw new InvalidOperationException("no landmark models (godot/data-src/landmarks; or pass --landmarks=)");
    if (File.Exists(file + ".counts.json")) File.Copy(file + ".counts.json", counts);
    return Heroes.Load(file);
}

// street furniture, signs, shop names and marinas, by the rules that were the JavaScript game's (StreetExport.cs,
// SignExport.cs, SceneryExport.cs)
static Scenery LoadScenery(string? file, string? game, string input, string world, string output)
{
    if (file is not null) return Scenery.Load(file);
    if (game is null) throw new InvalidOperationException("no street furniture, signs, shop names or marinas (game directory not found; pass --game= or --scenery=)");
    // beside the bake and not in the temp directory: there Windows has refused the write of a freshly built exe
    var export = Path.GetFullPath(Path.Combine(output, $"gde-scenery-{Path.GetRandomFileName()}.json"));
    Directory.CreateDirectory(output);
    try
    {
        // the signs into a file of their own and after the street furniture into the one file: both at once
        var signs = Task.Run(() => SignExport.Write(export + ".signs", input, world, game));
        StreetExport.Write(export, input, world, game);
        signs.GetAwaiter().GetResult();
        var both = JsonNode.Parse(File.ReadAllBytes(export))!.AsObject();
        foreach (var (name, value) in JsonNode.Parse(File.ReadAllBytes(export + ".signs"))!.AsObject()) both[name] = value?.DeepClone();
        File.WriteAllText(export, both.ToJsonString());
        SceneryExport.Complete(export, world, game);
        return Scenery.Load(export);
    }
    finally
    {
        File.Delete(export);
        File.Delete(export + ".street");
        File.Delete(export + ".signs");
    }
}

// platforms, horeca, parking, the sea and the rest of what no table of the tiles holds (DetailParts.cs)
// every fuel station gets a paved forecourt with a way in from the road: under its mapped canopy, or one made up where
// there is room; what gets none, or no way in, is listed with the reason
static ForecourtPlanned PlanForecourts(Source source, IReadOnlyList<Facility> stations, string list)
{
    var tiles = source.Tiles.ToDictionary(t => (t.I, t.J));
    var read = new Dictionary<(int, int), Dictionary<int, Table>>();
    var plan = new ForecourtPlanned([], [], []);
    var served = new List<(double X, double Y)>();
    var none = new List<object>();
    var unconnected = new List<object>();
    var mapped = 0;
    foreach (var station in stations.OrderBy(s => s.X).ThenBy(s => s.Y))
    {
        int i = (int)Math.Floor((station.X - 330) / 1000), j = (int)Math.Floor((station.Y - 75) / 1000);
        var ground = new Gde.Baker.ForecourtGround();
        var canopies = new List<ForecourtSite>();
        for (var a = i - 1; a <= i + 1; a++)
            for (var b = j - 1; b <= j + 1; b++)
            {
                if (!tiles.TryGetValue((a, b), out var tile)) continue;
                if (!read.TryGetValue((a, b), out var tables)) read[(a, b)] = tables = source.Read(tile, out _);
                ground.Add(tables);
                canopies.AddRange(TileBaker.CanopySites(tables, station.X, station.Y));
            }
        if (canopies.Count > 0)
        {
            mapped++;
            served.Add((station.X, station.Y));
            // a canopy can stand in two tiles, and two stations can share one
            var fresh = canopies.DistinctBy(c => (Math.Round(c.X), Math.Round(c.Y))).Where(c => !plan.Paved.Any(p => Math.Abs(p.X - c.X) < 1 && Math.Abs(p.Y - c.Y) < 1)).ToList();
            plan.Paved.AddRange(fresh);
            // one station, one set of ways in: from the canopy nearest the road
            var ways = fresh.Select(c => ForecourtPlan.Drives(c, ground)).Where(d => d.Count > 0).MinBy(d => d.Average(w => w.Length));
            if (ways is not null) plan.Drives.AddRange(ways);
            else if (fresh.Count > 0 && !fresh.Any(c => ForecourtPlan.Connected(c, ground))) unconnected.Add(new { x = Math.Round(station.X), y = Math.Round(station.Y) });
            continue;
        }
        // two points of one station close together share a forecourt
        if (served.Any(s => Math.Abs(s.X - station.X) < 30 && Math.Abs(s.Y - station.Y) < 30)) continue;
        var why = "outside the baked world";
        if (tiles.ContainsKey((i, j)) && ForecourtPlan.Find(station.X, station.Y, ground, station.Outline, out why) is { } site)
        {
            plan.Made.Add(site);
            plan.Paved.Add(site);
            plan.Drives.AddRange(ForecourtPlan.Drives(site, ground));
            served.Add((station.X, station.Y));
        }
        else none.Add(new { x = Math.Round(station.X), y = Math.Round(station.Y), why });
    }
    Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(list))!);
    var summary = new { stations = stations.Count, mapped, made = plan.Made.Count, without = none.Count, ways = plan.Drives.Count, unconnected = unconnected.Count };
    File.WriteAllText(list, JsonSerializer.Serialize(new { summary, none, unconnected, made = plan.Made, drives = plan.Drives }, new JsonSerializerOptions { WriteIndented = true }));
    Console.Error.WriteLine($"forecourts: {JsonSerializer.Serialize(summary)}");
    return plan;
}

static Details LoadDetails(string? game, string input, string output, ForecourtPlanned? forecourts = null)
{
    // the numbers of the bake, for the coverage test; a failed bake must not leave those of an earlier one
    var counts = Path.GetFullPath(Path.Combine(output, "details.counts.json"));
    File.Delete(counts);
    // beside the bake: see LoadScenery
    Directory.CreateDirectory(output);
    var file = Path.GetFullPath(Path.Combine(output, $"gde-details-{Path.GetRandomFileName()}.tmp"));
    try
    {
        var parts = DetailParts.Write(input, game ?? throw new InvalidOperationException("game directory not found"), file,
            Path.GetFullPath(Path.Combine(output, "flats.json")), Path.GetFullPath(Path.Combine(output, "rotors.json")), forecourts: forecourts);
        parts.WriteCounts(counts);
        return Details.Load(file);
    }
    finally { File.Delete(file); }
}

static string? FindGame()
{
    for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        if (File.Exists(DataSrc.Place(Path.Combine(dir.FullName, "game"), "facilities.json"))) return Path.Combine(dir.FullName, "game");
    return null;
}
