namespace Gde.Game.Audio;

/// <summary>Levels and curves of the mix (sfx/mixplan.js, sfx/volume.js, sfx/weermap.js). Pure.</summary>
public static class Mix
{
    public const double Master = 0.55, Music = 0.85, Sfx = 0.9, DefaultSfxSlider = 0.75, Ambience = 0.9;
    private const double MusicDuckKeep = 0.25;

    public static double DistanceGain(double d, double reference, double rolloff = 0.8) =>
        reference / (reference + rolloff * (Math.Max(d, reference) - reference));

    public static double MusicDuck(double level) => 1 - (1 - MusicDuckKeep) * Math.Clamp(level, 0, 1);

    public static double CategoryLevel(string category) => category switch
    {
        "explosie" => 1, "wapen" => 0.95, "voertuig" => 0.85, "spoor" or "sting" or "ui" or "sport" => 0.8,
        "water" or "brug" => 0.75, "dier" or "omgeving" => 0.6, "voetstap" => 0.55, _ => 0.7,
    };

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
