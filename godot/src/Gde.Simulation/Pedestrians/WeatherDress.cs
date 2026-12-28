namespace Gde.Pedestrians;

/// <summary>What a passer-by has on or with them for the weather. Fixed when they appear, sent to guests.</summary>
[Flags]
public enum Gear : byte
{
    None = 0,
    /// <summary>Dressed for heat.</summary>
    Light = 1,
    /// <summary>Came out in a raincoat.</summary>
    Raincoat = 2,
    /// <summary>Carries an umbrella, up as soon as it rains.</summary>
    Umbrella = 4,
    /// <summary>Has neither and runs for cover.</summary>
    Shelters = 8,
}

public static class WeatherDress
{
    /// <summary>From this much rain umbrellas go up and people run.</summary>
    public const double Raining = 0.15;

    /// <param name="seed">The look seed of the walker.</param>
    public static Gear At(int seed, double rain, double overcast, double heat)
    {
        var gear = Gear.None;
        var umbrella = Share(seed, 1) < 0.42;
        if (umbrella) gear |= Gear.Umbrella;
        var coat = (rain > Raining || overcast > 0.6) && Share(seed, 2) < (rain > Raining ? 0.55 : 0.25);
        if (coat) gear |= Gear.Raincoat;
        if (!umbrella && !coat && Share(seed, 3) < 0.75) gear |= Gear.Shelters;
        if (heat > 0.3 && Share(seed, 4) < 0.8) gear |= Gear.Light;
        return gear;
    }

    /// <summary>A fixed number 0..1 per person and question.</summary>
    public static double Share(int seed, int question)
    {
        unchecked
        {
            var a = (uint)(seed * (int)0x9E3779B1) ^ (uint)((question + 11) * (int)0x85EBCA6B);
            a = (a ^ (a >> 15)) * (a | 1);
            a ^= a + (a ^ (a >> 7)) * (a | 61);
            return (a ^ (a >> 14)) / 4294967296.0;
        }
    }
}
