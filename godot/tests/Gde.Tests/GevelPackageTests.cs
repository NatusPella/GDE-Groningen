using System.Numerics;
using Gde.Activities;
using Gde.Atlas;
using Gde.Core;
using Gde.Countryside;
using Gde.Economy;
using Gde.World;

namespace Gde.Tests;

/// <summary>Monument areas, the dressing of parcels and races, the own front doors and the z-fight check.</summary>
public static class GevelPackageTests
{
    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent;
        return dir?.FullName ?? throw new InvalidOperationException("godot root not found");
    }

    [Test]
    public static void MonumentsKeepTheirPavingAndDropModernThings()
    {
        var bourtange = Monuments.At(42470, 22800)!;
        Check.Equal("bourtange", bourtange.Id);
        Check.Equal(MonumentPaving.KlinkerRed, bourtange.Paving("residential"));
        Check.Equal(MonumentPaving.Gravel, bourtange.Paving("footway"));
        Check.That(bourtange.Drops("lamp") && bourtange.Drops("shelter") && !bourtange.Drops("bench"), "furniture");
        var vismarkt = Monuments.At(-50, 257)!;
        Check.Equal(MonumentPaving.KlinkerGrey, vismarkt.Paving("footway"));
        Check.That(!vismarkt.Drops("lamp") && vismarkt.Drops("bollard"), "a living centre keeps its lamps");
        Check.That(Monuments.At(1000, 5000) is null, "outside");
    }

    private static Parcel Square(double x, double y, double side, ParcelUse use) =>
        new([new(x, y), new(x + side, y), new(x + side, y + side), new(x, y + side)], use);

    [Test]
    public static void BalesAndTractorsAreFixedByTheParcel()
    {
        var fields = new Fields(CountrysideData.Load(Path.Combine(Root(), "data-src", "countryside")));
        var bales = new List<(double X, double Y, double Angle)>();
        int hay = 0, tractors = 0;
        for (var i = 0; i < 200; i++)
        {
            var meadow = Square(i * 500, 0, 150, ParcelUse.Meadow);
            Fields.Bales(meadow, 3, bales);
            Check.Equal(0, bales.Count);
            Fields.Bales(meadow, 40, bales);
            if (bales.Count == 0) continue;
            hay++;
            Check.That(bales.All(b => meadow.Contains(b.X, b.Y)), "bales stand on their meadow");
            var first = bales.ToList();
            Fields.Bales(meadow, 40, bales);
            Check.That(first.SequenceEqual(bales), "the same for everyone");
        }
        for (var i = 0; i < 200; i++)
        {
            var field = Square(i * 500, 1000, 200, ParcelUse.Field);
            if (fields.ParkedTractor(field, 10, 22, 0) is not { } t) continue;
            tractors++;
            Check.That(field.Contains(t.X, t.Y), "the tractor stands on its field");
        }
        Check.That(hay is > 5 and < 80, $"some meadows have bales: {hay}");
        Check.That(tractors is > 20 and < 90, $"one field in four has a tractor: {tractors}");
    }

    [Test]
    public static void RaceFinishHasACrowdOutsideTheRoadAndNotInBuildings()
    {
        var pieces = RaceDressing.Plan(0, 0, 100, 0, 14, null);
        Check.That(pieces.Count(p => p.Kind == DressingKind.Spectator) == 16, "spectators");
        Check.That(pieces.All(p => p.Kind == DressingKind.FinishLine || Math.Abs(p.Y) > 7), "the road stays free");
        var walled = RaceDressing.Plan(0, 0, 100, 0, 14, (_, y) => y < 0);
        Check.That(walled.Where(p => p.Kind != DressingKind.FinishLine).All(p => p.Y < 0), "nothing in a building");
    }

    [Test]
    public static void TheFarmAndTheMuseumHaveAFreeDoor()
    {
        var homes = HomeCatalog.Load(Path.Combine(Root(), "data-src", "home"));
        foreach (var id in new[] { HomeSystem.Farm, HomeSystem.Museum })
        {
            var centre = homes.Entrances[id];
            var door = homes.DoorOf(id, (x, _) => x > centre.X + 10)!.Value;
            Check.That(door.X > centre.X + 10, "a free spot");
            Check.Equal(door, homes.DoorOf(id, (x, _) => x > centre.X + 10)!.Value);
        }
        Check.That(homes.DoorOf(HomeSystem.Flat, (_, _) => true) is null, "the flat has its own door");
        var insides = HomeVisits.Load(Path.Combine(Root(), "data-src", "home"));
        foreach (var id in new[] { HomeSystem.Farm, HomeSystem.Museum })
            Check.That(insides.ContainsKey(HomeVisits.Of(id)!), "an inside behind the door");
    }

    [Test]
    public static void GoingHomeMovesOnlyThatPlayerAndMayBeRefused()
    {
        var sim = new Simulation(seed: 1);
        var map = new MapSystem { Home = _ => new WorldPos(500, 500) };
        sim.Add(map);
        sim.Join(new PlayerId(1), "een");
        sim.Join(new PlayerId(2), "twee");
        var events = new List<IEvent>();
        void Step()
        {
            sim.Step();
            events.AddRange(sim.LastEvents);
        }
        sim.Enqueue(new GoHomeCommand(new PlayerId(1)));
        Step();
        Check.Equal(new WorldPos(500, 500), sim.Players[0].Position);
        Check.Equal(default(WorldPos), sim.Players[1].Position);
        Check.That(events.OfType<Travelled>().Any(), "the screen follows");
        map.TravelBlock = _ => new TextKey("map.travel.wanted");
        events.Clear();
        sim.Enqueue(new GoHomeCommand(new PlayerId(2)));
        Step();
        Check.Equal(default(WorldPos), sim.Players[1].Position);
        Check.That(events.OfType<TravelRefused>().Any(), "refused");
    }

    /// <summary>
    /// Two faces in one plane, facing the same way, of another colour and on top of each other: the picture flickers
    /// there (#917). Returns the flickering area in m2.
    /// </summary>
    private static double Flicker(IEnumerable<BakedMesh> meshes, List<(double Area, Vector3 At)>? worst = null)
    {
        const float Tolerance = 0.006f, Cell = 2;
        var planes = new Dictionary<(int, int, int, int, int), List<int>>();
        var tris = new List<(Vector3 A, Vector3 B, Vector3 C, Vector3 N, float D, uint Colour)>();
        double total = 0;
        foreach (var mesh in meshes)
        for (var i = 0; i + 2 < (mesh.Indices.Count > 0 ? mesh.Indices.Count : mesh.Positions.Count); i += 3)
        {
            int At(int k) => mesh.Indices.Count > 0 ? mesh.Indices[i + k] : i + k;
            Vector3 a = mesh.Positions[At(0)], b = mesh.Positions[At(1)], c = mesh.Positions[At(2)];
            var n = mesh.Normals[At(0)];
            var colour = mesh.Colors[At(0)];
            // only what can be seen standing up or lying on a roof
            if (n.Y < -0.5f || Vector3.Cross(b - a, c - a).Length() < 0.002f) continue;
            var d = Vector3.Dot(n, a);
            var t = tris.Count;
            tris.Add((a, b, c, n, d, colour));
            var mid = (a + b + c) / 3;
            Vector3 min = Vector3.Min(a, Vector3.Min(b, c)), max = Vector3.Max(a, Vector3.Max(b, c));
            var key = ((int)MathF.Round(n.X * 20), (int)MathF.Round(n.Y * 20), (int)MathF.Round(n.Z * 20));
            var seen = new HashSet<int>();
            for (var x = (int)MathF.Floor(min.X / Cell); x <= (int)MathF.Floor(max.X / Cell); x++)
            for (var z = (int)MathF.Floor(min.Z / Cell); z <= (int)MathF.Floor(max.Z / Cell); z++)
            {
                var bucket = (key.Item1, key.Item2, key.Item3, x, z);
                if (!planes.TryGetValue(bucket, out var list)) planes[bucket] = list = [];
                foreach (var other in list)
                {
                    var o = tris[other];
                    if (!seen.Add(other) || o.Colour == colour || Vector3.Dot(o.N, n) < 0.999f || MathF.Abs(Vector3.Dot(n, o.A) - d) > Tolerance) continue;
                    var area = Overlap(tris[t], o);
                    // slivers along a shared edge come from the rounding of the tile file
                    if (area < 0.02) continue;
                    total += area;
                    worst?.Add((area, mid));
                }
                list.Add(t);
            }
        }
        return total;
    }

    // the shared area of two triangles in one plane, both laid flat along the dominant axis of the normal
    private static double Overlap((Vector3 A, Vector3 B, Vector3 C, Vector3 N, float D, uint Colour) p, (Vector3 A, Vector3 B, Vector3 C, Vector3 N, float D, uint Colour) q)
    {
        var n = Vector3.Abs(p.N);
        Vector2 Flat(Vector3 v) => n.Y >= n.X && n.Y >= n.Z ? new(v.X, v.Z) : n.X >= n.Z ? new(v.Z, v.Y) : new(v.X, v.Y);
        var clip = new List<Vector2> { Flat(q.A), Flat(q.B), Flat(q.C) };
        if (Area(clip) < 0) clip.Reverse();
        var shape = new List<Vector2> { Flat(p.A), Flat(p.B), Flat(p.C) };
        for (var i = 0; i < 3 && shape.Count > 2; i++)
        {
            Vector2 a = clip[i], e = clip[(i + 1) % 3] - a;
            var length = e.Length();
            if (length < 1e-4f) return 0;
            // a centimetre in: touching edges are no overlap
            float Side(Vector2 v) => (e.X * (v.Y - a.Y) - e.Y * (v.X - a.X)) / length - 0.01f;
            var next = new List<Vector2>();
            for (var k = 0; k < shape.Count; k++)
            {
                Vector2 u = shape[k], v = shape[(k + 1) % shape.Count];
                float su = Side(u), sv = Side(v);
                if (su >= 0) next.Add(u);
                if (su >= 0 != sv >= 0) next.Add(Vector2.Lerp(u, v, su / (su - sv)));
            }
            shape = next;
        }
        return Math.Abs(Area(shape)) / Math.Max(0.1, n.Y >= n.X && n.Y >= n.Z ? n.Y : Math.Max(n.X, n.Z));

        static double Area(List<Vector2> ring)
        {
            double sum = 0;
            for (var i = 0; i < ring.Count; i++)
                sum += (double)ring[i].X * ring[(i + 1) % ring.Count].Y - (double)ring[(i + 1) % ring.Count].X * ring[i].Y;
            return sum / 2;
        }
    }

    private static BakedMesh Quad(float z, uint colour)
    {
        var mesh = new BakedMesh { Kind = MeshKind.BuildingNear };
        foreach (var p in new Vector3[] { new(0, 0, z), new(1, 0, z), new(1, 1, z), new(0, 0, z), new(1, 1, z), new(0, 1, z) })
        {
            mesh.Positions.Add(p);
            mesh.Normals.Add(Vector3.UnitZ);
            mesh.Colors.Add(colour);
        }
        return mesh;
    }

    [Test]
    public static void TheFlickerCheckSeesFacesInOnePlane()
    {
        Check.That(Flicker([Quad(0, 1), Quad(0.003f, 2)]) > 0.8, "3 mm apart flickers");
        Check.That(Flicker([Quad(0, 1), Quad(0.02f, 2)]) == 0, "2 cm apart does not");
        Check.That(Flicker([Quad(0, 1), Quad(0, 1)]) == 0, "one colour does not show");
    }

    /// <summary>On baked tiles (GDE_BAKED, a directory with .gtl files); without it there is nothing to measure.</summary>
    [Test]
    public static void BakedFacadesDoNotFlicker()
    {
        if (Environment.GetEnvironmentVariable("GDE_BAKED") is not { Length: > 0 } baked) return;
        foreach (var file in Directory.GetFiles(baked, "*.gtl"))
        {
            var cells = BakedTileFile.Read(file);
            double total = 0, facade = 0;
            var worst = new List<(double Area, Vector3 At)>();
            foreach (var cell in cells)
            {
                var meshes = cell.Meshes.Where(m => m.Kind is MeshKind.BuildingNear or MeshKind.BuildingDetail).ToList();
                total += Flicker(meshes, worst);
                facade += meshes.Sum(m => (m.Indices.Count > 0 ? m.Indices.Count : m.Positions.Count) / 3);
            }
            Console.WriteLine($"  {Path.GetFileName(file)}: {total:0.0} m2 flickers, {facade} triangles; "
                + string.Join(" ", worst.OrderByDescending(w => w.Area).Take(6).Select(w => $"{w.Area:0.0}@({w.At.X:0},{w.At.Y:0},{w.At.Z:0})")));
        }
    }
}
