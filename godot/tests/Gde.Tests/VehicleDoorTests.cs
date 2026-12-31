using Gde.Core;
using Gde.Linked.VehicleModels;
using Gde.Vehicles;
using Godot;

namespace Gde.Tests;

/// <summary>Logical doors: cut where the model has them, clear of the wheels, and a way in without jumps.</summary>
public static class VehicleDoorTests
{
    private static readonly VehicleCatalog Catalog =
        VehicleCatalog.Parse(File.ReadAllText(Path.Combine(InteriorSupport.Root(), "data-src", "vehicles", "vehicles.json")));

    private static readonly ModelPack Pack = Read();

    private static ModelPack Read()
    {
        using var file = File.OpenRead(Path.Combine(InteriorSupport.Root(), "data-src", "vehicles", "models.bin.gz"));
        return ModelPack.Read(file);
    }

    private static IEnumerable<(VehicleSpec Spec, MeshData Mesh)> Doored() => Catalog.All
        .Where(s => DoorShapes.Hinged(s) && Pack.Models.ContainsKey(s.Id))
        .Select(s => (s, PackMesh.Unpack(Pack, Pack.Models[s.Id].Near, Pack.Models[s.Id].Wheel)));

    private static float WheelAt(MeshData mesh, Vector2 hub)
    {
        var radius = 0f;
        for (var i = 0; i < mesh.Vertices.Count; i++)
            if ((int)mesh.Uv[i].X / 32 % 16 is (int)Motion.Wheel or (int)Motion.SteeredWheel && new Vector2(mesh.Uv2[i].Y, mesh.Uv2[i].X).DistanceTo(hub) < 0.2f)
                radius = Math.Max(radius, new Vector2(mesh.Vertices[i].Z, mesh.Vertices[i].Y).DistanceTo(hub));
        return radius;
    }

    // Geometry2D needs the engine
    private static float Near(Vector2 p, Vector2 a, Vector2 b) =>
        p.DistanceTo(a.Lerp(b, Math.Clamp((p - a).Dot(b - a) / Math.Max(1e-6f, (b - a).LengthSquared()), 0, 1)));

    [Test]
    public static void EveryDoorIsClearOfTheWheels()
    {
        var bad = new List<string>();
        foreach (var (spec, mesh) in Doored())
        {
            var plans = DoorShapes.Plan(spec, mesh);
            if (!plans.Any(p => p.Side > 0)) bad.Add(spec.Id + ": no door on the left");
            for (var i = 0; i < mesh.Vertices.Count; i += 3)
            {
                if ((int)mesh.Uv[i].X / 32 % 16 is not ((int)Motion.Wheel or (int)Motion.SteeredWheel)) continue;
                var hub = new Vector2(mesh.Uv2[i].Y, mesh.Uv2[i].X);
                foreach (var plan in spec.Family == VehicleFamily.Tractor ? [] : plans)
                    for (var e = 0; e < plan.Outline.Length; e++)
                        if (Near(hub, plan.Outline[e], plan.Outline[(e + 1) % plan.Outline.Length]) < WheelAt(mesh, hub) - 0.01f)
                            bad.Add($"{spec.Id}: a shut line through the wheel at {hub.X:0.00}");
            }
        }
        Check.That(bad.Count == 0, string.Join("; ", bad.Distinct().Take(12)));
    }

    [Test]
    public static void AnOpenDoorLeavesAHoleAndTakesItsWindowAlong()
    {
        var (spec, mesh) = Doored().First(d => d.Spec.Id == "mug");
        var plans = DoorShapes.Plan(spec, mesh);
        var leaf = DoorShapes.Leaf(mesh, plans, 0);
        Check.That(leaf.Colors.Any(c => c.A < 0.99f), "a window in the leaf");
        var opened = DoorShapes.Opened(mesh, plans, 1);
        var plan = plans[0];
        var middle = new Vector2((plan.Back + plan.Front) / 2, (plan.Sill + plan.Belt) / 2);
        var shape = new BodyShape(opened);
        Check.That(shape.Hit(0, middle.Y, middle.X, plan.Side) is not { } hit || hit.At * plan.Side < plan.Skin - 0.1f, "nothing left in the opening");
    }

    [Test]
    public static void EveryShutLineLiesOnTheBody()
    {
        var bad = new List<string>();
        foreach (var (spec, mesh) in Doored())
        {
            var drawn = PackMesh.Unpack(Pack, Pack.Models[spec.Id].Near, Pack.Models[spec.Id].Wheel);
            var before = drawn.Vertices.Count;
            DoorShapes.Lines(drawn, DoorShapes.Plan(spec, mesh));
            for (var i = before; i < drawn.Vertices.Count; i++)
            {
                // the seams; a handle stands proud of the door
                if (drawn.Colors[i].R > 0.1f) continue;
                var v = drawn.Vertices[i];
                var on = false;
                for (var t = 0; t + 2 < mesh.Vertices.Count && !on; t += 3) on = From(v, mesh.Vertices[t], mesh.Vertices[t + 1], mesh.Vertices[t + 2]) < 0.01f;
                if (!on) bad.Add($"{spec.Id}: z {v.Z:0.00} y {v.Y:0.00}");
            }
        }
        Check.That(bad.Count == 0, $"{bad.Count}: " + string.Join("; ", bad.Distinct().Take(12)));
    }

    // how far a point is from a triangle
    private static float From(Vector3 p, Vector3 a, Vector3 b, Vector3 c)
    {
        var n = (b - a).Cross(c - a);
        if (n.LengthSquared() > 1e-12f)
        {
            n = n.Normalized();
            var foot = p - n * (p - a).Dot(n);
            var inside = (b - a).Cross(foot - a).Dot(n) >= 0 && (c - b).Cross(foot - b).Dot(n) >= 0 && (a - c).Cross(foot - c).Dot(n) >= 0;
            if (inside) return MathF.Abs((p - a).Dot(n));
        }
        float Edge(Vector3 from, Vector3 to) => p.DistanceTo(from.Lerp(to, Math.Clamp((p - from).Dot(to - from) / Math.Max(1e-9f, (to - from).LengthSquared()), 0, 1)));
        return Math.Min(Edge(a, b), Math.Min(Edge(b, c), Edge(c, a)));
    }

    [Test]
    public static void GettingInAndOutNeverJumps()
    {
        foreach (var id in (string[])["mug", "escapade", "klusbus", "bakwagen", "trekker", "stormvogel", "stadsfiets", "roeiboot", "kist", "wiekenwubbo"])
        {
            var vehicle = new BoardVehicle(1, Catalog[id], new WorldPos(10, 20, 2), 0.7, 0);
            var door = Boarding.Door(vehicle.Spec, 0);
            var foot = vehicle.ToWorld((door.Along - 1, door.Side * (door.Half + 1)));
            foreach (var exit in (bool[])[false, true])
            {
                var chain = new BoardChain(exit, 0.8, door.HasLeaf, door.Tall) { Astep = door.Kind is BoardKind.Step or BoardKind.Edge };
                (WorldPos Hip, WorldPos Left, WorldPos Right)? before = null;
                for (var t = 0.0; Boarding.Pose(chain, t, vehicle, 0, foot, out var pose); t += 1.0 / 60)
                {
                    if (pose.Body is not { } body) { before = null; continue; }
                    if (before is { } was)
                        Check.That(was.Hip.DistanceTo(body.Hip) < 0.15 && was.Left.DistanceTo(body.FootL) < 0.2 && was.Right.DistanceTo(body.FootR) < 0.2,
                            $"{id} {(exit ? "out" : "in")}: a jump at {t:0.00} in {pose.Phase}: hip {was.Hip.DistanceTo(body.Hip):0.00} L {was.Left.DistanceTo(body.FootL):0.00} R {was.Right.DistanceTo(body.FootR):0.00}");
                    before = (body.Hip, body.FootL, body.FootR);
                }
            }
        }
    }

    [Test]
    public static void WalkingOffStopsTheActOfGettingOut()
    {
        var car = new BoardVehicle(1, Catalog["mug"], new WorldPos(0, 0, 0), 0, 0);
        var watch = new BoardingWatch();
        var beside = car.ToWorld(Boarding.Door(car.Spec, 0).Approach);
        watch.Observe(1, car, 0, default, 0);
        watch.Observe(1, null, 0, beside, 1);
        Check.That(watch.TryPose(1, 1.2, out _), "getting out");
        watch.Observe(1, null, 0, beside with { X = beside.X + 1 }, 1.3);
        Check.That(!watch.TryPose(1, 1.3, out _), "walked off");
    }
}
