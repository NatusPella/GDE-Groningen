namespace Gde.Environment;

/// <summary>
/// What the weather does to how busy the street is, on top of the rain that the daily rhythm already takes off.
/// Public so that other systems (terraces, markets, events) can ask the same question. A pure function, so every
/// player gets the same answer from the same weather.
/// </summary>
public static class WeatherCrowd
{
    public static double Factor(in WeatherSample weather, double hour)
    {
        var h = DayClock.WrapHour(hour);
        var factor = 1.0;
        // a heatwave empties the street in the afternoon and fills it in the warm evening
        if (weather.Summer.Heat > 0.4) factor *= h is >= 12 and < 17 ? 0.7 : 1.15;
        if (weather.Summer.Kind == SummerKind.Hitte && h is >= 18 and < 23) factor *= 1.25;
        if (weather.Thunder) factor *= 0.6;
        else if (weather.Heavy) factor *= 0.75;
        return factor;
    }
}
