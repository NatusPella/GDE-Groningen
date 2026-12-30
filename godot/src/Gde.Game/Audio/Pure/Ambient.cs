namespace Gde.Game.Audio;

/// <summary>The loose sounds of the surroundings (ambience.js): now and then a bird, a frog, somebody laughing.</summary>
public sealed class AmbientOneShots(Func<double> random)
{
    // group, mean seconds between two, and when it fits
    private static readonly (string Key, double Every, Func<EnvironmentState, double, bool> Fits)[] Kinds =
    [
        ("bird_chirp", 9, (e, h) => Day(h) && e.Green > 0.2 && e.Rain < 0.15),
        ("frog_croak", 8, (e, h) => Night(h) && e.WaterDistance < 45 && e.Rain < 0.5),
        ("owl_hoot", 60, (e, h) => Night(h) && e.Green > 0.3),
        ("wind_gust", 35, (e, _) => e.Open > 0.4 || e.Rural > 0.5),
        ("rain_drips", 3, (e, _) => e.Rain > 0.1),
        ("dier_meeuw", 25, (e, h) => Day(h) && e.WaterDistance < 45),
        ("chicken_cluck", 30, (e, h) => Day(h) && e.Rural > 0.5),
        ("cow_moo", 40, (e, h) => Day(h) && e.Rural > 0.5 && e.Green > 0.3),
        ("sheep_bleat", 45, (e, h) => Day(h) && e.Rural > 0.5 && e.Green > 0.3),
        ("dog_bark", 50, (e, _) => e.Density > 0.2 || e.Rural > 0.5),
        ("cat_meow", 90, (e, h) => e.Density > 0.4 && Night(h)),
        ("npc_laugh", 40, (e, h) => e.Density > 0.5 && !Night(h)),
        ("npc_chuckle", 55, (e, h) => e.Density > 0.5 && !Night(h)),
        ("npc_cough", 90, (e, h) => e.Density > 0.5),
        ("npc_sigh", 100, (e, h) => e.Density > 0.5),
        // the Stad itself: gulls over the roofs, and where people are, shop bells, glasses and laughter
        ("dier_meeuw", 70, (e, h) => Day(h) && e.Density > 0.5 && e.Rain < 0.2),
        ("winkelbel_deur", 25, (e, h) => e.Busy > 0.25 && h is >= 9 and < 18),
        ("bar_glass_clink", 22, (e, h) => e.Busy > 0.25 && h is >= 12 and < 23 && e.Rain < 0.15),
        ("npc_laugh", 30, (e, h) => e.Busy > 0.4),
        ("car_blinker", 70, (e, _) => e.ClosedCabin),
    ];

    private static bool Day(double hour) => hour is >= 6 and < 21;
    private static bool Night(double hour) => !Day(hour);

    private double _since;
    private int _hour = -1;

    /// <summary>The keys to play now; the church bell sounds on the hour in town by day.</summary>
    public void Update(double delta, EnvironmentState e, List<string> into)
    {
        var hour = (int)e.Hour;
        if (_hour >= 0 && hour != _hour && hour is >= 8 and <= 22 && e.Density > 0.5 && !e.Indoors) into.Add("church_bell");
        _hour = hour;
        if ((_since += delta) < 1) return;
        _since -= 1;
        if (e.Indoors) return;
        foreach (var (key, every, fits) in Kinds)
            if (random() * every < 1 && (!e.ClosedCabin || key == "car_blinker") && fits(e, e.Hour)) into.Add(key);
    }
}
