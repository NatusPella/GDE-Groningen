using System.Numerics;
using Gde.World;

namespace Gde.Tests;

public static class RuralPlantingTests
{
    [Test]
    public static void RuralFarmGetsABeltOpenToTheRoad()
    {
        Footprint[] farm = [new(new(500, 500), 12, 400)];
        var trees = RuralPlanting.Yards(farm, 2330, 1075, _ => new Vector2(500, 450), _ => true);
        // a quarter of the yards stays bare on purpose, so try places until one is planted
        for (var shift = 1; trees.Count == 0 && shift < 40; shift++)
            trees = RuralPlanting.Yards(farm, 2330 + 1000 * shift, 1075, _ => new Vector2(500, 450), _ => true);
        Check.That(trees.Count > 20, "a belt of trees round the yard");
        Check.That(trees.All(t => Vector2.Distance(t.At, farm[0].Centre) > farm[0].Radius + 5), "clear of the farm itself");
        Check.That(!trees.Any(t => t.At.Y < 500 - 20 && Math.Abs(t.At.X - 500) < 5), "the side of the road stays open");
    }

    [Test]
    public static void RuralVillageGetsNoPlanting()
    {
        var village = Enumerable.Range(0, 20).Select(i => new Footprint(new(500 + i % 5 * 15, 500 + i / 5 * 15), 6, 130)).ToList();
        Check.That(RuralPlanting.Yards(village, 2330, 1075, _ => null, _ => true).Count == 0, "no belts in a village");
    }

    [Test]
    public static void RuralGrovesAreRepeatableAndRespectClosedLand()
    {
        var a = RuralPlanting.Groves([], 2330, 1075, _ => true);
        Check.That(a.Count > 30, "groves in an empty tile");
        Check.That(a.SequenceEqual(RuralPlanting.Groves([], 2330, 1075, _ => true)), "the same every bake");
        Check.That(RuralPlanting.Groves([], 2330, 1075, _ => false).Count == 0, "none where the land is in use");
    }
}
