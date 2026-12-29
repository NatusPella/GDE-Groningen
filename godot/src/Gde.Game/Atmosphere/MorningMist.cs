namespace Gde.Game.Atmosphere;

/// <summary>How thick the mist over fields and water is. Summer mornings only, and whatever mist the weather brings.</summary>
public static class MorningMist
{
    /// <summary>0 clear, 1 the thickest morning. hour: 0..24; wind, rain, weatherMist: 0..1.</summary>
    /// <summary>The clear-weather haze for an eye above the street (issue 1694): <paramref name="high"/> 0 to 1.</summary>
    public static float FromAbove(float haze, float high, float mist) =>
        haze * (1 - 0.75f * Math.Clamp(high, 0, 1) * (1 - Math.Clamp(mist, 0, 1)));

    public static double Strength(double hour, int day, double wind, double rain, double weatherMist)
    {
        // gathers before dawn, stands till half past seven and has burnt off by ten
        var morning = Ease((hour - 3.5) / 1.5) * (1 - Ease((hour - 7.5) / 2.5));
        // one summer morning is not the other, and it is the same for everybody
        var roll = (unchecked((uint)day * 2654435761u) >> 8) % 1000 / 999.0;
        morning *= 0.45 + 0.55 * roll;
        // wind blows it apart, rain washes it out
        morning *= Math.Clamp(1 - 0.8 * wind, 0.2, 1) * (1 - Math.Clamp(rain * 3, 0, 1));
        return Math.Clamp(Math.Max(morning, 0.6 * weatherMist), 0, 1);
    }

    private static double Ease(double t)
    {
        t = Math.Clamp(t, 0, 1);
        return t * t * (3 - 2 * t);
    }
}
