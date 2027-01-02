using Gde.Activities;
using Gde.Core;
using Godot;

namespace Gde.Game.Audio;

public sealed partial class AudioDirector
{
    private const double ScoreFadeIn = 1.5, ScoreFadeOut = 2.2, ScoreLevel = 0.8;
    private const string Theme = "thema";

    private readonly AudioStreamPlayer[] _scorePlayers = new AudioStreamPlayer[2];
    private readonly double[] _scoreFades = new double[2];
    private readonly ScoreDirector _director = new();
    private ScoreData _score = null!;
    private int _scoreBus, _scorePlayer;
    private string? _scoreKey;
    private readonly HashSet<string> _noFile = [];
    private double _menuAt;
    private readonly OneSong _one = new();

    /// <summary>A film, a ride or a flight is on screen.</summary>
    public bool Filming { get; set; }
    private bool _menuOpen, _theme;

    /// <summary>The loop playing now, null when the radio has the music.</summary>
    public string? Music => _scoreKey;

    /// <summary>What radio and score keep while a film plays: 1 is everything.</summary>
    public double FilmMusic { get; set; } = 1;

    /// <summary>The film with its own music off that plays now: a soft loop lies under it. Null otherwise.</summary>
    public string? SilentFilm { get; set; }

    private double _filmKeep = 1;

    private void SetupScore(string data)
    {
        _score = ScoreData.Parse(File.ReadAllText(Path.Combine(data, "score.json")));
        for (var i = 0; i < 2; i++) AddChild(_scorePlayers[i] = new AudioStreamPlayer { Bus = ScoreBus });
    }

    /// <summary>The title song, once, when a game starts (Doorgaan or Nieuw spel); the radio takes over when it ends.</summary>
    public void PlayTheme()
    {
        if (_score.Path(Theme) is not { } path || !_clips.Has(path)) return;
        _theme = true;
        ReadScore(Theme, path, loop: false, 0);
    }

    // the loop that is being read; the one that plays goes on until it is there
    private string? _scoreAsked;
    private const string ScoreSlot = "score";

    private void ReadScore(string key, string path, bool loop, double from)
    {
        _scoreAsked = key;
        Later(ScoreSlot, path, stream =>
        {
            _scoreAsked = null;
            if (stream is null) _noFile.Add(key);
            StartScore(stream is null ? null : key, stream, from);
        }, loop);
    }

    public void StopTheme() => _theme = false;

    private AudioStreamPlayer? _cue;
    // the cue is wanted until the film says otherwise; then it fades before anything else comes on
    private bool _cueOn;

    /// <summary>A piece the picture asks for, from its first beat; "" ends it. It plays over the film's own loop.</summary>
    public void FilmCue(string file)
    {
        Drop("filmcue");
        _cueOn = false;
        if (file.Length == 0) return;
        if (_cue is null) AddChild(_cue = new AudioStreamPlayer { Bus = ScoreBus });
        if (file.StartsWith("theme/", StringComparison.Ordinal)) PlayTheme();
        else
        {
            _theme = false;
            if (_clips.Has(file)) Later("filmcue", file, stream => { if (stream is null) return; _cue.Stream = stream; _cue.VolumeDb = Db(0); _cue.Play(); _cueOn = true; });
        }
    }

    public bool PhotoMode
    {
        set => _tracker.Photo = value;
    }

    private string? _beforeMatch;

    // Stadion FM during a match, and the football stings (footballmusic.js)
    private void Stadium(IEvent happened)
    {
        switch (happened)
        {
            case ActivityStarted e when e.Player == _me && e.Activity is "voetbal" or "penalty":
                var before = Channel;
                if (SelectChannel("stadion")) _beforeMatch ??= before;
                break;
            case ActivityCue e when e.Player == _me && e.Activity is "voetbal" or "penalty" && e.Cue.EndsWith("goal", StringComparison.Ordinal): Sting("sting_doelpunt"); break;
            case ActivityFinished e when e.Player == _me && e.Activity is "voetbal" or "penalty":
                Sting(e.Medal > 0 || e.Place == 1 ? "sting_winst" : "troost");
                if (_beforeMatch is { } channel) SelectChannel(channel);
                _beforeMatch = null;
                break;
            case Gde.Football.FootballRoundPlayed e when e.Player == _me: Sting(e.For > e.Against ? "sting_winst" : "troost"); break;
            case Gde.Football.FootballSeasonEnded e when e.Player == _me: Sting(e.Champion ? "opkomst" : "club_ambient"); break;
        }
    }

    /// <summary>Whether an activity starts with a countdown (a race).</summary>
    public Func<string, bool> Raced { get; set; } = _ => false;

    private readonly Stings.Gate _stings = new();
    private readonly Dictionary<string, AudioStreamWav> _rendered = [];

    // the jingles of stings.js: each game plays them for its own player
    private void Jingle(IEvent happened)
    {
        var key = happened switch
        {
            ActivityStarted e when e.Player == _me && Raced(e.Activity) => "kart_countdown",
            ActivityFinished e when e.Player == _me && Raced(e.Activity) => e.Place switch { 1 => "winnaar", > 1 => "verliezer", _ => "kart_finish" },
            ActivityInvited e when e.Player == _me => "meedoen",
            Gde.Economy.JobInvited e when e.Player == _me => "meedoen",
            Gde.Combat.ArenaInvited e when e.Player == _me => "meedoen",
            Gde.Aviation.HeliRaceInvited e when e.Player == _me => "meedoen",
            PlayerJoined e when e.Player != _me => "speler_sluit_aan",
            Gde.Transit.TrainBoarded e when e.Player == _me => "trein_vertrek",
            Gde.Transit.BusBoarded e when e.Player == _me => "halte",
            _ => null,
        };
        if (key is null || !_stings.Take(key, Time.GetTicksMsec() / 1000.0)) return;
        if (!_rendered.TryGetValue(key, out var stream)) _rendered[key] = stream = Wav(Stings.Render(key));
        var player = _flat[_nextFlat++ % FlatVoices];
        (player.Stream, player.Bus, player.VolumeDb, player.PitchScale) = (stream, ScoreBus, 0, 1);
        player.Play();
    }

    private static AudioStreamWav Wav(float[] samples)
    {
        var bytes = new byte[samples.Length * 2];
        for (var i = 0; i < samples.Length; i++)
            System.Buffers.Binary.BinaryPrimitives.WriteInt16LittleEndian(bytes.AsSpan(i * 2), (short)(samples[i] * short.MaxValue));
        return new AudioStreamWav { Format = AudioStreamWav.FormatEnum.Format16Bits, MixRate = Stings.Rate, Data = bytes };
    }

    private void Sting(string name)
    {
        Later("sting", $"voetbal/{name}.mp3", stream =>
        {
            if (stream is null) return;
            var player = _flat[_nextFlat++ % FlatVoices];
            (player.Stream, player.Bus, player.VolumeDb, player.PitchScale) = (stream, ScoreBus, 0, 1);
            player.Play();
        });
    }

    private void StartScore(string? key, AudioStream? stream, double from)
    {
        if (_scoreKey == "menu") _menuAt = _scorePlayers[_scorePlayer].GetPlaybackPosition();
        _scoreKey = key;
        if (stream is null) return;
        _scorePlayer ^= 1;
        _scoreFades[_scorePlayer] = 0;
        _scorePlayers[_scorePlayer].Stream = stream;
        _scorePlayers[_scorePlayer].VolumeDb = Db(0);
        _scorePlayers[_scorePlayer].Play((float)from);
    }

    private void UpdateScore(double delta)
    {
        if (_theme && !Coming(ScoreSlot) && _scoreKey == Theme && !_scorePlayers[_scorePlayer].StreamPaused && !_scorePlayers[_scorePlayer].Playing) _theme = false;
        var wanted = _director.Update(delta, _tracker.Want(_menuOpen), _tracker.Stars);
        if (SilentFilm is { } silent) wanted ??= _score.UnderFilm(silent);
        if (_theme) wanted = Theme;
        // a loop without a file leaves the radio on
        if (wanted is not null && _noFile.Contains(wanted)) wanted = null;
        if (wanted == _scoreKey)
        {
            Drop(ScoreSlot);
            _scoreAsked = null;
        }
        else if (wanted != _scoreAsked || !Coming(ScoreSlot))
        {
            var path = wanted is null ? null : _score.Path(wanted);
            if (path is not null && _clips.Has(path)) ReadScore(wanted!, path, loop: true, wanted == "menu" ? _menuAt : 0);
            else
            {
                if (wanted is not null) _noFile.Add(wanted);
                Drop(ScoreSlot);
                _scoreAsked = null;
                StartScore(null, null, 0);
            }
        }
        // one song at a time: cue, title song, loop and radio take turns (OneSong)
        if (_cue is { Playing: false }) _cueOn = false;
        var cue = _cueOn || Coming("filmcue");
        var theme = _scoreKey == Theme || _theme;
        _one.Step(OneSong.Wanted(cue, theme, _scoreKey is not null, _radioOn), delta);
        if (_cue is { Playing: true })
        {
            var level = _one.Level(Song.Cue);
            if (!_cueOn && level <= 0) _cue.Stop();
            else _cue.VolumeDb = Db(Math.Sin(level * Math.PI / 2));
        }
        var mine = _scoreKey == Theme ? Song.Theme : Song.Loop;
        for (var i = 0; i < 2; i++)
        {
            var player = _scorePlayers[i];
            var on = i == _scorePlayer && _scoreKey is not null && _one.Holder == mine;
            // the next loop comes in when the last one is out
            var other = _scorePlayers[i ^ 1];
            var waits = on && other.Playing && _scoreFades[i ^ 1] > 0;
            _scoreFades[i] = waits ? 0 : Math.Clamp(_scoreFades[i] + delta / (on ? ScoreFadeIn : -ScoreFadeOut), 0, 1);
            // the title song waits at its first note for its turn
            player.StreamPaused = i == _scorePlayer && _scoreKey == Theme && _scoreFades[i] <= 0;
            if (!player.Playing && !player.StreamPaused) continue;
            if (i != _scorePlayer && _scoreFades[i] <= 0) player.Stop();
            else player.VolumeDb = Db(Math.Sin(_scoreFades[i] * Math.PI / 2) * _one.Level(mine));
        }
        // a film turns the music down or away; the opening theme is the film's own
        _filmKeep = Math.Clamp(_filmKeep + Math.Sign(FilmMusic - _filmKeep) * Math.Min(Math.Abs(FilmMusic - _filmKeep), delta / 0.6), 0, 1);
        BusLevel(_scoreBus, Mix.Music * _music * ScoreLevel * Mix.MusicDuck(_speechLevel) * (_theme ? 1 : _filmKeep));
    }
}
