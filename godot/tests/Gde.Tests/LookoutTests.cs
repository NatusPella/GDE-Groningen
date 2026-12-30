using System.Text.Json;
using Gde.Core;
using Gde.Forum;
using Gde.Places;
using Gde.Terrain;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

public static class LookoutTests
{
    private static string Root => Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../.."));

    private static ViewpointData Data() => ViewpointData.Parse(File.ReadAllText(Path.Combine(Root, "data-src", "places", "viewpoints.json")));

    [Test]
    public static void DataIsCompleteAndNamed()
    {
        var data = Data();
        var texts = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(Root, "text", "lookout.nl.json")))!;
        Check.That(data.Viewpoints.Length is >= 6 and <= 8, "a few good viewpoints");
        Check.Equal(data.Viewpoints.Length, data.Viewpoints.Select(v => v.Id).Distinct().Count(), "unique ids");
        foreach (var view in data.Viewpoints)
        {
            Check.That(texts.ContainsKey("lookout.view." + view.Id), view.Id + " has a name");
            Check.That(view.Spots.Length > 0 && view.Eye > 1.5, view.Id + " has a spot and an eye above the ground");
            foreach (var spot in view.Spots)
                Check.Equal(view.Id, data.At(spot[0], spot[1], view.Above + 1, data.Reach)?.Id ?? "", "the spot leads to its own view");
            // every direction has a place for the eye, never further than the thing it stands on
            for (var k = 0; k < 72; k++)
            {
                var (dx, dy) = view.Offset(k * Math.Tau / 72);
                var out_ = Math.Sqrt(dx * dx + dy * dy);
                Check.That(out_ < 50, view.Id + " eye close by");
                Check.That(view.Kind == "walk" || out_ > 1, view.Id + " eye outward");
            }
        }
        foreach (var mark in data.Landmarks) Check.That(texts.ContainsKey("lookout.mark." + mark.Id), mark.Id + " has a name");
    }

    [Test]
    public static void EveryViewpointIsReachedOnASurface()
    {
        var world = TerrainWorld.Open(Check.World());
        var data = Data();
        var walls = new Obstacle[2048];
        foreach (var view in data.Viewpoints)
        {
            foreach (var spot in view.Spots)
            {
                double x = spot[0], y = spot[1];
                world.Preload(x, y);
                if (view.Above > 0)
                {
                    var at = ForumPlan.ToLocal(x, y);
                    Check.That(ForumPlan.Floor(ForumPlan.Roof, at.U, at.V), view.Id + " spot on the roof floor");
                    var step = ForumPlan.Step(x, y, ForumPlan.Top, 0.05, 0.05);
                    Check.That(step is { } s && Math.Abs(s.Z - ForumPlan.Top) < 0.5, view.Id + " a walker stays on the roof");
                    continue;
                }
                Check.That(world.CanStand(x, y, world.GroundHeight(x, y)), $"{view.Id} can stand at {x},{y}");
                Check.That(Math.Abs(world.GroundHeight(x, y) - world.TerrainHeight(x, y)) < 1, view.Id + " nothing to fall from");
            }
            // the eye is never inside a wall: whatever stands round it is lower
            var ground = world.TerrainHeight(view.X, view.Y);
            world.Preload(view.X, view.Y);
            for (var k = 0; k < 36; k++)
            {
                var (dx, dy) = view.Offset(k * Math.Tau / 36);
                double x = view.X + dx, y = view.Y + dy;
                var found = world.Obstacles(x, y, 0.4, walls);
                for (var i = 0; i < found; i++)
                    if (view.Id is not ("forum" or "martinitoren") && double.IsFinite(walls[i].Top))
                        Check.That(walls[i].Top < ground + view.Eye - 0.3 || Far(walls[i], x, y), $"{view.Id} eye above wall {walls[i].Top:0.0}");
            }
        }

        static bool Far(Obstacle o, double x, double y)
        {
            double du = o.Bx - o.Ax, dv = o.By - o.Ay, l2 = du * du + dv * dv;
            var t = l2 > 0 ? Math.Clamp(((x - o.Ax) * du + (y - o.Ay) * dv) / l2, 0, 1) : 0;
            double ex = x - o.Ax - du * t, ey = y - o.Ay - dv * t;
            return ex * ex + ey * ey > 0.4 * 0.4;
        }
    }

    // nothing of the baked Forum is left to stand in on its roof terrace
    [Test]
    public static void ForumRoofIsClearForPeople()
    {
        var root = Check.World();
        var manifest = JsonSerializer.Deserialize<BakedManifest>(File.ReadAllText(Path.Combine(root, "manifest.json")),
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
        var (above, cut) = (0, 0);
        foreach (var tile in manifest.Tiles.Where(t => t.I is -1 or 0 && t.J is -1 or 0))
        {
            var (ox, oy) = (330 + 1000.0 * tile.I, 75 + 1000.0 * tile.J);
            var path = Path.Combine(root, tile.Key + ".gtl");
            if (!File.Exists(path)) continue;
            foreach (var mesh in BakedTileFile.Read(path).SelectMany(c => c.Meshes))
            {
                var before = mesh.Indices.Count;
                Gde.Linked.Forum.ForumCut.Apply(mesh, ox, oy);
                cut += before - mesh.Indices.Count;
                if (mesh.Kind is MeshKind.Ground or MeshKind.Water or MeshKind.Drive) continue;
                foreach (var p in mesh.Indices.Select(i => mesh.Positions[i]))
                {
                    var at = ForumPlan.ToLocal(ox + p.X, oy + p.Z);
                    if (p.Y > ForumPlan.Top + 0.1 && ForumPlan.Inside(at.U, at.V, ForumPlan.Top, 1)) above++;
                }
            }
        }
        Check.That(cut > 0, "the baked Forum is there to cut");
        Check.Equal(0, above, "baked corners above the terrace");
    }

    [Test]
    public static void DiscoveredOncePerPlayerAndSaved()
    {
        var data = Data();
        var view = data.Find("eemsdijk")!;
        var simulation = new Simulation();
        var system = new LookoutSystem(data, (_, _) => 0);
        simulation.Add(system);
        var (one, two) = (new PlayerId(1), new PlayerId(2));
        simulation.Join(one, "een").Position = new WorldPos(view.Spots[0][0], view.Spots[0][1]);
        simulation.Join(two, "twee").Position = new WorldPos(0, 0);
        simulation.Enqueue(new LookOut(one, view.Id));
        simulation.Enqueue(new LookOut(two, view.Id));
        simulation.Step();
        Check.Equal(1, system.Count(one), "counted");
        Check.Equal(0, system.Count(two), "too far away");
        var found = simulation.LastEvents.OfType<ViewpointDiscovered>().Single();
        Check.Equal(data.Reward, found.Reward, "reward");
        simulation.Enqueue(new LookOut(one, view.Id));
        simulation.Step();
        Check.Equal(0, simulation.LastEvents.OfType<ViewpointDiscovered>().Count(), "only once");

        var copy = new LookoutSystem(data, (_, _) => 0);
        copy.Load(System.Text.Json.Nodes.JsonNode.Parse(system.Save().ToJsonString())!);
        Check.That(copy.Found(one, view.Id) && !copy.Found(two, view.Id), "saved per player");
        copy.Reset();
        Check.Equal(0, copy.Count(one), "reset");
    }
}
