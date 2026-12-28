namespace Gde.Game.Audio;

/// <summary>
/// The short jingles of game/js/stings.js (countdown, finish, result, invitation, a player joining, train and stop),
/// kept as notes and rendered here: no recordings. Engine free. Never two at once: the higher priority wins.
/// </summary>
public static class Stings
{
    public const int Rate = 22050;
    public const double Cooldown = 0.6;
    private const double Gain = 2.2;

    public enum Wave { Sine, Square, Triangle, Sawtooth }

    public readonly record struct Note(double At, int Midi, double Length, double Volume, Wave Wave, int To, int LowPass);

    // a glockenspiel stroke: the tone and a short upper partial
    private static Note[] Bell(double at, int midi, double length, double volume) =>
        [new(at, midi, length, volume, Wave.Sine, 0, 0), new(at, midi + 19, length * 0.35, volume * 0.35, Wave.Sine, 0, 0)];

    private static Note[] Join(params Note[][] parts) => [.. parts.SelectMany(p => p)];

    public static readonly IReadOnlyDictionary<string, (int Priority, Note[] Notes)> All = new Dictionary<string, (int, Note[])>
    {
        ["kart_countdown"] = (5, Join([new(0, 72, 0.3, 0.07, Wave.Square, 0, 2600)], [new(1, 76, 0.3, 0.07, Wave.Square, 0, 2600)], [new(2, 79, 0.3, 0.07, Wave.Square, 0, 2600)], [new(3, 84, 0.7, 0.085, Wave.Square, 86, 3600)], [new(3, 88, 0.7, 0.06, Wave.Square, 90, 3600)], [new(3, 91, 0.7, 0.05, Wave.Sawtooth, 0, 3600)], [new(3, 60, 0.35, 0.09, Wave.Triangle, 0, 0)])),
        ["kart_finish"] = (5, Join([new(0, 72, 0.13, 0.08, Wave.Square, 0, 2800)], [new(0.15, 72, 0.13, 0.08, Wave.Square, 0, 2800)], [new(0.3, 72, 0.13, 0.08, Wave.Square, 0, 2800)], [new(0.45, 76, 0.45, 0.09, Wave.Square, 0, 2800)], [new(0.45, 64, 0.45, 0.06, Wave.Triangle, 0, 0)], [new(1.0, 72, 1.3, 0.06, Wave.Square, 0, 2600)], [new(1.0, 76, 1.3, 0.055, Wave.Square, 0, 2600)], [new(1.0, 79, 1.3, 0.055, Wave.Square, 0, 2600)], [new(1.0, 84, 1.3, 0.05, Wave.Triangle, 0, 0)], [new(1.0, 60, 1.3, 0.08, Wave.Triangle, 0, 0)])),
        ["winnaar"] = (6, Join(Bell(0, 76, 0.7, 0.1), Bell(0.22, 79, 0.7, 0.1), Bell(0.44, 83, 0.7, 0.1), Bell(0.66, 88, 0.9, 0.1), Bell(1.2, 86, 0.6, 0.09), Bell(1.42, 88, 0.6, 0.09), Bell(1.64, 91, 1.6, 0.11), [new(1.64, 79, 1.4, 0.04, Wave.Sine, 0, 0)])),
        ["verliezer"] = (6, Join([new(0, 58, 0.4, 0.12, Wave.Sawtooth, 57, 900)], [new(0.5, 57, 0.4, 0.12, Wave.Sawtooth, 56, 850)], [new(1.0, 56, 0.4, 0.12, Wave.Sawtooth, 55, 800)], [new(1.5, 55, 1.4, 0.13, Wave.Sawtooth, 46, 700)])),
        ["meedoen"] = (4, Join([new(0, 72, 1.0, 0.07, Wave.Sine, 0, 0)], [new(0, 84, 0.5, 0.02, Wave.Sine, 0, 0)], [new(0.5, 79, 1.7, 0.07, Wave.Sine, 0, 0)], [new(0.5, 91, 0.8, 0.02, Wave.Sine, 0, 0)])),
        ["speler_sluit_aan"] = (2, Join([new(0, 88, 0.5, 0.07, Wave.Sine, 0, 0)], [new(0, 100, 0.2, 0.02, Wave.Sine, 0, 0)], [new(0.14, 93, 1.9, 0.07, Wave.Sine, 0, 0)], [new(0.14, 105, 0.5, 0.02, Wave.Sine, 0, 0)])),
        ["trein_vertrek"] = (4, Join(Bell(0, 84, 0.8, 0.09), Bell(0.5, 84, 0.9, 0.09), [new(1.4, 90, 0.35, 0.05, Wave.Sine, 93, 0)], [new(1.4, 91, 0.35, 0.025, Wave.Triangle, 94, 0)], [new(1.8, 93, 0.9, 0.05, Wave.Sine, 91, 0)], [new(1.8, 94, 0.9, 0.025, Wave.Triangle, 92, 0)])),
        ["halte"] = (3, Join([new(0, 79, 1.0, 0.07, Wave.Triangle, 0, 2400)], [new(0.55, 76, 1.0, 0.07, Wave.Triangle, 0, 2400)], [new(1.1, 72, 1.5, 0.07, Wave.Triangle, 0, 2400)])),
    };

    public static double Seconds(string key) => All.TryGetValue(key, out var s) ? s.Notes.Max(n => n.At + n.Length) : 0;

    public static double Hertz(int midi) => 440 * Math.Pow(2, (midi - 69) / 12.0);

    /// <summary>Mono samples of one jingle, -1 to 1.</summary>
    public static float[] Render(string key)
    {
        var samples = new float[(int)Math.Ceiling(Seconds(key) * Rate) + 1];
        foreach (var note in All[key].Notes)
        {
            double from = Hertz(note.Midi), to = note.To > 0 ? Hertz(note.To) : from, phase = 0, low = 0;
            var keep = note.LowPass > 0 ? Math.Exp(-2 * Math.PI * note.LowPass / Rate) : 0;
            var start = (int)(note.At * Rate);
            var count = (int)(note.Length * Rate);
            for (var i = 0; i < count && start + i < samples.Length; i++)
            {
                var t = (double)i / count;
                phase = (phase + (from + (to - from) * t) / Rate) % 1;
                var v = note.Wave switch
                {
                    Wave.Square => phase < 0.5 ? 1.0 : -1.0,
                    Wave.Triangle => 4 * Math.Abs(phase - 0.5) - 1,
                    Wave.Sawtooth => 2 * phase - 1,
                    _ => Math.Sin(2 * Math.PI * phase),
                };
                low = v * (1 - keep) + low * keep;
                // a short rise, then it dies away
                var envelope = Math.Min(1, i / (0.008 * Rate)) * Math.Exp(-3.5 * t) * Math.Min(1, (count - i) / (0.02 * Rate));
                samples[start + i] += (float)(low * envelope * note.Volume * Gain);
            }
        }
        for (var i = 0; i < samples.Length; i++) samples[i] = Math.Clamp(samples[i], -1, 1);
        return samples;
    }

    /// <summary>Which jingle may sound at a moment: a lower one waits until the running one and a short rest are over.</summary>
    public sealed class Gate
    {
        private int _priority;
        private double _until = double.NegativeInfinity;

        public bool Take(string key, double now)
        {
            if (!All.TryGetValue(key, out var sting)) return false;
            if (now < _until + Cooldown && sting.Priority <= _priority) return false;
            (_priority, _until) = (sting.Priority, now + Seconds(key));
            return true;
        }
    }
}
