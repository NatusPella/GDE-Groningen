using Godot;

namespace Gde.Game.Audio;

/// <summary>Loads recordings from game/audio outside the Godot project, on first use. A missing file is silence.</summary>
public sealed class ClipLibrary
{
    private readonly Dictionary<string, AudioStream?> _cache = [];
    private Task<(string Path, AudioStream? Stream)[]>? _ahead;

    public ClipLibrary(string root)
    {
        Root = root;
        Voices = new VoiceIndex(root);
    }

    public VoiceIndex Voices { get; }

    public string Root { get; }

    /// <summary>
    /// Reads every sound of a folder on a worker. Read at first use, a short sound has held up a frame for 160 ms on a
    /// busy disk.
    /// </summary>
    public void ReadAhead(string folder) => _ahead = Task.Run(() =>
    {
        var full = Path.Combine(Root, folder);
        return Directory.Exists(full)
            ? Directory.GetFiles(full, "*.ogg").Select(f => folder + "/" + Path.GetFileName(f)).Select(p => (p, Decode(p, false))).ToArray()
            : [];
    });

    // what was read ahead joins the cache; a sound that was already asked for keeps the stream it got
    private void TakeAhead()
    {
        if (_ahead is not { IsCompleted: true } read) return;
        _ahead = null;
        if (!read.IsCompletedSuccessfully) return;
        foreach (var (path, stream) in read.Result)
            if (!_cache.TryAdd(path, stream)) stream?.Dispose();
    }

    public void Clear()
    {
        _ahead?.Wait();
        TakeAhead();
        foreach (var stream in _cache.Values) stream?.Dispose();
        _cache.Clear();
    }

    public bool TryFindVoice(string speaker, string text, out string path, out double duration)
    {
        var found = Voices.TryFind(speaker, text, out var voice);
        (path, duration) = found ? (voice.Path, voice.Duration) : ("", 0);
        return found;
    }

    /// <summary>A stream for a path relative to game/audio (or absolute). Looping streams are cached apart from one-shots.</summary>
    public AudioStream? Load(string path, bool loop = false, bool cache = true)
    {
        var key = loop ? "loop:" + path : path;
        TakeAhead();
        if (cache && _cache.TryGetValue(key, out var known)) return known;
        var started = System.Diagnostics.Stopwatch.GetTimestamp();
        var stream = Decode(path, loop);
        if (cache) _cache[key] = stream;
        Audit.AuditProbe.Loads?.Add(string.Create(System.Globalization.CultureInfo.InvariantCulture,
            $"geluid {path} {System.Diagnostics.Stopwatch.GetElapsedTime(started).TotalMilliseconds:0} ms"));
        return stream;
    }

    public bool Has(string path) => File.Exists(Path.Combine(Root, path));

    /// <summary>Loads on another thread, for what is too big to read between two frames; not cached.</summary>
    public Task<AudioStream?> Read(string path, bool loop = false) => Task.Run(() => Decode(path, loop));

    private AudioStream? Decode(string path, bool loop)
    {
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
        return stream;
    }

    /// <summary>A sound of Synth, rendered once.</summary>
    public AudioStream Synthetic(string key, bool loop = false)
    {
        var cached = loop ? "loop:" + key : key;
        if (_cache.TryGetValue(cached, out var known)) return known!;
        Audit.AuditProbe.Loads?.Add("geluid " + key);
        var (_, samples) = Synth.Render(key);
        return _cache[cached] = Wav(samples, Synth.Rate(key), loop);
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
        // Godot plays up to and including LoopEnd. One further reads past the buffer, which the allocator of Android
        // answers with a crash on the audio thread as soon as a long loop comes round.
        return new AudioStreamWav
        {
            Format = AudioStreamWav.FormatEnum.Format16Bits, MixRate = rate, Data = data,
            LoopMode = loop ? AudioStreamWav.LoopModeEnum.Forward : AudioStreamWav.LoopModeEnum.Disabled, LoopEnd = loop ? samples.Length - 1 : 0,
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
