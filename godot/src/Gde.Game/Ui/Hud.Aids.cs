using Gde.Game.Audio;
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
    // .onder: 30 on a dark plate of at most 840, 60 from the bottom, the name in yellow
    private const int SubtitleBase = 30, SubtitleWide = 840, SubtitleSide = 27, SubtitleBelow = 60;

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
    private PanelContainer _subtitlePlate = null!;
    private RichTextLabel _spoken = null!;
    private (string Name, string Line, string Dutch) _line = ("", "", "");
    private int _subtitleSize = SubtitleBase;
    private WorldPos? _walked;
    private string? _spokenGoal, _spokenPrompt, _focusSetting;
    private Notice? _spokenNotice;

    /// <summary>Every change of the settings, for the camera and the world.</summary>
    public event Action<GameSettings>? SettingsChanged;

    private void SetupAids()
    {
        AddChild(_narrator = new Narrator());
        _hints = new Hints(() => _settings.Current.SeenLessons, seen => _settings.Set(s => s with { SeenLessons = seen }));
        var today = DateTimeOffset.UtcNow.ToUnixTimeSeconds() / 86400;
        _hints.Started(_settings.Current.LastPlayed, today);
        if (_settings.Current.LastPlayed != today) _settings.Set(s => s with { LastPlayed = today });
        _dialect = new DialectHelp(JsonSerializer.Deserialize<Dictionary<string, string>>(
            File.ReadAllText(GamePaths.DataSource(Path.Combine("subtitles", "dialect.json"))))!);

        // the line grows upwards from the same place, with a plate as wide as its words; the label of Hud only goes
        _subtitles = new VBoxContainer { Alignment = BoxContainer.AlignmentMode.End, GrowVertical = Control.GrowDirection.Begin, MouseFilter = Control.MouseFilterEnum.Ignore };
        (_subtitles.AnchorLeft, _subtitles.AnchorTop, _subtitles.AnchorRight, _subtitles.AnchorBottom) = (0, 0, 1, 1);
        var index = _subtitle.GetIndex();
        _root.RemoveChild(_subtitle);
        // Hud still shows and hides it with the menu, so it stays, out of sight
        var unused = new Control { Visible = false };
        unused.AddChild(_subtitle);
        _root.AddChild(unused);
        _spoken = new RichTextLabel { HorizontalAlignment = HorizontalAlignment.Center, BbcodeEnabled = true, FitContent = true, ScrollActive = false, MouseFilter = Control.MouseFilterEnum.Ignore };
        _subtitlePlate = UiTheme.Card(_spoken);
        _subtitlePlate.SizeFlagsHorizontal = Control.SizeFlags.ShrinkCenter;
        _subtitlePlate.Visible = false;
        UiZones.Rank(_subtitlePlate, HudRank.Message);
        _subtitles.AddChild(_subtitlePlate);
        _root.AddChild(_subtitles);
        _root.MoveChild(_subtitles, index);

        _dot = new Panel { MouseFilter = Control.MouseFilterEnum.Ignore, Visible = false };
        var round = new PrintBox { BgColor = UiTheme.Paper, BorderColor = UiTheme.Ink };
        round.SetCornerRadiusAll(5);
        round.SetBorderWidthAll(2);
        UiTheme.Panel(_dot, round);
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
        // a screen that was replaced must not be called by the input any more
        if (Controls.GameInput.Shared is { } keys) keys.Changed -= KeysChanged;
    }

    private void KeysChanged() => Callable.From(() =>
    {
        if (!IsInstanceValid(this) || !IsInsideTree()) return;
        _view.Refresh(true);
        _menu?.Redraw();
    }).CallDeferred();

    private void ApplyAids(GameSettings settings)
    {
        _narrator.Enabled = settings.Narration;
        Accessibility.Announcing = settings.Announce;
        _subtitleSize = (int)Math.Round(SubtitleBase * (settings.SubtitleSize switch
        {
            SubtitleSize.Small => 0.85, SubtitleSize.Large => 1.25, SubtitleSize.Larger => 1.5, SubtitleSize.Huge => 2, _ => 1.0,
        }));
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
        // high contrast: white on a solid plate with heavier letters
        var alpha = settings.SubtitleContrast ? 1f : settings.SubtitleBack switch { SubtitleBack.Soft => 0.86f, SubtitleBack.Full => 1f, _ => _filming ? 0.55f : 0f };
        var box = new PrintBox { BgColor = new Color(settings.SubtitleContrast ? Colors.Black : UiTheme.Ink, alpha) };
        box.SetCornerRadiusAll(12);
        (box.ContentMarginLeft, box.ContentMarginRight, box.ContentMarginTop, box.ContentMarginBottom) = (SubtitleSide, SubtitleSide, 14, 14);
        UiTheme.Panel(_subtitlePlate, box);
        UiTheme.Tint(_spoken, "default_color", settings.SubtitleContrast ? UiTheme.Paper : UiTheme.Paper);
        UiTheme.Face(_spoken, "normal_font", settings.SubtitleContrast ? UiTheme.BodyBold : UiTheme.Body);
        UiTheme.Face(_spoken, "bold_font", UiTheme.BodyBold);
        // without a plate the letters carry their own edge
        _spoken.AddThemeConstantOverride("outline_size", alpha > 0 ? 0 : 8);
        UiTheme.Tint(_spoken, "font_outline_color", UiTheme.Ink);
        ShowSubtitle();
    }

    /// <summary>A spoken line "Name: words", with the Dutch small under a Gronings or Frisian one.</summary>
    public void Subtitle(string text)
    {
        if (!_settings.Current.Subtitles) text = "";
        var (name, line) = DialectHelp.Split(text);
        // the name is on the line above already
        var dutch = _settings.Current.DialectHelp && line.Length > 0 ? _dialect.For(line) ?? "" : "";
        _line = (name, line, dutch);
        // not twice: "Voorlezen" has a voice of its own
        if (!_settings.Current.Narration && line.Length > 0) Accessibility.Announce($"{name} {line}");
        ShowSubtitle();
    }

    private void ShowSubtitle()
    {
        var (name, line, dutch) = _line;
        _subtitlePlate.Visible = line.Length > 0;
        if (line.Length == 0) return;
        var small = (int)Math.Round(_subtitleSize * 0.75);
        var whole = name.Length > 0 ? $"{name} {line}" : line;
        var font = UiTheme.BodyBold;
        var wide = Math.Max(font.GetStringSize(whole, HorizontalAlignment.Left, -1, _subtitleSize).X, font.GetStringSize(dutch, HorizontalAlignment.Left, -1, small).X);
        var most = SubtitleWide * Math.Max(1, _subtitleSize / (float)SubtitleBase) - 2 * SubtitleSide;
        _spoken.CustomMinimumSize = new Vector2(Math.Min(MathF.Ceiling(wide) + 2, most), 0);
        foreach (var size in (ReadOnlySpan<string>)["normal_font_size", "bold_font_size"]) UiTheme.SetSize(_spoken, _subtitleSize, size);
        var yellow = SpeakerColors.Of(name) ?? UiTheme.Yellow.ToHtml(false);
        _spoken.Text = (name.Length > 0 ? $"[b][color=#{yellow}]{Plain(name)}[/color][/b] " : "") + Plain(line)
            + (dutch.Length > 0 ? $"\n[font_size={small}]{Plain(dutch)}[/font_size]" : "");
    }

    // a bracket in a line is no tag
    private static string Plain(string text) => text.Replace("[", "[lb]");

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
        // a passenger gets no explanation of driving
        var riding = vehicle is not null && vehicle.Driver != _systems!.Player;
        var metres = position is { } now && _walked is { } before ? now.DistanceTo(before) : 0;
        _walked = position;
        // a jump is not walking
        if (metres > 30) metres = 0;
        _practice.Update(new PracticeMoment(metres, delta, vehicle is not null && !riding, GameInput.Shared.Held("foot_run"),
            _systems?.MapOpen?.Invoke() ?? false, _menuModel.IsOpen), blocked);

        var wanted = _systems?.HintChoice?.Invoke() switch { Gde.Challenge.Choice.On => true, Gde.Challenge.Choice.Off => false, _ => _settings.Current.Lessons };
        // the card with moving steps has the screen to itself
        var explaining = _systems?.Explaining?.Invoke() ?? false;
        // with explanations off, the news of what opened still comes through
        _lessons.Quiet = !wanted;
        // a card that waits for room keeps its time
        explaining |= _view.LessonWaits;
        if (!_practice.Active)
            _lessons.Update(delta, new LessonMoment(input.Kmh is not null && !riding, input.ObjectiveText is { Length: > 0 }, input.Stars > 0, _paid, _missionDone, InSession, riding,
                _missionDone || _systems?.Story?.IsDone(_systems.Player, "M01") == true), blocked || explaining);
        if (!wanted) _hints.Clear();
        else
        {
            var holding = vehicle is null && _systems?.Weapon?.Invoke() is not null ? "wapen" : null;
            _hints.Update(delta, Hints.IdOf(riding ? null : vehicle?.Spec.Family) ?? holding, blocked || explaining || _practice.Active || _lessons.Current is not null);
        }
        if (explaining) _view.ShowLesson(null);
        else if (_practice.Current is { } step) _view.ShowLesson(new TextKey($"ui.practice.{step}"), new TextKey($"ui.practice.{step}.title"));
        else if (_lessons.Current is { } news && news.StartsWith(Lessons.Opened, StringComparison.Ordinal))
            _view.ShowLesson(new TextKey("unlock.card"), new TextKey("unlock.name." + news[Lessons.Opened.Length..]));
        else if (_lessons.Current is { } id) _view.ShowLesson(new TextKey(id == "doel" ? "hud.lesson.doel" : $"ui.lesson.{id}"));
        else _view.ShowLesson(_hints.Current is { } hint ? new TextKey($"ui.hint.{hint}") : null);
    }

    private void UpdateAids(double delta, in HudInput input)
    {
        // 60 from the bottom, or above whatever stands low in the middle just now
        _subtitles.Visible = !MenuOpen;
        _subtitles.OffsetBottom = Math.Min(-SubtitleBelow, _view.LowTop - HudStyle.Gap - _root.Size.Y);
        _captions.Tick(delta);
        if (_captionsShown != _captions.Version || !_settings.Current.Captions)
        {
            _captionsShown = _captions.Version;
            _captionLines.Text = !_settings.Current.Captions ? "" : string.Join('\n', _captions.Shown.Select(c =>
                $"[{_texts[c.Text]}{(c.Arrow.Length > 0 ? " " + c.Arrow : "")}{(c.Far ? ", " + _texts[new("ui.caption.far")] : "")}]"));
        }
        if (_model.Notices.Current is { } notice && notice != _spokenNotice)
        {
            if (_settings.Current.Narration) _narrator.Say(_texts.Format(notice));
            else
            {
                Accessibility.Announce(_texts.Format(notice));
                ShownText.Say(_texts.Format(notice));
            }
        }
        _spokenNotice = _model.Notices.Current;
        if (!_settings.Current.Narration) return;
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
