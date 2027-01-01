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
    public static void FrontAndRearDoorShareOneShutLine()
    {
        var wrong = new List<string>();
        foreach (var (spec, mesh) in Doored().ToList())
        {
            DoorShapes.Tidy(spec, mesh);
            var plans = DoorShapes.Plan(spec, mesh);
            // the Escapade is authored by hand, its B pillar stays on the body between the doors
            if (plans.Length < 4 || spec.Id.StartsWith("escapade", StringComparison.Ordinal)) continue;
            var (front, rear) = (plans[0].Outline, plans.First(p => p.Seat == 3).Outline);
            if (front.Count(a => rear.Any(b => a.DistanceTo(b) < 0.001f)) != 2) wrong.Add(spec.Id);
        }
        Check.That(wrong.Count == 0, "two lines between the doors: " + string.Join(", ", wrong));
    }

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
                    for (var e = 0; e < plan.Edge.Length; e++)
                        if (Near(hub, plan.Edge[e], plan.Edge[(e + 1) % plan.Edge.Length]) < WheelAt(mesh, hub) - 0.01f)
                            bad.Add($"{spec.Id}: a shut line through the wheel at {hub.X:0.00}");
            }
        }
        Check.That(bad.Count == 0, string.Join("; ", bad.Distinct().Take(12)));
    }

    [Test]
    public static void ADoorIsSolidAndLeavesARealOpening()
    {
        var (spec, mesh) = Doored().Single(d => d.Spec.Id == "escapade");
        var plans = DoorShapes.Plan(spec, mesh);
        Check.Equal(4, plans.Length);
        for (var d = 0; d < plans.Length; d++)
        {
            var leaf = DoorShapes.Leaf(mesh, plans, d);
            var plan = plans[d];
            var middle = new Vector2((plan.Back + plan.Front) / 2, 0.7f);
            Check.That(leaf.Colors.Any(c => c.A < 0.99f), $"door {d}: a window");
            var outward = leaf.Normals.Count(n => n.X * plan.Side > 0.5f);
            var inward = leaf.Normals.Count(n => n.X * plan.Side < -0.5f);
            Check.That(outward > 0 && inward > 0, $"door {d}: an outer and an inner side");
            var shell = new BodyShape(DoorShapes.Shell(mesh, plans));
            Check.That(shell.Hit(0, middle.Y, middle.X, plan.Side) is not { } hole || hole.At * plan.Side < plan.Skin - 0.1f, $"door {d}: open behind it");
        }
        // what is no door stays: the rear wing behind the rear door
        var body = new BodyShape(DoorShapes.Shell(mesh, plans));
        Check.That(body.Hit(0, 0.85f, -1.25f, 1) is { } wing && wing.At > 0.6f, "the rear wing");
    }

    [Test]
    public static void NothingIsLaidOverTheShutCar()
    {
        var bad = new List<string>();
        foreach (var (spec, mesh) in Doored())
        {
            var plans = DoorShapes.Plan(spec, mesh);
            var shut = DoorShapes.Opened(mesh, plans, 0);
            var widest = mesh.Vertices.Max(v => Math.Abs(v.X));
            foreach (var v in shut.Vertices.Distinct())
            {
                // nothing sticks out, and nothing hangs further from the model than the depth of a door
                var near = false;
                for (var t = 0; t + 2 < mesh.Vertices.Count && !near; t += 3) near = From(v, mesh.Vertices[t], mesh.Vertices[t + 1], mesh.Vertices[t + 2]) < 0.13f;
                // where a derived body curves in, a jamb may stand deeper behind the paint: out of sight from outside
                if (!near && BodyMeasure.Car(spec.Id) && Math.Abs(v.X) < widest - 0.1f) near = true;
                if (!near || Math.Abs(v.X) > widest + 0.001f) bad.Add($"{spec.Id}: {v.X:0.00} {v.Y:0.00} {v.Z:0.00}");
            }
        }
        Check.That(bad.Count == 0, $"{bad.Count}: " + string.Join("; ", bad.Take(12)));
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
