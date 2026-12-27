namespace Gde.Game.Audio;

/// <summary>Levels and curves of the mix (sfx/mixplan.js, sfx/volume.js, sfx/weermap.js). Pure.</summary>
public static class Mix
{
    public const double Master = 0.55, Music = 0.85, Sfx = 0.9, DefaultSfxSlider = 0.75, Ambience = 0.9;
    private const double MusicDuckKeep = 0.25;

    public static double DistanceGain(double d, double reference, double rolloff = 0.8) =>
        reference / (reference + rolloff * (Math.Max(d, reference) - reference));

    public static double MusicDuck(double level) => 1 - (1 - MusicDuckKeep) * Math.Clamp(level, 0, 1);

    /// <summary>Level of a category of effects, what is left of it under speech, and how many may sound at once (mixplan.js, stemlimiet.js).</summary>
    public static readonly (string Name, double Level, double Speech, int Cap)[] Categories =
    [
        ("explosie", 1, 0.7, 10), ("wapen", 0.95, 0.8, 14), ("voertuig", 0.85, 0.45, 10), ("spoor", 0.8, 0.6, 4), ("water", 0.75, 0.55, 8),
        ("brug", 0.75, 0.6, 3), ("kermis", 0.7, 0.5, 5), ("sport", 0.8, 0.65, 8), ("winkel", 0.7, 0.6, 4), ("deur", 0.7, 0.6, 4),
        ("voetstap", 0.55, 0.5, 8), ("dier", 0.6, 0.4, 4), ("omgeving", 0.6, 0.45, 8), ("ui", 0.8, 1, 6), ("sting", 0.8, 0.6, 2),
    ];

    public static int Category(string category)
    {
        for (var i = 0; i < Categories.Length; i++)
            if (Categories[i].Name == category) return i;
        return -1;
    }

    public static double CategoryLevel(string category) => Category(category) is var i and >= 0 ? Categories[i].Level : 0.7;

    public static double SpeechKeep(int category, double speaking) => 1 - (1 - Categories[category].Speech) * Math.Clamp(speaking, 0, 1);

    /// <summary>Air takes the highs first: all of them up close, darker with every 100 m.</summary>
    public static double AirLowpassHz(double d) => Math.Max(900, 20000 / (1 + Math.Max(0, d - 8) / 40));

    /// <summary>Seconds until a far sound arrives, capped so it still lands inside the scene it belongs to.</summary>
    public static double ArrivalDelay(double d, double cap = 1.6) => Math.Min(cap, Math.Max(0, d) / 343);

    private static double Smooth(double a, double b, double x)
    {
        var t = Math.Clamp((x - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
    }

    /// <summary>Equal-power crossfade of the three rain loops.</summary>
    public static (double Light, double Shower, double Pour) Rain(double rain)
    {
        var r = Math.Clamp(rain, 0, 1);
        if (r <= 0) return default;
        if (r < 0.2) return (Math.Sin(r / 0.2 * Math.PI / 2), 0, 0);
        if (r < 0.5) return (Math.Cos((r - 0.2) / 0.3 * Math.PI / 2), Math.Sin((r - 0.2) / 0.3 * Math.PI / 2), 0);
        if (r < 0.85) return (0, Math.Cos((r - 0.5) / 0.35 * Math.PI / 2), Math.Sin((r - 0.5) / 0.35 * Math.PI / 2));
        return (0, 0, 1);
    }

    public static (double Birds, double CityBirds, double Insects) Summer(double hour, EnvironmentState e)
    {
        var day = Smooth(5, 8, hour) * (1 - Smooth(19.5, 22, hour));
        var warm = Smooth(9.5, 12.5, hour) * (1 - Smooth(20, 23, hour));
        var dry = 1 - Math.Clamp(e.Rain, 0, 1);
        var cabin = e.ClosedCabin ? 0.45 : 1;
        return (day * e.Green * 0.3 * dry * cabin,
            day * Math.Clamp(e.Density * 1.2, 0, 1) * (1 - e.Green) * (1 - e.Rural) * 0.22 * dry * cabin,
            warm * Math.Max(e.Green, Math.Max(e.Open * 0.6, e.Rural * 0.7)) * 0.14 * dry * cabin);
    }

    public static double Night(double hour) => 1 - Smooth(4.5, 6.5, hour) * (1 - Smooth(21, 23, hour));
}
