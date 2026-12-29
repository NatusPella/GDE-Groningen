using Gde.Activities;
using Gde.Core;

namespace Gde.Tests;

public static class ActivityPrizeTests
{
    private static readonly PlayerId One = new(1);

    [Test]
    public static void EveryCityEggPaysAndTheLastOneAddsTheBonus()
    {
        var bed = new ActivityBed();
        var eggs = bed.System.Data.Collections["eierballen"].Items;
        for (var i = 0; i < eggs.Length; i++)
        {
            // the eggs hang off map anchors; here each gets a spot of its own
            var (x, y) = (1000.0 * i, 50000.0);
            if (eggs[i].Anchor is { } anchor) bed.System.PlaceAnchor(anchor, x, y);
            else (x, y) = (eggs[i].X!.Value, eggs[i].Y!.Value);
            bed.Move(One, x, y);
            bed.Step(16);
        }
        var found = bed.Events.OfType<ItemDiscovered>().Where(e => e.Set == "eierballen").ToList();
        Check.Equal(30, found.Count);
        Check.Equal(30 * 50 + 1000L, found.Sum(e => e.Reward));
    }

    [Test]
    public static void TheCardKnowsWhatAMedalPaysBeforeTheRun()
    {
        var bed = new ActivityBed();
        var data = bed.System.Data;
        Check.Equal(70L, bed.System.PrizeFor(data.Find("midget-plantsoen")!, One, 3), "per medal");
        Check.Equal(100L, bed.System.PrizeFor(data.Find("fjord-vismarkt")!, One, 3), "daily, not yet collected");
        var drift = data.Find("drift-oost")!;
        Check.Equal(410L, bed.System.PrizeFor(drift, One, 3), "all three steps at once");
        bed.System.ImportRecord(One, drift.Id, Difficulty.Normal, 1, 2, 1);
        Check.Equal(240L, bed.System.PrizeFor(drift, One, 3), "only the step still to win");
        Check.Equal(0L, bed.System.PrizeFor(drift, One, 2), "already had");
    }

    [Test]
    public static void TheFairDoublesInTheEveningAndInFairWeek()
    {
        Check.That(!BumperArena.FairEvening(new Noon(1)), "noon");
        Check.That(BumperArena.FairEvening(new Noon(8)), "fair week");
    }

    private sealed class Noon(int day) : IActivityWorld
    {
        public int Day => day;
    }
}
