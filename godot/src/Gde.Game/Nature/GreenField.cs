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
        public bool Full, Wanted, Near, Outdated;
        public MultiMesh? Grass;
        public Rid GrassInstance;
        public bool GrassShown = true;
        // the patch without grass that this one replaces; it stays in view until this one is there
        public Patch? Old;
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
    // the simpler tuft of the patches further than this from the player
    private Mesh? _farTuft;
    private const double NearTufts = 31;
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

    // nothing grows on the floors inside the museum
    private static bool InMuseum(double x, double y) =>
        Math.Abs(x - 86) < 80 && Math.Abs(y - 802) < 30 && Gde.World.MuseumDeck.Built(x, y, 0);

    private static (long, long) CellKey(double x, double y) => ((long)Math.Round(x), (long)Math.Round(y));

    /// <summary>The ground of a near cell with its south-west corner at (x, y) in world metres.</summary>
    public void Add(double x, double y, GreenScatter.Ground[] patches) => _cells[CellKey(x, y)] = patches;

    public void Remove(double x, double y) => _cells.Remove(CellKey(x, y));

    public void Rebase(double x, double y)
    {
        (_originX, _originY) = (x, y);
        foreach (var patch in _patches.Values)
            foreach (var instance in patch.Instances.Concat(patch.Old?.Instances ?? []))
                RenderingServer.InstanceSetTransform(instance, Place(patch));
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
            if (done.Patch.Wanted) Upload(done, x, y);
        }
        var reach = level.ShrubRadius;
        if (reach <= 0) return;

        const double size = GreenScatter.PatchSize, cell = BakedTileFile.CellSize;
        foreach (var p in _patches.Values)
        {
            // while a patch waits for its successor it is the old one that is drawn
            var drawn = p.Old ?? p;
            if (drawn.Grass is null) continue;
            var shown = Math.Sqrt(Square(drawn.X + size / 2 - x) + Square(drawn.Y + size / 2 - y)) < level.GrassRadius + size;
            if (shown != drawn.GrassShown) RenderingServer.InstanceSetVisible(drawn.GrassInstance, drawn.GrassShown = shown);
            if (drawn.Near == IsNear(drawn, x, y)) continue;
            drawn.Near = !drawn.Near;
            drawn.Grass.Mesh = Tuft(drawn.Near);
        }
        _stale.Clear();
        foreach (var (key, p) in _patches)
        {
            var d = Math.Sqrt(Square(p.X + size / 2 - x) + Square(p.Y + size / 2 - y));
            if (d > reach + size) _stale.Add(key);
            // a patch that comes near is planned again, with grass, while its nearest tuft would still be out of sight
            else if (!p.Full && d < level.GrassRadius + size * 0.8) p.Outdated = true;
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
                if (_patches.TryGetValue((i, j), out var there) && !there.Outdated || !_cells.ContainsKey(CellKey(offsetX + Math.Floor(i / 16.0) * cell, offsetY + Math.Floor(j / 16.0) * cell))) continue;
                var d = Math.Sqrt(Square(offsetX + (i + 0.5) * size - x) + Square(offsetY + (j + 0.5) * size - y));
                if (d < bestDistance) (best, bestDistance) = ((i, j), d);
            }
            if (best is not var (pi, pj)) return;
            double px = offsetX + pi * size, py = offsetY + pj * size;
            var cellX = offsetX + Math.Floor(pi / 16.0) * cell;
            var cellY = offsetY + Math.Floor(pj / 16.0) * cell;
            var source = _cells[CellKey(cellX, cellY)][(pj & 15) * 16 + (pi & 15)];
            var patch = new Patch { X = px, Y = py, Wanted = true, Full = bestDistance < level.GrassRadius + size };
            if (_patches.TryGetValue((pi, pj), out var old)) (patch.Old, old.Outdated) = (old, false);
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

    private static bool IsNear(Patch p, double x, double y) =>
        Square(p.X + GreenScatter.PatchSize / 2 - x) + Square(p.Y + GreenScatter.PatchSize / 2 - y) < NearTufts * NearTufts;

    private Mesh Tuft(bool near) => near ? MeshOf(GreenType.Grass) : _farTuft ??= GreenMeshes.Tuft(_level!.GrassRadius, false);

    private Mesh MeshOf(GreenType type) => _meshes[(int)type] ??= type switch
    {
        GreenType.Grass => GreenMeshes.Tuft(_level!.GrassRadius, true),
        GreenType.Flower => GreenMeshes.Flower(_level!.GrassRadius),
        _ => GreenMeshes.Shrub(_level!.ShrubRadius),
    };

    private void Upload(Planned done, double x, double y)
    {
        if (done.Patch.Old is { } old)
        {
            Free(old);
            done.Patch.Old = null;
        }
        done.Patch.Near = IsNear(done.Patch, x, y);
        foreach (var group in done.Plants.GroupBy(p => p.Type))
        {
            // the deck of the museum is paved, the aerial photo under it says grass
            var plants = group.Where(p => !Holed(done.Patch.X + p.X, done.Patch.Y + p.Z) && !Gde.World.MuseumDeck.Has(done.Patch.X + p.X, done.Patch.Y + p.Z)
                && !InMuseum(done.Patch.X + p.X, done.Patch.Y + p.Z)
                && !Gde.World.EeldeRunway.Paved(done.Patch.X + p.X, done.Patch.Y + p.Z)).ToList();
            if (plants.Count == 0) continue;
            var multi = new MultiMesh
            {
                TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, UseColors = Instancing.Colours,
                Mesh = group.Key == GreenType.Grass ? Tuft(done.Patch.Near) : MeshOf(group.Key), InstanceCount = plants.Count,
            };
            for (var i = 0; i < plants.Count; i++)
            {
                var p = plants[i];
                var basis = new Basis(Vector3.Up, p.Yaw) * Basis.FromScale(new Vector3(p.Width, p.Height, p.Width));
                multi.SetInstanceTransform(i, new Transform3D(basis, new Vector3(p.X, p.Y, p.Z)));
                multi.SetInstanceCustomData(i, PlantMesh.Rgb(p.Colour));
            }
            Instancing.Whiten(multi);
            var instance = RenderingServer.InstanceCreate2(multi.GetRid(), world.Scenario);
            RenderingServer.InstanceSetTransform(instance, Place(done.Patch));
            RenderingServer.InstanceGeometrySetCastShadowsSetting(instance, RenderingServer.ShadowCastingSetting.Off);
            done.Patch.Instances.Add(instance);
            done.Patch.Meshes.Add(multi);
            if (group.Key == GreenType.Grass) (done.Patch.Grass, done.Patch.GrassInstance) = (multi, instance);
        }
    }

    private static void Free(Patch patch)
    {
        patch.Wanted = false;
        if (patch.Old is { } old) Free(old);
        patch.Old = null;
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
        _farTuft?.Dispose();
        _farTuft = null;
    }
}
