using Gde.Combat;
using Gde.Wardrobe;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>The screen between "Nieuw spel" and the game.</summary>
public partial class NewGameScreen(NewGame choices, Texts texts) : PanelContainer
{
    private VBoxContainer _lines = null!;

    public event Action? Started;
    public event Action? Cancelled;

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect, LayoutPresetMode.KeepSize, 48);
        var column = UiTheme.Column();
        AddChild(column);
        column.AddChild(UiTheme.Label(T("ui.title.new"), UiTheme.HeadingSize, true));
        var scroll = new ScrollContainer { SizeFlagsVertical = SizeFlags.ExpandFill, FollowFocus = true };
        column.AddChild(scroll);
        _lines = UiTheme.Column(10);
        scroll.AddChild(_lines);
        var buttons = UiTheme.Row();
        column.AddChild(buttons);
        var start = UiTheme.Button(T("ui.new.start"), () => Started?.Invoke(), true);
        buttons.AddChild(start);
        buttons.AddChild(UiTheme.Button(T("ui.back"), () => Cancelled?.Invoke()));
        Lines(-1);
        start.CallDeferred(Control.MethodName.GrabFocus);
    }

    private string T(string key) => texts[new(key)];

    private void Lines(int focus)
    {
        foreach (var child in _lines.GetChildren()) { _lines.RemoveChild(child); child.QueueFree(); }
        Line(focus, "combatui.settings.difficulty", $"combatui.difficulty.{choices.Difficulty.ToString().ToLowerInvariant()}",
            () => choices.Difficulty = (Difficulty)(((int)choices.Difficulty + 1) % 3));
        Line(focus, "ui.new.home", $"ui.home.{choices.Home}", choices.NextHome);
        var about = UiTheme.Label(T($"ui.home.{choices.Home}.info"), UiTheme.HelpSize);
        about.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        about.CustomMinimumSize = new Vector2(616, 0);
        _lines.AddChild(about);
        Line(focus, "ui.new.hero", choices.Hero.Name().Id, () => choices.Hero = choices.Hero == Hero.Tammo ? Hero.Anita : Hero.Tammo);
        foreach (var field in NewGame.Looks)
            Line(focus, $"wardrobe.appearance.field.{field}", $"wardrobe.appearance.{field}.{choices.Value(field)}", () => choices.Next(field));
    }

    // one line per choice; pressing steps to the next option
    private void Line(int focus, string label, string value, Action next)
    {
        var index = _lines.GetChildCount();
        var line = UiTheme.Row(16);
        var name = UiTheme.Label(T(label));
        name.CustomMinimumSize = new Vector2(320, 0);
        line.AddChild(name);
        var button = UiTheme.Button(T(value), () => { next(); Lines(index); });
        button.CustomMinimumSize = new Vector2(280, 0);
        line.AddChild(button);
        _lines.AddChild(line);
        if (index == focus) button.CallDeferred(Control.MethodName.GrabFocus);
    }
}
