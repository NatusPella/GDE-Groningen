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
        BusLevel(_scoreBus, Mix.Music * _music * ScoreLevel * Mix.MusicDuck(_speechLevel));
    }
}
