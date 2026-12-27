using Gde.Football;

namespace Gde.Tests;

public static class CommentaryTests
{
    private static Commentator New(ulong seed = 1) => new(FootballTests.Data().Commentary!, seed);

    [Test]
    public static void AllLinesAreThereAndABagEmptiesBeforeALineReturns()
    {
        var kinds = FootballTests.Data().Commentary!;
        Check.Equal(486, kinds.Values.Sum(k => k.H + k.R));
        var c = New();
        var spoken = new List<CommentLine>();
        var seen = new HashSet<string>();
        var goals = kinds["goalThuis"].H;
        for (var i = 0; i < goals; i++)
        {
            spoken.Clear();
            c.Goal(0, i + 1, 0);
            for (var t = 0; t < 60; t++) c.Tick(0.1, false, 1, 100, 150, spoken);
            Check.That(seen.Add(spoken.First(l => l.Who == 'h').Id), "a line came back before the bag was empty");
        }
    }

    [Test]
    public static void SmallTalkDropsButGoalsAlwaysComeThrough()
    {
        var c = New();
        var spoken = new List<CommentLine>();
        c.Say("overtreding");
        c.Tick(0.1, false, 1, 100, 150, spoken);
        c.Say("ingooi");
        c.Goal(1, 0, 1);
        for (var t = 0; t < 60; t++) c.Tick(0.1, false, 1, 100, 150, spoken);
        Check.That(spoken.All(l => l.Moment != "ingooi"), "small talk was not dropped");
        Check.That(spoken.Any(l => l.Moment == "goalUit"), "the goal was not told");
    }

    [Test]
    public static void QuietMinutesAreFilled()
    {
        var c = New();
        var spoken = new List<CommentLine>();
        for (var t = 0; t < 400; t++) c.Tick(0.1, true, 1, 100, 150, spoken);
        Check.That(spoken.Count(l => l.Moment == "vulling") >= 2, "no filler");
    }
}
