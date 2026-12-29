using Gde.Story;

namespace Gde.Tests;

public static class StuntScoreTests
{
    [Test]
    public static void TheChainCountsUpAndAScrapeCostsIt()
    {
        var s = new StuntScore();
        Check.Equal(40, s.Chain(1, 40));
        Check.Equal(80, s.Chain(2, 40));
        Check.Equal(120, s.Chain(3, 40));
        Check.Equal(120, s.Chain(4, 40));
        Check.Equal(75, s.Lose(5, false)!.Value);
        Check.Equal(1, s.Combo);
        Check.That(s.Lose(5.5, false) is null, "one scrape for one bump");
        Check.Equal(80, StuntScore.SlalomPoints(StuntKind.Parasol, 2, 6));
        Check.Equal(0, StuntScore.SlalomPoints(StuntKind.Parasol, 1, 6));
    }

    [Test]
    public static void TheArenaHoldsEveryPropWithEnoughToReachTheGoal()
    {
        var props = StuntScore.Arena(0, 0);
        Check.Equal(64, props.Length);
        Check.That(props.All(p => p.X * p.X + p.Y * p.Y < 13 * 13), "within the fence");
        Check.That(props.Sum(p => StuntScore.BreakPoints(p.Kind)) > 1500, "enough to knock over");
    }
}
