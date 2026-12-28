namespace Gde.Game.Audio;

/// <summary>Sounds the game has no recording for (the JavaScript game renders these itself). Pure; -1..1 per sample.</summary>
public static class Synth
{
    public static readonly string[] Keys =
    [
        "synth_pistol", "synth_rapid", "synth_shotgun", "synth_explosion", "synth_carbid", "synth_crash", "synth_punch",
        "synth_swing", "synth_clank", "synth_ricochet", "synth_water", "synth_bell", "synth_howl", "synth_heron", "synth_seal", "synth_purr", "synth_yip", "synth_quake", "synth_rumble",
        "synth_lure0", "synth_lure1", "synth_lure2", "synth_pickup", "synth_crackle",
    ];

    public static (double Seconds, float[] Samples) Render(string key, int rate = 22050)
    {
        var seconds = key switch
        {
            "synth_pistol" => 0.3, "synth_rapid" => 0.16, "synth_shotgun" => 0.6, "synth_explosion" => 1.8, "synth_carbid" => 2.2,
            "synth_crash" => 0.9, "synth_crackle" => 7, "synth_bell" => 1.2, "synth_howl" => 2.4, "synth_heron" => 0.6, "synth_seal" => 1.4, "synth_purr" => 1.6, "synth_yip" => 0.22, "synth_quake" => 4, "synth_rumble" => 1, "synth_pickup" => 0.5, "synth_lure0" or "synth_lure1" or "synth_lure2" => 0.35, _ => 0.25,
        };
        var samples = new float[(int)(seconds * rate)];
        var random = new Random(key.Length * 7919 + key[^1]);
        double low = 0, lower = 0, pop = 0, popFade = 0;
        for (var i = 0; i < samples.Length; i++)
        {
            var t = i / (double)rate;
            var noise = random.NextDouble() * 2 - 1;
            low += 0.12 * (noise - low);
            lower += 0.025 * (low - lower);
            double Tone(double f) => Math.Sin(Math.Tau * f * t);
            double Decay(double tau) => Math.Exp(-t / tau);
            var value = key switch
            {
                "synth_pistol" => (noise * Decay(0.02) + low * 2 * Decay(0.07) + Tone(96 - 120 * t) * Decay(0.06)) * 0.6,
                "synth_rapid" => (noise * Decay(0.012) + low * 2 * Decay(0.035)) * 0.55,
                "synth_shotgun" => (noise * Decay(0.035) + low * 2.4 * Decay(0.16) + Tone(72 - 50 * t) * Decay(0.12)) * 0.6,
                "synth_explosion" => (lower * 7 * Decay(0.55) + low * Decay(0.25) + Tone(48 - 10 * t) * Decay(0.4)) * 0.6,
                "synth_carbid" => (lower * 6 * Decay(0.7) + noise * Decay(0.03) + Tone(64 - 14 * t) * Decay(0.6)) * 0.65,
                "synth_crash" => (noise * Decay(0.05) + low * 2 * Decay(0.2) + (Tone(311) + Tone(487) + Tone(733)) * 0.15 * Decay(0.18)) * 0.6,
                "synth_punch" => (lower * 5 + Tone(110 - 200 * t)) * Decay(0.05) * 0.7,
                "synth_swing" => low * Math.Sin(Math.PI * t / seconds) * 1.2,
                "synth_clank" => (Tone(620) + Tone(1130) * 0.6 + noise * 0.3) * Decay(0.05) * 0.35,
                "synth_ricochet" => Tone(2400 - 4000 * t) * Decay(0.07) * 0.35,
                "synth_water" => (noise - low) * Math.Sin(Math.PI * t / seconds) * 0.3,
                "synth_bell" => (Tone(1245) + Tone(1568) * 0.5) * Math.Exp(-(t % 0.4) / 0.12) * 0.3,
                "synth_howl" => Tone(330 + 110 * Math.Sin(Math.PI * t / seconds) + 3 * Math.Sin(Math.Tau * 5 * t)) * Math.Sin(Math.PI * t / seconds) * 0.35,
                // a hoarse bark and a drawn-out groan (sfx/dsp.js heron and seal)
                "synth_heron" => (Tone(360 - 210 * t) + Tone(720 - 420 * t) * 0.4 + noise * 0.45) * Math.Sin(Math.PI * t / seconds) * 0.3,
                "synth_seal" => (Tone(150 + 40 * Math.Sin(Math.PI * t / seconds)) + Tone(450) * 0.3 + noise * 0.12) * Math.Sin(Math.PI * t / seconds) * 0.35,
                // a cat that likes it, and a small bark
                "synth_purr" => (Tone(52) + low * 2) * (0.55 + 0.45 * Math.Sin(Math.Tau * 24 * t)) * Math.Sin(Math.PI * t / seconds) * 0.3,
                "synth_yip" => (Tone(520 + 1400 * t) + Tone(1040 + 2800 * t) * 0.35 + noise * 0.2) * Math.Sin(Math.PI * t / seconds) * 0.3,
                "synth_quake" => lower * 9 * Math.Sin(Math.PI * t / seconds) * 0.5,
                // wheels on rail joints, loops seamlessly
                "synth_rumble" => (lower * 5 + low * 0.3 * (t % 0.5 < 0.06 || t % 0.5 is > 0.12 and < 0.18 ? 2 : 0)) * 0.5,
                // an egg that calls: D6, a little higher closer by; and three notes going up for picking it up
                "synth_lure0" => Tone(1175) * Decay(0.09) * 0.3,
                "synth_lure1" => Tone(1319) * Decay(0.09) * 0.3,
                "synth_lure2" => Tone(1480) * Decay(0.09) * 0.3,
                "synth_pickup" => (t < 0.07 ? Tone(1319) : t < 0.14 ? Tone(1568) : Tone(2093)) * Math.Exp(-Math.Max(0, t - 0.14) / 0.12) * 0.3,
                _ => 0,
            };
            if (key == "synth_crackle")
            {
                // about eight snaps a second of dry wood over the soft breath of the flames; quiet at both ends of the loop
                if (i < samples.Length - rate / 10 && random.NextDouble() < 8.0 / rate)
                    (pop, popFade) = (Math.Pow(random.NextDouble(), 2.5) * 0.85 + 0.08, Math.Exp(-1 / (rate * (0.001 + random.NextDouble() * 0.006))));
                pop *= popFade;
                value = (noise - low) * pop + lower * 0.9;
            }
            // no click at the end
            var fade = key is "synth_rumble" or "synth_crackle" ? 1 : Math.Min(1, (seconds - t) / 0.02);
            samples[i] = (float)Math.Clamp(value * fade, -1, 1);
        }
        return (seconds, samples);
    }

    /// <summary>Level, reference distance and range in metres, and minimum gap, like an entry of sfx.json.</summary>
    public static (string Category, double Gain, double Reference, double Range, double Gap) Info(string key) => key switch
    {
        "synth_pistol" or "synth_rapid" => ("wapen", 0.8, 12, 300, key == "synth_rapid" ? 0.05 : 0.08),
        "synth_shotgun" => ("wapen", 0.9, 14, 350, 0.1),
        "synth_explosion" or "synth_carbid" => ("explosie", 1, 25, 900, 0.1),
        "synth_crash" => ("voertuig", 0.9, 10, 160, 0.25),
        "synth_bell" => ("spoor", 0.6, 8, 180, 1),
        "synth_howl" => ("dier", 0.8, 40, 900, 3),
        "synth_heron" => ("dier", 0.5, 6, 70, 1),
        "synth_seal" => ("dier", 0.5, 6, 60, 1),
        "synth_purr" => ("dier", 0.6, 3, 20, 1),
        "synth_yip" => ("dier", 0.5, 5, 60, 0.5),
        "synth_quake" => ("explosie", 0.8, 50, 5000, 3),
        "synth_rumble" => ("spoor", 0.7, 14, 250, 0),
        "synth_lure0" or "synth_lure1" or "synth_lure2" => ("omgeving", 0.5, 40, 60, 0.5),
        "synth_pickup" => ("ui", 0.8, 5, 60, 0.2),
        "synth_water" => ("water", 0.5, 5, 40, 0.07),
        "synth_crackle" => ("omgeving", 0.5, 4, 26, 0),
        _ => ("wapen", 0.6, 5, 60, 0.05),
    };
}
