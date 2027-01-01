using Gde.Game.Audio;

namespace Gde.Cutscenes;

// What a film does to the light and the surroundings of the player who watches it. Local presentation only; no engine
// types, so the tests run it.

/// <summary>One light of a shot: colour temperature, strength against the world's, and for the key its direction
/// seen from the camera (azimuth 0 behind the camera, positive to the right).</summary>
public sealed record LightPart(double? Kelvin = null, double? Intensity = null, double? Azimuth = null, double? Elevation = null);

/// <summary>The light of a shot over the light of the world (game/js/shotlight.js).</summary>
public sealed record ShotLight(LightPart? Key = null, LightPart? Fill = null, LightPart? Rim = null,
    double? Exposure = null, double? Saturation = null, double Mix = 0.8)
{
    /// <summary>The colour of a temperature in Kelvin, 0..1, brightest channel 1.</summary>
    public static (float R, float G, float B) Colour(double kelvin)
    {
        var t = Math.Clamp(kelvin, 1000, 40000) / 100;
        var r = t <= 66 ? 255 : 329.698727446 * Math.Pow(t - 60, -0.1332047592);
        var g = t <= 66 ? 99.4708025861 * Math.Log(t) - 161.1195681661 : 288.1221695283 * Math.Pow(t - 60, -0.0755148492);
        var b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.Log(t - 10) - 305.0447927307;
        (r, g, b) = (Math.Clamp(r, 0, 255), Math.Clamp(g, 0, 255), Math.Clamp(b, 0, 255));
        var top = Math.Max(r, Math.Max(g, b));
        return ((float)(r / top), (float)(g / top), (float)(b / top));
    }
}

public static class FilmSurroundings
{
    /// <summary>
    /// What the film's scene sounds like instead of the place the player stands (game/js/cutscenesfx.js):
    /// hour and weather stay those of the world.
    /// </summary>
    public static EnvironmentState Of(string ambience, EnvironmentState world)
    {
        var quiet = world with { Density = 0, Green = 0, Rural = 0, Open = 0, WaterDistance = 1000, Crowd = 0, Indoors = false, ClosedCabin = false, Fair = 0, Room = null, Traffic = 0, Industry = 0, Coast = 0, Busy = 0, Space = default, Around = null };
        if (ambience.StartsWith("binnen:", StringComparison.Ordinal)) return quiet with { Indoors = true };
        return ambience switch
        {
            "stad" => quiet with { Density = 1, Green = 0.2, Open = 0.1 },
            "dorp" => quiet with { Density = 0.35, Green = 0.5, Rural = 0.6, Open = 0.3 },
            "ommeland" => quiet with { Green = 0.8, Rural = 1, Open = 1 },
            "water" => quiet with { Green = 0.5, Open = 0.6, WaterDistance = 4 },
            "haven" => quiet with { Density = 0.6, Open = 0.3, WaterDistance = 4 },
            "kust" => quiet with { Open = 1, Rural = 0.7, WaterDistance = 4 },
            "kermis" => quiet with { Density = 0.6, Crowd = 0.6, Fair = 1 },
            _ => world with { ClosedCabin = false },
        };
    }

    /// <summary>What the radio and the score keep under a film.</summary>
    public static double MusicKeep(string? mode) => mode switch { "uit" => 0, "laag" => 0.4, _ => 1 };
}
