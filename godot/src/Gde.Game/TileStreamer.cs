using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>
/// Streams baked tiles: a worker thread reads and converts, the main thread only uploads, within a time budget.
/// The world lives in the rendering and physics servers, without nodes.
/// </summary>
public sealed class TileStreamer(World3D world, string directory, BakedManifest manifest)
{
    private const double LoadRadius = 1600, UnloadRadius = 1900, SolidRadius = 300;
    private const ulong BudgetMicroseconds = 2000;

    private sealed record MeshData(MeshKind Kind, Vector3[] Positions, Vector3[] Normals, Color[] Colors, Vector2[] Uvs);
    private sealed record CellData(Vector2 Centre, List<MeshData> Meshes, List<(InstanceKind Kind, Instance[] Items)> Instances, Vector3[] Solid);
    private sealed record TileData(string Key, List<CellData> Cells);

    private sealed class Cell
    {
        public double X, Y;
        public readonly List<Rid> Instances = [];
        public readonly List<Resource> Resources = [];
        public Vector3[] Solid = [];
        public Rid Body;
        public ConcavePolygonShape3D? Shape;
    }

    private sealed class Tile
    {
        public BakedTileEntry Entry = null!;
        public readonly List<Cell> Cells = [];
    }

    private readonly Dictionary<string, Tile> _tiles = [];
    private readonly Queue<(Tile, CellData)> _uploads = new();
    private Task<TileData>? _reading;
    private double _originX, _originY;

    private readonly Material _building = Shader("res://building.gdshader", 0.9f);
    private readonly Material _ground = Shader("res://flat.gdshader", 0.95f);
    private readonly Material _water = Shader("res://flat.gdshader", 0.08f);
    private readonly Mesh _tree = Props.Tree();
    private readonly Mesh _lamp = Props.Lamp();

    public double WorstUploadMs { get; private set; }

    /// <summary>True when every tile within reach of the given point is on screen.</summary>
    public bool Settled(double x, double y) => _reading is null && _uploads.Count == 0 && manifest.Tiles.All(t => _tiles.ContainsKey(t.Key) || Distance(t, x, y) >= LoadRadius);
    public int LoadedTiles => _tiles.Count;

    private static ShaderMaterial Shader(string path, float roughness)
    {
        var material = new ShaderMaterial { Shader = GD.Load<Shader>(path) };
        material.SetShaderParameter("roughness_value", roughness);
        return material;
    }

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
            if (_tiles.TryGetValue(data.Key, out var tile))
                foreach (var cell in data.Cells) _uploads.Enqueue((tile, cell));
        }

        var started = Time.GetTicksUsec();
        // behind the loading screen there is no frame to protect
        while (_uploads.Count > 0 && (loading || Time.GetTicksUsec() - started < BudgetMicroseconds))
        {
            var (tile, data) = _uploads.Dequeue();
            if (!_tiles.ContainsValue(tile)) continue;
            var before = Time.GetTicksUsec();
            tile.Cells.Add(Upload(tile.Entry, data));
            if (!loading) WorstUploadMs = Math.Max(WorstUploadMs, (Time.GetTicksUsec() - before) / 1000.0);
        }
        UpdateSolids(x, y, started);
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
        if (best is null) return;
        _tiles[best.Key] = new Tile { Entry = best };
        var key = best.Key;
        var path = Path.Combine(directory, key + ".gtl");
        _reading = Task.Run(() => Read(key, path));
    }

    private static TileData Read(string key, string path)
    {
        var cells = new List<CellData>();
        foreach (var cell in BakedTileFile.Read(path))
        {
            var meshes = new List<MeshData>();
            Vector3[] solid = [];
            foreach (var m in cell.Meshes)
            {
                var positions = m.Positions.ConvertAll(p => new Vector3(p.X, p.Y, p.Z)).ToArray();
                if (positions.Length == 0) continue;
                if (m.Kind == MeshKind.Collision)
                {
                    solid = positions;
                    continue;
                }
                meshes.Add(new MeshData(m.Kind, positions,
                    m.Normals.ConvertAll(p => new Vector3(p.X, p.Y, p.Z)).ToArray(),
                    m.Colors.ConvertAll(c => Color.Color8((byte)c, (byte)(c >> 8), (byte)(c >> 16))).ToArray(),
                    m.Uvs.ConvertAll(u => new Vector2(u.X, u.Y)).ToArray()));
            }
            var centre = new Vector2((cell.X + 0.5f) * BakedTileFile.CellSize, (cell.Y + 0.5f) * BakedTileFile.CellSize);
            cells.Add(new CellData(centre, meshes, cell.Instances.Select(p => (p.Key, p.Value.ToArray())).ToList(), solid));
        }
        return new TileData(key, cells);
    }

    private Transform3D Place(double x, double y) => new(Basis.Identity, new Vector3((float)(x - _originX), 0, (float)(y - _originY)));

    private Cell Upload(BakedTileEntry entry, CellData data)
    {
        var cell = new Cell { X = 330 + 1000.0 * entry.I, Y = 75 + 1000.0 * entry.J, Solid = data.Solid };
        foreach (var m in data.Meshes)
        {
            var arrays = new Godot.Collections.Array();
            arrays.Resize((int)Mesh.ArrayType.Max);
            arrays[(int)Mesh.ArrayType.Vertex] = m.Positions;
            arrays[(int)Mesh.ArrayType.Normal] = m.Normals;
            arrays[(int)Mesh.ArrayType.Color] = m.Colors;
            arrays[(int)Mesh.ArrayType.TexUV] = m.Uvs;
            var mesh = new ArrayMesh();
            mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
            mesh.SurfaceSetMaterial(0, m.Kind switch { MeshKind.Ground => _ground, MeshKind.Water => _water, _ => _building });
            var instance = Add(cell, mesh);
            if (m.Kind == MeshKind.BuildingNear) Range(instance, 0, 450);
            if (m.Kind == MeshKind.BuildingFar) Range(instance, 450, 2200);
        }
        foreach (var (kind, items) in data.Instances)
        {
            // the multimesh sits at the cell centre so that its visibility range is measured from there
            var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = kind == InstanceKind.Tree ? _tree : _lamp, InstanceCount = items.Length };
            for (var i = 0; i < items.Length; i++)
            {
                var item = items[i];
                var basis = new Basis(Vector3.Up, item.Yaw).Scaled(Vector3.One * Math.Clamp(item.Scale, 0.4f, 2.5f));
                multi.SetInstanceTransform(i, new Transform3D(basis, new Vector3(item.X, item.Y, item.Z)));
            }
            Range(Add(cell, multi), 0, kind == InstanceKind.Tree ? 900 : 300);
        }
        return cell;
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
        string? gone = null;
        foreach (var (key, tile) in _tiles)
            if (Distance(tile.Entry, x, y) > UnloadRadius)
            {
                gone = key;
                break;
            }
        if (gone is null) return;
        foreach (var cell in _tiles[gone].Cells) Free(cell);
        _tiles.Remove(gone);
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
        foreach (var tile in _tiles.Values)
        foreach (var cell in tile.Cells)
        {
            var place = Place(cell.X, cell.Y);
            foreach (var instance in cell.Instances) RenderingServer.InstanceSetTransform(instance, place);
            if (cell.Body.IsValid) PhysicsServer3D.BodySetState(cell.Body, PhysicsServer3D.BodyState.Transform, place);
        }
    }

    public void Clear()
    {
        foreach (var tile in _tiles.Values)
        foreach (var cell in tile.Cells) Free(cell);
        _tiles.Clear();
    }
}
