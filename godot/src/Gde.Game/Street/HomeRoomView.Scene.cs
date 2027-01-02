using Gde.Cutscenes;
using Gde.Game.Audio;
using Gde.Rooms;
using Gde.Story;
using Godot;

namespace Gde.Game.Street;

/// <summary>
/// "De flat is nog kaal" as a scene in the flat itself: both walk, look at each other and at what they talk about, the
/// camera moves with the talk. Held skip ends it. Only this player's screen and keys are taken.
/// </summary>
public sealed partial class HomeRoomView
{
    private SceneDef? _talk;
    private SpokenLines _talkAt;
    private FlatActor? _tammo, _tessaActor;
    private int _beat = -1;
    private readonly SkipHold _skip = new();
    private Label? _subtitle, _skipHint;
    // where the companion was left standing when the scene ended, for this visit
    private FlatActor? _mate;

    public Func<SceneDef, int, (string Shown, Action Say)>? Line { get; set; }
    public Action? Hush { get; set; }
    public Func<string>? SkipText { get; set; }
    public Action<string>? Watched { get; set; }

    public bool Staging => _talk is not null;

    /// <summary>In, or on the way into, the own flat of the tower: the talk can be played here.</summary>
    public bool CanStage => Open && _phase != Phase.Leaving && _hallAt is null && _home is null && _visitId is null && !Guesting && (_walk is null || _tower);

    /// <summary>Takes the scene if this player is in the own flat of the tower (or walking in).</summary>
    public bool Stage(SceneDef scene)
    {
        if (scene.Id != FlatStaging.Scene || !CanStage) return false;
        _talk = scene;
        _talkAt = SpokenLines.Start();
        _beat = -1;
        _mate = null;
        _skip.Reset();
        _tammo = new FlatActor(FlatStaging.TammoStart);
        _tessaActor = new FlatActor(FlatStaging.TessaStart);
        return true;
    }

    private void StageStep(double delta, bool covered)
    {
        Prompt = "";
        if (covered)
        {
            _skip.Reset();
            return;
        }
        var scene = _talk!;
        if (_skip.Step(input.Held("dialogue_skip") || input.Held("menu_accept"), delta))
        {
            EndTalk(true);
            return;
        }
        var lines = scene.Lines;
        var up = _talkAt.Step(delta, lines.Length, i => DialogueForm.UntilNext(lines[i], i + 1 < lines.Length ? lines[i + 1] : null, VoiceTimes.Speech(lines[i].Clip, lines[i].Seconds)));
        if (up == lines.Length)
        {
            EndTalk(true);
            return;
        }
        if (up >= 0 && Line?.Invoke(scene, up) is var (shown, say))
        {
            _beat = Math.Min(up, FlatStaging.Beats.Length - 1);
            var beat = FlatStaging.Beats[_beat];
            (_tammo!.Looks, _tessaActor!.Looks) = (beat.TammoLooks, beat.TessaLooks);
            _tammo.Walk(beat.Tammo);
            _tessaActor.Walk(beat.Tessa);
            Subtitle(shown);
            say();
        }
        _tammo!.Step(delta, FlatStaging.Pace);
        _tessaActor!.Step(delta, FlatStaging.Pace);
        _speakerNow = _beat >= 0 ? lines[_beat].Speaker : "";
        PlaceTalk(delta);
        Hint();
        Tell(delta);
    }

    private string _speakerNow = "";

    private void PlaceTalk(double delta)
    {
        if (_flat is null) return;
        var beat = FlatStaging.Beats[Math.Max(0, _beat)];
        var (me, mate) = _tessa ? (_tessaActor!, _tammo!) : (_tammo!, _tessaActor!);
        (_x, _z, _heading, _speed) = (me.At.X, me.At.Z, me.Heading, me.Speed);
        _flat.Stage(_me, me, _style!, _companion, mate, _speakerNow.EndsWith(_tessa ? "tessa" : "tammo", StringComparison.Ordinal),
            _speakerNow.Length > 0 && _speakerNow.EndsWith(_tessa ? "tammo" : "tessa", StringComparison.Ordinal),
            beat, delta, Others?.Invoke(_room) ?? []);
    }

    /// <summary>To the spots play starts from; <paramref name="heard"/> counts the talk as watched.</summary>
    private void EndTalk(bool heard)
    {
        if (_talk is not { } scene) return;
        _talk = null;
        Hush?.Invoke();
        _subtitle?.QueueFree();
        _skipHint?.QueueFree();
        (_subtitle, _skipHint) = (null, null);
        var (mine, theirs) = _tessa ? (FlatStaging.TessaEnd, FlatStaging.TammoEnd) : (FlatStaging.TammoEnd, FlatStaging.TessaEnd);
        (_x, _z, _heading, _speed) = (mine.X, mine.Z, FlatStaging.PlayHeading, 0);
        (_yaw, _pitch) = (FlatStaging.PlayYaw, 0.65);
        _mate = new FlatActor(theirs) { Looks = mine };
        _mate.Arrive();
        if (heard) Watched?.Invoke(scene.Id);
    }

    private Label Low(float anchor, int size)
    {
        var label = new Label
        {
            HorizontalAlignment = HorizontalAlignment.Center, AutowrapMode = TextServer.AutowrapMode.WordSmart, MouseFilter = Control.MouseFilterEnum.Ignore,
            AnchorLeft = 0.12f, AnchorRight = 0.88f, AnchorTop = anchor, AnchorBottom = anchor, GrowVertical = Control.GrowDirection.Begin,
        };
        Ui.UiTheme.SetSize(label, size);
        Ui.UiTheme.Tint(label, "font_color", Ui.UiTheme.Paper);
        Ui.UiTheme.Tint(label, "font_outline_color", Ui.UiTheme.Ink);
        label.AddThemeConstantOverride("outline_size", 8);
        AddChild(label);
        return label;
    }

    private void Subtitle(string text) => (_subtitle ??= Low(0.9f, 30)).Text = text;

    private void Hint()
    {
        _skipHint ??= Low(0.97f, 20);
        var filled = (int)(_skip.Progress * 10);
        _skipHint.Text = (SkipText?.Invoke() ?? "") + (filled > 0 ? " " + new string('▮', filled) + new string('▯', 10 - filled) : "");
    }
}
