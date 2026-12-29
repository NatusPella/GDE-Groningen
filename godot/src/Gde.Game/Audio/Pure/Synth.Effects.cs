namespace Gde.Game.Audio;

/// <summary>
/// The sounds that are built from filtered bursts and thumps instead of one formula: the gunshots of
/// game/js/sfx/dsp.js (crack, bark, chest thump, the street throwing it back), hits, and water underfoot.
/// </summary>
public static partial class Synth
{
    /// <summary>The rate a sound is made at: the crack of a shot needs the whole top.</summary>
    public static int Rate(string key) =>
        key.StartsWith("synth_gun_", StringComparison.Ordinal) && key != "synth_gun_echo" || key is "synth_dry" or "synth_reload" ? 44100 : 22050;

    private enum Pass { Low, High, Band }

    private sealed class Voice(float[] into, int rate, int seed)
    {
        private readonly Random _random = new(seed);

        public double Next() => _random.NextDouble();

        /// <summary>A burst of filtered noise that dies away with <paramref name="tau"/> seconds.</summary>
        public void Burst(double at, double f, double tau, double amp, Pass pass = Pass.Band, double q = 0.8, double attack = 0.001)
        {
            var w = Math.Tau * Math.Min(f, rate * 0.45) / rate;
            double alpha = Math.Sin(w) / (2 * q), cos = Math.Cos(w), a0 = 1 + alpha;
            var (b0, b1, b2) = pass switch
            {
                Pass.Low => ((1 - cos) / 2, 1 - cos, (1 - cos) / 2),
                Pass.High => ((1 + cos) / 2, -(1 + cos), (1 + cos) / 2),
                _ => (alpha, 0.0, -alpha),
            };
            double x1 = 0, x2 = 0, y1 = 0, y2 = 0;
            var from = (int)(at * rate);
            var length = (int)((attack + tau * 6) * rate);
            for (var i = 0; i < length && from + i < into.Length; i++)
            {
                var t = i / (double)rate;
                var x = _random.NextDouble() * 2 - 1;
                var y = (b0 * x + b1 * x1 + b2 * x2 + 2 * cos * y1 - (1 - alpha) * y2) / a0;
                (x2, x1, y2, y1) = (x1, x, y1, y);
                var envelope = t < attack ? t / attack : Math.Exp(-(t - attack) / tau);
                into[from + i] += (float)(y * envelope * amp);
            }
        }

        /// <summary>A sine that drops from <paramref name="f0"/> to <paramref name="f1"/> and dies away.</summary>
        public void Thump(double at, double f0, double f1, double tau, double amp)
        {
            var from = (int)(at * rate);
            var length = (int)(tau * 6 * rate);
            var phase = 0.0;
            for (var i = 0; i < length && from + i < into.Length; i++)
            {
                var t = i / (double)rate;
                phase += Math.Tau * (f1 + (f0 - f1) * Math.Exp(-t / tau)) / rate;
                into[from + i] += (float)(Math.Sin(phase) * Math.Exp(-t / tau) * Math.Min(1, t / 0.002) * amp);
            }
        }

        // a small piece of metal
        public void Click(double at, double f, double amp)
        {
            Burst(at, 3000, 0.003, amp, Pass.High);
            Burst(at, f, 0.012, amp * 2.5, Pass.Band, 10);
        }
    }

    private static float[]? Effect(string key, int rate)
    {
        var seconds = key switch
        {
            _ when key.StartsWith("synth_gun_pistol", StringComparison.Ordinal) => 0.9,
            _ when key.StartsWith("synth_gun_rapid", StringComparison.Ordinal) => 0.4,
            _ when key.StartsWith("synth_gun_shotgun", StringComparison.Ordinal) => 1.4,
            "synth_gun_echo" => 1.4,
            "synth_dry" => 0.12,
            "synth_reload" => 0.95,
            "synth_hit_body" => 0.2,
            "synth_hit_mark" => 0.06,
            "synth_kill" => 0.22,
            "synth_land" => 0.3,
            _ when key.StartsWith("synth_wade", StringComparison.Ordinal) => 0.45,
            _ when key.StartsWith("synth_swim", StringComparison.Ordinal) => 0.7,
            _ => 0,
        };
        if (seconds == 0) return null;
        var samples = new float[(int)(seconds * rate)];
        var seed = 17;
        foreach (var c in key) seed = seed * 31 + c;
        var v = new Voice(samples, rate, seed);
        var gain = 1.0;
        if (key.StartsWith("synth_gun_pistol", StringComparison.Ordinal)) Shot(v, 1, 1, 1100, 1, 96, 1, 0.22, 0.4);
        else if (key.StartsWith("synth_gun_rapid", StringComparison.Ordinal)) Shot(v, 1.1, 0.8, 1500, 0.55, 110, 0.5, 0.07, 0.2);
        else if (key.StartsWith("synth_gun_shotgun", StringComparison.Ordinal)) Shot(v, 0.9, 1.3, 700, 1.6, 72, 1.6, 0.2, 0);
        else switch (key)
        {
            case "synth_gun_echo":
                // slap-back off the fronts of a street
                double at = 0.07, amp = 0.55;
                for (var k = 0; k < 6; k++)
                {
                    v.Burst(at, 2600 - k * 280, 0.03 + k * 0.012, amp, Pass.Low, 0.6, 0.003);
                    at += 0.08 + v.Next() * 0.09;
                    amp *= 0.62;
                }
                v.Burst(0.1, 700, 0.3, 0.25, Pass.Low, 0.6, 0.05);
                gain = 0.6;
                break;
            case "synth_dry":
                v.Click(0, 3800, 1);
                v.Click(0.035, 3300, 0.5);
                gain = 0.5;
                break;
            case "synth_reload":
                // the barrels break open, two shells, shut again; after the bang of the shot that emptied it
                v.Click(0.3, 2200, 0.8);
                v.Thump(0.3, 220, 160, 0.03, 0.5);
                v.Click(0.5, 2800, 0.6);
                v.Click(0.62, 2600, 0.6);
                v.Click(0.82, 1900, 1);
                v.Thump(0.82, 180, 120, 0.035, 0.8);
                gain = 0.6;
                break;
            case "synth_hit_body":
                v.Thump(0, 150, 70, 0.035, 0.8);
                v.Burst(0, 700, 0.025, 1, q: 1);
                v.Burst(0, 3000, 0.004, 0.4, Pass.High);
                gain = 0.8;
                break;
            case "synth_hit_mark":
                v.Burst(0, 2300, 0.008, 1, q: 6);
                gain = 0.45;
                break;
            case "synth_kill":
                v.Burst(0, 2300, 0.008, 1, q: 6);
                v.Burst(0.065, 1500, 0.016, 1, q: 6);
                v.Thump(0.065, 160, 80, 0.03, 0.6);
                gain = 0.6;
                break;
            case "synth_land":
                v.Thump(0, 95, 50, 0.05, 1);
                v.Burst(0, 700, 0.035, 0.7, Pass.Low);
                v.Burst(0.02, 1800, 0.02, 0.15);
                gain = 0.7;
                break;
            default:
                // feet and arms in water: a soft slosh that swells and falls, and a few drops after it; no hard top
                var swim = key.StartsWith("synth_swim", StringComparison.Ordinal);
                v.Burst(0, swim ? 500 : 650, swim ? 0.09 : 0.05, 1, Pass.Low, 0.7, swim ? 0.12 : 0.035);
                v.Burst(swim ? 0.05 : 0.02, swim ? 900 : 1300, swim ? 0.1 : 0.06, 0.45, Pass.Band, 0.9, swim ? 0.09 : 0.03);
                for (var k = 0; k < 4; k++)
                {
                    var f = 500 + v.Next() * 700;
                    v.Thump(0.08 + v.Next() * (swim ? 0.35 : 0.2), f, f * 1.6, 0.012, 0.07);
                }
                gain = swim ? 0.4 : 0.5;
                break;
        }
        var peak = 0f;
        foreach (var s in samples) peak = Math.Max(peak, Math.Abs(s));
        var scale = peak > 0 ? (float)(gain * Ceiling / peak) : 1;
        // no click at the end
        var fade = rate / 50;
        for (var i = 0; i < samples.Length; i++) samples[i] *= scale * Math.Min(1f, (samples.Length - 1 - i) / (float)fade);
        return samples;
    }

    private static void Shot(Voice v, double crack, double bark, double barkF, double low, double lowF, double tail, double tailT, double mech)
    {
        v.Burst(0, 4200, 0.0025, 1.4 * crack, Pass.High, 0.7, 0.0002);
        v.Burst(0, 2200, 0.009, 0.9 * crack, Pass.High, 0.7, 0.0002);
        v.Burst(0.0008, barkF * (0.9 + v.Next() * 0.2), 0.028, 1.2 * bark);
        v.Burst(0.001, 900, 0.05, 1.1 * low, Pass.Low, 0.7);
        v.Thump(0, lowF * (0.92 + v.Next() * 0.16), 36, 0.08, 1.1 * low);
        v.Burst(0.012, 1600, tailT, 0.3 * tail, Pass.Low, 0.6, 0.01);
        if (mech > 0) v.Click(0.05 + v.Next() * 0.02, 3200, 0.25 * mech);
    }
}
