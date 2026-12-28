using Gde.Linked.Atmosphere;

namespace Gde.Tests;

public static class MorningMistTests
{
    [Test]
    public static void MistLiesInTheMorningOnly()
    {
        for (var day = 0; day < 30; day++)
        {
            Check.That(MorningMist.Strength(6, day, 0, 0, 0) > 0.4, $"day {day} has no morning mist");
            Check.Equal(0.0, MorningMist.Strength(14, day, 0, 0, 0), "mist in the afternoon");
            Check.Equal(0.0, MorningMist.Strength(23, day, 0, 0, 0), "mist in the evening");
        }
    }

    [Test]
    public static void WindAndRainClearItAndWeatherMistStays()
    {
        Check.That(MorningMist.Strength(6, 3, 1, 0, 0) < MorningMist.Strength(6, 3, 0, 0, 0), "wind does not thin it");
        Check.Equal(0.0, MorningMist.Strength(6, 3, 0, 0.5, 0), "rain does not wash it out");
        Check.That(MorningMist.Strength(15, 3, 0, 0, 0.6) > 0.3, "mist weather gives no mist");
    }
}
