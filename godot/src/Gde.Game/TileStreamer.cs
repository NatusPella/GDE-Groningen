using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>
/// Streams baked tiles: a worker thread reads and converts, the main thread only uploads, within a time budget.
/// Tiles near by are loaded in full, further ones as one coarse mesh from the "far" subdirectory.
/// The world lives in the rendering and physics servers, without nodes.
/// </summary>
public sealed class TileStreamer(World3D world, string directory, BakedManifest manifest)
{
    private const double LoadRadius = 1600, UnloadRadius = 1900, SolidRadius = 300, FarRadius = 3000, FarUnloadRadius = 3400;
    private const ulong BudgetMicroseconds = 2000;

    private sealed record MeshData(MeshKind Kind, Vector3[] Positions, Vector3[]? Normals, Color[]? Colors, Vector2[]? Uvs, int[] Indices);
    /// <summary>One upload step: a mesh or the instances of one kind.</summary>
    private sealed record Part(int Cell, MeshData? Mesh, InstanceKind Kind, Instance[]? Items);
    private sealed record CellData(Vector2 Centre, Vector3[] Solid, System.Numerics.Vector3[] Drive);
    private sealed record TileData(Tile Tile, List<CellData> Cells, List<Part> Parts);

    private sealed class Cell
    {
        public double X, Y;
        public Vector2 Centre;
        public readonly List<Rid> Instances = [];
        public readonly List<Resource> Resources = [];
        public Vector3[] Solid = [];
        public System.Numerics.Vector3[] Drive = [];
        public Rid Body;
        public ConcavePolygonShape3D? Shape;
    }

    private sealed class Tile
    {
        public BakedTileEntry Entry = null!;
        public bool Far, Complete, Gone;
        public int Pending;
        public readonly List<Cell> Cells = [];
    }

    private readonly Dictionary<string, Tile> _tiles = [], _far = [];
    private readonly Queue<(Tile, Part)> _uploads = new();
    private Task<TileData>? _reading;
    private double _originX, _originY;

    private readonly Material _surface = new ShaderMaterial { Shader = GD.Load<Shader>("res://building.gdshader") };
    private readonly Material _water = new ShaderMaterial { Shader = GD.Load<Shader>("res://flat.gdshader") };
    private readonly Dictionary<InstanceKind, Mesh> _props = [];
    private readonly bool _hasFar = Directory.Exists(Path.Combine(directory, "far"));

    public double WorstUploadMs { get; private set; }

    /// <summary>True when every tile within reach of the given point is on screen.</summary>
    public bool Settled(double x, double y) => manifest.Tiles.All(t => Distance(t, x, y) >= LoadRadius || _tiles.TryGetValue(t.Key, out var tile) && tile.Complete);
    public int LoadedTiles => _tiles.Count;

    private static double Distance(BakedTileEntry t, double x, double y)
    {
        var dx = Math.Max(Math.Max(330 + 1000.0 * t.I - x, x - (1330 + 1000.0 * t.I)), 0);
        var dy = Math.Max(Math.Max(75 + 1000.0 * t.J - y, y - (1075 + 1000.0 * t.J)), 0);
        return Math.Sqrt(dx * dx + dy * dy);
    }

    public void Update(double x, double y, bool loading)
    {
        Unload(x, y);
        StartRead(x, y);
        if (_reading is { IsCompleted: true })
        {
            var data = _reading.GetAwaiter().GetResult();
            _reading = null;
            var tile = data.Tile;
            if (!tile.Gone)
            {
                foreach (var cell in data.Cells)
                    tile.Cells.Add(new Cell { X = 330 + 1000.0 * tile.Entry.I, Y = 75 + 1000.0 * tile.Entry.J, Centre = cell.Centre, Solid = cell.Solid, Drive = cell.Drive });
                tile.Pending = data.Parts.Count;
                foreach (var part in data.Parts) _uploads.Enqueue((tile, part));
                if (tile.Pending == 0) Completed(tile);
            }
        }

        var started = Time.GetTicksUsec();
        // behind the loading screen there is no frame to protect
        while (_uploads.Count > 0 && (loading || Time.GetTicksUsec() - started < BudgetMicroseconds))
        {
            var (tile, part) = _uploads.Dequeue();
            if (tile.Gone) continue;
            var before = Time.GetTicksUsec();
            Upload(tile, part);
            if (--tile.Pending == 0) Completed(tile);
            if (!loading) WorstUploadMs = Math.Max(WorstUploadMs, (Time.GetTicksUsec() - before) / 1000.0);
        }
        UpdateSolids(x, y, started);
    }

    // the coarse version stays until the full one is complete
    private void Completed(Tile tile)
    {
        tile.Complete = true;
        if (!tile.Far && _far.Remove(tile.Entry.Key, out var far)) Free(far);
    }

    private void StartRead(double x, double y)
    {
        if (_reading is not null || _uploads.Count > 0) return;
        BakedTileEntry? best = null;
        var bestDistance = LoadRadius;
        foreach (var entry in manifest.Tiles)
        {
            if (_tiles.ContainsKey(entry.Key)) continue;
            var d = Distance(entry, x, y);
            if (d >= bestDistance) continue;
            (best, bestDistance) = (entry, d);
        }
        var far = best is null && _hasFar;
        if (far)
        {
            bestDistance = FarRadius;
            foreach (var entry in manifest.Tiles)
            {
                if (_far.ContainsKey(entry.Key) || _tiles.ContainsKey(entry.Key)) continue;
                var d = Distance(entry, x, y);
                if (d >= bestDistance) continue;
                (best, bestDistance) = (entry, d);
            }
        }
        if (best is null) return;
        var tile = new Tile { Entry = best, Far = far };
        (far ? _far : _tiles)[best.Key] = tile;
        var path = far ? Path.Combine(directory, "far", best.Key + ".gtl") : Path.Combine(directory, best.Key + ".gtl");
        _reading = Task.Run(() => Read(tile, path));
    }

    private static Vector3 Convert(System.Numerics.Vector3 v) => new(v.X, v.Y, v.Z);

    private static TileData Read(Tile tile, string path)
    {
        var cells = new List<CellData>();
        var parts = new List<Part>();
        foreach (var cell in BakedTileFile.Read(path))
        {
            Vector3[] solid = [];
            System.Numerics.Vector3[] drive = [];
            foreach (var m in cell.Meshes)
            {
                if (m.Indices.Count == 0) continue;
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
                var data = new MeshData(m.Kind, m.Positions.Select(Convert).ToArray(),
                    m.Normals.Select(Convert).ToArray(),
                    m.Colors.Select(c => Color.Color8((byte)c, (byte)(c >> 8), (byte)(c >> 16), (byte)(c >> 24))).ToArray(),
                    m.Uvs.Select(u => new Vector2(u.X, u.Y)).ToArray(), m.Indices.ToArray());
                parts.Add(new Part(cells.Count, data, default, null));
            }
            foreach (var (kind, items) in cell.Instances) parts.Add(new Part(cells.Count, null, kind, items.ToArray()));
            var centre = new Vector2((cell.X + 0.5f) * BakedTileFile.CellSize, (cell.Y + 0.5f) * BakedTileFile.CellSize);
            cells.Add(new CellData(centre, solid, drive));
        }
        return new TileData(tile, cells, parts);
    }

    private Transform3D Place(double x, double y) => new(Basis.Identity, new Vector3((float)(x - _originX), 0, (float)(y - _originY)));

    private void Upload(Tile tile, Part part)
    {
        var cell = tile.Cells[part.Cell];
        if (part.Mesh is { } m)
        {
            var arrays = new Godot.Collections.Array();
            arrays.Resize((int)Mesh.ArrayType.Max);
            arrays[(int)Mesh.ArrayType.Vertex] = m.Positions;
            arrays[(int)Mesh.ArrayType.Normal] = m.Normals!;
            arrays[(int)Mesh.ArrayType.Color] = m.Colors!;
            arrays[(int)Mesh.ArrayType.TexUV] = m.Uvs!;
            arrays[(int)Mesh.ArrayType.Index] = m.Indices;
            var mesh = new ArrayMesh();
            mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
            mesh.SurfaceSetMaterial(0, m.Kind == MeshKind.Water ? _water : _surface);
            var instance = Add(cell, mesh);
            if (m.Kind != MeshKind.BuildingNear)
                RenderingServer.InstanceGeometrySetCastShadowsSetting(instance, RenderingServer.ShadowCastingSetting.Off);
            if (tile.Far) return;
            // one box per cell, so that near and far buildings switch at the same distance
            if (m.Kind is MeshKind.BuildingNear or MeshKind.BuildingFar or MeshKind.Detail)
                RenderingServer.InstanceSetCustomAabb(instance, new Aabb(new Vector3(cell.Centre.X - 250, -150, cell.Centre.Y - 250), new Vector3(500, 300, 500)));
            if (m.Kind == MeshKind.BuildingNear) Range(instance, 0, 450);
            if (m.Kind == MeshKind.BuildingFar) Range(instance, 450, 2200);
            if (m.Kind == MeshKind.Detail) Range(instance, 0, 500);
            return;
        }

        var items = part.Items!;
        if (!_props.TryGetValue(part.Kind, out var prop)) _props[part.Kind] = prop = Props.Create(part.Kind);
        var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = prop, InstanceCount = items.Length };
        for (var i = 0; i < items.Length; i++)
        {
            var item = items[i];
            var scale = Math.Clamp(item.Scale, 0.25f, 3);
            var size = part.Kind == InstanceKind.Column ? new Vector3(1, scale, 1) : Vector3.One * scale;
            var basis = new Basis(Vector3.Up, item.Yaw) * Basis.FromScale(size);
            multi.SetInstanceTransform(i, new Transform3D(basis, new Vector3(item.X, item.Y, item.Z)));
        }
        // the range is measured from the middle of the instances, a cell reaches further than that
        Range(Add(cell, multi), 0, Props.Range(part.Kind) + 150);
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
            var (ox, oy) = (330 + 1000.0 * tile.Entry.I, 75 + 1000.0 * tile.Entry.J);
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
            var first = cell.Solid[0];
            var near = Math.Abs(cell.X + first.X - x) < SolidRadius && Math.Abs(cell.Y + first.Z - y) < SolidRadius;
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

    private void Unload(double x, double y)
    {
        Drop(_tiles, x, y, UnloadRadius);
        Drop(_far, x, y, FarUnloadRadius);
    }

    // one tile per frame
    private static void Drop(Dictionary<string, Tile> tiles, double x, double y, double radius)
    {
        Tile? gone = null;
        foreach (var tile in tiles.Values)
            if (Distance(tile.Entry, x, y) > radius)
            {
                gone = tile;
                break;
            }
        if (gone is null) return;
        Free(gone);
        tiles.Remove(gone.Entry.Key);
    }

    private static void Free(Tile tile)
    {
        tile.Gone = true;
        foreach (var cell in tile.Cells) Free(cell);
        tile.Cells.Clear();
    }

    private static void Free(Cell cell)
    {
        FreeBody(cell);
        foreach (var instance in cell.Instances) RenderingServer.FreeRid(instance);
        foreach (var resource in cell.Resources) resource.Dispose();
    }

    /// <summary>Floating origin: moves everything that is loaded so that the given world point becomes (0, 0).</summary>
    public void Rebase(double x, double y)
    {
        (_originX, _originY) = (x, y);
        foreach (var tile in _tiles.Values.Concat(_far.Values))
        foreach (var cell in tile.Cells)
        {
            var place = Place(cell.X, cell.Y);
            foreach (var instance in cell.Instances) RenderingServer.InstanceSetTransform(instance, place);
            if (cell.Body.IsValid) PhysicsServer3D.BodySetState(cell.Body, PhysicsServer3D.BodyState.Transform, place);
        }
    }

    public void Clear()
    {
        foreach (var tile in _tiles.Values.Concat(_far.Values)) Free(tile);
        _tiles.Clear();
        _far.Clear();
        foreach (var prop in _props.Values) prop.Dispose();
        _props.Clear();
    }
}
