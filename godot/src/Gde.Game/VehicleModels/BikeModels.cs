using Gde.Vehicles;
using Godot;
using static Gde.Game.VehicleModels.MeshBuilder;

namespace Gde.Game.VehicleModels;

/// <summary>How finely a standing bicycle is drawn: the model of the fleet, its far mesh, or a handful of beams.</summary>
public enum BikeDetail : byte { Near, Mid, Low }

/// <summary>Something a parked bicycle carries.</summary>
public enum BikeExtra : byte { None, Crate, Bags, Basket }

/// <summary>
/// Every bicycle that is drawn without a rider comes from here: the meshes of the vehicle fleet, shared by model, with
/// the paint per instance.
/// </summary>
public static class BikeModels
{
    /// <summary>Up to these distances in metres each detail is drawn.</summary>
    public const float NearTo = 16, MidTo = 45, LowTo = 140;

    private static VehicleCatalog? _catalog;
    private static VehicleCatalog Catalog => _catalog ??= VehicleCatalog.Parse(File.ReadAllText(GamePaths.DataSource("vehicles", "vehicles.json")));

    public static ArrayMesh Mesh(string model, BikeDetail detail) => detail == BikeDetail.Low
        ? Models.Cached(model == "bakfiets" ? "bike-low-cargo" : "bike-low", () => LowMesh(model == "bakfiets"))
        : Models.Mesh(Catalog[model], detail == BikeDetail.Near ? VehicleLod.Near : VehicleLod.Far);

    public static ArrayMesh Extra(BikeExtra extra) => Models.Cached($"bike-{extra}", () => ExtraMesh(extra));

    public static Color Paint(int rgb) => Hex((uint)rgb);

    /// <summary>Paint and dark lamps as the vehicle shader takes them per instance.</summary>
    public static Color State(Color paint) => Models.Pack(paint, VehicleLights.Off);

    // how far a fallen bicycle is rolled: it rests on a tyre and on an end of the handlebar
    private const float Fallen = 1.36f;
    private static readonly Dictionary<(string, bool), float> Lifts = [];

    /// <summary>A bicycle lying on its side, resting on the ground.</summary>
    public static Transform3D Lying(string model, bool left)
    {
        var roll = new Basis(Vector3.Back, left ? Fallen : -Fallen);
        if (!Lifts.TryGetValue((model, left), out var lift))
        {
            var lowest = 0f;
            foreach (var v in Models.Geometry(Catalog[model], VehicleLod.Near).Vertices) lowest = Math.Min(lowest, (roll * v).Y);
            Lifts[(model, left)] = lift = -lowest;
        }
        return new Transform3D(roll, new Vector3(0, lift, 0));
    }

    /// <summary>One bicycle as a node of its own, coarser further away. +Z is forward.</summary>
    public static Node3D Node(string model, Color paint)
    {
        var node = new Node3D();
        var from = 0f;
        foreach (var (detail, to) in (ReadOnlySpan<(BikeDetail, float)>)[(BikeDetail.Near, NearTo), (BikeDetail.Mid, MidTo), (BikeDetail.Low, LowTo)])
        {
            var mesh = new MeshInstance3D { Mesh = Mesh(model, detail), VisibilityRangeBegin = from, VisibilityRangeEnd = to };
            Models.Apply(mesh, paint, VehicleLights.Off);
            node.AddChild(mesh);
            from = to;
        }
        return node;
    }

    /// <summary>A stand full of bicycles that does not move: a multimesh per model and detail.</summary>
    public static void Row(Node3D into, IReadOnlyList<(Transform3D At, StandingBike Bike)> bikes)
    {
        foreach (var group in bikes.GroupBy(b => b.Bike.Model))
        {
            var from = 0f;
            var rows = group.ToList();
            foreach (var (detail, to) in (ReadOnlySpan<(BikeDetail, float)>)[(BikeDetail.Near, 25), (BikeDetail.Mid, 60), (BikeDetail.Low, 170)])
            {
                var multi = new MultiMesh
                {
                    TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, UseColors = Instancing.Colours, Mesh = Mesh(group.Key, detail), InstanceCount = rows.Count,
                };
                for (var i = 0; i < rows.Count; i++)
                {
                    multi.SetInstanceTransform(i, rows[i].At);
                    multi.SetInstanceCustomData(i, State(Paint(rows[i].Bike.Paint)));
                }
                Instancing.Whiten(multi);
                into.AddChild(new MultiMeshInstance3D
                {
                    Multimesh = multi, VisibilityRangeBegin = from, VisibilityRangeEnd = to,
                    CastShadow = detail == BikeDetail.Low ? GeometryInstance3D.ShadowCastingSetting.Off : GeometryInstance3D.ShadowCastingSetting.On,
                });
                from = to;
            }
        }
    }

    // two hexagons for wheels and the frame in a few beams, some 150 triangles
    private static MeshData LowMesh(bool cargo)
    {
        var b = new MeshBuilder(true);
        float front = cargo ? 0.93f : 0.54f, rear = cargo ? -0.93f : -0.54f;
        const float r = 0.33f;
        var tyre = Hex(0x1b1c1f);
        foreach (var z in (ReadOnlySpan<float>)[front, rear])
            for (var i = 0; i < 6; i++)
            {
                var (p, q) = (i * MathF.Tau / 6, (i + 1) * MathF.Tau / 6);
                Vector3 At(float angle, float radius) => new(0, r + radius * MathF.Sin(angle), z + radius * MathF.Cos(angle));
                b.Quad(At(p, r), At(q, r), At(q, r - 0.05f), At(p, r - 0.05f), Vector3.Right, tyre);
                b.Quad(At(p, r), At(q, r), At(q, r - 0.05f), At(p, r - 0.05f), Vector3.Left, tyre);
            }
        Vector3 back = new(0, r, rear), fore = new(0, r, front), crank = new(0, 0.3f, rear + 0.45f), seat = new(0, 0.86f, rear + 0.3f),
            neck = new(0, 0.86f, front - (cargo ? 0.9f : 0.16f));
        foreach (var (from, to) in (ReadOnlySpan<(Vector3, Vector3)>)[(back, crank), (crank, seat), (crank, neck), (seat, neck), (fore, neck + new Vector3(0, 0.22f, 0))])
            b.Beam(from, to, 0.05f, Colors.White, Surface.Paint);
        b.Beam(neck + new Vector3(-0.27f, 0.22f, 0), neck + new Vector3(0.27f, 0.22f, 0), 0.04f, tyre);
        if (cargo) b.Box(new Vector3(0.6f, 0.4f, 0.7f), new Vector3(0, 0.55f, front - 0.55f), Hex(0x8a6a44));
        return b.Data;
    }

    private static MeshData ExtraMesh(BikeExtra extra)
    {
        var b = new MeshBuilder(true);
        switch (extra)
        {
            case BikeExtra.Crate:
                b.Box(new Vector3(0.42f, 0.04f, 0.32f), new Vector3(0, 0.86f, 0.64f), Hex(0x1b1c1f));
                b.Box(new Vector3(0.4f, 0.22f, 0.3f), new Vector3(0, 0.99f, 0.64f), Hex(0x8a6a44));
                break;
            case BikeExtra.Bags:
                foreach (var x in (ReadOnlySpan<float>)[-0.15f, 0.15f]) b.Box(new Vector3(0.1f, 0.3f, 0.36f), new Vector3(x, 0.54f, -0.54f), Hex(0x2a3d30));
                break;
            default:
                b.Box(new Vector3(0.34f, 0.2f, 0.26f), new Vector3(0, 0.98f, 0.62f), Hex(0x9a7048));
                b.Box(new Vector3(0.3f, 0.01f, 0.22f), new Vector3(0, 1.085f, 0.62f), Hex(0x3a2e22));
                break;
        }
        return b.Data;
    }
}
