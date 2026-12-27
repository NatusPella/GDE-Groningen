using System.Text.Json;
using Gde.Core;
using Gde.Game.Controls;
using Gde.Settings;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>
/// The help around the HUD: subtitles, sound captions, explanation cards, hints, the practice round, reading
/// aloud and the search of the menu. All of it is of this player on this machine.
/// </summary>
public partial class Hud
{
    private static readonly int SubtitleBase = 28;
    private const float SubtitleLine = 0.8f;

    private Narrator _narrator = null!;
    private Hints _hints = null!;
    private readonly Practice _practice = new();
    private readonly Captions _captions = new();
    private DialectHelp _dialect = null!;
    private Label _captionLines = null!;
    private Panel _dot = null!;
    private int _captionsShown = -1;
    private bool _filming;
    private VBoxContainer _subtitles = null!;
    private WorldPos? _walked;
    private string? _spokenGoal, _spokenPrompt, _focusSetting;
    private Notice? _spokenNotice;

    /// <summary>Every change of the settings, for the camera and the world.</summary>
    public event Action<GameSettings>? SettingsChanged;

    private void SetupAids()
    {
        AddChild(_narrator = new Narrator());
        _hints = new Hints(() => _settings.Current.SeenLessons, seen => _settings.Set(s => s with { SeenLessons = seen }));
        _dialect = new DialectHelp(JsonSerializer.Deserialize<Dictionary<string, string>>(
            File.ReadAllText(GamePaths.DataSource(Path.Combine("subtitles", "dialect.json"))))!);

        // the line grows upwards from the same place, with a plate as wide as the column
        _subtitles = new VBoxContainer { Alignment = BoxContainer.AlignmentMode.End, GrowVertical = Control.GrowDirection.Begin, MouseFilter = Control.MouseFilterEnum.Ignore };
        (_subtitles.AnchorLeft, _subtitles.AnchorTop, _subtitles.AnchorRight, _subtitles.AnchorBottom) = (0.2f, 0.2f, 0.8f, SubtitleLine);
        var index = _subtitle.GetIndex();
        _root.RemoveChild(_subtitle);
        _subtitles.AddChild(_subtitle);
        _root.AddChild(_subtitles);
        _root.MoveChild(_subtitles, index);

        _dot = new Panel { MouseFilter = Control.MouseFilterEnum.Ignore, Visible = false };
        var round = new StyleBoxFlat { BgColor = UiTheme.Paper, BorderColor = UiTheme.Ink };
        round.SetCornerRadiusAll(5);
        round.SetBorderWidthAll(2);
        _dot.AddThemeStyleboxOverride("panel", round);
        (_dot.AnchorLeft, _dot.AnchorTop, _dot.AnchorRight, _dot.AnchorBottom) = (0.5f, 0.5f, 0.5f, 0.5f);
        (_dot.OffsetLeft, _dot.OffsetTop, _dot.OffsetRight, _dot.OffsetBottom) = (-5, -5, 5, 5);
        _root.AddChild(_dot);
        _root.MoveChild(_dot, _subtitles.GetIndex());

        _captionLines = UiTheme.Label("");
        UiZones.Adopt(_captionLines, UiZone.Bottom, UiTheme.HelpSize);
        GetViewport().GuiFocusChanged += ReadFocus;
    }

    public override void _ExitTree()
    {
        GetViewport().GuiFocusChanged -= ReadFocus;
        GetTree().Root.SizeChanged -= Fit;
    }

    private void ApplyAids(GameSettings settings)
    {
        _narrator.Enabled = settings.Narration;
        var size = (int)Math.Round(SubtitleBase * (settings.SubtitleSize switch
        {
            SubtitleSize.Small => 0.85, SubtitleSize.Large => 1.25, SubtitleSize.Larger => 1.5, SubtitleSize.Huge => 2, _ => 1.0,
        }));
        UiTheme.SetSize(_subtitle, size);
        // high contrast: white on a solid plate with heavier letters
        _subtitle.AddThemeColorOverride("font_color", settings.SubtitleContrast ? Colors.White : UiTheme.Paper);
        _subtitle.AddThemeFontOverride("font", settings.SubtitleContrast ? UiTheme.BodyBold : UiTheme.Condensed);
        Plate(settings);
        if (!settings.Lessons) _hints.Clear();
        _dot.Visible = settings.CentreDot;
    }

    /// <summary>Over the picture of a film a line always has a plate, a soft one at least.</summary>
    public void FilmSubtitles(bool filming)
    {
        _filming = filming;
        Plate(_settings.Current);
    }

    private void Plate(GameSettings settings)
    {
        var alpha = settings.SubtitleContrast ? 1f : settings.SubtitleBack switch { SubtitleBack.Soft => 0.55f, SubtitleBack.Full => 1f, _ => _filming ? 0.55f : 0f };
        var box = new StyleBoxFlat { BgColor = new Color(settings.SubtitleContrast ? Colors.Black : UiTheme.Ink, alpha) };
        box.SetCornerRadiusAll(6);
        box.SetContentMarginAll(8);
        _subtitle.AddThemeStyleboxOverride("normal", box);
    }

    /// <summary>A spoken line, with the Dutch under a Gronings or Frisian one.</summary>
    public void Subtitle(string text)
    {
        if (!_settings.Current.Subtitles) text = "";
        else if (_settings.Current.DialectHelp && text.Length > 0 && _dialect.For(text) is { } dutch) text += $"\n({dutch})";
        _subtitle.Text = text;
        // an empty line must not leave its plate on screen
        _subtitle.SelfModulate = text.Length > 0 ? Colors.White : Colors.Transparent;
    }

    /// <summary>A sound that was just played, for the captions.</summary>
    public void Heard(string sound, WorldPos? source, WorldPos listener, double cameraYaw)
    {
        if (_settings.Current.Captions) _captions.Add(sound, source, listener, cameraYaw);
    }

    private void TogglePractice()
    {
        if (_practice.Active) _practice.Stop();
        else _practice.Start();
        _walked = null;
        SetMenu(false);
    }

    private void Explain(double delta, in HudInput input)
    {
        var blocked = !_view.Visible;
        var position = _systems?.Simulation.Find(_systems.Player)?.Position;
        var vehicle = _systems?.Vehicles?.VehicleOf(_systems.Player);
        var metres = position is { } now && _walked is { } before ? now.DistanceTo(before) : 0;
        _walked = position;
        // a jump is not walking
        if (metres > 30) metres = 0;
        _practice.Update(new PracticeMoment(metres, delta, vehicle is not null, GameInput.Shared.Held("foot_run"),
            _systems?.MapOpen?.Invoke() ?? false, _menuModel.IsOpen), blocked);

        var wanted = _systems?.HintChoice?.Invoke() switch { Gde.Challenge.Choice.On => true, Gde.Challenge.Choice.Off => false, _ => _settings.Current.Lessons };
        if (!wanted)
        {
            _lessons.Clear();
            _hints.Clear();
        }
        else
        {
            if (!_practice.Active)
                _lessons.Update(delta, new LessonMoment(input.Kmh is not null, input.ObjectiveText is { Length: > 0 }, input.Stars > 0, _paid, _stepDone, InSession), blocked);
            _hints.Update(delta, Hints.IdOf(vehicle?.Spec.Family), blocked || _practice.Active || _lessons.Current is not null);
        }
        if (_practice.Current is { } step) _view.ShowLesson(new TextKey($"ui.practice.{step}"), new TextKey($"ui.practice.{step}.title"));
        else if (_lessons.Current is { } id) _view.ShowLesson(new TextKey(id == "doel" ? "hud.lesson.doel" : $"ui.lesson.{id}"));
        else _view.ShowLesson(_hints.Current is { } hint ? new TextKey($"ui.hint.{hint}") : null);
    }

    private void UpdateAids(double delta, in HudInput input)
    {
        // above whatever stands low in the middle just now
        _subtitles.OffsetBottom = Math.Min(0, _view.LowTop - HudStyle.Gap - SubtitleLine * _root.Size.Y);
        _captions.Tick(delta);
        if (_captionsShown != _captions.Version || !_settings.Current.Captions)
        {
            _captionsShown = _captions.Version;
            _captionLines.Text = !_settings.Current.Captions ? "" : string.Join('\n', _captions.Shown.Select(c =>
                $"[{_texts[c.Text]}{(c.Arrow.Length > 0 ? " " + c.Arrow : "")}{(c.Far ? ", " + _texts[new("ui.caption.far")] : "")}]"));
        }
        if (!_settings.Current.Narration) return;
        if (_model.Notices.Current is { } notice && notice != _spokenNotice) _narrator.Say(_texts.Format(notice));
        _spokenNotice = _model.Notices.Current;
        var prompt = input.PromptText ?? (input.Prompt is { } p ? _texts[p] : "");
        if (prompt != _spokenPrompt && !string.IsNullOrEmpty(prompt)) _narrator.Say(prompt);
        _spokenPrompt = prompt;
        // the distance under the goal changes all the time
        var goal = input.ObjectiveText?.Split('\n')[0];
        if (goal != _spokenGoal && !string.IsNullOrEmpty(goal)) _narrator.Say(goal);
        _spokenGoal = goal;
    }

    private void ReadFocus(Control control)
    {
        if (!_settings.Current.Narration || !MenuOpen) return;
        var text = control is Button button ? Words(button) : control is Label label ? label.Text : "";
        // a setting is a name with a button or slider beside it
        if (control.GetParent() is HBoxContainer line && line.GetChildOrNull<Label>(0) is { } name && name != control)
            text = $"{name.Text}: {(control is Godot.Range range ? $"{range.Value:0.##}" : text)}";
        _narrator.Say(text);
    }

    // a sign has its words in labels, not on the button itself
    private static string Words(Node node) => node is Button { Text.Length: > 0 } button ? button.Text
        : node is Label label ? label.Text
        : string.Join(", ", node.GetChildren().Select(Words).Where(w => w.Length > 0));

    private List<SearchLine> SearchLines()
    {
        var lines = new List<SearchLine>();
        foreach (var tab in _menuModel.VisibleTabs)
            foreach (var part in MenuModel.Tabs.First(t => t.Id == tab.Id).Parts)
                if (_menuModel.Shows(tab.Id, part.Id)) lines.Add(new($"part:{tab.Id}/{part.Id}", _texts[part.Label], _texts[tab.Label]));
        var settings = _texts[new("ui.part.instellingen")];
        foreach (var row in SettingsPage.Rows(_settings))
            lines.Add(new($"set:{row.Id}", _texts[new(row.Label)], settings, $"{row.Words} {_texts[new($"ui.group.{row.Group}")]}"));
        return lines;
    }

    private void Jump(SearchLine line)
    {
        var target = line.Id[(line.Id.IndexOf(':') + 1)..];
        if (line.Id.StartsWith("part:", StringComparison.Ordinal))
        {
            var path = target.Split('/');
            _menuModel.Select(path[0], path[1]);
        }
        else
        {
            _focusSetting = target;
            _menuModel.Select("systeem", "instellingen");
        }
        _menu.Refresh();
    }
}
