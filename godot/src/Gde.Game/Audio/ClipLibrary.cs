using System.Text.Json;
using Godot;

namespace Gde.Game.Audio;

/// <summary>Loads recordings from game/audio outside the Godot project, on first use. A missing file is silence.</summary>
public sealed class ClipLibrary
{
    private readonly Dictionary<string, AudioStream?> _cache = [];
    private readonly Dictionary<string, (string Path, double Duration)> _voices = [];

    public ClipLibrary(string root)
    {
        Root = root;
        // the voice banks are keyed "speaker|text", so an edited line goes silent instead of playing the wrong recording
        foreach (var bank in (ReadOnlySpan<string>)["lines", "radio", "atc", "jobs", "sms", "hints"])
        {
            var manifest = Path.Combine(root, "voicelines", bank, "manifest.json");
            if (!File.Exists(manifest)) continue;
            using var document = JsonDocument.Parse(File.ReadAllText(manifest));
            foreach (var entry in document.RootElement.EnumerateObject())
            {
                if (entry.Value.ValueKind != JsonValueKind.Object || !entry.Value.TryGetProperty("src", out var src)) continue;
                var file = src.GetString()!;
                if (!file.StartsWith(bank + "/", StringComparison.Ordinal)) file = bank + "/" + file;
                var duration = entry.Value.TryGetProperty("dur", out var d) ? d.GetDouble() : 0;
                _voices.TryAdd(entry.Name, ("voicelines/" + file, duration));
            }
        }
    }

    public string Root { get; }

    public void Clear()
    {
        foreach (var stream in _cache.Values) stream?.Dispose();
        _cache.Clear();
    }

    public bool TryFindVoice(string speaker, string text, out string path, out double duration)
    {
        var found = _voices.TryGetValue(speaker + "|" + text, out var voice);
        (path, duration) = found ? voice : ("", 0);
        return found;
    }

    /// <summary>A stream for a path relative to game/audio (or absolute). Looping streams are cached apart from one-shots.</summary>
    public AudioStream? Load(string path, bool loop = false, bool cache = true)
    {
        var key = loop ? "loop:" + path : path;
        if (cache && _cache.TryGetValue(key, out var known)) return known;
        var full = Path.Combine(Root, path);
        AudioStream? stream = null;
        if (File.Exists(full))
        {
            if (full.EndsWith(".ogg", StringComparison.OrdinalIgnoreCase))
            {
                var ogg = AudioStreamOggVorbis.LoadFromFile(full);
                if (ogg is not null) ogg.Loop = loop;
                stream = ogg;
            }
            else if (full.EndsWith(".mp3", StringComparison.OrdinalIgnoreCase))
            {
                var mp3 = AudioStreamMP3.LoadFromFile(full);
                if (mp3 is not null) mp3.Loop = loop;
                stream = mp3;
            }
        }
        if (stream is null) GD.PushWarning($"audio: {path} is missing or unreadable");
        if (cache) _cache[key] = stream;
        return stream;
    }

    /// <summary>A sound of Synth, rendered once.</summary>
    public AudioStream Synthetic(string key, bool loop = false)
    {
        var cached = loop ? "loop:" + key : key;
        if (_cache.TryGetValue(cached, out var known)) return known!;
        var (_, samples) = Synth.Render(key);
        return _cache[cached] = Wav(samples, 22050, loop);
    }

    private static AudioStreamWav Wav(float[] samples, int rate, bool loop)
    {
        var data = new byte[samples.Length * 2];
        for (var i = 0; i < samples.Length; i++)
        {
            var value = (short)(Math.Clamp(samples[i], -1, 1) * short.MaxValue);
            data[i * 2] = (byte)value;
            data[i * 2 + 1] = (byte)(value >> 8);
        }
        return new AudioStreamWav
        {
            Format = AudioStreamWav.FormatEnum.Format16Bits, MixRate = rate, Data = data,
            LoopMode = loop ? AudioStreamWav.LoopModeEnum.Forward : AudioStreamWav.LoopModeEnum.Disabled, LoopEnd = loop ? samples.Length : 0,
        };
    }

    /// <summary>A seamless synthetic loop from a sample function of time in seconds (-1..1).</summary>
    public static AudioStreamWav Synthesize(double seconds, Func<double, double> sample)
    {
        const int rate = 22050;
        var samples = new float[(int)(seconds * rate)];
        for (var i = 0; i < samples.Length; i++) samples[i] = (float)sample(i / (double)rate);
        return Wav(samples, rate, true);
    }
}
