using Gde.Game.Atmosphere;
using Gde.World;
using Godot;

namespace Gde.Game.Nature;

/// <summary>
/// Grass, flowers and shrubs round the player, in patches of about 16 m planned on a worker thread from the ground of the
/// loaded tiles. Only this screen: nothing is shared, everyone computes the same plants.
/// </summary>
public sealed class GreenField(World3D world)
{
    private sealed class Patch
    {
        public double X, Y;
        public bool Full, Wanted;
        public readonly List<Rid> Instances = [];
        public readonly List<MultiMesh> Meshes = [];
    }

    private sealed record Planned(Patch Patch, List<Plant> Plants);

    private const int Workers = 2;
    private readonly Dictionary<(long, long), GreenScatter.Ground[]> _cells = [];
    private readonly Dictionary<(int, int), Patch> _patches = [];
    private readonly List<Task<Planned>> _planning = [];
    private readonly List<(int, int)> _stale = [];
    private readonly Mesh?[] _meshes = new Mesh?[3];
    private QualityLevel? _level;
    private double _originX, _originY;

    private (double X, double Y, double HalfWidth, double HalfDepth) _hole;

    /// <summary>A box of the world where nothing grows (a room stands there); no size gives it back.</summary>
    public void Hole(double x, double y, double halfWidth, double halfDepth)
    {
        var (old, next) = (_hole, (x, y, halfWidth, halfDepth));
        if (old == next) return;
        _hole = next;
        const double size = GreenScatter.PatchSize;
        // the patches under the old and the new box are planned again
        foreach (var (key, p) in _patches.ToArray())
            if (Touches(old, p) || Touches(next, p))
            {
                Free(p);
                _patches.Remove(key);
            }

        static bool Touches((double X, double Y, double HalfWidth, double HalfDepth) box, Patch p) =>
            box.HalfWidth > 0 && Math.Abs(p.X + size / 2 - box.X) < size / 2 + box.HalfWidth && Math.Abs(p.Y + size / 2 - box.Y) < size / 2 + box.HalfDepth;
    }

    private bool Holed(double x, double y) => Math.Abs(x - _hole.X) < _hole.HalfWidth && Math.Abs(y - _hole.Y) < _hole.HalfDepth;

    private static (long, long) CellKey(double x, double y) => ((long)Math.Round(x), (long)Math.Round(y));

    /// <summary>The ground of a near cell with its south-west corner at (x, y) in world metres.</summary>
    public void Add(double x, double y, GreenScatter.Ground[] patches) => _cells[CellKey(x, y)] = patches;

    public void Remove(double x, double y) => _cells.Remove(CellKey(x, y));

    public void Rebase(double x, double y)
    {
        (_originX, _originY) = (x, y);
        foreach (var patch in _patches.Values)
            foreach (var instance in patch.Instances) RenderingServer.InstanceSetTransform(instance, Place(patch));
    }

    private Transform3D Place(Patch p) => new(Basis.Identity, new Vector3((float)(p.X - _originX), 0, (float)(p.Y - _originY)));

    /// <summary>x and y: the world point the plants stand round; ground: its height.</summary>
    public void Update(double x, double y, float ground, QualityLevel level)
    {
        RenderingServer.GlobalShaderParameterSet("gde_focus", new Vector3((float)(x - _originX), ground + 1.2f, (float)(y - _originY)));
        if (level != _level)
        {
            Clear();
            _level = level;
        }
        for (var i = _planning.Count - 1; i >= 0; i--)
        {
            if (!_planning[i].IsCompleted) continue;
            var done = _planning[i].GetAwaiter().GetResult();
            _planning.RemoveAt(i);
            if (done.Patch.Wanted) Upload(done);
        }
        var reach = level.ShrubRadius;
        if (reach <= 0) return;

        const double size = GreenScatter.PatchSize, cell = BakedTileFile.CellSize;
        _stale.Clear();
        foreach (var (key, p) in _patches)
        {
            var d = Math.Sqrt(Square(p.X + size / 2 - x) + Square(p.Y + size / 2 - y));
            // a patch that comes within reach of the grass is planned again, with grass
            if (d > reach + size || !p.Full && d < level.GrassRadius) _stale.Add(key);
        }
        foreach (var key in _stale)
        {
            Free(_patches[key]);
            _patches.Remove(key);
        }

        // cells are aligned to the tiles, which start at (330, 75)
        const double offsetX = 330, offsetY = 75;
        var span = (int)Math.Ceiling(reach / size);
        int ci = (int)Math.Floor((x - offsetX) / size), cj = (int)Math.Floor((y - offsetY) / size);
        while (_planning.Count < Workers)
        {
            (int, int)? best = null;
            var bestDistance = (double)reach + size / 2;
            for (var i = ci - span; i <= ci + span; i++)
            for (var j = cj - span; j <= cj + span; j++)
            {
                // not loaded (yet), or nothing green there
                if (_patches.ContainsKey((i, j)) || !_cells.ContainsKey(CellKey(offsetX + Math.Floor(i / 16.0) * cell, offsetY + Math.Floor(j / 16.0) * cell))) continue;
                var d = Math.Sqrt(Square(offsetX + (i + 0.5) * size - x) + Square(offsetY + (j + 0.5) * size - y));
                if (d < bestDistance) (best, bestDistance) = ((i, j), d);
            }
            if (best is not var (pi, pj)) return;
            double px = offsetX + pi * size, py = offsetY + pj * size;
            var cellX = offsetX + Math.Floor(pi / 16.0) * cell;
            var cellY = offsetY + Math.Floor(pj / 16.0) * cell;
            var source = _cells[CellKey(cellX, cellY)][(pj & 15) * 16 + (pi & 15)];
            var patch = new Patch { X = px, Y = py, Wanted = true, Full = bestDistance < level.GrassRadius + size };
            _patches[(pi, pj)] = patch;
            var (density, most) = (level.GrassDensity, patch.Full ? level.GrassMost : 0);
            // the triangles are relative to the tile
            var x0 = (float)(px - (offsetX + Math.Floor((px - offsetX) / 1000) * 1000));
            var z0 = (float)(py - (offsetY + Math.Floor((py - offsetY) / 1000) * 1000));
            _planning.Add(Task.Run(() =>
            {
                var plants = new List<Plant>();
                GreenScatter.Plan(source, x0, z0, px, py, density, most, plants);
                for (var n = 0; n < plants.Count; n++) plants[n] = plants[n] with { X = plants[n].X - x0, Z = plants[n].Z - z0 };
                return new Planned(patch, plants);
            }));
        }
    }

    private static double Square(double v) => v * v;

    private Mesh MeshOf(GreenType type) => _meshes[(int)type] ??= type switch
    {
        GreenType.Grass => GreenMeshes.Tuft(_level!.GrassRadius),
        GreenType.Flower => GreenMeshes.Flower(_level!.GrassRadius),
        _ => GreenMeshes.Shrub(_level!.ShrubRadius),
    };

    private void Upload(Planned done)
    {
        foreach (var group in done.Plants.GroupBy(p => p.Type))
        {
            var plants = group.Where(p => !Holed(done.Patch.X + p.X, done.Patch.Y + p.Z)).ToList();
            if (plants.Count == 0) continue;
            var multi = new MultiMesh
            {
                TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, Mesh = MeshOf(group.Key), InstanceCount = plants.Count,
            };
            for (var i = 0; i < plants.Count; i++)
            {
                var p = plants[i];
                var basis = new Basis(Vector3.Up, p.Yaw) * Basis.FromScale(new Vector3(p.Width, p.Height, p.Width));
                multi.SetInstanceTransform(i, new Transform3D(basis, new Vector3(p.X, p.Y, p.Z)));
                multi.SetInstanceCustomData(i, PlantMesh.Rgb(p.Colour));
            }
            var instance = RenderingServer.InstanceCreate2(multi.GetRid(), world.Scenario);
            RenderingServer.InstanceSetTransform(instance, Place(done.Patch));
            RenderingServer.InstanceGeometrySetCastShadowsSetting(instance, RenderingServer.ShadowCastingSetting.Off);
            done.Patch.Instances.Add(instance);
            done.Patch.Meshes.Add(multi);
        }
    }

    private static void Free(Patch patch)
    {
        patch.Wanted = false;
        foreach (var instance in patch.Instances) RenderingServer.FreeRid(instance);
        foreach (var mesh in patch.Meshes) mesh.Dispose();
    }

    public void Clear()
    {
        foreach (var patch in _patches.Values) Free(patch);
        _patches.Clear();
        for (var i = 0; i < _meshes.Length; i++)
        {
            _meshes[i]?.Dispose();
            _meshes[i] = null;
        }
    }
}
