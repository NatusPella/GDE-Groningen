using Gde.Activities;
using Gde.Core;
using Gde.Football;

namespace Gde.Tests;

public static class SportExtraTests
{
    private static readonly PlayerId One = ActivityBed.One;

    [Test]
    public static void TheDirectorReplaysAGoalAndCutsOnDeadBalls()
    {
        var director = new Director();
        for (var i = 0; i < 300; i++)
        {
            director.Tick(1.0 / 30);
            if (director.WantsFrame) director.Record([i, 0, 0], [0, 0, 0]);
        }
        Check.Equal(Shot.Player, director.Shot);
        director.On("corner");
        director.Tick(0.1);
        Check.Equal(Shot.Corner, director.Shot);
        director.On("goal");
        director.Tick(0.1);
        Check.Equal(Shot.Goal, director.Shot);
        ReplayFrame? first = null;
        for (var i = 0; i < 40 && first is null; i++) first = director.Tick(0.05);
        Check.That(first is not null && first.Ball[0] < 300, "no replay");
        for (var i = 0; i < 600; i++) director.Tick(1.0 / 30);
        Check.That(!director.Replaying && director.Shot == Shot.Player, "replay never ended");
    }

    [Test]
    public static void TackleShortensTheWaitAndBaitChangesTheDraw()
    {
        var bed = new ActivityBed();
        bed.Money.Give(One, 1000);
        bed.Send(new BuyTackle(One, TackleItem.Rod));
        bed.Send(new BuyTackle(One, TackleItem.Line));
        bed.Send(new BuyTackle(One, TackleItem.Bait, 3));
        bed.Step(2);
        var box = bed.System.Box(One);
        Check.That(box.Rod == 1 && box.Upgrades == 1 && box.BaitLeft == Tackle.PerPack, "not bought");
        Check.Equal(1000 - 60 - 35 - 6L, bed.Money.Balance(One));
        Check.That(box.WaitFactor < 1 && box.BiteFactor > 1 && box.Weight("snoek") == 3 && box.Weight("voorn") == 1, "factors");
        for (var i = 0; i < Tackle.PerPack; i++) box.Use();
        Check.That(box.Bait is null, "bait does not run out");
        var saved = bed.System.Save();
        var other = new ActivityBed();
        other.System.Load(saved);
        Check.Equal(1, other.System.Box(One).Rod);
    }

    [Test]
    public static void EveryBanterLineHasTextAndMomentsAreKnown()
    {
        var data = ActivityBed.Data();
        var text = File.ReadAllText(Path.Combine(ActivityBed.Root(), "text", "activities.banter.nl.json"));
        var random = new Random(1);
        foreach (var rules in new[] { "discgolf", "pitchputt", "skate", "race", "penalty", "swim", "climb", "ski", "carillon", "pancake", "fishing", "walk" })
        {
            var line = data.Banter!.Pick(rules, "start", random);
            Check.That(line is not null && text.Contains($"\"{line}\""), rules);
        }
        Check.Equal("birdie", ActivityBanter.MomentOf("discgolf", "over_par", -1));
        Check.That(data.Banter!.Pick("discgolf", "ace", random) is not null, "ace");
    }

    [Test]
    public static void DiveSpotsHaveFindsOnTheBottom()
    {
        var data = ActivityBed.Data();
        var finds = data.Collections["duikvondsten"].Items;
        Check.That(data.DiveSpots.Length >= 60 && finds.Length >= data.DiveSpots.Length * 3, $"{data.DiveSpots.Length} spots, {finds.Length} finds");
        Check.That(finds.All(f => data.DiveSpots.Any(s => Math.Abs(s.X - f.X!.Value) <= 45 && Math.Abs(s.Y - f.Y!.Value) <= 45)), "a find out of reach");
    }
}

public static class ClosestTests
{
    [Test]
    public static void ThreeThrowsAndTheBestCountsFully()
    {
        Check.Equal(125, ClosestRun.Points(0));
        Check.Equal(0, ClosestRun.Points(60));
        var bed = new ActivityBed();
        bed.Play(ActivityBed.One, "discgolf-dichtbij");
        var run = bed.Run<ClosestRun>(ActivityBed.One);
        for (var i = 0; i < 3; i++)
        {
            bed.Send(new ActivityPress(ActivityBed.One, Buttons.Primary, 0, 0, 0.7, 0));
            bed.Step(30 * 12);
        }
        Check.That(run.Done && bed.Finished(ActivityBed.One) is not null, $"thrown {run.Thrown}");
    }
}
