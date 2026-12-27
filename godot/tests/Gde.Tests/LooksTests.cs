using Gde.Environment;

namespace Gde.Tests;

public static class LooksTests
{
    [Test]
    public static void MoonRunsFromNewToFull()
    {
        Check.That(Looks.MoonPhase(0) == 0 && Math.Abs(Looks.MoonPhase(15) - 0.5) < 0.02, "phase");
    }

    [Test]
    public static void HeadlightsBurnAtNightAndInBadWeather()
    {
        Check.Equal(0.0, Looks.Headlights(0, 0, 0));
        Check.That(Looks.Headlights(1, 0, 0) == 1 && Looks.Headlights(0, 0.8, 0) > 0.7 && Looks.Headlights(0, 0, 0.6) > 0.8, "on");
    }

    [Test]
    public static void AreaMoodOnlyInItsArea()
    {
        var city = Looks.AreaMood(0, 0, 30);
        Check.That(city.Haze == 0 && city.Glow == 1 && city.Tint == (1, 1, 1), "city is neutral");
        Check.That(Looks.AreaMood(0, -25000, 30).Tint.B > 1, "coast is blue");
        Check.That(Looks.AreaMood(27800, 24000, 5).Tint.R > 1, "peat is amber");
    }

    [Test]
    public static void CloudShadowsFadeAtNightAndUnderAClosedSky()
    {
        Check.That(Looks.CloudShadow(0.3, 0, 0).Strength > 0.2, "day");
        Check.Equal(0.0, Looks.CloudShadow(1, 0, 0).Strength);
        Check.Equal(0.0, Looks.CloudShadow(0.3, 1, 0).Strength);
        Check.That(Looks.CloudShadow(0.8, 0, 0).Threshold < Looks.CloudShadow(0.2, 0, 0).Threshold, "more cover, more cloud");
    }

    [Test]
    public static void GradeIsSubtle()
    {
        var noon = Looks.WorldGrade(60, 0, 0, 0, 0, 0, false);
        Check.That(noon.SatMul < 1 && noon.Light.R > 1 && noon.Light.B < 1 && noon.Shade.R < 1, "paper and ink");
        Check.Equal(1.0, Looks.WorldGrade(60, 1, 0, 0, 0, 0, true).SatMul);
        Check.That(Looks.ShadowSoftness(2) > Looks.ShadowSoftness(50) && Looks.SkylineCap(1) < Looks.SkylineCap(0), "soft and readable");
    }
}
