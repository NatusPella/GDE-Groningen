using Gde.Linked.Audio;

namespace Gde.Tests;

public static class RadioCardTests
{
    private static readonly (string, string)[] Open = [("gmusic", "98,3"), ("ruis", "108,7")];

    [Test]
    public static void TheDialShowsWhereTheStationSits()
    {
        var on = RadioCards.Model("gmusic", Open);
        Check.That(on.Dial is > 0.5 and < 0.52, "needle at 98,3");
        Check.Equal(2, on.Marks.Length);
        Check.Equal(null, RadioCards.Model(null, Open).Dial);
        Check.Equal(1.0, RadioCards.DialAt("120")!.Value);
    }

    [Test]
    public static void ALateTitleKeepsTheCardUp()
    {
        Check.Equal(RadioCards.TitleExtraSeconds, RadioCards.Extend(0.3));
        Check.Equal(4.0, RadioCards.Extend(4));
        Check.Equal(46, RadioCards.Clip(new string('a', 80)).Length);
    }
}
