namespace Gde.Game.Audio;

/// <summary>
/// The rules of the sound of a place (game/js/sfx: binnenklank, sfxfeel, streekklank, wijkklank, lagenplan,
/// remgeluid, uitaal, arenasound). Pure numbers from 0 to 1; AudioDirector plays them.
/// </summary>
public static class Soundscape
{
    /// <summary>What a room sounds like by the kind of building: murmur, air, machines and how muffled music is.</summary>
    public static (double Crowd, double Room, double Machine, double MusicHz) RoomTone(string? kind) => kind switch
    {
        "winkel" => (0.05, 0.25, 0, 3200),
        "horeca" => (0.22, 0.25, 0, 2600),
        "kantoor" => (0.03, 0.26, 0, 2200),
        "kerk" => (0, 0.12, 0, 900),
        "station" => (0.14, 0.2, 0, 3000),
        "bibliotheek" => (0, 0.12, 0, 1100),
        "garage" => (0, 0.28, 0.1, 3400),
        "school" => (0.1, 0.22, 0, 3000),
        "ziekenhuis" => (0.05, 0.2, 0, 2500),
        "museum" => (0.02, 0.12, 0, 1300),
        "sportschool" => (0.12, 0.22, 0.05, 4200),
        "magazijn" => (0, 0.28, 0.12, 3000),
        _ => (0, 0.25, 0, 3800),
    };

    /// <summary>The breeze is strongest in the afternoon.</summary>
    public static double BreezeOfDay(double hour) => 0.75 + 0.4 * (0.5 + 0.5 * Math.Cos((hour - 15) / 24 * Math.Tau));

    public static double Breeze(double hour, double open, double green, double coast, double rain) =>
        Math.Min(0.36, (0.03 + open * 0.04 + green * 0.015 + coast * 0.03) * BreezeOfDay(hour) + rain * 0.26);

    /// <summary>The layers of the countryside: surf at the coast and reed by the water.</summary>
    public static (double Coast, double Reed) Region(double rural, double coast, double waterDistance) =>
        (coast * 0.2, rural * Math.Max(0, 1 - waterDistance / 40) * 0.65 * (1 - coast * 0.7) * 0.1);

    public static double Harbour(double waterDistance, double industry) =>
        Math.Clamp(industry * 1.5, 0, 1) * Math.Clamp(1 - waterDistance / 60, 0, 1);

    /// <summary>The day of a neighbourhood: terraces and voices have their hours.</summary>
    public static (double Terrace, double Bikes, double Voices) Rhythm(double hour, double density, double green)
    {
        static double Between(double hour, double from, double to) => Math.Clamp(Math.Min(hour - from, to - hour) / 0.75, 0, 1);
        var centre = Math.Clamp((density - 0.55) * 3, 0, 1);
        var homes = Math.Clamp(1 - Math.Abs(density - 0.4) * 3, 0, 1) * (1 - 0.4 * green);
        return (centre * Between(hour, 11, 23),
            Math.Max(centre, homes) * Math.Max(Between(hour, 7, 9.5), Between(hour, 16, 18.5)),
            homes * Math.Max(Between(hour, 8, 12), Between(hour, 14, 19)));
    }

    /// <summary>The squeal follows the brake: in within 30 ms, out within 100 ms; silent when nearly still.</summary>
    public static double Brake(double level, bool braking, double speed, double delta) =>
        braking && Math.Abs(speed) >= 1.5 ? Math.Min(1, level + delta / 0.03) : Math.Max(0, level - delta / 0.1);

    /// <summary>The least seconds between two of the same interface sounds.</summary>
    public static double Cooldown(string key) => key switch
    {
        "synth_ui_deny" => 0.6, "synth_ui_toast" => 1.2, "synth_ui_discover" => 2.5, "synth_ui_rank" => 4, "synth_ui_join" => 1.5,
        // asked for every frame while the plane hangs slow: once per playing, not sixty voices a second
        "vliegtuig_overtrek" => 3.1, _ => 0,
    };
}
