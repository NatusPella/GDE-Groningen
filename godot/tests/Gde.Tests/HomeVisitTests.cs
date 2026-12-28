using System.Text.Json;
using Gde.Economy;
using Gde.Story;

namespace Gde.Tests;

public static class HomeVisitTests
{
    [Test]
    public static void EveryHomeOfTheStoryCanBeWalkedThrough()
    {
        var data = Path.Combine(RulesSource.Godot, "data-src");
        var plans = HomeVisits.Load(Path.Combine(data, "home"));
        var content = StoryContent.Load(Path.Combine(data, "story"));
        var texts = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(RulesSource.Godot, "text", "street.nl.json")))!;
        Check.Equal(5, plans.Count, "farm, museum, Oma, harbour office and barn");
        foreach (var plan in plans.Values)
        {
            Check.That(content.IndexOf(plan.From) >= 0, plan.Id + " opens at a step");
            Check.That(texts.ContainsKey("street.visit.enter." + plan.Id), plan.Id + " has a prompt");
            var walk = new RoomWalk(plan.Width, plan.Depth, plan.Walls, plan.Solids.Select(s => new FloorBox(s[0], s[1], s[2], s[3])).ToList());
            var (x, z) = walk.Entrance(plan.Entry.X, plan.Entry.Z);
            Check.That(walk.Free(x, z) && plan.UseAt(plan.Uses["door"].X, plan.Uses["door"].Z) == "door", plan.Id + " has a way in and out");
        }
    }
}
