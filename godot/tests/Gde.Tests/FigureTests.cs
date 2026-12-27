using Gde.Interiors;
using Gde.Linked.Characters;
using Gde.Linked.Interiors;
using Gde.Wardrobe;
using static Gde.Tests.InteriorSupport;

namespace Gde.Tests;

public static class FigureTests
{
    private static readonly Lazy<WardrobeCatalog> Data = new(() =>
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Gde.slnx"))) dir = dir.Parent;
        return WardrobeCatalog.Load(Path.Combine(dir!.FullName, "data-src", "wardrobe"));
    });

    [Test]
    public static void TheFigureWearsTheWardrobe()
    {
        var catalog = Data.Value;
        var worn = new Dictionary<string, string>(catalog.Data.DefaultWorn["tammo"]) { ["hair"] = "bald.zwart" };
        var start = PersonStyle.From(catalog, Hero.Tammo, worn, null);
        Check.That(!start.Female && start.Cover == HairCover.Bald, "man with a bald head");
        Check.Equal(catalog.Data.Palette.First(c => c.Id == "blauw").Hex, start.Shirt, "the jacket colours the body");
        Check.That(start.Extras.Any(e => e.Kind == "hat.tammo"), "the cap is on");

        worn.Remove("hat");
        var bare = PersonStyle.From(catalog, Hero.Tammo, worn, null);
        Check.That(bare.Key != start.Key && !bare.Extras.Any(e => e.Kind.StartsWith("hat.")), "another key without the cap");

        var looks = new Dictionary<string, string> { ["huid"] = "ebbenhout", ["lengte"] = "2", ["bouw"] = "breed", ["haarstijl"] = "ponytail" };
        var appearance = Appearance.Clean(catalog, Hero.Anita, looks);
        var other = PersonStyle.From(catalog, Hero.Anita, catalog.Data.DefaultWorn["anita"], appearance);
        Check.That(other.Female && other.Skin == 9 && other.Height > 1 && other.Width > 1, "appearance shows");
    }

    [Test]
    public static void AJackIsNotASuitAndStubbleIsNotAMoustache()
    {
        var catalog = Data.Value;
        var worn = new Dictionary<string, string>(catalog.Data.DefaultWorn["tammo"]);
        var start = PersonStyle.From(catalog, Hero.Tammo, worn, null);
        Check.Equal("Casual_Body", start.Body, "a man's jack has no tie");
        var hair = start.Extras.Single(e => e.Kind == "face.stubble").Color;
        Check.That(hair != PersonStyle.NaturalHair && (hair >> 16) > (PersonStyle.NaturalHair >> 16), "stubble is lighter than the hair");

        worn.Remove("outer");
        Check.Equal("Casual2_Body", PersonStyle.From(catalog, Hero.Tammo, worn, null).Body, "without a shirt a plain T-shirt");
    }

    [Test]
    public static void EveryOutfitGivesAFigure()
    {
        var catalog = Data.Value;
        foreach (var item in catalog.Data.Items)
        foreach (var color in item.Colors)
        {
            var worn = new Dictionary<string, string>(catalog.Data.DefaultWorn["anita"]) { [item.Slot] = $"{item.Id}.{color}" };
            PersonStyle.From(catalog, Hero.Anita, worn, null);
        }
    }

    private static IEnumerable<InteriorPlan> Plans()
    {
        var planner = new InteriorPlanner(Content);
        string[] types = ["house", "retail", "office", "apartments", "hotel", "school", "church", "train_station", "library", "yes"];
        for (var id = 1L; id <= 80; id++)
            if (planner.Plan(Box(id, 8 + id % 9, 9 + id % 7, types[(int)(id % types.Length)], 4 + id % 12)) is { } plan) yield return plan;
    }

    [Test]
    public static void UpperFloorsAreReachableFromTheirStairs()
    {
        int stairs = 0, lifts = 0;
        foreach (var plan in Plans())
        {
            var floors = InteriorFloors.For(Content.Plans, plan, 9);
            if (floors.Way == WayUp.None) continue;
            if (floors.Way == WayUp.Lift) lifts++;
            else stairs++;
            foreach (var layout in floors.Levels)
                Check.That(layout.Free(floors.U, floors.V), $"{plan.Key} #{plan.Building}: no room at the way up");
            Check.Equal(1, InteriorFloors.For(Content.Plans, plan, 3).Levels.Length, "a low building has one floor");
        }
        Check.That(stairs > 5 && lifts > 2, $"stairs {stairs}, lifts {lifts}");
    }

    [Test]
    public static void PeopleWalkAroundInsideTheRoom()
    {
        var moved = 0;
        foreach (var plan in Plans().Where(p => p.Layout.People.Count > 0))
        {
            var walkers = new InteriorWalkers(plan.Layout, plan.Seed);
            var start = walkers.All.Select(w => (w.U, w.V)).ToList();
            var far = new bool[start.Count];
            var hall = plan.Layout.Hall;
            for (var i = 0; i < 1200; i++)
            {
                walkers.Step(0.05);
                for (var n = 0; n < walkers.All.Count; n++)
                {
                    var w = walkers.All[n];
                    Check.That(w.U >= hall.U0 && w.U <= hall.U1 && w.V >= hall.V0 && w.V <= hall.V1, $"{plan.Key}: {w.Person.Role} left the hall");
                    far[n] |= Math.Abs(w.U - start[n].U) + Math.Abs(w.V - start[n].V) > 0.3;
                }
            }
            moved += far.Count(x => x);
        }
        Check.That(moved > 20, $"only {moved} moved");
    }

    [Test]
    public static void RoomsAreDressedTheSameEveryTime()
    {
        foreach (var plan in Plans())
        {
            var boxes = InteriorFurnishing.Build(plan.Layout, Content.Plans, plan.Seed);
            Check.That(boxes.SequenceEqual(InteriorFurnishing.Build(plan.Layout, Content.Plans, plan.Seed)), "not the same twice");
            Check.That(boxes.Count >= plan.Layout.Items.Count, "every item has a shape");
            Check.That(boxes.All(b => b.Y1 >= b.Y0 && b.Rect.Width >= 0 && b.Rect.Depth >= 0), $"{plan.Key}: inside out box");
        }
    }
}
