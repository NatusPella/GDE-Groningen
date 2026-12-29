using Gde.Core;
using Gde.Interiors;
using static Gde.Tests.InteriorSupport;

namespace Gde.Tests;

public static class InteriorLayoutTests
{
    private static readonly string[] Types =
    [
        "house", "apartments", "dormitory", "retail", "office", "church", "chapel", "mosque", "train_station", "library", "garage", "service",
        "warehouse", "shed", "barn", "greenhouse", "civic", "hospital", "school", "hotel", "sports_centre", "museum", "cinema", "police",
        "fire_station", "pharmacy", "yes",
    ];

    [Test]
    public static void EveryKindHasAWalkableInterior()
    {
        var planner = new InteriorPlanner(Content);
        var kinds = new HashSet<string>();
        var random = new DeterministicRandom(7);
        var planned = 0;
        for (var id = 1L; id <= 600; id++)
        {
            var type = Types[(int)(id % Types.Length)];
            var plan = planner.Plan(Box(id, 4 + random.NextDouble() * 24, 5 + random.NextDouble() * 18, type, 2.8 + random.NextDouble() * 9) with { Use = id % 13 == 0 ? "cafe" : null });
            if (plan is null) continue;
            planned++;
            kinds.Add(plan.Key);
            Valid(plan, $"{type} #{id} {plan.Key}");
        }
        Check.That(planned > 450, $"planned {planned}");
        foreach (var key in Content.Plans.Plans.Keys.Where(k => k != "publiek"))
            Check.That(kinds.Contains(key), $"kind never planned: {key}");
    }

    private static void Valid(InteriorPlan plan, string name)
    {
        var l = plan.Layout;
        var grid = l.Grid();
        Check.That(grid.Reached.Any(x => x), name + ": no way in");
        foreach (var it in l.Items)
        {
            var r = it.Rect;
            Check.That(r.U0 >= l.Hall.U0 - 1e-6 && r.U1 <= l.Hall.U1 + 1e-6 && r.V0 >= l.Hall.V0 - 1e-6 && r.V1 <= l.Hall.V1 + 1e-6, $"{name}: {it.Type} outside the hall");
            Check.That(!it.Solid || !r.Meets(new Rect(-0.6, 0.6, l.Hall.V0, l.Hall.V0 + 1.2)), $"{name}: {it.Type} blocks the door");
        }
        var solids = l.Items.Where(i => i.Solid).ToList();
        for (var i = 0; i < solids.Count; i++)
        for (var k = i + 1; k < solids.Count; k++)
            Check.That(!solids[i].Rect.Meets(solids[k].Rect, -1e-6), $"{name}: {solids[i].Type} overlaps {solids[k].Type}");
        foreach (var s in l.Use) Check.That(grid.ReachableNear(s.U, s.V, s.Reach), $"{name}: cannot reach {s.Id}");
        foreach (var p in l.People.Where(p => !p.Staff)) Check.That(grid.ReachableNear(p.U, p.V, 0.5), $"{name}: cannot reach {p.Role}");
        foreach (var room in l.Rooms)
            Check.That(grid.ReachableNear((room.Area.U0 + room.Area.U1) / 2, (room.Area.V0 + room.Area.V1) / 2, 1.2), $"{name}: room {room.Id} closed off");
    }

    [Test]
    public static void SameBuildingSameInterior()
    {
        var a = new InteriorPlanner(Content).Plan(Box(42, 9, 12, "retail"))!;
        var b = new InteriorPlanner(Content).Plan(Box(42, 9, 12, "retail"))!;
        Check.Equal(string.Join(";", a.Layout.Items), string.Join(";", b.Layout.Items), "items");
        Check.Equal(string.Join(";", a.Layout.People), string.Join(";", b.Layout.People), "people");
    }

    [Test]
    public static void HallStaysInsideTheFootprintAndDoorFacesTheStreet()
    {
        var plan = new InteriorPlanner(Content).Plan(Box(3, 8, 10))!;
        Check.That(Math.Abs(plan.Door.Y) < 0.01, "door on the street side");
        foreach (var (u, v) in new[] { (plan.Layout.Hall.U0, plan.Layout.Hall.V0), (plan.Layout.Hall.U1, plan.Layout.Hall.V1) })
        {
            var p = plan.Frame.ToWorld(u, v);
            Check.That(p.X is > 0.2 and < 7.8 && p.Y is > 0.2 and < 9.8, $"hall corner {p}");
        }
    }

    [Test]
    public static void SmallAndUnfitBuildingsStayShut()
    {
        var planner = new InteriorPlanner(Content);
        Check.That(planner.Plan(Box(1, 8, 8, "roof")) is null, "roof");
        Check.That(planner.Plan(Box(2, 2, 2, "house"), out var why) is null && why == NoInterior.Small, "tiny house");
        Check.Equal("kerk:kapel", planner.Plan(Box(3, 5, 7, "church"))!.Key, "small church");
    }

    [Test]
    public static void MostHomesStandOpen()
    {
        var planner = new InteriorPlanner(Content);
        var open = Enumerable.Range(1, 2000).Count(i => planner.HomeStandsOpen(InteriorPlanner.SeedOf(i)));
        Check.That(open is > 1620 and < 1780, $"open {open}");
    }

    /// <summary>ADR 0078: planning must fit a frame.</summary>
    [Test]
    public static void PlanningIsCheap()
    {
        var planner = new InteriorPlanner(Content);
        planner.Plan(Box(1, 20, 16, "office"));
        var watch = System.Diagnostics.Stopwatch.StartNew();
        for (var id = 2; id < 102; id++) planner.Plan(Box(id, 20, 16, Types[id % Types.Length], 8));
        // a generous bound: unoptimised builds and busy machines are several times slower (Release: about 16 ms)
        Check.That(watch.Elapsed.TotalMilliseconds / 100 < 150, $"{watch.Elapsed.TotalMilliseconds / 100:0.0} ms per plan");
        Console.WriteLine($"interior planning: {watch.Elapsed.TotalMilliseconds / 100:0.00} ms average");
    }
}
