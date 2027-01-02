using System.Buffers;
using System.Globalization;
using System.Runtime.InteropServices;
using Gde.Breakables;
using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>
/// Streams baked tiles: a worker thread reads them and builds the meshes, the main thread only puts them in the world,
/// within a time budget.
/// Three rings: tiles near by in full, further ones as one coarse mesh from the "far" subdirectory, and up to the horizon
/// blocks of tiles from the "horizon" subdirectory. The horizon is cut away in the shader where the finer rings are on screen.
/// The world lives in the rendering and physics servers, without nodes.
/// </summary>
public sealed class TileStreamer(World3D world, string directory, BakedManifest manifest)
{
    private const double SignRadius = 130, FarRadius = 5000, FarUnloadRadius = 5600, HorizonMargin = 4000;
    // the clumps of the finer rings end at Props.Range(FarTree) + 150 from the camera; the crowns of the horizon take over
    private const double CrownsFrom = 3100;
    // The full facades and the small parts are drawn to some 500 m, and are most of the video memory of a near tile:
    // only tiles this close hold them. In from further than they are seen, so that they are there in time.
    private readonly bool _phone = Device.Phone;
    // filming goes before all; short of memory: the rings a phone has on Middel, whatever the graphics level
    private TileRings Rings => FilmRender.On ? FilmRings : MemoryGuard.Less ? TileRings.Of(true, 1) : TileRings.Of(_phone, (int)(Lamps?.Quality ?? Atmosphere.QualityName.Hoog));
    // for recording: full facades, small parts and trees far beyond where they are seen to change; the near tiles
    // themselves no wider, memory is what a recording runs out of
    private static readonly TileRings FilmRings = new(1600, 1900, 1100, 1400, 900, 950, 600, 600, 2);
    // where the single trees of a near tile stop (their reach plus 150, see Upload) and the clumps take over
    private double TreeSwitch => Props.Range(InstanceKind.Tree) * Rings.Props + 150;
    private double LoadRadius => Rings.Load;
    private double UnloadRadius => Rings.Unload;
    private double DetailRadius => Rings.Detail;
    private double DetailUnloadRadius => Rings.DetailUnload;
    // Walls are only in the physics server for the camera, whose arm reaches some 25 m. Measured to the box of the
    // walls themselves, not to their cell: a building may stick a long way out of the cell it was baked in.
    private const float SolidReach = 40, SolidDrop = 60;
    private const int Readers = 3, UploadBacklog = 48;
    private const double Block = 1000.0 * BakedTileFile.HorizonBlock;
    private const ulong BudgetMicroseconds = 2000, PhoneLoadingBudget = 60_000;
    private const int PhoneLoadingVertices = 400_000;
    /// <summary>
    /// The render server takes a surface over on the game thread: this many vertices at most, so that one mesh is a few
    /// milliseconds. Only one cell mesh in sixty of the city is larger and gets split.
    /// </summary>
    private const int ChunkVertices = 30_000;

    /// <summary>One upload step: a mesh, built on the reading thread, the walls that hide, or the instances of one kind.</summary>
    private sealed record Part(int Cell, ArrayMesh? Mesh, MeshKind MeshKind, InstanceKind Kind, Instance[]? Items, int Detail = 0,
        (Vector3[] Vertices, int[] Indices)? Walls = null);
    private enum Wanted { All, Coarse, Detail }
    private sealed record CellData(Vector2 Centre, Vector3[] Solid, Rect2 SolidBox, System.Numerics.Vector3[] Drive, BakedSign[] Signs, GreenScatter.Ground[]? Green);
    private sealed record TileData(Tile Tile, List<CellData> Cells, List<Part> Parts, string Path, List<string> Problems, Wanted Wanted, int Detail);

    private sealed class Cell
    {
        public double X, Y;
        public Vector2 Centre;
        /// <summary>World position of the south-west corner, set for near cells with ground to grow on.</summary>
        public (double X, double Y)? Green;
        public readonly List<Rid> Instances = [];
        public readonly List<Resource> Resources = [];
        /// <summary>The instances of the close detail, also in the two lists above.</summary>
        public readonly List<(Rid Instance, Resource Resource)> Detail = [];
        public Vector3[] Solid = [];
        /// <summary>The ground the walls stand on, relative to the tile.</summary>
        public Rect2 SolidBox;
        public System.Numerics.Vector3[] Drive = [];
        public Rid Body;
        public ConcavePolygonShape3D? Shape;
        public BakedSign[] Signs = [];
        public readonly List<Rid> Lettering = [];
        /// <summary>The furniture that can be hit, and the lamps and traffic lights, to redo when one falls.</summary>
        public readonly List<long> Furniture = [];
        public readonly List<(InstanceKind Kind, Instance[] Items)> Lit = [];
    }

    private enum Level { Near, Far, Horizon }

    private sealed class Tile
    {
        public BakedTileEntry Entry = null!;
        public Level Level;
        public bool Complete, Gone;
        /// <summary>South-west corner and side length in world metres.</summary>
        public double X, Y, Size;
        public int Pending;
        /// <summary>The round of close detail a near tile holds or is getting; 0 for none.</summary>
        public int Detail, DetailRounds;
        public int DetailPending;
        public readonly List<Cell> Cells = [];
    }

    private readonly Dictionary<string, Tile> _tiles = [], _far = [];
    private readonly Dictionary<(int, int), Tile> _horizon = [];
    private readonly Queue<(Tile, Part)> _uploads = new();
    private readonly List<Task<TileData>> _reading = [];
    private double _originX, _originY, _covered = -1;
    private readonly Dictionary<(int, int), BakedTileEntry> _grid = manifest.Tiles.ToDictionary(t => (t.I, t.J));
    private readonly List<(int X, int Y)> _blocks = Blocks(directory);

    private readonly Material _surface = new ShaderMaterial { Shader = GD.Load<Shader>("res://building.gdshader") };
    private readonly Material _water = new ShaderMaterial { Shader = GD.Load<Shader>("res://Atmosphere/water.gdshader") };
    private readonly ShaderMaterial _distant = new() { Shader = GD.Load<Shader>("res://horizon.gdshader") };

    /// <summary>A place the camera is going to next: its near tiles are read once the present one has its own.</summary>
    public (double X, double Y)? Ahead { get; set; }

    /// <summary>A film stands still (or in black) until its next place is in: then more per frame than in play.</summary>
    public bool Rush { get; set; }
    private const long RushBudget = 60_000;

    /// <summary>Where the opening will end: read early and kept in, so that skipping to it waits for little.</summary>
    public (double X, double Y)? Home { get; set; }

    /// <summary>Told of the street lamps of near cells, so they shine at night.</summary>
    public Atmosphere.AtmosphereDirector? Lamps { get; set; }
    /// <summary>Told of the traffic lights of near cells, so their lamps change.</summary>
    public Street.SignalLamps? Signals { get; set; }
    public Living.BenchIndex? Benches { get; set; }
    private readonly Dictionary<InstanceKind, Mesh> _props = [];
    // one mesh per line of text on a board, shared by every board that says the same
    private readonly Dictionary<(string, float, uint), (TextMesh Mesh, float Width)> _letters = [];
    private readonly Font _font = Ui.UiTheme.RoadSign;
    private readonly bool _hasFar = Directory.Exists(Path.Combine(directory, "far"));

    /// <summary>The grass, flowers and shrubs round the player, grown from the ground of the near tiles.</summary>
    private readonly Nature.GreenField _green = new(world);
    private readonly VehicleModels.ParkedBikes _bikes = new(world);

    /// <summary>Height of the ground under the point the camera looks at, for the crowns that hide it.</summary>
    public float FocusHeight { get; set; }

    /// <summary>The hand made halls in world metres: their walls are cut away, so they hide nothing.</summary>
    public IReadOnlyList<Occluders.Hollow> Hollows { get; set; } = [];

    // the boxes in which the city is not drawn, in render space
    private readonly (Vector2 Centre, Vector2 Axis, Vector2 Half)[] _cuts = new (Vector2, Vector2, Vector2)[32];
    private int _cutCount;

    /// <summary>
    /// Whether walls are cut away within reach of the point (render space): there a wall may not hide what is behind it.
    /// </summary>
    public bool CutNear(Vector3 eye, float reach)
    {
        for (var i = 0; i < _cutCount; i++)
        {
            var (centre, axis, half) = _cuts[i];
            var d = new Vector2(eye.X, eye.Z) - centre;
            if (Math.Abs(d.Dot(axis)) < half.X + reach && Math.Abs(d.Dot(new Vector2(-axis.Y, axis.X))) < half.Y + reach) return true;
        }
        return false;
    }

    public double WorstUploadMs { get; private set; }

    /// <summary>True when every tile within reach of the given point is on screen.</summary>
    public bool Settled(double x, double y) =>
        Around(x, y, LoadRadius).All(t => _tiles.TryGetValue(t.Entry.Key, out var tile) && tile.Complete
            && (t.Distance > DetailRadius || tile.Detail > 0 && tile.DetailPending == 0));
    public int LoadedTiles => _tiles.Count;

    /// <summary>Whether the world has a baked tile at this point.</summary>
    public bool Covers(double x, double y) => _grid.ContainsKey(((int)Math.Floor((x - 330) / 1000), (int)Math.Floor((y - 75) / 1000)));

    /// <summary>The share of the tiles within reach that is on screen.</summary>
    public float Progress(double x, double y)
    {
        int all = 0, done = 0;
        foreach (var t in Around(x, y, LoadRadius))
        {
            all++;
            if (_tiles.TryGetValue(t.Entry.Key, out var tile) && tile.Complete) done++;
        }
        return all == 0 ? 0 : done / (float)all;
    }

    /// <summary>How far the landscape in the distance is drawn: a factor on the standard distance.</summary>
    public double Reach { get; set; } = 1;

    private bool _skyline = true;

    /// <summary>The setting "Zichtafstand"; together with the graphics level it sets how far the horizon is loaded.</summary>
    public Gde.Settings.ViewDistance View { get; set; } = Gde.Settings.ViewDistance.Normal;

    /// <summary>Radius in metres of the horizon blocks.</summary>
    public double HorizonRadius => Gde.Settings.ViewRange.Horizon(Lamps?.Quality ?? Atmosphere.QualityName.Hoog, View);

    /// <summary>The setting "Verre horizon": off neither loads nor draws the blocks up to the horizon.</summary>
    public bool Skyline
    {
        set
        {
            if (value == _skyline) return;
            _skyline = value;
            _covered = -1;
            if (value) return;
            _distant.SetShaderParameter("inner", 1e9f);
            _distant.SetShaderParameter("foliage_inner", 1e9f);
        }
    }

    private static List<(int, int)> Blocks(string directory)
    {
        var horizon = Path.Combine(directory, "horizon");
        if (!Directory.Exists(horizon)) return [];
        return Directory.GetFiles(horizon, "*.gtl").Select(f => Path.GetFileNameWithoutExtension(f).Split('_'))
            .Select(p => (int.Parse(p[0], CultureInfo.InvariantCulture), int.Parse(p[1], CultureInfo.InvariantCulture))).ToList();
    }

    private static double Distance(double left, double bottom, double size, double x, double y)
    {
        var dx = Math.Max(Math.Max(left - x, x - (left + size)), 0);
        var dy = Math.Max(Math.Max(bottom - y, y - (bottom + size)), 0);
        return Math.Sqrt(dx * dx + dy * dy);
    }

    private static double Distance(Tile t, double x, double y) => Distance(t.X, t.Y, t.Size, x, y);

    // from the point, or from the place that is loaded ahead: a tile there is kept near, never swapped for its far version
    private double Nearest(Tile t, double x, double y) =>
        Math.Min(Math.Min(Distance(t, x, y), Ahead is var (ax, ay) ? Distance(t, ax, ay) : double.MaxValue),
            Home is var (hx, hy) ? Distance(t, hx, hy) : double.MaxValue);

    /// <summary>The tiles of the world closer than the radius; only the square around the point is looked at.</summary>
    private IEnumerable<(BakedTileEntry Entry, double Distance)> Around(double x, double y, double radius)
    {
        int i0 = (int)Math.Floor((x - 330 - radius) / 1000), i1 = (int)Math.Floor((x - 330 + radius) / 1000);
        int j0 = (int)Math.Floor((y - 75 - radius) / 1000), j1 = (int)Math.Floor((y - 75 + radius) / 1000);
        for (var i = i0; i <= i1; i++)
        for (var j = j0; j <= j1; j++)
        {
            if (!_grid.TryGetValue((i, j), out var entry)) continue;
            var d = Distance(330 + 1000.0 * i, 75 + 1000.0 * j, 1000, x, y);
            if (d < radius) yield return (entry, d);
        }
    }

    /// <summary>The planned route, when one is followed: what lies along it is read first (#1722).</summary>
    public (IReadOnlyList<Point>? Points, int Segment) Course { get; set; }

    private readonly LookAhead _lookAhead = new();
    private Point _ahead;
    private ulong _looked;

    /// <summary>Whether a film is on screen, which shows no bicycles lying about.</summary>
    public bool Tidy
    {
        set => _bikes.Tidy = value;
    }

    /// <summary>Where the camera stands, when that is known.</summary>
    public (double X, double Y)? Eye { get; set; }

    public void Update(double x, double y, bool loading)
    {
        var now = Time.GetTicksUsec();
        // behind the loading screen there is nothing ahead to wait for; and what was driven before a jump is forgotten,
        // as the first frame here may come long after it (the ground of the new place is waited for first)
        if (loading) _lookAhead.Reset();
        _ahead = _lookAhead.Update(x, y, _looked == 0 ? 0 : (now - _looked) / 1e6, Course.Points, Course.Segment);
        _looked = now;
        Volatile.Write(ref _meshRoom, !loading && !Rush ? MeshVerticesPerFrame : _phone ? PhoneLoadingVertices : int.MaxValue);
        Unload(x, y);
        FreeDropped(loading);
        for (var i = _reading.Count - 1; i >= 0; i--)
        {
            if (!_reading[i].IsCompleted) continue;
            var data = _reading[i].GetAwaiter().GetResult();
            _reading.RemoveAt(i);
            Accept(data);
        }
        StartReads(x, y);

        var started = Time.GetTicksUsec();
        // behind the loading screen there is no frame to protect; during play a further part only starts while there is
        // half of the budget left, as one part can take longer than all of it
        // (on a phone it has one all the same: a frame of seconds is a game that does not respond)
        var limit = loading && _phone ? PhoneLoadingBudget : Rush ? RushBudget : BudgetMicroseconds;
        while (_uploads.Count > 0 && (loading && !_phone || Time.GetTicksUsec() - started < limit))
        {
            if (!loading) limit = (Rush ? RushBudget : BudgetMicroseconds) / 2;
            var (tile, part) = _uploads.Dequeue();
            if (tile.Gone || part.Detail != 0 && part.Detail != tile.Detail)
            {
                part.Mesh?.Dispose();
                continue;
            }
            var before = Time.GetTicksUsec();
            Upload(tile, part);
            Audit.AuditProbe.Loads?.Add(string.Create(System.Globalization.CultureInfo.InvariantCulture,
                $"tegel {tile.X:0},{tile.Y:0} {(part.Mesh is null ? part.Kind.ToString() : part.MeshKind.ToString())} {(Time.GetTicksUsec() - before) / 1000.0:0} ms"));
            if (part.Detail != 0) tile.DetailPending--;
            else if (--tile.Pending == 0) Completed(tile, x, y);
            if (!loading) WorstUploadMs = Math.Max(WorstUploadMs, (Time.GetTicksUsec() - before) / 1000.0);
        }
        _bikes.Update(x, y, Eye ?? (x, y), _down);
        CutHorizon(x, y);
        if (!loading) _green.Update(x, y, FocusHeight, Atmosphere.QualityLevel.Of(Lamps?.Quality ?? Atmosphere.QualityName.Hoog));
        UpdateSolids(x, y, started);
        UpdateSigns(x, y, started, loading);
    }

    private static TileData Discarded(TileData data)
    {
        data.Tile.Gone = true;
        return data;
    }

    private void Accept(TileData data)
    {
        var tile = data.Tile;
        // here and not on the reading thread, so that the log names them in order with what the engine says
        foreach (var problem in data.Problems) GD.PushError($"tile {data.Path}: {problem}");
        if (tile.Gone || data.Wanted == Wanted.Detail && data.Detail != tile.Detail)
        {
            foreach (var part in data.Parts) part.Mesh?.Dispose();
            return;
        }
        if (data.Wanted == Wanted.Detail)
        {
            // the cells of the file are the cells of the tile, in the same order; a file that changed since is left out
            foreach (var part in data.Parts)
                if (part.Cell < tile.Cells.Count)
                {
                    tile.DetailPending++;
                    _uploads.Enqueue((tile, part));
                }
                else part.Mesh?.Dispose();
            return;
        }
        foreach (var cell in data.Cells)
        {
            var added = new Cell { X = tile.X, Y = tile.Y, Centre = cell.Centre, Solid = cell.Solid, SolidBox = cell.SolidBox, Drive = cell.Drive, Signs = cell.Signs };
            tile.Cells.Add(added);
            if (cell.Green is not { } green) continue;
            const float half = BakedTileFile.CellSize / 2f;
            added.Green = (tile.X + cell.Centre.X - half, tile.Y + cell.Centre.Y - half);
            _green.Add(added.Green.Value.X, added.Green.Value.Y, green);
        }
        foreach (var part in data.Parts)
        {
            if (part.Detail == 0) tile.Pending++;
            // detail that was dropped while it was read is never uploaded: counted, the tile would never settle again
            else if (part.Detail == tile.Detail) tile.DetailPending++;
            else
            {
                part.Mesh?.Dispose();
                continue;
            }
            _uploads.Enqueue((tile, part));
        }
        // an empty tile has nothing to swap in
        if (tile.Pending == 0) tile.Complete = true;
    }

    // one version of a tile stays until the other is complete
    private void Completed(Tile tile, double x, double y)
    {
        tile.Complete = true;
        var key = tile.Entry.Key;
        if (tile.Level == Level.Near && _far.Remove(key, out var far)) Free(far);
        else if (tile.Level == Level.Far && _tiles.TryGetValue(key, out var near) && Nearest(near, x, y) > UnloadRadius)
        {
            _tiles.Remove(key);
            Free(near);
        }
    }

    private void StartReads(double x, double y)
    {
        while (_reading.Count < Readers && _uploads.Count < UploadBacklog)
        {
            var here = Missing(x, y) is null;
            if (here && ReadDetail(x, y)) continue;
            // the next place of a film comes before the distance round this one
            var (px, py) = (x, y);
            if (here && Ahead is var (ax, ay))
            {
                if (Missing(ax, ay) is not null) (px, py) = (ax, ay);
                else if (ReadDetail(ax, ay)) continue;
            }
            // then the place the opening ends at
            if (here && (px, py) == (x, y) && Home is var (hx, hy))
            {
                if (Missing(hx, hy) is not null) (px, py) = (hx, hy);
                else if (ReadDetail(hx, hy)) continue;
            }
            if (Next(px, py) is not var (level, entry, left, bottom, size, block)) return;
            var tile = new Tile { Entry = entry, Level = level, X = left, Y = bottom, Size = size };
            if (level == Level.Horizon) _horizon[block] = tile;
            else (level == Level.Far ? _far : _tiles)[entry.Key] = tile;
            var path = level switch
            {
                Level.Near => Path.Combine(directory, entry.Key + ".gtl"),
                Level.Far => Path.Combine(directory, "far", entry.Key + ".gtl"),
                _ => Path.Combine(directory, "horizon", entry.Key + ".gtl"),
            };
            var halls = Hollows;
            var wanted = Wanted.All;
            if (level == Level.Near)
            {
                if (!CloseBy(tile, px, py)) wanted = Wanted.Coarse;
                else tile.Detail = ++tile.DetailRounds;
            }
            var detail = tile.Detail;
            _reading.Add(Task.Run(() => Read(tile, path, halls, wanted, detail)));
        }
    }

    // a near tile that is not asked for yet
    private BakedTileEntry? Missing(double x, double y)
    {
        BakedTileEntry? best = null;
        var bestDistance = double.MaxValue;
        foreach (var (entry, d) in Around(x, y, LoadRadius))
        {
            if (_tiles.ContainsKey(entry.Key)) continue;
            var order = LookAhead.Order(d, Distance(330 + 1000.0 * entry.I, 75 + 1000.0 * entry.J, 1000, _ahead.X, _ahead.Y), LoadRadius, UnloadRadius);
            if (order < bestDistance) (best, bestDistance) = (entry, order.Value);
        }
        // and what comes into reach on the way ahead
        foreach (var (entry, d) in Around(_ahead.X, _ahead.Y, LoadRadius))
        {
            if (_tiles.ContainsKey(entry.Key)) continue;
            var here = Distance(330 + 1000.0 * entry.I, 75 + 1000.0 * entry.J, 1000, x, y);
            if (LookAhead.Order(here, d, LoadRadius, UnloadRadius) is { } order && order < bestDistance) (best, bestDistance) = (entry, order);
        }
        return best;
    }

    private bool CloseBy(Tile tile, double x, double y) =>
        LookAhead.Order(Distance(tile, x, y), Distance(tile, _ahead.X, _ahead.Y), DetailRadius, DetailUnloadRadius) is not null;

    // before anything further off: the close detail of a near tile somebody came up to
    private bool ReadDetail(double x, double y)
    {
        foreach (var tile in _tiles.Values)
        {
            if (tile.Detail != 0 || !tile.Complete || !CloseBy(tile, x, y)) continue;
            var detail = tile.Detail = ++tile.DetailRounds;
            var halls = Hollows;
            var path = Path.Combine(directory, tile.Entry.Key + ".gtl");
            _reading.Add(Task.Run(() => Read(tile, path, halls, Wanted.Detail, detail)));
            return true;
        }
        return false;
    }

    // near tiles first, then the horizon close by (it fills the whole view cheaply), then the far ring and the rest
    private (Level, BakedTileEntry, double, double, double, (int, int))? Next(double x, double y)
    {
        var best = Missing(x, y);
        var bestDistance = double.MaxValue;
        if (best is not null) return (Level.Near, best, 330 + 1000.0 * best.I, 75 + 1000.0 * best.J, 1000, default);

        if ((_skyline || !_phone) && NextBlock(x, y, FarRadius * Reach) is { } close) return close;

        if (_hasFar)
            foreach (var (entry, d) in Around(x, y, FarRadius * Reach))
                if (d < bestDistance && !_far.ContainsKey(entry.Key) && (!_tiles.TryGetValue(entry.Key, out var near) || Nearest(near, x, y) > UnloadRadius))
                    (best, bestDistance) = (entry, d);
        if (best is not null) return (Level.Far, best, 330 + 1000.0 * best.I, 75 + 1000.0 * best.J, 1000, default);

        return _skyline ? NextBlock(x, y, HorizonRadius) : null;
    }

    private (Level, BakedTileEntry, double, double, double, (int, int))? NextBlock(double x, double y, double radius)
    {
        (int X, int Y)? best = null;
        var bestDistance = radius;
        foreach (var block in _blocks)
        {
            var d = Distance(330 + Block * block.X, 75 + Block * block.Y, Block, x, y);
            if (d < bestDistance && !_horizon.ContainsKey(block)) (best, bestDistance) = (block, d);
        }
        if (best is not { } found) return null;
        var entry = new BakedTileEntry(FormattableString.Invariant($"{found.X}_{found.Y}"), found.X, found.Y);
        return (Level.Horizon, entry, 330 + Block * found.X, 75 + Block * found.Y, Block, found);
    }

    // the horizon is drawn from where the finer rings stop: the nearest tile that is not on screen yet
    private void CutHorizon(double x, double y)
    {
        if (!_skyline) return;
        var covered = _hasFar ? FarRadius * Reach : LoadRadius;
        foreach (var (entry, d) in Around(x, y, covered))
            if (d < covered && !(_tiles.TryGetValue(entry.Key, out var near) && near.Complete) && !(_far.TryGetValue(entry.Key, out var far) && far.Complete))
                covered = d;
        // the camera stands a little behind the point
        covered = Math.Max(0, covered - 40);
        if (Math.Abs(covered - _covered) < 5) return;
        _covered = covered;
        _distant.SetShaderParameter("inner", (float)covered);
        _distant.SetShaderParameter("foliage_inner", (float)Math.Min(covered, CrownsFrom));
    }

    private static Vector3 Convert(System.Numerics.Vector3 v) => new(v.X, v.Y, v.Z);

    // on a worker: the engine packs the surfaces there, which is the dear half of making a mesh
    private TileData Read(Tile tile, string path, IReadOnlyList<Occluders.Hollow> halls, Wanted wanted, int detail)
    {
        var cells = new List<CellData>();
        var parts = new List<Part>();
        var problems = new List<string>();
        var hollows = halls.Select(h => h with { X = h.X - (float)tile.X, Z = h.Z - (float)tile.Y })
            .Where(h => h.X > -200 && h.X < tile.Size + 200 && h.Z > -200 && h.Z < tile.Size + 200).ToArray();
        // the facades stay until the end: a sticker may stick to a wall of the cell next door
        var facades = new List<BakedMesh>();
        var stickers = new List<(int Cell, Instance[] Items)>();
        using var reading = BakedTileFile.Cells(path).GetEnumerator();
        while (NextCell(reading, parts, cells, problems))
        {
            var cell = reading.Current;
            problems.AddRange(BakedTileCheck.Clean(cell));
            Vector3[] solid = [];
            System.Numerics.Vector3[] drive = [];
            foreach (var m in cell.Meshes)
            {
                Forum.ForumCut.Apply(m, tile.X, tile.Y);
                if (m.Indices.Count == 0) continue;
                var close = tile.Level == Level.Near && m.Kind is MeshKind.BuildingNear or MeshKind.Detail or MeshKind.BuildingDetail;
                if (wanted == Wanted.Detail ? !close : wanted == Wanted.Coarse && close) continue;
                if (m.Kind == MeshKind.Collision)
                {
                    solid = m.Indices.Select(i => Convert(m.Positions[i])).ToArray();
                    continue;
                }
                if (m.Kind == MeshKind.Drive)
                {
                    drive = m.Indices.Select(i => m.Positions[i]).ToArray();
                    continue;
                }
                if (m.Positions.Count <= ChunkVertices) Keep(Build(tile.Level, m), m.Kind);
                else
                {
                    var (level, mesh) = (tile.Level, m);
                    BuildChunks(level, mesh, built => Keep(built, mesh.Kind));
                }

                void Keep(ArrayMesh? mesh, MeshKind kind)
                {
                    if (mesh is not null) parts.Add(new Part(cells.Count, mesh, kind, default, null, close ? detail : 0));
                    else problems.Add($"the engine refused a {kind} mesh ({tile.Level}) of {m.Positions.Count} vertices");
                }

                if (m.Kind == MeshKind.BuildingNear && tile.Level == Level.Near && Occluders.Walls(m, hollows) is var (corners, faces))
                    foreach (var (some, their) in Occluders.Pieces(corners, faces))
                        parts.Add(new Part(cells.Count, null, default, default, null, close ? detail : 0, ([.. some.Select(Convert)], their)));
            }
            // a tile that only gets its detail has the rest already
            if (wanted == Wanted.Detail)
            {
                cells.Add(default!);
                BakedTileFile.Recycle(cell);
                continue;
            }
            foreach (var (kind, all) in cell.Instances)
            {
                // nothing stands in a doorway
                var items = all;
                if (all.Exists(i => Clearance.Blocks(kind, tile.X + i.X, tile.Y + i.Z)))
                    items = all.FindAll(i => !Clearance.Blocks(kind, tile.X + i.X, tile.Y + i.Z));
                // the grass grows at run time now; of the baked tufts only the reed along the ditches stays
                if (kind is InstanceKind.GrassTuft)
                {
                    var reed = items.Where(i => i.Scale >= 1.55f).Select(i => i with { Scale = i.Scale / 2.3f }).ToArray();
                    if (reed.Length > 0) parts.Add(new Part(cells.Count, null, default, InstanceKind.Reed, reed));
                }
                else if (kind is InstanceKind.Sticker) stickers.Add((cells.Count, [.. items]));
                else if (kind is not InstanceKind.Flowers && !PropTable.Unseen(kind)) parts.Add(new Part(cells.Count, null, default, kind, items.ToArray()));
            }
            var centre = new Vector2((cell.X + 0.5f) * BakedTileFile.CellSize, (cell.Y + 0.5f) * BakedTileFile.CellSize);
            const float half = BakedTileFile.CellSize / 2f;
            cells.Add(new CellData(centre, solid, Footprint(solid), drive, cell.Signs.ToArray(), tile.Level == Level.Near ? Growing(cell, centre.X - half, centre.Y - half) : null));
            facades.AddRange(cell.Meshes.Where(m => m.Kind == MeshKind.BuildingNear));
            cell.Meshes.RemoveAll(m => m.Kind == MeshKind.BuildingNear);
            BakedTileFile.Recycle(cell);
        }
        // onto the facade as drawn; a tile without its near buildings shows none
        foreach (var (at, items) in stickers)
            if (WallStickers.Settle(items, facades) is { Length: > 0 } stuck) parts.Add(new Part(at, null, default, InstanceKind.Sticker, stuck));
        foreach (var facade in facades) BakedTileFile.Recycle(facade);
        return new TileData(tile, cells, parts, path, problems, wanted, detail);
    }

    // half written or damaged: the tile stays empty instead of stopping the frame
    private static bool NextCell(IEnumerator<BakedCell> reading, List<Part> parts, List<CellData> cells, List<string> problems)
    {
        try
        {
            return reading.MoveNext();
        }
        catch (Exception e)
        {
            foreach (var part in parts) part.Mesh?.Dispose();
            parts.Clear();
            cells.Clear();
            problems.Add($"unreadable: {e.Message}");
            return false;
        }
    }

    private static Color Colour(uint c) => Color.Color8((byte)c, (byte)(c >> 8), (byte)(c >> 16), (byte)(c >> 24));

    // straight from the lists of the reader: the colours and trims are borrowed, the rest has the layout of the engine
    private ArrayMesh? Build(Level level, BakedMesh m)
    {
        var colours = ArrayPool<Color>.Shared.Rent(m.Colors.Count);
        for (var i = 0; i < m.Colors.Count; i++) colours[i] = Colour(m.Colors[i]);
        var trims = ArrayPool<float>.Shared.Rent(m.Trims.Count);
        for (var i = 0; i < m.Trims.Count; i++) trims[i] = m.Trims[i];
        var mesh = Build(level, m.Kind, MemoryMarshal.Cast<System.Numerics.Vector3, Vector3>(CollectionsMarshal.AsSpan(m.Positions)),
            MemoryMarshal.Cast<System.Numerics.Vector3, Vector3>(CollectionsMarshal.AsSpan(m.Normals)), colours.AsSpan(0, m.Colors.Count),
            MemoryMarshal.Cast<System.Numerics.Vector2, Vector2>(CollectionsMarshal.AsSpan(m.Uvs)), CollectionsMarshal.AsSpan(m.Indices),
            trims.AsSpan(0, m.Trims.Count));
        ArrayPool<Color>.Shared.Return(colours);
        ArrayPool<float>.Shared.Return(trims);
        return mesh;
    }

    private ArrayMesh? Build(Level level, MeshKind kind, Span<Vector3> positions, Span<Vector3> normals, Span<Color> colours,
        Span<Vector2> uvs, Span<int> indices, Span<float> trims)
    {
        AwaitRoom(positions.Length);
        using var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = Variant.CreateFrom(positions);
        arrays[(int)Mesh.ArrayType.Normal] = Variant.CreateFrom(normals);
        arrays[(int)Mesh.ArrayType.Color] = Variant.CreateFrom(colours);
        arrays[(int)Mesh.ArrayType.TexUV] = Variant.CreateFrom(uvs);
        // the trim of a facade is one number: as a custom float it takes half of a second UV
        var format = default(Mesh.ArrayFormat);
        if (trims.Length > 0)
        {
            arrays[(int)Mesh.ArrayType.Custom0] = Variant.CreateFrom(trims);
            format = (Mesh.ArrayFormat)((long)Mesh.ArrayCustomFormat.RFloat << (int)Mesh.ArrayFormat.FormatCustom0Shift);
        }
        arrays[(int)Mesh.ArrayType.Index] = Variant.CreateFrom(indices);
        var mesh = new ArrayMesh();
        mesh.AddSurface(Mesh.PrimitiveType.Triangles, arrays, flags: format);
        if (mesh.GetSurfaceCount() == 0)
        {
            mesh.Dispose();
            return null;
        }
        mesh.SurfaceSetMaterial(0, level == Level.Horizon ? _distant : kind == MeshKind.Water ? _water : _surface);
        return mesh;
    }

    // What a reading thread asks of the engine waits in a queue, and the first call of the main thread that frame does
    // all of it: a few big meshes at once were 10 to 25 ms of one frame. So the readers make only so much per frame.
    private const int MeshVerticesPerFrame = 40_000, MeshOverhead = 2_000;
    private int _meshRoom = int.MaxValue;

    private void AwaitRoom(int vertices)
    {
        while (Volatile.Read(ref _meshRoom) <= 0) Thread.Sleep(1);
        Interlocked.Add(ref _meshRoom, -(vertices + MeshOverhead));
    }

    private static Rect2 Footprint(Vector3[] solid)
    {
        if (solid.Length == 0) return default;
        var box = new Rect2(solid[0].X, solid[0].Z, 0, 0);
        foreach (var p in solid) box = box.Expand(new Vector2(p.X, p.Z));
        return box;
    }

    // what the grass needs to know of a cell: the ground by kind, and the roofs that nothing grows under
    private static GreenScatter.Ground[] Growing(BakedCell cell, float x, float z)
    {
        var most = 0;
        foreach (var m in cell.Meshes)
            if (m.Kind is MeshKind.Ground or MeshKind.BuildingNear) most += m.Indices.Count;
        // borrowed: the split keeps a copy of what grows, and this runs for every cell that streams in
        var corners = ArrayPool<System.Numerics.Vector3>.Shared.Rent(most);
        var kinds = ArrayPool<GreenKind>.Shared.Rent(most / 3);
        var triangles = 0;
        foreach (var m in cell.Meshes)
        {
            if (m.Kind is not (MeshKind.Ground or MeshKind.BuildingNear)) continue;
            for (var t = 0; t + 2 < m.Indices.Count; t += 3)
            {
                var first = m.Indices[t];
                // walls hide nothing from above
                if (m.Normals[first].Y < 0.3f) continue;
                var colour = m.Colors[first];
                var grass = m.Kind == MeshKind.Ground && ((colour >> 24) & 15) == Gde.World.Surface.Grass;
                for (var k = 0; k < 3; k++) corners[3 * triangles + k] = m.Positions[m.Indices[t + k]];
                kinds[triangles++] = grass ? GreenKinds.Of((int)((colour & 255) << 16 | (colour & 0xff00) | ((colour >> 16) & 255))) : GreenKind.Blocked;
            }
        }
        var patches = GreenScatter.Split(corners.AsSpan(0, 3 * triangles), kinds.AsSpan(0, triangles), x, z);
        ArrayPool<System.Numerics.Vector3>.Shared.Return(corners);
        ArrayPool<GreenKind>.Shared.Return(kinds);
        return patches;
    }

    // only for the few meshes that are cut in pieces: triangles in their own order, each chunk with only the vertices
    // it uses. Everything is borrowed: a fresh copy of such a mesh was tens of megabytes of garbage.
    private void BuildChunks(Level level, BakedMesh m, Action<ArrayMesh?> keep)
    {
        const int room = ChunkVertices + 3;
        var n = m.Positions.Count;
        var trimmed = m.Trims.Count > 0;
        var local = ArrayPool<int>.Shared.Rent(n);
        var used = ArrayPool<int>.Shared.Rent(room);
        var indices = ArrayPool<int>.Shared.Rent(m.Indices.Count);
        var positions = ArrayPool<Vector3>.Shared.Rent(room);
        var normals = ArrayPool<Vector3>.Shared.Rent(room);
        var colours = ArrayPool<Color>.Shared.Rent(room);
        var uvs = ArrayPool<Vector2>.Shared.Rent(room);
        var trims = ArrayPool<float>.Shared.Rent(room);
        local.AsSpan(0, n).Fill(-1);
        var (vertices, corners) = (0, 0);
        for (var t = 0; t < m.Indices.Count; t += 3)
        {
            for (var k = 0; k < 3; k++)
            {
                var v = m.Indices[t + k];
                if (local[v] < 0)
                {
                    var at = local[v] = vertices++;
                    used[at] = v;
                    positions[at] = Convert(m.Positions[v]);
                    normals[at] = Convert(m.Normals[v]);
                    colours[at] = Colour(m.Colors[v]);
                    uvs[at] = new Vector2(m.Uvs[v].X, m.Uvs[v].Y);
                    if (trimmed) trims[at] = m.Trims[v];
                }
                indices[corners++] = local[v];
            }
            if (vertices < ChunkVertices && t + 3 < m.Indices.Count) continue;
            keep(Build(level, m.Kind, positions.AsSpan(0, vertices), normals.AsSpan(0, vertices), colours.AsSpan(0, vertices),
                uvs.AsSpan(0, vertices), indices.AsSpan(0, corners), trims.AsSpan(0, trimmed ? vertices : 0)));
            for (var i = 0; i < vertices; i++) local[used[i]] = -1;
            (vertices, corners) = (0, 0);
        }
        ArrayPool<int>.Shared.Return(local);
        ArrayPool<int>.Shared.Return(used);
        ArrayPool<int>.Shared.Return(indices);
        ArrayPool<Vector3>.Shared.Return(positions);
        ArrayPool<Vector3>.Shared.Return(normals);
        ArrayPool<Color>.Shared.Return(colours);
        ArrayPool<Vector2>.Shared.Return(uvs);
        ArrayPool<float>.Shared.Return(trims);
    }

    /// <summary>The baked meshes that reach into a box of the scene; they are no nodes, a film cannot find them itself.</summary>
    public void Solids(Aabb around, List<(Mesh Mesh, Transform3D At)> into)
    {
        foreach (var tile in _tiles.Values)
            foreach (var cell in tile.Cells)
                foreach (var resource in cell.Resources)
                    if (resource is Mesh mesh && Place(cell.X, cell.Y) is var at && (at * mesh.GetAabb()).Intersects(around)) into.Add((mesh, at));
    }

    private Transform3D Place(double x, double y) => new(Basis.Identity, new Vector3((float)(x - _originX), 0, (float)(y - _originY)));

    private void Upload(Tile tile, Part part)
    {
        var cell = tile.Cells[part.Cell];
        if (part.Mesh is { } mesh)
        {
            var instance = Add(cell, mesh);
            if (part.Detail != 0) cell.Detail.Add((instance, mesh));
            var kind = part.MeshKind;
            if (kind != MeshKind.BuildingNear || tile.Level != Level.Near)
                RenderingServer.InstanceGeometrySetCastShadowsSetting(instance, RenderingServer.ShadowCastingSetting.Off);
            if (tile.Level != Level.Near) return;
            // boxes round one middle per cell, so that near and far buildings switch at the same distance
            if (kind is MeshKind.BuildingNear or MeshKind.BuildingFar or MeshKind.Detail or MeshKind.BuildingDetail)
                RenderingServer.InstanceSetCustomAabb(instance, Around(mesh.GetAabb(), cell.Centre));
            var rings = Rings;
            if (kind == MeshKind.BuildingNear) Range(instance, 0, rings.Facades);
            if (kind == MeshKind.BuildingFar) Range(instance, rings.Facades, 2200);
            if (kind == MeshKind.Detail) Range(instance, 0, rings.Parts);
            if (kind == MeshKind.BuildingDetail) Range(instance, 0, rings.Trim);
            return;
        }

        if (part.Walls is var (corners, faces))
        {
            var occluder = new ArrayOccluder3D();
            occluder.SetArrays(corners, faces);
            var walls = Add(cell, occluder);
            if (part.Detail != 0) cell.Detail.Add((walls, occluder));
            return;
        }

        var items = part.Items!;
        if (PropTable.Of(part.Kind) == PropTable.Bike)
        {
            if (tile.Level == Level.Near) Park(cell, part.Kind, items);
            return;
        }
        if (tile.Level == Level.Near && Props.Glows(part.Kind))
        {
            cell.Lit.Add((part.Kind, items));
            Light(cell, part.Kind, items);
        }
        if (tile.Level == Level.Near) Benches?.Add(cell, cell.X, cell.Y, part.Kind, items);
        // the range is measured from the middle of the instances, a cell reaches further than that
        if (TreeSpecies.Of(part.Kind) is { } species)
        {
            // the full tree close by, a few faces further off
            var (trees, reach) = (Rings.Trees, Rings.Props);
            var near = UploadTrees(cell, species, items, true, 0, trees);
            var far = UploadTrees(cell, species, items, false, trees, Props.Range(part.Kind) * reach + 150);
            if (tile.Level == Level.Near) RegisterTrees(cell, part.Kind, items, far, near);
            return;
        }
        var tints = Props.Tints(part.Kind);
        var stretched = Props.Stretched(part.Kind);
        var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = tints.Length > 0 || IsLamp(part.Kind), UseColors = Instancing.Colours && (tints.Length > 0 || IsLamp(part.Kind)), Mesh = PropMesh(part.Kind), InstanceCount = items.Length };
        var stride = multi.UseCustomData ? Instancing.Stride : 12;
        var buffer = new float[items.Length * stride];
        for (var i = 0; i < items.Length; i++)
        {
            var item = items[i];
            var scale = Math.Clamp(item.Scale, 0.25f, 3);
            // the scale of a kind with colour variants names the variant, of a stretched kind the length
            var size = tints.Length > 0 ? Vector3.One : stretched ? new Vector3(Math.Clamp(item.Scale, 0.1f, 40), 1, 1)
                : part.Kind == InstanceKind.Column ? new Vector3(1, scale, 1) : Vector3.One * scale;
            var basis = new Basis(Vector3.Up, item.Yaw) * Basis.FromScale(size);
            Write(buffer.AsSpan(i * stride), basis, item);
            // a lamp has custom data and no tint: all zero until it goes dark
            if (multi.UseCustomData) Instancing.Write(buffer.AsSpan(i * stride, stride), tints.Length > 0 ? tints[Math.Clamp((int)MathF.Round(item.Scale) - 1, 0, tints.Length - 1)] : default);
        }
        if (items.Length > 0) multi.Buffer = buffer;
        if (tile.Level == Level.Near && PropTable.Of(part.Kind) is { Soft: false }) Register(cell, part.Kind, items, multi);
        // near tiles show the single trees up to here and the clumps beyond; far tiles only have clumps
        var from = part.Kind == InstanceKind.FarTree && tile.Level == Level.Near ? TreeSwitch : 0;
        var added = Add(cell, multi);
        if (part.Kind is InstanceKind.FarTree or InstanceKind.Reed || Props.Shadowless(part.Kind)) RenderingServer.InstanceGeometrySetCastShadowsSetting(added, RenderingServer.ShadowCastingSetting.Off);
        // the clumps of far trees are the view itself and keep their reach
        Range(added, (float)from, Props.Range(part.Kind) * (part.Kind == InstanceKind.FarTree ? 1 : Rings.Props) + 150);
        Clear(cell, multi);
    }

    // how it stands is asked of the multimesh when it falls: kept here it is tens of megabytes for a city.
    // A parked bicycle has no multimesh of its own (ParkedBikes draws it), so it brings its own
    private readonly record struct Standing(Cell Cell, MultiMesh? Multi, int Index, InstanceKind Kind, Bicycle? Bike = null);

    // where it stands, and the mesh that tumbles away
    private sealed record Bicycle(Transform3D At, Color Tint, Mesh Mesh);

    /// <summary>A prop as it stood, for the copy that tumbles away.</summary>
    public readonly record struct Fallen(InstanceKind Kind, double X, double Y, Basis Basis, float Height, Color Tint, Mesh? Mesh = null,
        PropClass? Class = null);

    // nearly always one at a place (a tree has two, near and far), so no list per place
    private readonly Dictionary<long, Standing[]> _furniture = [];
    // where the props that are down stood
    private readonly Dictionary<(MultiMesh, int), Transform3D> _stood = [];
    private readonly HashSet<long> _down = [];
    // street lamps that stand with their light shot out
    private readonly HashSet<long> _dark = [];
    // the glass of a dead lamp, read by prop.gdshader
    public static readonly Color DeadLamp = new(0, 0, 0, -1);

    public IReadOnlyCollection<long> Dark => _dark;

    /// <summary>Puts the light of a street lamp out, or back on.</summary>
    public void Darken(long key, bool dark)
    {
        if (!(dark ? _dark.Add(key) : _dark.Remove(key)) || !_furniture.TryGetValue(key, out var list)) return;
        foreach (var s in list)
        {
            if (s.Multi is null || !IsLamp(s.Kind)) continue;
            s.Multi.SetInstanceCustomData(s.Index, dark ? DeadLamp : default);
            Relight(s.Cell);
        }
    }

    public static bool IsLamp(InstanceKind kind) => kind is InstanceKind.Lamp or InstanceKind.Lantern or InstanceKind.PathLamp or InstanceKind.Mast;

    private void Relight(Cell cell)
    {
        Lamps?.RemoveLamps(cell);
        Signals?.Remove(cell);
        foreach (var (kind, items) in cell.Lit) Light(cell, kind, items);
    }

    /// <summary>Bicycles of a building or a scene, drawn and taken like those of the streets.</summary>
    public void SetScenery(object owner, IReadOnlyList<VehicleModels.ParkedBikes.Parked> bikes) => _bikes.Set(owner, bikes);

    public VehicleModels.ParkedBikes.Parked? BikeNear(double x, double y, double height, double reach) => _bikes.Nearest(x, y, height, reach, _down);

    /// <summary>The colour variant a loaded prop stands in, or null.</summary>
    public Color? TintOf(long key)
    {
        if (!_furniture.TryGetValue(key, out var list)) return null;
        foreach (var s in list)
            if (s.Multi is { UseCustomData: true } multi) return multi.GetInstanceCustomData(s.Index);
        return null;
    }

    private void Park(Cell cell, InstanceKind kind, Instance[] items)
    {
        var parked = new VehicleModels.ParkedBikes.Parked[items.Length];
        for (var i = 0; i < items.Length; i++)
        {
            double x = cell.X + items[i].X, y = cell.Y + items[i].Z;
            var key = Prop.KeyOf(kind, x, y);
            var bike = parked[i] = VehicleModels.ParkedBikes.From(kind, key, x, y, items[i]);
            Stand(key, new Standing(cell, null, i, kind, new Bicycle(new Transform3D(bike.Basis, new Vector3(items[i].X, bike.Height, items[i].Z)), bike.State,
                VehicleModels.BikeModels.Mesh(bike.Model, VehicleModels.BikeDetail.Near))));
        }
        _bikes.Add(cell, parked);
    }

    private void Register(Cell cell, InstanceKind kind, Instance[] items, MultiMesh multi)
    {
        for (var i = 0; i < items.Length; i++)
        {
            var key = Prop.KeyOf(kind, cell.X + items[i].X, cell.Y + items[i].Z);
            Stand(key, new Standing(cell, multi, i, kind));
        }
    }

    private void Stand(long key, Standing standing)
    {
        if (!_furniture.TryGetValue(key, out var list)) _furniture[key] = [standing];
        else _furniture[key] = [.. list, standing];
        standing.Cell.Furniture.Add(key);
        if (_down.Contains(key)) Lay(standing);
        if (_dark.Contains(key)) standing.Multi?.SetInstanceCustomData(standing.Index, DeadLamp);
    }

    private void Lay(Standing s)
    {
        // ParkedBikes leaves out what is down by itself
        if (s.Multi is null) return;
        var at = s.Multi.GetInstanceTransform(s.Index);
        _stood.TryAdd((s.Multi, s.Index), at);
        s.Multi.SetInstanceTransform(s.Index, Hidden(at));
    }

    private static Transform3D Hidden(Transform3D at) => new(Basis.FromScale(Vector3.Zero), at.Origin);

    private void Light(Cell cell, InstanceKind kind, Instance[] items)
    {
        var up = items;
        if (_down.Count > 0 || _dark.Count > 0)
            up = items.Where(i => Prop.KeyOf(kind, cell.X + i.X, cell.Y + i.Z) is var key && !_down.Contains(key) && !_dark.Contains(key)).ToArray();
        Lamps?.AddLamps(cell, cell.X, cell.Y, kind, up);
        Signals?.Add(cell, cell.X, cell.Y, kind, up);
    }

    /// <summary>
    /// Takes a prop out of the picture, or puts it back. Returns what stood there when it is loaded near by, so that
    /// a copy can tumble.
    /// </summary>
    public Fallen? Knock(long key, bool down)
    {
        if (!(down ? _down.Add(key) : _down.Remove(key)) || !_furniture.TryGetValue(key, out var list)) return null;
        Fallen? fallen = null;
        foreach (var s in list)
        {
            Transform3D at;
            Color tint;
            Mesh? mesh = null;
            if (s.Multi is null)
            {
                _bikes.Changed();
                (at, tint, mesh) = (s.Bike!.At, s.Bike.Tint, s.Bike.Mesh);
            }
            else
            {
                if (down)
                {
                    Lay(s);
                    at = _stood[(s.Multi, s.Index)];
                }
                else
                {
                    if (!_stood.Remove((s.Multi, s.Index), out at)) continue;
                    s.Multi.SetInstanceTransform(s.Index, at);
                }
                tint = s.Multi.UseCustomData ? s.Multi.GetInstanceCustomData(s.Index) : Colors.White;
            }
            fallen = new Fallen(s.Kind, s.Cell.X + at.Origin.X, s.Cell.Y + at.Origin.Z, at.Basis, at.Origin.Y, tint, mesh);
            if (Props.Glows(s.Kind)) Relight(s.Cell);
        }
        return fallen;
    }

    /// <summary>Does a prop of this kind stand within reach of the spot, given in world metres?</summary>
    public bool StandsNear(InstanceKind kind, double x, double y, double reach)
    {
        foreach (var list in _furniture.Values)
            foreach (var s in list)
            {
                if (s.Kind != kind) continue;
                var at = s.Multi is null ? s.Bike!.At : _stood.TryGetValue((s.Multi, s.Index), out var stood) ? stood : s.Multi.GetInstanceTransform(s.Index);
                double dx = s.Cell.X + at.Origin.X - x, dy = s.Cell.Y + at.Origin.Z - y;
                if (dx * dx + dy * dy <= reach * reach) return true;
            }
        return false;
    }

    /// <summary>Props that are out of the picture now.</summary>
    public IReadOnlyCollection<long> Down => _down;

    public Mesh Furniture(InstanceKind kind) => TreeSpecies.Of(kind) is { } species ? Nature.TreeMeshes.Get(species, true) : PropMesh(kind);

    private MultiMesh UploadTrees(Cell cell, TreeSpec species, Instance[] items, bool near, float from, float to)
    {
        var multi = new MultiMesh
        {
            TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, UseColors = Instancing.Colours, Mesh = Nature.TreeMeshes.Get(species, near), InstanceCount = items.Length,
        };
        var stride = Instancing.Stride;
        var buffer = new float[items.Length * stride];
        for (var i = 0; i < items.Length; i++)
        {
            var item = items[i];
            var (scale, tint) = Nature.TreeMeshes.Shape(species, cell.X + item.X, cell.Y + item.Z, item.Scale);
            var basis = new Basis(Vector3.Up, item.Yaw) * Basis.FromScale(scale);
            Write(buffer.AsSpan(i * stride), basis, item);
            Instancing.Write(buffer.AsSpan(i * stride, stride), tint);
        }
        if (items.Length > 0) multi.Buffer = buffer;
        Range(Add(cell, multi), from, to);
        Clear(cell, multi);
        return multi;
    }

    // only the trees that can fall; the last of the two is the one a tumbling copy is taken from
    private void RegisterTrees(Cell cell, InstanceKind kind, Instance[] items, MultiMesh far, MultiMesh near)
    {
        for (var i = 0; i < items.Length; i++)
        {
            double x = cell.X + items[i].X, y = cell.Y + items[i].Z;
            if (PropTable.TreeHeight(x, y, items[i].Scale) > PropTable.TreeSolidHeight) continue;
            var key = Prop.KeyOf(kind, x, y);
            Stand(key, new Standing(cell, far, i, kind));
            Stand(key, new Standing(cell, near, i, kind));
        }
    }

    // the layout of a multimesh buffer: the three rows of the basis, each with its part of the origin
    private static void Write(Span<float> into, in Basis basis, in Instance item)
    {
        (into[0], into[1], into[2], into[3]) = (basis.Row0.X, basis.Row0.Y, basis.Row0.Z, item.X);
        (into[4], into[5], into[6], into[7]) = (basis.Row1.X, basis.Row1.Y, basis.Row1.Z, item.Y);
        (into[8], into[9], into[10], into[11]) = (basis.Row2.X, basis.Row2.Y, basis.Row2.Z, item.Z);
    }

    /// <summary>Boxes in which the city is not drawn: centre and axis (a), half length, half width, top and bottom (b).</summary>
    /// <summary>No grass or shrubs in this box of the world; no size gives them back.</summary>
    public void Bare(double x, double y, double halfWidth, double halfDepth)
    {
        _green.Hole(x, y, halfWidth, halfDepth);
        if (_bare == (x, y, halfWidth, halfDepth)) return;
        _bare = (x, y, halfWidth, halfDepth);
        foreach (var (_, multi, index, at) in _cleared) multi.SetInstanceTransform(index, at);
        _cleared.Clear();
        if (halfWidth <= 0) return;
        foreach (var tile in _tiles.Values)
            foreach (var cell in tile.Cells)
                foreach (var multi in cell.Resources.OfType<MultiMesh>())
                    Clear(cell, multi);
    }

    // street furniture and trees do not stand in the room of a mission step either
    private (double X, double Y, double HalfWidth, double HalfDepth) _bare;
    private readonly List<(Cell Cell, MultiMesh Multi, int Index, Transform3D At)> _cleared = [];

    private void Clear(Cell cell, MultiMesh multi)
    {
        const double reach = 400, margin = 0.8;
        var (x, y, halfWidth, halfDepth) = _bare;
        if (halfWidth <= 0 || Math.Abs(cell.X + cell.Centre.X - x) > reach || Math.Abs(cell.Y + cell.Centre.Y - y) > reach) return;
        for (var i = 0; i < multi.InstanceCount; i++)
        {
            var at = multi.GetInstanceTransform(i);
            if (Math.Abs(cell.X + at.Origin.X - x) > halfWidth + margin || Math.Abs(cell.Y + at.Origin.Z - y) > halfDepth + margin
                || at.Basis.Determinant() == 0) continue;
            _cleared.Add((cell, multi, i, at));
            multi.SetInstanceTransform(i, Hidden(at));
        }
    }

    private readonly Vector4[] _cutA = new Vector4[32], _cutB = new Vector4[32];
    private int _cutN;
    private (Vector4 A, Vector4 B)[] _standingCuts = [];

    public void Cut(Vector4[] a, Vector4[] b, int count)
    {
        _cutN = Math.Min(count, _cutA.Length);
        Array.Copy(a, _cutA, _cutN);
        Array.Copy(b, _cutB, _cutN);
        ApplyCuts();
    }

    /// <summary>Boxes that stay open whatever rooms come and go: the ramps into the car park and the bicycle store.</summary>
    public void CutStanding(params (Vector4 A, Vector4 B)[] cuts)
    {
        _standingCuts = cuts;
        ApplyCuts();
    }

    /// <summary>The rooms behind the windows round the player (ADR 0122): the grid and its corner in world metres.</summary>
    public void SetWindowRooms(Texture2D rooms, Vector2 corner)
    {
        var surface = (ShaderMaterial)_surface;
        surface.SetShaderParameter("window_rooms", rooms);
        surface.SetShaderParameter("window_corner", corner);
    }

    private void ApplyCuts()
    {
        var surface = (ShaderMaterial)_surface;
        surface.SetShaderParameter("cut_n", 0);
        _cutCount = _cutN;
        for (var i = 0; i < _cutN; i++) _cuts[i] = (new Vector2(_cutA[i].X, _cutA[i].Y), new Vector2(_cutA[i].Z, _cutA[i].W), new Vector2(_cutB[i].X, _cutB[i].Y));
        var count = _cutN;
        foreach (var (a, b) in _standingCuts)
        {
            if (count == _cutA.Length) break;
            (_cutA[count], _cutB[count]) = (a, b);
            count++;
        }
        if (count == 0) return;
        surface.SetShaderParameter("cut_a", _cutA);
        surface.SetShaderParameter("cut_b", _cutB);
        surface.SetShaderParameter("cut_n", count);
        var water = (ShaderMaterial)_water;
        water.SetShaderParameter("cut_a", _cutA);
        water.SetShaderParameter("cut_b", _cutB);
        water.SetShaderParameter("cut_n", count);
    }

    private Mesh PropMesh(InstanceKind kind)
    {
        if (!_props.TryGetValue(kind, out var prop)) _props[kind] = prop = Props.Create(kind);
        return prop;
    }

    /// <summary>Builds the meshes of all street furniture now, behind the loading screen: on first sight it costs a frame each.</summary>
    public void PrepareProps()
    {
        foreach (var kind in Enum.GetValues<InstanceKind>())
        {
            if (PropTable.Unseen(kind)) continue;
            if (TreeSpecies.Of(kind) is not { } species) PropMesh(kind);
            else
            {
                Nature.TreeMeshes.Get(species, true);
                Nature.TreeMeshes.Get(species, false);
            }
        }
    }

    // the smallest box round the mesh that has its middle at the middle of the cell, at street level
    private static Aabb Around(Aabb bounds, Vector2 centre)
    {
        var middle = new Vector3(centre.X, 0, centre.Y);
        var half = (bounds.Position - middle).Abs().Max((bounds.End - middle).Abs());
        return new Aabb(middle - half, 2 * half);
    }

    private Rid Add(Cell cell, Resource resource)
    {
        var instance = RenderingServer.InstanceCreate2(resource.GetRid(), world.Scenario);
        RenderingServer.InstanceSetTransform(instance, Place(cell.X, cell.Y));
        cell.Instances.Add(instance);
        cell.Resources.Add(resource);
        return instance;
    }

    private static void Range(Rid instance, float from, float to) =>
        RenderingServer.InstanceGeometrySetVisibilityRange(instance, from, to, from > 0 ? 20 : 0, 20, RenderingServer.VisibilityRangeFadeMode.Disabled);

    /// <summary>
    /// Height of the road surface at a world point, for something now at height <paramref name="from"/>: bridges, viaducts,
    /// tunnels and embankments of loaded tiles; 0 (street level) elsewhere.
    /// </summary>
    public float GroundHeight(double x, double y, float from)
    {
        var best = float.MinValue;
        foreach (var tile in _tiles.Values)
        {
            var (ox, oy) = (tile.X, tile.Y);
            if (x < ox - 50 || y < oy - 50 || x > ox + 1050 || y > oy + 1050) continue;
            foreach (var cell in tile.Cells)
                if (SurfaceHeight.TryAt(cell.Drive, (float)(x - ox), (float)(y - oy), from, 1.2f, out var h)) best = Math.Max(best, h);
        }
        // below street level only when already there, or the street above a tunnel would drop away
        return best > float.MinValue && (best >= 0 || from < 0.1f) ? best : 0;
    }

    private void UpdateSolids(double x, double y, ulong started)
    {
        foreach (var tile in _tiles.Values)
        foreach (var cell in tile.Cells)
        {
            if (cell.Solid.Length == 0) continue;
            var at = new Vector2((float)(x - cell.X), (float)(y - cell.Y));
            // a wider margin to let go than to build, so walking to and fro on the edge does not rebuild
            var near = cell.SolidBox.Grow(cell.Body.IsValid ? SolidDrop : SolidReach).HasPoint(at);
            if (near == cell.Body.IsValid) continue;
            if (!near)
            {
                FreeBody(cell);
                continue;
            }
            if (Time.GetTicksUsec() - started >= BudgetMicroseconds) return;
            cell.Shape = new ConcavePolygonShape3D { Data = cell.Solid };
            cell.Body = PhysicsServer3D.BodyCreate();
            PhysicsServer3D.BodySetMode(cell.Body, PhysicsServer3D.BodyMode.Static);
            PhysicsServer3D.BodyAddShape(cell.Body, cell.Shape.GetRid());
            PhysicsServer3D.BodySetSpace(cell.Body, world.Space);
            PhysicsServer3D.BodySetState(cell.Body, PhysicsServer3D.BodyState.Transform, Place(cell.X, cell.Y));
        }
    }

    private static void FreeBody(Cell cell)
    {
        if (!cell.Body.IsValid) return;
        PhysicsServer3D.FreeRid(cell.Body);
        cell.Body = default;
        cell.Shape?.Dispose();
        cell.Shape = null;
    }

    // text is only made for the cells close by, and within what is left of the frame's budget
    private void UpdateSigns(double x, double y, ulong started, bool loading)
    {
        foreach (var tile in _tiles.Values)
        foreach (var cell in tile.Cells)
        {
            if (cell.Signs.Length == 0) continue;
            var dx = Math.Abs(cell.X + cell.Centre.X - x);
            var dy = Math.Abs(cell.Y + cell.Centre.Y - y);
            var near = Math.Max(dx, dy) < SignRadius + BakedTileFile.CellSize / 2;
            if (!near)
            {
                if (cell.Lettering.Count > 0 && Math.Max(dx, dy) > SignRadius + BakedTileFile.CellSize) FreeLettering(cell);
                continue;
            }
            // lines are added one by one, a busy cell can take a few frames
            while (cell.Lettering.Count < cell.Signs.Length)
            {
                if (!loading && Time.GetTicksUsec() - started >= BudgetMicroseconds) return;
                cell.Lettering.Add(Letter(cell, cell.Signs[cell.Lettering.Count]));
            }
        }
    }

    private Rid Letter(Cell cell, BakedSign sign)
    {
        const int size = 48;
        if (!_letters.TryGetValue((sign.Text, sign.Height, sign.Color), out var line))
        {
            var font = sign.Text.Length <= 3 && sign.Text.All(char.IsAsciiDigit) ? Ui.UiTheme.RoadFigures : _font;
            var mesh = new TextMesh
            {
                Text = sign.Text, Font = font, FontSize = size, PixelSize = sign.Height / size, Depth = 0, CurveStep = 4,
                Material = Ink(sign.Color),
            };
            _letters[(sign.Text, sign.Height, sign.Color)] = line = (mesh, font.GetStringSize(sign.Text, HorizontalAlignment.Left, -1, size).X * sign.Height / size);
        }
        var instance = RenderingServer.InstanceCreate2(line.Mesh.GetRid(), world.Scenario);
        RenderingServer.InstanceSetTransform(instance, Lettered(cell, sign));
        RenderingServer.InstanceGeometrySetCastShadowsSetting(instance, RenderingServer.ShadowCastingSetting.Off);
        Range(instance, 0, (float)SignRadius);
        return instance;
    }

    private Transform3D Lettered(Cell cell, BakedSign sign)
    {
        var width = _letters[(sign.Text, sign.Height, sign.Color)].Width;
        var squeeze = width > sign.MaxWidth ? sign.MaxWidth / width : 1;
        // paint on the road lies flat and keeps its shape when it has to shrink
        var flat = sign.Color >> 24 == SignInk.Flat;
        var basis = new Basis(Vector3.Up, sign.Yaw) * (flat ? new Basis(Vector3.Right, -Mathf.Pi / 2) * Basis.FromScale(new Vector3(squeeze, squeeze, 1))
            : Basis.FromScale(new Vector3(squeeze, 1, 1)));
        return Place(cell.X, cell.Y) * new Transform3D(basis, new Vector3(sign.X, sign.Y, sign.Z));
    }

    private readonly Dictionary<uint, StandardMaterial3D> _inks = [];

    private StandardMaterial3D Ink(uint color)
    {
        if (!_inks.TryGetValue(color, out var ink))
            _inks[color] = ink = new StandardMaterial3D { AlbedoColor = Color.Color8((byte)color, (byte)(color >> 8), (byte)(color >> 16)), Roughness = 0.8f };
        return ink;
    }

    private static void FreeLettering(Cell cell)
    {
        foreach (var instance in cell.Lettering) RenderingServer.FreeRid(instance);
        cell.Lettering.Clear();
    }

    // the cells of dropped tiles and the close detail left behind, let go a few per frame: a whole tile at once took
    // 20 to 100 ms (with what the engine then has to free while drawing)
    private readonly Queue<Cell> _freeing = new();
    private readonly Queue<(Rid Instance, Resource Resource)> _loose = new();
    private const ulong FreeMicroseconds = 1000;

    private void FreeDropped(bool all)
    {
        var started = Time.GetTicksUsec();
        bool Spent() => !all && Time.GetTicksUsec() - started >= FreeMicroseconds;
        while (_loose.TryDequeue(out var detail))
        {
            RenderingServer.FreeRid(detail.Instance);
            detail.Resource.Dispose();
            if (Spent()) return;
        }
        while (_freeing.TryDequeue(out var cell))
        {
            Free(cell);
            if (Spent()) return;
        }
    }

    // one tile per frame and level
    private void Unload(double x, double y)
    {
        // a near tile waits for its far version, unless that one is far behind
        Drop(_tiles, x, y, t => Nearest(t, x, y) is var d && d > UnloadRadius &&
            (!_hasFar || d > UnloadRadius + 800 || _far.TryGetValue(t.Entry.Key, out var far) && far.Complete));
        Drop(_far, x, y, t => Distance(t, x, y) > FarUnloadRadius * Reach);
        Drop(_horizon, x, y, t => Distance(t, x, y) > HorizonRadius + HorizonMargin);
        foreach (var tile in _tiles.Values)
        {
            if (tile.Detail == 0 || Nearest(tile, x, y) <= DetailUnloadRadius) continue;
            tile.Detail = 0;
            tile.DetailPending = 0;
            foreach (var cell in tile.Cells)
            {
                if (cell.Detail.Count == 0) continue;
                var instances = cell.Detail.Select(d => d.Instance).ToHashSet();
                var resources = cell.Detail.Select(d => d.Resource).ToHashSet();
                cell.Instances.RemoveAll(instances.Contains);
                cell.Resources.RemoveAll(resources.Contains);
                foreach (var detail in cell.Detail)
                {
                    // out of sight at once, let go later
                    RenderingServer.InstanceSetVisible(detail.Instance, false);
                    _loose.Enqueue(detail);
                }
                cell.Detail.Clear();
            }
        }
    }

    private void Drop<TKey>(Dictionary<TKey, Tile> tiles, double x, double y, Func<Tile, bool> gone) where TKey : notnull
    {
        foreach (var (key, tile) in tiles)
        {
            if (!gone(tile)) continue;
            tile.Gone = true;
            foreach (var cell in tile.Cells)
            {
                // at once: the tile can be read again before this cell is let go, and the grass is kept by place
                if (cell.Green is var (gx, gy)) _green.Remove(gx, gy);
                cell.Green = null;
                _freeing.Enqueue(cell);
            }
            tile.Cells.Clear();
            tiles.Remove(key);
            return;
        }
    }

    private void Free(Tile tile)
    {
        tile.Gone = true;
        foreach (var cell in tile.Cells) Free(cell);
        tile.Cells.Clear();
    }

    private void Free(Cell cell)
    {
        _cleared.RemoveAll(c => c.Cell == cell);
        Lamps?.RemoveLamps(cell);
        Signals?.Remove(cell);
        Benches?.Remove(cell);
        _bikes.Remove(cell);
        foreach (var key in cell.Furniture)
        {
            if (!_furniture.TryGetValue(key, out var list)) continue;
            foreach (var s in list)
                if (s.Cell == cell && s.Multi is { } multi) _stood.Remove((multi, s.Index));
            var left = Array.FindAll(list, s => s.Cell != cell);
            if (left.Length == 0) _furniture.Remove(key);
            else _furniture[key] = left;
        }
        if (cell.Green is var (gx, gy)) _green.Remove(gx, gy);
        FreeBody(cell);
        FreeLettering(cell);
        foreach (var instance in cell.Instances) RenderingServer.FreeRid(instance);
        foreach (var resource in cell.Resources) resource.Dispose();
    }

    /// <summary>Floating origin: moves everything that is loaded so that the given world point becomes (0, 0).</summary>
    public void Rebase(double x, double y)
    {
        (_originX, _originY) = (x, y);
        _green.Rebase(x, y);
        _bikes.Rebase(x, y);
        foreach (var tile in _tiles.Values.Concat(_far.Values).Concat(_horizon.Values))
        foreach (var cell in tile.Cells.Concat(_freeing))
        {
            var place = Place(cell.X, cell.Y);
            foreach (var instance in cell.Instances) RenderingServer.InstanceSetTransform(instance, place);
            for (var i = 0; i < cell.Lettering.Count; i++) RenderingServer.InstanceSetTransform(cell.Lettering[i], Lettered(cell, cell.Signs[i]));
            if (cell.Body.IsValid) PhysicsServer3D.BodySetState(cell.Body, PhysicsServer3D.BodyState.Transform, place);
        }
    }

    /// <summary>Waits for the reading threads: they build engine objects, which must not happen while the engine shuts down.</summary>
    public void Halt()
    {
        // no frame comes to hand out room while this waits for them
        Volatile.Write(ref _meshRoom, int.MaxValue);
        foreach (var read in _reading) Accept(Discarded(read.GetAwaiter().GetResult()));
        _reading.Clear();
    }

    public void Clear()
    {
        Halt();
        while (_uploads.TryDequeue(out var waiting)) waiting.Item2.Mesh?.Dispose();
        foreach (var tile in _tiles.Values.Concat(_far.Values).Concat(_horizon.Values)) Free(tile);
        FreeDropped(true);
        _bikes.Clear();
        _tiles.Clear();
        _far.Clear();
        _horizon.Clear();
        _green.Clear();
        Nature.TreeMeshes.Clear();
        // the parked bicycle is the fleet's own mesh, which the squares and the riders go on drawing
        foreach (var (kind, prop) in _props)
            if (Gde.Breakables.PropTable.Of(kind) != Gde.Breakables.PropTable.Bike) prop.Dispose();
        _props.Clear();
        foreach (var (mesh, _) in _letters.Values) mesh.Dispose();
        _letters.Clear();
        foreach (var ink in _inks.Values) ink.Dispose();
        _inks.Clear();
    }
}
