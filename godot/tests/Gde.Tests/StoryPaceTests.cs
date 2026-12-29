using Gde.Core;
using Gde.Story;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>Milestones, story areas, the radio record of a scene and the filters and ditches of this round.</summary>
public static class StoryPaceTests
{
    [Test]
    public static void MilestonesLeaveNoLongGap()
    {
        // the main line alone is held against the modelled playing time, not against these targets (scripts/story_pace_test.mjs)
        var sorted = PaceSystem.Milestones.Select(m => m.Hour).Order().Prepend(0).ToArray();
        for (var i = 1; i < sorted.Length; i++)
            Check.That(sorted[i] - sorted[i - 1] <= PaceSystem.MaxGapHours, $"gap before hour {sorted[i]}");
        Check.That(PaceSystem.Of("M01") is { Id: "eerste-klus" }, "first job");
        Check.That(PaceSystem.Of("nothing") is null, "no milestone");
        Check.Equal(PaceSystem.Milestones.Length, PaceSystem.Milestones.Select(m => m.Step).Distinct().Count(), "one per step:");
    }

    [Test]
    public static void PlacesLieInTheirOwnArea()
    {
        foreach (var p in StoryRegions.Places) Check.Equal(p.Region, StoryRegions.RegionAt(p.X, p.Y), p.Place);
        Check.That(StoryRegions.RegionAt(500000, 500000) is null, "far away is no area");
    }

    [Test]
    public static void ADitchSlowsACarDown()
    {
        Check.Equal(2.0, VehicleSystem.DitchEntrySpeed(2), "slow:");
        Check.Equal(6.0, VehicleSystem.DitchEntrySpeed(30), "fast keeps a fifth:");
        Check.Equal(-6.0, VehicleSystem.DitchEntrySpeed(-30), "reverse:");
        Check.Equal(VehicleSystem.DitchTop, VehicleSystem.DitchDragSpeed(3.1, 1), "never past the crawl:");
    }
}

/// <summary>Amounts that grow with the story and the order of play (issue 1682).</summary>
public static class StoryAmountTests
{
    [Test]
    public static void AmountsGrowWithTheStory()
    {
        Check.Equal(100L, PaceSystem.BonusAt(0.5), "the first job:");
        Check.Equal(400L, PaceSystem.BonusAt(40), "the end:");
        Check.Equal(1.0, PaceSystem.Growth(_ => false), "a new game:");
        Check.Equal(2.0, PaceSystem.Growth(step => step == "L2"), "halfway:");
        Check.Equal(3.0, PaceSystem.Growth(_ => true), "after the story:");
    }

    [Test]
    public static void NoStepAsksForALaterOne()
    {
        var content = StoryContent.Load(Path.Combine(ActivityBed.Root(), "data-src", "story"));
        var order = content.Steps.ToDictionary(s => s.Id, s => s.Order);
        // a requirement is a step ("done:id" or its bare id) or a fact of the player, which has no place in the order
        var backwards = content.Steps.SelectMany(s => s.Requires.Where(r => order.TryGetValue(r.StartsWith("done:") ? r[5..] : r, out var o) && o >= s.Order)
            .Select(r => $"{s.Id}<-{r}")).ToList();
        Check.That(content.Steps.SelectMany(s => s.Requires).Where(r => r.StartsWith("done:")).All(r => order.ContainsKey(r[5..])), "a step that does not exist");
        Check.That(backwards.Count == 0, string.Join(" ", backwards));
    }
}
