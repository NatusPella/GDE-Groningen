using Gde.Linked.VehicleModels;
using Gde.Vehicles;
using Godot;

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
            if ((spec.Family == VehicleFamily.Trailer ? heads.Count != 0 : heads.Count != pairs && !(pairs == 1 && heads.Count == 2))
                // the front half of a bus with a turntable leaves its rear lamps to the other half
                || (spec.Rear is not null ? tails.Count != 0 : tails.Count != pairs && !(pairs == 1 && tails.Count == 2))) wrong.Add($"{spec.Id}: {heads.Count} head, {tails.Count} tail");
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

    // distance from p to the triangle abc (Ericson, Real-Time Collision Detection)
    private static float Distance(Vector3 p, Vector3 a, Vector3 b, Vector3 c)
    {
        Vector3 ab = b - a, ac = c - a, ap = p - a, bp = p - b, cp = p - c;
        float d1 = ab.Dot(ap), d2 = ac.Dot(ap), d3 = ab.Dot(bp), d4 = ac.Dot(bp), d5 = ab.Dot(cp), d6 = ac.Dot(cp);
        if (d1 <= 0 && d2 <= 0) return ap.Length();
        if (d3 >= 0 && d4 <= d3) return bp.Length();
        if (d6 >= 0 && d5 <= d6) return cp.Length();
        float vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
        if (vc <= 0 && d1 >= 0 && d3 <= 0) return (ap - ab * (d1 / (d1 - d3))).Length();
        if (vb <= 0 && d2 >= 0 && d6 <= 0) return (ap - ac * (d2 / (d2 - d6))).Length();
        if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return (bp - (c - b) * ((d4 - d3) / (d4 - d3 + d5 - d6))).Length();
        return MathF.Abs((ab.Cross(ac)).Normalized().Dot(ap));
    }

    private static float Nearest(Vector3 p, MeshData mesh)
    {
        var best = float.MaxValue;
        for (var i = 0; i < mesh.Vertices.Count; i += 3)
            best = MathF.Min(best, Distance(p, mesh.Vertices[i], mesh.Vertices[i + 1], mesh.Vertices[i + 2]));
        return best;
    }

    [Test]
    public static void EveryLampLiesOnTheBodySurface()
    {
        var pack = Read();
        var wrong = new List<string>();
        var added = new List<string>();
        var mounted = new List<string>();
        foreach (var spec in VehicleTests.Catalog().All)
        {
            if (spec.Family is VehicleFamily.Boat or VehicleFamily.Plane or VehicleFamily.Helicopter) continue;
            if (!pack.Models.TryGetValue(spec.Id, out var entry)) continue;
            var before = PackMesh.Unpack(pack, entry.Near, entry.Wheel);
            var mesh = PackMesh.Unpack(pack, entry.Near, entry.Wheel);
            var units = LampRig.Apply(mesh, spec, false);
            if (units.Any(u => u.Added)) added.Add($"{spec.Id} ({string.Join(", ", units.Where(u => u.Added).Select(u => u.Surface).Distinct())})");
            foreach (var u in units)
            {
                var side = u.Surface == Gde.Linked.VehicleModels.Surface.HeadLamp || u.At.Z > 0 ? 1 : -1;
                float all = 0, shown = 0;
                for (var i = 0; i < mesh.Vertices.Count; i += 3)
                {
                    if ((int)(mesh.Uv[i].X + 0.5f) % 32 != (int)u.Surface) continue;
                    Vector3 p0 = mesh.Vertices[i], p1 = mesh.Vertices[i + 1], p2 = mesh.Vertices[i + 2];
                    var p = (p0 + p1 + p2) / 3;
                    if (MathF.Abs(p.X - u.At.X) > u.Size.X / 2 || MathF.Abs(p.Y - u.At.Y) > u.Size.Y / 2 || p.Z * side < 0) continue;
                    // only the faces that look outwards: the sides of a lamp are not seen from the end
                    if (mesh.Normals[i].Z * side < 0.05f) continue;
                    var area = (p1 - p0).Cross(p2 - p0).Length();
                    all += area;
                    if (!(LampRig.Reach(mesh, p.X, p.Y, side) is { } z && p.Z * side < z * side - 0.015f)) shown += area;
                    if (Nearest(p, before) > 0.015f) mounted.Add(spec.Id);
                }
                if (all == 0) wrong.Add($"{spec.Id}: {u.Surface} has no surface");
                // a bar or a grille may cross a lamp; most of it has to show
                else if (shown < all * 0.5f) wrong.Add($"{spec.Id}: {u.Surface} {shown / all:P0} visible");
            }
        }
        Console.WriteLine("lamp part added in the body: " + string.Join("; ", added));
        Console.WriteLine("on a bracket: " + string.Join(", ", mounted.Distinct()));
        Check.Equal("", string.Join("\n", wrong.Distinct()));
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
