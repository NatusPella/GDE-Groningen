using Gde.Core;
using Godot;

namespace Gde.Game.Audio;

public sealed partial class AudioDirector
{
    private const double SwitchFade = 0.25, BreakMax = 40, WordsPerSecond = 2.4;
    private static readonly string[] Jingles = ["station_id", "nummerovergang", "rij_knipoog"];
    private const string WantedJingle = "hoge_wanted";

    private readonly AudioStreamPlayer[] _decks = new AudioStreamPlayer[2];
    private readonly double[] _deckFade = new double[2];
    private readonly List<string> _history = [];
    private readonly HashSet<string> _secrets = [];
    private readonly Queue<(TextKey Speaker, TextKey Line, string? Clip)> _talk = new();
    private RadioTalk _radioTalk = null!;
    private readonly Queue<TextKey> _bulletins = new();
    private RadioData _radio = null!;
    private RadioFlow _flow = null!;
    private List<Track> _tracks = [];
    private ChannelDef _channel = null!;
    private Track? _track;
    private int _deck, _records, _jingle = -1;
    private bool _radioOn, _radioWanted = true, _inVehicle, _inBreak, _awaitingSpeech, _subtitled;
    private double _breakUntil, _subtitleUntil, _musicDuck, _retryAt;

    /// <summary>A line the radio says now, for the subtitle bar.</summary>
    public event Action<TextKey, TextKey>? Subtitle;
    public event Action? SubtitleCleared;
    /// <summary>A record started: channel name and title.</summary>
    public event Action<TextKey, string>? NowPlaying;
    /// <summary>This player (or the driver for them) picked a station or switched off.</summary>
    public event Action? Tuned;

    private void SetupRadio(string json)
    {
        _radio = RadioData.Parse(json);
        _flow = new RadioFlow(_radio, _random.NextDouble);
        _radioTalk = RadioTalk.Parse(File.ReadAllText(GamePaths.DataSource("audio", "talk.json")), _random.NextDouble);
        var manifest = Path.Combine(_clips.Root, "gmusic", "manifest.json");
        if (File.Exists(manifest)) _tracks = RadioData.ParseTracks(File.ReadAllText(manifest));
        _channel = _radio.Channels[0];
        for (var i = 0; i < 2; i++) AddChild(_decks[i] = new AudioStreamPlayer { Bus = MusicBus });
    }

    /// <summary>What the player chose: on or off. The radio only sounds in a vehicle.</summary>
    public bool RadioWanted
    {
        get => _radioWanted;
        set
        {
            if (value == _radioWanted) return;
            _radioWanted = value;
            Switch();
            Retune();
        }
    }

    /// <summary>Set every frame.</summary>
    public bool InVehicle
    {
        set
        {
            if (value == _inVehicle) return;
            _inVehicle = value;
            Switch();
        }
    }

    public bool RadioOn => _radioOn;

    private void Switch()
    {
        var on = _radioWanted && _inVehicle;
        if (on == _radioOn) return;
        _radioOn = on;
        EndBreak();
        if (on) return;
        Drop(DeckSlot);
        foreach (var deck in _decks) deck.Stop();
        _track = null;
        _jingle = -1;
    }

    public string Channel => _channel.Id;

    private bool Open(ChannelDef c) =>
        (c.Secret is null || _secrets.Contains(c.Secret)) && _radio.Pool(c, _radio.ProgrammeFor(c, _environment.Hour), _tracks).Count >= c.MinPool;

    /// <summary>The channels that can be picked now: id, name key and frequency.</summary>
    public IEnumerable<(string Id, TextKey Name, string Frequency)> Channels =>
        _radio.Channels.Where(Open).Select(c => (c.Id, new TextKey($"audio.channel.{c.Id}.name"), c.Frequency));

    public void UnlockSecret(string secret) => _secrets.Add(secret);

    /// <summary>Tunes to a channel; its record is already under way, as on a real station.</summary>
    public bool SelectChannel(string id)
    {
        var channel = _radio.Channels.FirstOrDefault(c => c.Id == id);
        if (channel is null || !Open(channel)) return false;
        if (channel == _channel) return true;
        _channel = channel;
        Drop(DeckSlot);
        EndBreak();
        _records = 0;
        _jingle = -1;
        _track = null;
        _retryAt = 0;
        Retune();
        return true;
    }

    // the sweep between two stations, and word to whoever draws the card
    private void Retune()
    {
        if (!_inVehicle) return;
        if (_tune is null) AddChild(_tune = new AudioStreamPlayer { Bus = UiBus, Stream = TuneSweep(), VolumeDb = -14 });
        _tune.Play();
        Tuned?.Invoke();
    }

    private AudioStreamPlayer? _tune;

    // hiss with a whistle that slides past, as a dial does; made once, no file needed
    private static AudioStreamWav TuneSweep()
    {
        const int rate = 22050, length = rate / 4;
        var data = new byte[length * 2];
        var noise = new Random(7);
        var phase = 0.0;
        for (var i = 0; i < length; i++)
        {
            var t = (double)i / length;
            phase += Math.Tau * (400 + 2400 * t) / rate;
            var sample = (noise.NextDouble() * 2 - 1) * 0.55 + Math.Sin(phase) * 0.3;
            var value = (short)(sample * Math.Sin(Math.PI * t) * short.MaxValue);
            (data[i * 2], data[i * 2 + 1]) = ((byte)value, (byte)(value >> 8));
        }
        return new AudioStreamWav { Format = AudioStreamWav.FormatEnum.Format16Bits, MixRate = rate, Data = data };
    }

    public void StepChannel(int direction)
    {
        var open = _radio.Channels.Where(Open).ToList();
        if (open.Count == 0) return;
        var at = Math.Max(0, open.IndexOf(_channel));
        // past the last station the radio is off
        if (RadioWanted && (at + direction < 0 || at + direction >= open.Count))
        {
            RadioWanted = false;
            return;
        }
        if (!RadioWanted) at = direction > 0 ? -1 : open.Count;
        SelectChannel(open[((at + direction) % open.Count + open.Count) % open.Count].Id);
        RadioWanted = true;
    }

    private ProgrammeDef Programme => _radio.ProgrammeFor(_channel, _environment.Hour);

    private void StartRecord(bool tuningIn)
    {
        // nothing to play (no manifest, missing file): try again later, not every frame
        _retryAt = _now + 5;
        var pool = _radio.Pool(_channel, Programme, _tracks);
        var track = RadioRules.Pick(pool, _history, _environment.Hour, _random.NextDouble, _history.Count == 0);
        if (track is null) return;
        Later(DeckSlot, "gmusic/" + track.File, stream =>
        {
            if (stream is null || !_radioOn) return;
            _retryAt = 0;
            _history.Add(track.Id);
            if (_history.Count > 400) _history.RemoveAt(0);
            _track = track;
            _jingle = -1;
            // tuning in lands somewhere in the first part of a long record
            var span = (track.End > 0 ? track.End : stream.GetLength()) - track.Start;
            var from = tuningIn && span >= 70 ? track.Start + 6 + _random.NextDouble() * span * 0.55 : track.Start;
            Play(stream, RadioRules.TrimGain(track.Lufs, track.Peak), from);
            NowPlaying?.Invoke(new TextKey($"audio.channel.{_channel.Id}.name"), track.Id.Replace('_', ' '));
        });
    }

    // the two decks share one place for the record that is being read
    private const string DeckSlot = "deck";

    private double _trim = 1, _oldTrim = 1;

    private void Play(AudioStream stream, double trim, double from)
    {
        _deck ^= 1;
        (_oldTrim, _trim) = (_trim, trim);
        _deckFade[_deck] = 0;
        _decks[_deck].Stream = stream;
        _decks[_deck].VolumeDb = Db(0);
        _decks[_deck].Play((float)from);
    }

    private bool StartJingle()
    {
        var index = _random.Next(Jingles.Length);
        var name = _tracker.Stars >= ScoreDirector.FlightStars ? WantedJingle : Jingles[index];
        var path = $"gmusic/jingles/{name}.ogg";
        if (!_clips.Has(path)) return false;
        _jingle = index;
        _track = null;
        Later(DeckSlot, path, stream =>
        {
            if (stream is not null && _radioOn) Play(stream, RadioRules.TrimGain(-18, -4, -15), 0);
        });
        return true;
    }

    private void Advance()
    {
        if (_jingle < 0 && Programme.Jingles && _random.NextDouble() < 0.6 && StartJingle()) return;
        StartRecord(false);
    }

    /// <summary>Something this player did: read out in the next break.</summary>
    public void Bulletin(TextKey line)
    {
        _bulletins.Enqueue(line);
        while (_bulletins.Count > 4) _bulletins.Dequeue();
    }

    private void StartBreak()
    {
        _flow.NoteRecords(_records);
        _records = 0;
        var (news, spot) = _flow.Break(_channel.Id, _now);
        if (_bulletins.TryDequeue(out var bulletin))
            Queue("audio.speaker.1", bulletin.Id);
        else if (news is not null)
            foreach (var item in news.Items) Queue(news.Speaker, "audio.news." + item.Id);
        else if (spot is not null)
            Queue(spot.Speaker, "audio.spot." + spot.Id);
        else
        {
            var kind = _radioTalk.NextKind(Programme);
            if (kind == "dj" && _channel.Lines.Length > 0) Queue(_channel.Speaker, _channel.Lines[_random.Next(_channel.Lines.Length)]);
            else
                foreach (var line in _radioTalk.Segment(kind, _environment.Rain, Programme.Id == "nacht" || _channel.Id == "nachtstreek"))
                    Queue(line.Speaker, line.Line, line.Clip);
        }
        _inBreak = true;
        _breakUntil = _now + BreakMax;
        _decks[_deck].Stop();
    }

    private void Queue(string speaker, string line, string? clip = null) => _talk.Enqueue((new TextKey(speaker), new TextKey(line), clip));

    private void UpdateBreak()
    {
        if (_awaitingSpeech || _now < _subtitleUntil) return;
        ClearSubtitle();
        if (_talk.Count == 0 || _now > _breakUntil)
        {
            EndBreak();
            Advance();
            return;
        }
        var (speaker, line, clip) = _talk.Peek();
        if (!_speech.CanSpeak(SpeechClass.Radio, _now)) return;
        var path = clip;
        _awaitingSpeech = (path is not null || _clips.TryFindVoice(_texts[speaker], _texts[line], out path, out _))
            && Speak(path, SpeechClass.Radio, onEnd: () => _awaitingSpeech = false);
        // without a recording the line is only read on screen, for as long as it would take to say
        if (!_awaitingSpeech) _subtitleUntil = _now + _texts[line].Split(' ').Length / WordsPerSecond + 0.5;
        _talk.Dequeue();
        _subtitled = true;
        Subtitle?.Invoke(speaker, line);
    }

    private void ClearSubtitle()
    {
        if (!_subtitled) return;
        _subtitled = false;
        SubtitleCleared?.Invoke();
    }

    private void EndBreak()
    {
        var speaking = _inBreak && _awaitingSpeech;
        _inBreak = false;
        _talk.Clear();
        _subtitleUntil = 0;
        ClearSubtitle();
        if (speaking) StopSpeech();
        _awaitingSpeech = false;
    }

    private void UpdateRadio(double delta)
    {
        // music sinks under speech quickly and returns slowly
        var target = _speech.Duck(_now);
        _musicDuck += (target - _musicDuck) * Math.Min(1, delta / (target > _musicDuck ? 0.25 : 1.2));
        BusLevel(_musicBus, Mix.Music * _music * Mix.MusicDuck(_musicDuck) * _one.Level(Song.Radio) * _filmKeep);
        // the loop of the moment or the theme has taken over: the record waits where it was
        var held = _radioOn && _one.Holder != Song.Radio;
        foreach (var player in _decks) player.StreamPaused = held;
        if (held) EndBreak();
        if (held || !_radioOn) return;

        var old = _deck ^ 1;
        if (_decks[old].Playing)
        {
            _deckFade[old] -= delta / SwitchFade;
            if (_deckFade[old] <= 0) _decks[old].Stop();
            else _decks[old].VolumeDb = Db(_oldTrim * Math.Sin(_deckFade[old] * Math.PI / 2));
        }
        if (_inBreak)
        {
            UpdateBreak();
            return;
        }
        // the record is on its way: the old one plays on till then
        if (Coming(DeckSlot)) return;
        var deck = _decks[_deck];
        if (_track is null && _jingle < 0)
        {
            // just tuned in or switched on: the old channel fades out while the new one comes up
            if (_now >= _retryAt) StartRecord(true);
            else if (deck.Playing) deck.Stop();
            return;
        }
        if (deck.Playing)
        {
            _deckFade[_deck] = Math.Min(1, _deckFade[_deck] + delta / SwitchFade);
            deck.VolumeDb = Db(_trim * Math.Sin(_deckFade[_deck] * Math.PI / 2));
        }
        if (!deck.Playing && _now < _retryAt) return;
        var done = !deck.Playing || (_track is { End: > 0 } t && deck.GetPlaybackPosition() >= t.End);
        if (!done) return;
        if (_track is not null) _records++;
        if (_jingle < 0 && _records >= Programme.Every) StartBreak();
        else if (_jingle >= 0) StartRecord(false);
        else Advance();
    }
}
