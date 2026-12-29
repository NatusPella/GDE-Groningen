using Gde.Linked.VehicleModels;
using Gde.Vehicles;

namespace Gde.Tests;

public static class LampTests
{
    private static ModelPack Read()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent!;
        using var file = File.OpenRead(Path.Combine(dir.FullName, "data-src/vehicles/models.bin.gz"));
        return ModelPack.Read(file);
    }

    [Test]
    public static void EveryRoadVehicleCarriesItsLampsInTheRightPlaces()
    {
        var pack = Read();
        var wrong = new List<string>();
        foreach (var spec in VehicleTests.Catalog().All)
        {
            if (spec.Family is VehicleFamily.Boat or VehicleFamily.Plane or VehicleFamily.Helicopter) continue;
            if (!pack.Models.TryGetValue(spec.Id, out var entry)) continue;
            var mesh = PackMesh.Unpack(pack, entry.Near, entry.Wheel);
            var units = LampRig.Apply(mesh, spec, false);
            var heads = units.Where(u => u.Surface == Gde.Linked.VehicleModels.Surface.HeadLamp).ToList();
            var tails = units.Where(u => u.Surface == Gde.Linked.VehicleModels.Surface.TailLamp).ToList();
            var pairs = spec.Family is VehicleFamily.Motorcycle or VehicleFamily.Scooter or VehicleFamily.Bicycle ? 1 : 2;
            if (heads.Count != (spec.Family == VehicleFamily.Trailer ? 0 : pairs) || tails.Count != pairs) wrong.Add($"{spec.Id}: {heads.Count} head, {tails.Count} tail");
            foreach (var u in units)
            {
                var rear = u.Surface is Gde.Linked.VehicleModels.Surface.TailLamp or Gde.Linked.VehicleModels.Surface.BrakeLamp or Gde.Linked.VehicleModels.Surface.ReverseLamp;
                if (rear && u.At.Z >= 0 && spec.Family != VehicleFamily.Trailer) wrong.Add($"{spec.Id}: rear lamp at the front ({u.At.Z:0.00})");
                if (u.Surface == Gde.Linked.VehicleModels.Surface.HeadLamp && (u.At.Z <= 0 || u.At.Y < 0.39f)) wrong.Add($"{spec.Id}: headlamp at {u.At}");
                if (rear && u.At.Y - u.Size.Y / 2 < LampRig.LowestRear(spec) - 0.01f) wrong.Add($"{spec.Id}: rear lamp too low ({u.At.Y:0.00})");
                if (MathF.Abs(u.At.X) > spec.Width / 2 + 0.45) wrong.Add($"{spec.Id}: lamp beside the body ({u.At.X:0.00})");
            }
            foreach (var group in units.GroupBy(u => u.Surface is Gde.Linked.VehicleModels.Surface.IndicatorLeft or Gde.Linked.VehicleModels.Surface.IndicatorRight
                         ? Gde.Linked.VehicleModels.Surface.IndicatorLeft : u.Surface))
                if (MathF.Abs(group.Sum(u => u.At.X)) > 0.12f * group.Count()) wrong.Add($"{spec.Id}: {group.Key} not left and right alike");
        }
        Check.Equal("", string.Join("\n", wrong));
    }

    [Test]
    public static void NoPanelGlowsAsALamp()
    {
        var pack = Read();
        foreach (var (name, entry) in pack.Models)
        {
            var mesh = PackMesh.Unpack(pack, entry.Near, entry.Wheel);
            LampRig.Demote(mesh);
            for (var i = 0; i < mesh.Vertices.Count; i += 3)
            {
                if ((int)(mesh.Uv[i].X + 0.5f) % 32 != (int)Gde.Linked.VehicleModels.Surface.HeadLamp) continue;
                var across = MathF.Max(mesh.Vertices[i].DistanceTo(mesh.Vertices[i + 1]), mesh.Vertices[i].DistanceTo(mesh.Vertices[i + 2]));
                Check.That(across < 0.8f, $"{name}: a lamp of {across:0.00} m");
            }
        }
    }

    [Test]
    public static void CrashesAndBulletsBreakOneCornerAtATime()
    {
        Check.Equal(LampParts.None, VehicleLamps.Crash(1, -1, 3));
        Check.Equal(LampParts.HeadLeft, VehicleLamps.Crash(1, -0.6, 5));
        Check.Equal(LampParts.TailRight | LampParts.BrakeRight | LampParts.IndicatorRearRight, VehicleLamps.Crash(-1, 0.6, 7));
        var first = VehicleLamps.Shot(-1, -0.5, LampParts.None);
        Check.Equal(LampParts.TailLeft, first);
        Check.Equal(LampParts.BrakeLeft, VehicleLamps.Shot(-1, -0.5, first));
        Check.Equal(LampParts.HeadRight, VehicleLamps.Shot(1, 0.5, first));
    }
}
