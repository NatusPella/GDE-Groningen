namespace Gde.Game.Audio;

/// <summary>Sounds the game has no recording for (the JavaScript game renders these itself). Pure; -1..1 per sample.</summary>
public static partial class Synth
{
    // the tune of the advertising taxi (reklametaxi.js): per note the sixteenth it starts on, its MIDI number and its length
    private static readonly (int Step, int Midi, int Steps)[] JingleLead =
    [
        (0, 69, 2), (2, 72, 2), (4, 76, 2), (6, 72, 2), (8, 69, 2), (10, 72, 2), (12, 76, 4),
        (16, 77, 2), (18, 72, 2), (20, 69, 2), (22, 72, 2), (24, 77, 2), (26, 81, 2), (28, 77, 4),
        (32, 72, 2), (34, 76, 2), (36, 79, 2), (38, 76, 2), (40, 72, 2), (42, 76, 2), (44, 79, 4),
        (48, 74, 2), (50, 71, 2), (52, 67, 2), (54, 71, 2), (56, 74, 4), (60, 79, 2), (62, 76, 2),
    ];

    private static double Jingle(double t)
    {
        const double step = 60.0 / 112 / 4;
        static double Square(double f, double at) => Math.Sin(Math.Tau * f * at) >= 0 ? 1 : -1;
        static double Hertz(int midi) => 440 * Math.Pow(2, (midi - 69) / 12.0);
        var sum = 0.0;
        foreach (var (from, midi, steps) in JingleLead)
        {
            var at = t - from * step;
            if (at >= 0 && at < steps * step) sum += Square(Hertz(midi), at) * Math.Exp(-at / 0.25) * 0.14;
        }
        int[] roots = [45, 41, 48, 43];
        var beat = t % (4 * step);
        sum += Square(Hertz(roots[Math.Min(3, (int)(t / (16 * step)))]), t) * (beat < 3 * step ? 0.1 : 0);
        return sum;
    }

    public static readonly string[] Keys =
    [
        "synth_gun_pistol_0", "synth_gun_pistol_1", "synth_gun_pistol_2", "synth_gun_rapid_0", "synth_gun_rapid_1", "synth_gun_rapid_2",
        "synth_gun_shotgun_0", "synth_gun_shotgun_1", "synth_gun_echo", "synth_dry", "synth_reload", "synth_hit_body", "synth_hit_mark", "synth_kill",
        "synth_land", "synth_wade_0", "synth_wade_1", "synth_wade_2", "synth_swim_0", "synth_swim_1", "synth_harbour", "synth_explosion", "synth_carbid", "synth_crash", "synth_punch",
        "synth_swing", "synth_clank", "synth_ricochet", "synth_water", "synth_bell", "synth_howl", "synth_heron", "synth_seal", "synth_purr", "synth_yip", "synth_quake", "synth_rumble",
        "synth_lure0", "synth_lure1", "synth_lure2", "synth_pickup", "synth_heartbeat", "synth_breath",
        "synth_sting_start", "synth_sting_step", "synth_sting_fail", "synth_sting_medal",
        "synth_ui_deny", "synth_ui_toast", "synth_ui_discover", "synth_ui_rank", "synth_ui_join",
        "synth_whistle_short", "synth_whistle_three", "synth_net", "synth_holster",
        "synth_disc", "synth_chain", "synth_skateland", "synth_grab", "synth_bite", "synth_splashout", "synth_burner",
        "synth_heli", "synth_traffic", "synth_industry", "synth_surf", "synth_reed", "synth_terrace", "synth_bikes", "synth_machine", "synth_jingle",
        "synth_crackle", "synth_wiper",
    ];

    /// <summary>The beds that are played round and round.</summary>
    public static bool Loops(string key) =>
        key is "synth_harbour" or "synth_heli" or "synth_traffic" or "synth_industry" or "synth_surf" or "synth_reed" or "synth_terrace" or "synth_bikes" or "synth_machine";

    public static (double Seconds, float[] Samples) Render(string key, int rate = 0)
    {
        if (rate <= 0) rate = Rate(key);
        if (Effect(key, rate) is { } made) return (made.Length / (double)rate, Level(made));
        var seconds = key switch
        {
            "synth_pistol" => 0.3, "synth_rapid" => 0.16, "synth_shotgun" => 0.6, "synth_explosion" => 1.8, "synth_carbid" => 2.2,
            "synth_crash" => 0.9, "synth_crackle" => 7, "synth_bell" => 1.2, "synth_howl" => 2.4, "synth_heron" => 0.6, "synth_seal" => 1.4, "synth_purr" => 1.6, "synth_yip" => 0.22, "synth_quake" => 4, "synth_rumble" => 1, "synth_pickup" => 0.5, "synth_lure0" or "synth_lure1" or "synth_lure2" => 0.35,
            "synth_sting_start" or "synth_sting_medal" => 1.4, "synth_sting_fail" or "synth_ui_rank" => 1, "synth_sting_step" or "synth_ui_discover" => 0.6,
            "synth_jingle" => 8.6,
            "synth_whistle_three" => 1.6, "synth_burner" => 1.5, "synth_wiper" => 0.4, "synth_splashout" or "synth_chain" => 0.7,
            "synth_harbour" or "synth_heli" or "synth_traffic" or "synth_industry" or "synth_surf" or "synth_reed" or "synth_terrace" or "synth_bikes" or "synth_machine" => 4,
            "synth_heartbeat" => 0.4, "synth_breath" => 1.2,
            _ => 0.25,
        };
        var samples = new float[(int)(seconds * rate)];
        // a bed that loops is rendered a little longer, and that surplus is faded over its start: no tick at the seam
        var seam = Loops(key) ? rate / 10 : 0;
        var surplus = new float[seam];
        var random = new Random(key.Length * 7919 + key[^1]);
        double low = 0, lower = 0, soft = 0, pop = 0, popFade = 0;
        for (var i = 0; i < samples.Length + seam; i++)
        {
            var t = i / (double)rate;
            var noise = random.NextDouble() * 2 - 1;
            low += 0.12 * (noise - low);
            lower += 0.025 * (low - lower);
            // the airy part of water and reed, without the top that sounds as hiss
            soft += 0.22 * (noise - low - soft);
            double Tone(double f) => Math.Sin(Math.Tau * f * t);
            double Decay(double tau) => Math.Exp(-t / tau);
            // a note of a little tune: starts at a time and dies away
            double Note(double from, double f, double tau) => t < from ? 0 : Math.Sin(Math.Tau * f * (t - from)) * Math.Exp(-(t - from) / tau);
            // swells once per loop, so the ends meet
            double Swell(double times) => 0.5 - 0.5 * Math.Cos(Math.Tau * times * t / seconds);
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
                // two low thumps, the second softer; a breath in and out (game/js/audio.js playHeartbeat and playHeavyBreath)
                "synth_heartbeat" => (Tone(62 - 62 * t) * Math.Exp(-t / 0.05) + (t > 0.19 ? Math.Sin(Math.Tau * 54 * (t - 0.19)) * 0.75 * Math.Exp(-(t - 0.19) / 0.045) : 0)) * 0.9,
                "synth_breath" => (low - lower) * (t < 0.5 ? Math.Sin(Math.PI * t / 0.5) : t > 0.62 ? 0.85 * Math.Sin(Math.PI * (t - 0.62) / 0.58) : 0) * 1.4,
                // mission stings: up for a start and a medal, down when it went wrong
                "synth_sting_start" => (Note(0, 523, 0.25) + Note(0.14, 784, 0.25) + Note(0.28, 1047, 0.3) + Note(0.42, 1319, 0.45)) * 0.22,
                "synth_sting_step" => (Note(0, 784, 0.12) + Note(0.1, 1175, 0.2)) * 0.22,
                "synth_sting_fail" => (Note(0, 392, 0.2) + Note(0.18, 330, 0.2) + Note(0.36, 262, 0.35)) * 0.25,
                "synth_sting_medal" => (Note(0, 784, 0.2) + Note(0.12, 988, 0.2) + Note(0.24, 1175, 0.2) + Note(0.36, 1568, 0.5) + Note(0.36, 1976, 0.4)) * 0.18,
                // the language of the screens
                "synth_ui_deny" => (Note(0, 220, 0.05) + Note(0.09, 175, 0.07)) * 0.35,
                "synth_ui_toast" => Note(0, 1047, 0.07) * 0.2,
                "synth_ui_discover" => (Note(0, 1175, 0.12) + Note(0.1, 1568, 0.18) + Note(0.2, 2093, 0.2)) * 0.18,
                "synth_ui_rank" => (Note(0, 523, 0.2) + Note(0.15, 659, 0.2) + Note(0.3, 784, 0.2) + Note(0.45, 1047, 0.35)) * 0.22,
                "synth_ui_join" => (Note(0, 659, 0.08) + Note(0.09, 880, 0.1)) * 0.25,
                // the whistle of the referee, the ball in the net
                "synth_whistle_short" => Tone(2900 + 180 * Math.Sin(Math.Tau * 32 * t)) * 0.25,
                "synth_whistle_three" => (t % 0.5 < 0.28 || t > 1 ? Tone(2900 + 180 * Math.Sin(Math.Tau * 32 * t)) : 0) * 0.25,
                "synth_net" => low * Decay(0.07) * 1.4,
                // hands on things: weapons, doors, discs, boards, holds and fish
                "synth_holster" => (low * 2 * Decay(0.05) + noise * 0.3 * Decay(0.01)) * 0.4,
                "synth_disc" => (noise - low) * Math.Sin(Math.PI * t / seconds) * 0.2,
                "synth_chain" => noise * (0.5 + 0.5 * Math.Sin(Math.Tau * 38 * t)) * Decay(0.2) * 0.3 + Note(0, 2100, 0.15) * 0.1,
                "synth_skateland" => (noise * Decay(0.015) + lower * 5 * Decay(0.07)) * 0.5,
                "synth_grab" => low * Decay(0.03) * 1.2,
                "synth_bite" => (Note(0, 660, 0.03) + Note(0.08, 660, 0.03)) * 0.3,
                "synth_splashout" => (noise - low * 0.5) * (Decay(0.18) + 0.3 * Math.Exp(-Math.Abs(t - 0.35) / 0.06)) * 0.3,
                // rubber over wet glass, and the soft knock of the blades turning round
                "synth_wiper" => soft * Math.Sin(Math.PI * t / seconds) * 0.4 + (t > 0.33 ? Math.Sin(Math.Tau * 140 * (t - 0.33)) * Math.Exp(-(t - 0.33) / 0.012) * 0.25 : 0),
                "synth_burner" => (low * 2 + noise * 0.25) * Math.Sin(Math.PI * t / seconds) * 0.5,
                // beds of the surroundings; each loops
                // water slapping a quay: a low wash with a soft slap now and then, nothing that hisses
                "synth_harbour" => lower * 2.2 * (0.5 + 0.5 * Swell(3)) + soft * 0.35 * Swell(5) * Swell(5) * Swell(2),
                "synth_heli" => (lower * 6 + low * 0.4) * Math.Pow(0.5 + 0.5 * Math.Sin(Math.Tau * 15.5 * t), 3) * 0.8,
                "synth_traffic" => (lower * 4 + low * 0.25 * Swell(3)) * 0.5,
                "synth_industry" => (Tone(50) * 0.4 + Tone(100) * 0.25 + lower * 2) * 0.35,
                "synth_surf" => soft * 0.7 * Swell(1) * Swell(1) + low * 0.5 * Swell(1),
                "synth_reed" => soft * 0.24 * (0.3 + 0.7 * Swell(5)),
                "synth_terrace" => low * (0.3 + 0.7 * Swell(7) * Swell(11)) * 0.6 + (t % 1.3 < 0.05 ? Tone(2600) * 0.08 : 0),
                "synth_bikes" => (t % 2 is > 0.3 and < 0.55 ? Tone(2100) * Math.Exp(-((t % 2) - 0.3) / 0.08) * 0.2 : 0) + lower * 0.6,
                "synth_machine" => (lower * 3 + Tone(73) * 0.3) * (0.7 + 0.3 * Math.Sin(Math.Tau * 3 * t)) * 0.4,
                // the cheap tune of the advertising taxi: square lead and bass, 112 beats a minute
                "synth_jingle" => Jingle(t),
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
            var fade = key is "synth_rumble" or "synth_crackle" || seconds >= 4 && key != "synth_quake" ? 1 : Math.Min(1, (seconds - t) / 0.02);
            var sample = (float)(value * fade);
            if (i < samples.Length) samples[i] = sample;
            else surplus[i - samples.Length] = sample;
        }
        for (var i = 0; i < seam; i++)
        {
            var w = (float)i / seam;
            samples[i] = samples[i] * w + surplus[i] * (1 - w);
        }
        return (seconds, Level(samples));
    }

    // nothing is ever cut off at full scale: a sound that would be is turned down as a whole
    private static float[] Level(float[] samples)
    {
        var peak = 0f;
        foreach (var s in samples) peak = Math.Max(peak, Math.Abs(s));
        if (peak > Ceiling)
            for (var i = 0; i < samples.Length; i++) samples[i] *= Ceiling / peak;
        return samples;
    }

    private const float Ceiling = 0.89f;

    /// <summary>Level, reference distance and range in metres, and minimum gap, like an entry of sfx.json.</summary>
    public static (string Category, double Gain, double Reference, double Range, double Gap) Info(string key) => key switch
    {
        _ when key.StartsWith("synth_gun_rapid", StringComparison.Ordinal) => ("wapen", 0.8, 12, 300, 0.05),
        "synth_gun_echo" => ("wapen", 1, 20, 350, 0.18),
        _ when key.StartsWith("synth_gun_", StringComparison.Ordinal) => ("wapen", 0.9, 14, 350, 0.06),
        "synth_dry" => ("wapen", 0.5, 4, 30, 0.25),
        "synth_reload" => ("wapen", 0.6, 4, 40, 0.3),
        "synth_hit_body" => ("wapen", 0.7, 8, 120, 0.04),
        "synth_hit_mark" => ("ui", 0.45, 5, 60, 0.06),
        "synth_kill" => ("ui", 0.6, 5, 60, 0.1),
        "synth_land" => ("voetstap", 0.9, 3, 30, 0.1),
        _ when key.StartsWith("synth_wade", StringComparison.Ordinal) => ("voetstap", 0.8, 3, 30, 0),
        _ when key.StartsWith("synth_swim", StringComparison.Ordinal) => ("water", 0.55, 4, 40, 0.2),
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
        "synth_heartbeat" => ("ui", 0.5, 5, 60, 0.3),
        "synth_breath" => ("ui", 0.35, 5, 60, 0.8),
        "synth_water" => ("water", 0.5, 5, 40, 0.07),
        "synth_sting_start" or "synth_sting_step" or "synth_sting_fail" or "synth_sting_medal" => ("ui", 0.6, 6, 400, 0.5),
        "synth_ui_deny" or "synth_ui_toast" or "synth_ui_discover" or "synth_ui_rank" or "synth_ui_join" => ("ui", 0.5, 6, 400, 0.1),
        "synth_whistle_short" or "synth_whistle_three" or "synth_net" => ("menigte", 0.6, 15, 200, 0.12),
        "synth_holster" => ("wapen", 0.6, 4, 40, 0.1),
        "synth_disc" or "synth_chain" or "synth_skateland" or "synth_grab" or "synth_bite" => ("omgeving", 0.6, 6, 50, 0.1),
        "synth_splashout" => ("water", 0.7, 6, 60, 0.5),
        "synth_burner" => ("omgeving", 0.8, 40, 650, 1.45),
        "synth_wiper" => ("voertuig", 0.3, 5, 40, 0.3),
        "synth_heli" => ("omgeving", 0.8, 80, 1400, 3.9),
        "synth_jingle" => ("omgeving", 0.5, 15, 130, 8.5),
        "synth_crackle" => ("omgeving", 0.5, 4, 26, 0),
        _ => ("wapen", 0.6, 5, 60, 0.05),
    };
}
