using Gde.Linked.VehicleModels;
using Gde.Vehicles;
using Godot;

namespace Gde.Tests;

public static class BusDisplayTests
{
    private static readonly VehicleCatalog Catalog =
        VehicleCatalog.Parse(File.ReadAllText(Path.Combine(InteriorSupport.Root(), "data-src", "vehicles", "vehicles.json")));

    private static readonly string[] Buses = ["streekbus", "midibus", "stadsbus", "stadsbus-achter"];

    private static IEnumerable<(string Id, MeshData Mesh, BusDisplay.Spot[] Spots)> Finished()
    {
        using var file = File.OpenRead(Path.Combine(InteriorSupport.Root(), "data-src", "vehicles", "models.bin.gz"));
        var pack = ModelPack.Read(file);
        foreach (var id in Buses)
        {
            var entry = pack.Models[id];
            foreach (var index in (int[])[entry.Near, entry.Far])
            {
                var mesh = PackMesh.Unpack(pack, index, entry.Wheel);
                var spots = BusDisplay.Finish(mesh, id, index == entry.Far);
                yield return (id, mesh, spots);
            }
        }
    }

    [Test]
    public static void NoBusHasARoofThatSticksOutOverItsRearWall()
    {
        foreach (var (id, mesh, _) in Finished())
        {
            if (id == "stadsbus") continue; // behind it is the joint with the trailer
            float wall = 0, roof = 0;
            foreach (var v in mesh.Vertices)
            {
                if (v.Y is > 0.9f and < 2.5f) wall = MathF.Min(wall, v.Z);
                if (v.Y > 2.6f) roof = MathF.Min(roof, v.Z);
            }
            Check.That(roof >= wall - 0.1f, $"{id}: roof at {roof:0.00} behind the wall at {wall:0.00}");
        }
    }

    [Test]
    public static void TheTailLampsNeedNoSecondSetAndSeatsStayWithinBudget()
    {
        foreach (var (id, mesh, _) in Finished())
        {
            Check.That(mesh.Triangles < 9500, $"{id}: {mesh.Triangles} triangles");
            if (id == "stadsbus") continue;
            var spec = Catalog[id];
            var units = LampRig.Apply(mesh, spec, false);
            var added = units.Where(u => u.Added && u.At.Z < 0).Select(u => u.Surface).ToList();
            Check.Equal("", string.Join(" ", added));
        }
    }

    [Test]
    public static void EverySeatIsInsideTheBody()
    {
        foreach (var (id, mesh, _) in Finished())
        {
            // the wall of the body itself, without mirrors and door leaves
            float half = 0, nose = 0, tail = 0;
            for (var i = 0; i < mesh.Vertices.Count; i++)
            {
                var v = mesh.Vertices[i];
                if (MathF.Abs(v.Y - 2.55f) > 0.004f || !mesh.Colors[i].IsEqualApprox(Color.Color8(235, 233, 224))) continue;
                half = MathF.Max(half, MathF.Abs(v.X));
                nose = MathF.Max(nose, v.Z);
                tail = MathF.Min(tail, v.Z);
            }
            for (var i = 0; i < mesh.Vertices.Count; i++)
            {
                if (!mesh.Colors[i].IsEqualApprox(BusBody.Seat) && !mesh.Colors[i].IsEqualApprox(BusBody.SeatLeg)) continue;
                var v = mesh.Vertices[i];
                Check.That(MathF.Abs(v.X) < half - 0.04f && v.Z > tail + 0.04f && v.Z < nose - 0.04f && v.Y is > 0.4f and < 2.4f,
                    $"{id}: a seat at {v} outside a body {half * 2:0.00} m wide from {tail:0.00} to {nose:0.00}");
            }
        }
    }

    [Test]
    public static void TheDoorsOfEveryBusCanSlide()
    {
        foreach (var (id, mesh, _) in Finished())
        {
            // the distant model has no leaves that move, and no seats either
            if (!mesh.Colors.Any(c => c.IsEqualApprox(BusBody.Seat))) continue;
            var spans = new List<(float From, float To)>();
            for (var i = 0; i + 2 < mesh.Vertices.Count; i += 3)
            {
                if ((int)mesh.Uv[i].X / 32 != BusBody.DoorMotion) continue;
                float a = mesh.Vertices[i].Z, b = mesh.Vertices[i + 1].Z, c = mesh.Vertices[i + 2].Z;
                spans.Add((MathF.Min(a, MathF.Min(b, c)), MathF.Max(a, MathF.Max(b, c))));
            }
            var count = 0;
            var reached = float.MinValue;
            foreach (var (from, to) in spans.OrderBy(s => s.From))
            {
                if (from - reached > 0.5f) count++;
                reached = MathF.Max(reached, to);
            }
            Check.That(count == (id == "stadsbus-achter" ? 1 : 2), $"{id}: {count} doorways that open");
        }
    }

    [Test]
    public static void EveryBusCarriesItsNumberOnTheBodywork()
    {
        foreach (var (id, mesh, spots) in Finished())
        {
            var faces = spots.Select(s => s.Face).ToHashSet();
            Check.Equal(id == "stadsbus-achter" ? 1 : id == "stadsbus" ? 3 : 4, faces.Count);
            var body = new BodyShape(mesh);
            foreach (var spot in spots)
            {
                var axis = spot.Face is BusDisplay.Face.Front or BusDisplay.Face.Rear ? 2 : 0;
                var sign = spot.Face is BusDisplay.Face.Rear or BusDisplay.Face.Right ? -1 : 1;
                var c = spot.Centre;
                var hit = body.Hit(axis, axis == 0 ? c.Y : c.X, axis == 2 ? c.Y : c.Z, sign);
                Check.That(hit is not null, $"{id} {spot.Face}: nothing behind the text");
                var gap = (c[axis] - hit!.Value.At) * sign;
                Check.That(gap is > 0 and < 0.02f, $"{id} {spot.Face}: text {gap:0.000} m off its display");
            }
        }
    }
}
