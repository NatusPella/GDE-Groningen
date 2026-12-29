using Gde.Ui;

namespace Gde.Tests;

public static class UpholsteryTests
{
    [Test]
    public static void TheSameCarAlwaysHasTheSameCoverAndNotEveryCarHasClutter()
    {
        Check.Equal(Upholstery.Of(12), Upholstery.Of(12));
        var seen = Enumerable.Range(1, 200).Select(i => Upholstery.Of(i)).ToList();
        Check.Equal(Upholstery.Covers.Length, seen.Select(s => s.Cover).Distinct().Count());
        Check.Equal(4, seen.Select(s => s.Clutter).Distinct().Count());
    }
}
