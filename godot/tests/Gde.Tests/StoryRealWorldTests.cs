using Gde.Story;
using Gde.Terrain;

namespace Gde.Tests;

/// <summary>Every place the story sends somebody to, checked against the real walls, water and ground.</summary>
public static class StoryRealWorldTests
{
    internal static string Data() => Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src"));

    internal static StoryNavMode ModeOf(string model) => model is "rubberboot" or "sloep" ? StoryNavMode.Boat : StoryNavMode.Car;

    [Test]
    public static void EveryStorySpotCanBeReached()
    {
        var terrain = TerrainWorld.Open(Check.World());
        var nav = new StoryNav(terrain);
        var content = StoryContent.Load(Path.Combine(Data(), "story"));
        var world = StoryWorldData.Load(Data());
        var bad = new List<string>();
        var done = new Dictionary<(double, double, double, StoryNavMode), bool>();

        void Need(string where, double x, double y, double radius, StoryNavMode mode = StoryNavMode.Foot)
        {
            if (!done.TryGetValue((x, y, radius, mode), out var ok)) done[(x, y, radius, mode)] = ok = nav.Reachable(x, y, radius, mode);
            if (!ok) bad.Add($"{where} {mode} ({x:0.#},{y:0.#}) r{radius}");
        }

        foreach (var step in content.Steps)
        {
            if (step.Start is { } start) Need(step.Id + " start", start.X, start.Y, start.Radius);
            var model = world.Tasks.GetValueOrDefault(step.Id)?.Vehicle?.Model;
            var open = world.Tasks.GetValueOrDefault(step.Id)?.Open;
            for (var i = 0; i < step.Stages.Length; i++)
            {
                var stage = step.Stages[i];
                var where = $"{step.Id}:{i}";
                var task = world.Tasks.GetValueOrDefault(where);
                if (task?.Vehicle is { } vehicle)
                {
                    model = vehicle.Model;
                    if (vehicle is { X: { } vx, Y: { } vy } && vehicle.Model is not ("kist" or "wiekenwubbo"))
                        Need(where + " vehicle " + model, vx, vy, 2, ModeOf(model));
                    // a boat with its bow or stern on the bank cannot move at all
                    if (ModeOf(vehicle.Model) == StoryNavMode.Boat && vehicle is { X: { } bx, Y: { } by })
                        foreach (var d in new[] { -3.0, 0, 3 })
                            if (!terrain.Floatable(bx + Math.Cos(vehicle.Heading) * d, by + Math.Sin(vehicle.Heading) * d)) bad.Add($"{where}: {vehicle.Model} is aground");
                }
                if (task?.Warp is not null) model = null;
                // inside an opened building the walls are no obstacle
                bool Inside(double x, double y) => open?.Contains(new(x, y)) == true;
                if (stage.At is { } at && !Inside(at.X, at.Y)) Need(where, at.X, at.Y, at.Radius, model is "rubberboot" or "sloep" ? StoryNavMode.Boat : StoryNavMode.Foot);
                foreach (var p in stage.Points) Need(where + " route", p.X, p.Y, stage.Radius);
                if (stage.Signal == "landmark")
                {
                    var found = world.Landmarks.Count(l => (stage.At?.Contains(new(l.X, l.Y)) ?? true) && nav.Reachable(l.X, l.Y, 40, StoryNavMode.Foot));
                    if (found < stage.Count) bad.Add($"{where} landmarks: {found} of {stage.Count} reachable");
                }
                if (stage.Signal?.StartsWith("arrive:shop:", StringComparison.Ordinal) == true)
                    if (!world.Shops[stage.Signal["arrive:shop:".Length..]].Take(8).Any(p => nav.Reachable(p.X, p.Y, 14, StoryNavMode.Foot)))
                        bad.Add($"{where} no shop reachable");
                if (task is null) continue;
                if (task.Warp is { } warp) Need(where + " warp", warp.X, warp.Y, 3);
                if (!task.Aircraft && task.Type is TaskKind.Act or TaskKind.Touch)
                    foreach (var s in task.Spots.Where(s => !Inside(s.X, s.Y))) Need(where + " spot " + s.Id, s.X, s.Y, s.Radius);
                if (task.Type != TaskKind.Follow) continue;
                var mode = step.Id == "M11" ? StoryNavMode.Boat : StoryNavMode.Car;
                // the target moves in a straight line from point to point: no walls, and nowhere the chaser cannot follow
                for (var k = 1; k < task.Path.Length; k++)
                {
                    var (a, b) = (task.Path[k - 1], task.Path[k]);
                    double length = Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y));
                    int blocked = 0, total = 0;
                    for (var d = 0.0; d <= length; d += 4, total++)
                        {
                            var (x, y) = (a.X + (b.X - a.X) * d / length, a.Y + (b.Y - a.Y) * d / length);
                            // passages through buildings count as road
                            var wet = terrain.SurfaceAt(x, y) is Gde.Vehicles.Surface.Water or Gde.Vehicles.Surface.OpenWater;
                            if (terrain.InBuilding(x, y) || wet != (mode == StoryNavMode.Boat)) blocked++;
                        }
                    // a corner cut by the route is fine; a line through houses is not
                    if (blocked > Math.Max(3, total / 25)) bad.Add($"{where} path {k} {mode}: {blocked} of {total} blocked");
                }
            }
        }
        Check.That(bad.Count == 0, $"{bad.Count} unreachable:\n  " + string.Join("\n  ", bad));
    }

    [Test]
    public static void TheWholeStoryCanBePlayedInTheRealWorld()
    {
        // the better part of an hour: a bot drives the whole story, with GDE_STORY_REAL=1
        if (Environment.GetEnvironmentVariable("GDE_STORY_REAL") is null) throw new Skip("GDE_STORY_REAL not set");
        var game = new StoryPlaythroughTests.Game(Check.World());
        StoryPlaythroughTests.PlayThrough(game);
    }
}
