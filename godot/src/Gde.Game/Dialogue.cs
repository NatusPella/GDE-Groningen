using Gde.Game.Ui;
using Gde.Story;
using Godot;

namespace Gde.Game;

/// <summary>Plays the scenes the story cues for the local player: subtitle plus recorded voice.</summary>
public partial class Dialogue : Node
{
    private readonly Queue<SceneDef> _scenes = new();
    private readonly AudioStreamPlayer _voice = new();
    private Texts _texts = null!;
    private Hud _hud = null!;
    private string _gameDirectory = "";
    private SceneDef? _scene;
    private int _line;
    private double _left;

    public event Action<string>? Finished;

    public bool Playing => _scene is not null;

    public void Setup(Texts texts, Hud hud, string gameDirectory) => (_texts, _hud, _gameDirectory) = (texts, hud, gameDirectory);

    public override void _Ready() => AddChild(_voice);

    public void Cue(SceneDef scene) => _scenes.Enqueue(scene);

    public void Skip()
    {
        if (_scene is null) return;
        _voice.Stop();
        End();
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
            (_line, _left) = (-1, 0);
        }
        _left -= delta;
        if (_left > 0) return;
        if (++_line >= _scene.Lines.Length)
        {
            End();
            return;
        }
        var line = _scene.Lines[_line];
        _left = line.Seconds + 0.25;
        _hud.Subtitle($"{_texts[new(line.Speaker)]}: {_texts[new(line.Text)]}");
        _voice.Stop();
        if (line.Clip is null) return;
        var path = Path.Combine(_gameDirectory, line.Clip);
        if (!File.Exists(path)) return;
        _voice.Stream = AudioStreamMP3.LoadFromFile(path);
        _voice.Play();
    }
}
