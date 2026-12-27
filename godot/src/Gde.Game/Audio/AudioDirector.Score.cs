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
    private double _radioCover, _menuAt;
    private bool _menuOpen, _theme;

    /// <summary>The loop playing now, null when the radio has the music.</summary>
    public string? Music => _scoreKey;

    /// <summary>What radio and score keep while a film plays: 1 is everything.</summary>
    public double FilmMusic { get; set; } = 1;

    private double _filmKeep = 1;

    private void SetupScore(string data)
    {
        _score = ScoreData.Parse(File.ReadAllText(Path.Combine(data, "score.json")));
        for (var i = 0; i < 2; i++) AddChild(_scorePlayers[i] = new AudioStreamPlayer { Bus = ScoreBus });
    }

    /// <summary>The title song, once, when a game starts (Doorgaan or Nieuw spel); the radio takes over when it ends.</summary>
    public void PlayTheme()
    {
        if (_score.Path(Theme) is not { } path || _clips.Load(path, cache: false) is not { } stream) return;
        _theme = true;
        StartScore(Theme, stream, 0);
    }

    public void StopTheme() => _theme = false;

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

    private void Sting(string name)
    {
        if (_clips.Load($"voetbal/{name}.mp3", cache: false) is not { } stream) return;
        var player = _flat[_nextFlat++ % FlatVoices];
        (player.Stream, player.Bus, player.VolumeDb, player.PitchScale) = (stream, ScoreBus, 0, 1);
        player.Play();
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
        if (_theme && !_scorePlayers[_scorePlayer].Playing) _theme = false;
        var wanted = _director.Update(delta, _tracker.Want(_menuOpen), _tracker.Stars);
        if (_theme) wanted = Theme;
        // a loop without a file leaves the radio on
        if (wanted is not null && _noFile.Contains(wanted)) wanted = null;
        if (wanted != _scoreKey)
        {
            var path = wanted is null ? null : _score.Path(wanted);
            var stream = path is null ? null : _clips.Load(path, loop: true, cache: false);
            if (wanted is not null && stream is null) _noFile.Add(wanted);
            StartScore(stream is null ? null : wanted, stream, wanted == "menu" ? _menuAt : 0);
        }
        for (var i = 0; i < 2; i++)
        {
            var on = i == _scorePlayer && _scoreKey is not null;
            _scoreFades[i] = Math.Clamp(_scoreFades[i] + delta / (on ? ScoreFadeIn : -ScoreFadeOut), 0, 1);
            if (!_scorePlayers[i].Playing) continue;
            if (!on && _scoreFades[i] <= 0) _scorePlayers[i].Stop();
            else _scorePlayers[i].VolumeDb = Db(Math.Sin(_scoreFades[i] * Math.PI / 2));
        }
        // the radio stays away while one loop hands over to the next
        _radioCover = Math.Clamp(_radioCover + delta / (_scoreKey is not null ? ScoreFadeIn : -ScoreFadeOut), 0, 1);
        // a film turns the music down or away; the opening theme is the film's own
        _filmKeep = Math.Clamp(_filmKeep + Math.Sign(FilmMusic - _filmKeep) * Math.Min(Math.Abs(FilmMusic - _filmKeep), delta / 0.6), 0, 1);
        BusLevel(_scoreBus, Mix.Music * _music * ScoreLevel * Mix.MusicDuck(_speechLevel) * (_theme ? 1 : _filmKeep));
    }
}
