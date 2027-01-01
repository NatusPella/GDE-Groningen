using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>Turns the tables of one tile into cells of triangles and instances, plus one coarse cell for far away.</summary>
internal sealed partial class TileBaker(double originX, double originY, TerrainRaster? terrain, IReadOnlyDictionary<long, Profile> heights, BuildingRules rules, Heroes heroes, Scenery scenery, Details details, IReadOnlyDictionary<(int, int), TerrainRaster> rasters)
{
    private readonly Dictionary<(int, int), BakedCell> _cells = [];
    private readonly BakedMesh _far = new() { Kind = MeshKind.BuildingFar };
    private readonly BakedMesh _farWater = new() { Kind = MeshKind.Water };

    public IReadOnlyCollection<BakedCell> Cells => _cells.Values;
    public int Trees_ { get; private set; }
    public int TreesInBuildings { get; private set; }
    public int TreesOverCuttings { get; private set; }
    private (Vector2 Min, Vector2 Max)[]? _footprintBounds;
    public Viaducts? Decks { get; init; }
    public IReadOnlyList<WaterPatch> Patches { get; init; } = [];

    public void Bake(Dictionary<int, Table> tables)
    {
        const int rails = 6, canopies = 7, passages = 8, junctions = 9, parcels = 16;
        // water and cuttings first: they are the holes in everything that lies flat
        if (tables.TryGetValue(Gdt.Water, out var water)) ReadWater(water, tables.GetValueOrDefault(Gdt.Roads));
        ReadSea();
        ReadPatches();
        if (tables.TryGetValue(Gdt.Roads, out var roads)) ReadRoads(roads);
        Ground();
        Water();
        if (tables.TryGetValue(parcels, out var parcel)) Areas(parcel, Parcel, "use", false);
        if (tables.TryGetValue(Gdt.Green, out var green)) Areas(green, Green, "kind", true);
        Roads();
        Exits();
        // before the furniture: its own stop marks give way to these
        JunctionPaint(tables.GetValueOrDefault(junctions), tables.GetValueOrDefault(Gdt.Furniture));
        Edges();
        if (tables.TryGetValue(rails, out var rail)) Rails(rail);
        if (tables.TryGetValue(passages, out var ways)) ReadPassageWays(ways);
        if (tables.TryGetValue(Gdt.Buildings, out var buildings)) Buildings(buildings);
        if (tables.TryGetValue(canopies, out var canopy)) Canopies(canopy);
        Landmarks(Heroes.Tile(originX, originY).I, Heroes.Tile(originX, originY).J);
        ModelDoors();
        if (tables.TryGetValue(Gdt.Trees, out var trees)) Trees(trees);
        if (tables.TryGetValue(Gdt.Furniture, out var furniture)) Furniture(furniture);
        Scenery();
        DrawDetails();
        Street();
        RoadFeatureWorks();
        RoadsideWorks();
        Lamps();
        Markings();
        Plateaus();
        BorderEnds();
        Roundabouts();
        RoadNames(tables.GetValueOrDefault(Gdt.Buildings));
        Verges();
        Culverts();
        DitchGrowth(tables.GetValueOrDefault(Gdt.Buildings));
        Rural(tables.GetValueOrDefault(Gdt.Buildings), tables.GetValueOrDefault(rails), tables.GetValueOrDefault(parcels), tables.GetValueOrDefault(Gdt.Green));
        MadeUpForecourts();
        ClearForecourts();
        foreach (var cell in _cells.Values)
        {
            CoplanarFaces.Separate(cell.Meshes.Where(m => m.Kind is MeshKind.BuildingNear or MeshKind.BuildingDetail));
            cell.Meshes.RemoveAll(m => m.Positions.Count == 0);
        }
    }

    /// <summary>A triangle of a coarse mesh, cut to the tile: an area is stored in every tile it touches.</summary>
    private static void Coarse(BakedMesh mesh, Vector2 a, Vector2 b, Vector2 c, float height, uint color)
    {
        if (Polygons.Cross(b - a, c - a) < 0) (b, c) = (c, b);
        var piece = Polygons.ClipRect([a, b, c], Vector2.Zero, new(1000));
        for (var i = 2; i < piece.Count; i++)
            Geometry.Triangle(mesh, Geometry.At(piece[0], height), Geometry.At(piece[i - 1], height), Geometry.At(piece[i], height), Vector3.UnitY, color);
    }

    /// <summary>The whole tile as one coarse cell: ground, water, woods, main roads, rails and large buildings.</summary>
    public BakedCell Far()
    {
        var ground = new BakedMesh { Kind = MeshKind.Ground };
        CoarseGround(ground, 16, -0.4f);
        var far = new BakedCell { Meshes = new[] { ground, _farWater, _far }.Where(m => m.Positions.Count > 0).ToList() };
        if (_farTrees.Count > 0) far.Instances[InstanceKind.FarTree] = _farTrees;
        return far;
    }

    private Vector2 Local(Point p) => new((float)(p.X - originX), (float)(p.Y - originY));
    private bool Inside(Point p) => p.X >= originX && p.X < originX + 1000 && p.Y >= originY && p.Y < originY + 1000;

    /// <summary>A line belongs to the tile it sets off into. By its first point alone, a piece that was cut at the far border
    /// of its tile belonged to the next tile, which does not hold it, and nobody drew it.</summary>
    private bool Owns(Point[] line)
    {
        if (line.Length < 2) return line.Length == 1 && Inside(line[0]);
        double dx = line[1].X - line[0].X, dy = line[1].Y - line[0].Y, length = Math.Sqrt(dx * dx + dy * dy);
        if (length < 1e-6) return Inside(line[0]);
        var step = Math.Min(0.02 / length, 0.5);
        return Inside(new Point(line[0].X + dx * step, line[0].Y + dy * step));
    }

    private static bool Inside(Vector2 p) => p.X >= 0 && p.X < 1000 && p.Y >= 0 && p.Y < 1000;

    private BakedCell Cell(Vector2 p)
    {
        var key = ((int)MathF.Floor(p.X / BakedTileFile.CellSize), (int)MathF.Floor(p.Y / BakedTileFile.CellSize));
        if (!_cells.TryGetValue(key, out var cell)) _cells[key] = cell = new BakedCell { X = key.Item1, Y = key.Item2 };
        return cell;
    }

    private static BakedMesh Mesh(BakedCell cell, MeshKind kind)
    {
        var mesh = cell.Meshes.Find(m => m.Kind == kind);
        if (mesh is null) cell.Meshes.Add(mesh = new BakedMesh { Kind = kind });
        return mesh;
    }

    private List<Vector2> Ring(Point[] points) => Ring(Array.ConvertAll(points, Local));

    private static List<Vector2> Ring(Vector2[] points)
    {
        var ring = new List<Vector2>(points.Length);
        foreach (var v in points)
            if (ring.Count == 0 || Vector2.DistanceSquared(ring[^1], v) > 0.01f) ring.Add(v);
        if (ring.Count > 1 && Vector2.DistanceSquared(ring[0], ring[^1]) < 0.01f) ring.RemoveAt(ring.Count - 1);
        return ring;
    }

    private static Vector2 Centre(List<Vector2> ring)
    {
        var sum = Vector2.Zero;
        foreach (var p in ring) sum += p;
        return sum / ring.Count;
    }

    private static (Vector2 Min, Vector2 Max) Bounds(List<Vector2> ring)
    {
        Vector2 min = ring[0], max = ring[0];
        foreach (var p in ring) (min, max) = (Vector2.Min(min, p), Vector2.Max(max, p));
        return (min, max);
    }

    // where the front doors of this tile are: no bicycle is left on a doorstep
    private readonly List<Vector2> _doorsteps = [];
    private const float Doorstep = 1.6f;

    private void Instance(InstanceKind kind, Vector2 v, float height, float scale, float yaw)
    {
        if (kind is InstanceKind.Bike or InstanceKind.BikeCrate or InstanceKind.BikeBags or InstanceKind.BikeBasket or InstanceKind.BikeDown
            or InstanceKind.Scooter && _doorsteps.Exists(d => Vector2.DistanceSquared(d, v) < Doorstep * Doorstep)) return;
        // no lamp post or scooter in the home garage (the road data does not know it)
        if (Gde.World.HomeFootprint.InPlinth(originX + v.X, originY + v.Y)) return;
        // the one place every tree and mast passes, whatever planted it
        if ((kind is InstanceKind.FarTree or InstanceKind.Mast || TreeSpecies.Of(kind) is not null) && EeldeRunway.Clear(originX + v.X, originY + v.Y)) return;
        if (SignClearance.Posts.Contains(kind)) v = SignClearance.Aside(v, yaw, Carriageways);
        var cell = Cell(v);
        if (!cell.Instances.TryGetValue(kind, out var list)) cell.Instances[kind] = list = [];
        list.Add(new Instance(v.X, height, v.Y, scale, yaw));
    }
}
