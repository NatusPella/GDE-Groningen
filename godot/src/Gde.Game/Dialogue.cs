using Gde.Cutscenes;
using Gde.Game.Audio;
using Gde.Game.Ui;
using Gde.Story;
using Godot;

namespace Gde.Game;

/// <summary>Plays the scenes the story cues for the local player: subtitle plus recorded voice.</summary>
public partial class Dialogue : Node
{
    private readonly Queue<SceneDef> _scenes = new();
    private AudioDirector _audio = null!;
    private Texts _texts = null!;
    private Hud _hud = null!;
    private SceneDef? _scene;
    private SpokenLines _at;
    private double _until, _speech, _talksOn;
    private string _shown = "";

    public event Action<string>? Finished;

    public bool Playing => _scene is not null;

    public void Setup(Texts texts, Hud hud, AudioDirector audio) => (_texts, _hud, _audio) = (texts, hud, audio);

    /// <summary>The streek that rewrites subtitles; the voice stays.</summary>
    public Func<string, string>? Restyle { get; set; }

    public void Cue(SceneDef scene) => _scenes.Enqueue(scene);

    /// <summary>A conversation with its own panel has the screen and the voice (game/js/talkhold.js): story talk waits.</summary>
    public Func<bool>? Held { get; set; }
    private bool _rewound;

    public void Skip()
    {
        if (_scene is null) return;
        _audio.StopSpeech();
        _talksOn = 0;
        _at.Hurry();
    }

    /// <summary>Another game: what was still to be said goes, without counting as heard.</summary>
    public void Reset()
    {
        _scenes.Clear();
        if (_scene is null) return;
        _scene = null;
        _audio.StopSpeech();
        _hud.Subtitle("");
    }

    private void End()
    {
        var id = _scene!.Id;
        _scene = null;
        _hud.Subtitle("");
        Finished?.Invoke(id);
    }

    public override void _Process(double delta)
    {
        if (_scene is null)
        {
            if (!_scenes.TryDequeue(out _scene)) return;
            _at = SpokenLines.Start();
            _talksOn = 0;
        }
        if (Held?.Invoke() == true)
        {
            if (_rewound) return;
            _rewound = true;
            _audio.StopSpeech();
            _hud.Subtitle("");
            _talksOn = 0;
            _at.Rewind();
            return;
        }
        _rewound = false;
        var lines = _scene.Lines;
        var up = _at.Step(delta, lines.Length, i => _until = Gde.Story.DialogueForm.UntilNext(lines[i], i + 1 < lines.Length ? lines[i + 1] : null,
            _speech = _audio.SpeechSeconds(new(lines[i].Speaker), new(lines[i].Text), lines[i].Clip, lines[i].Seconds), key => _texts[new(key)]));
        if (up < 0) return;
        if (up == lines.Length)
        {
            End();
            return;
        }
        var line = lines[up];
        var spoken = Gde.Story.DialogueForm.Shown(line, _texts[new(line.Text)]);
        var shown = $"{_texts[new(line.Speaker)]}: {(Restyle is { } restyle ? restyle(spoken) : spoken)}";
        // who talks into the line before: both stand on screen
        var over = _talksOn > 0.05 && up > 0;
        _hud.Subtitle(over ? _shown + "\n" + shown : shown);
        _shown = shown;
        // _until and _speech are those of this line now
        _talksOn = _speech - _until;
        // clip paths in the story data start with "audio/", the director wants them relative to game/audio
        if (line.Clip is { } clip) _audio.Speak(clip.StartsWith("audio/") ? clip["audio/".Length..] : clip, SpeechClass.Story, over: over);
        else _audio.SpeakLine(new(line.Speaker), new(line.Text), SpeechClass.Story, over: over);
        if (up + 1 < lines.Length && lines[up + 1].Clip is { } coming) _audio.Prewarm(coming);
    }
}
