using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>The first screen: continue, new game, saved games, settings (through the menu) and quit.</summary>
public partial class TitleScreen(Texts texts, bool canContinue, bool canLoad) : Control
{
    private Button _first = null!;

    public event Action? ContinueChosen;
    public event Action? NewGameChosen;
    public event Action? SavedGamesChosen;
    public event Action? TogetherChosen;
    public event Action? SettingsChosen;
    public event Action? QuitChosen;

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        var back = new ColorRect { Color = UiTheme.Backdrop };
        back.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        AddChild(back);
        var centre = new CenterContainer();
        centre.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        AddChild(centre);
        var column = UiTheme.Column(14);
        centre.AddChild(column);
        foreach (var (key, size, color) in new[] { ("ui.title", 80, UiTheme.Paper), ("ui.subtitle", 34, UiTheme.Yellow) })
        {
            var label = UiTheme.Label(texts[new(key)], size, true, color);
            label.HorizontalAlignment = HorizontalAlignment.Center;
            column.AddChild(label);
        }
        if (canContinue) Add(column, "ui.title.continue", () => ContinueChosen?.Invoke(), true);
        Add(column, "ui.title.new", () => NewGameChosen?.Invoke(), !canContinue);
        if (canLoad) Add(column, "ui.title.saves", () => SavedGamesChosen?.Invoke());
        Add(column, "ui.title.together", () => TogetherChosen?.Invoke());
        Add(column, "ui.part.instellingen", () => SettingsChosen?.Invoke());
        Add(column, "ui.quit", () => QuitChosen?.Invoke());
        Focus();
    }

    public void Focus() => _first.CallDeferred(Control.MethodName.GrabFocus);

    private void Add(Container column, string key, Action chosen, bool primary = false)
    {
        var button = UiTheme.Button(texts[new(key)], chosen, primary);
        button.CustomMinimumSize = new Vector2(320, 0);
        button.SizeFlagsHorizontal = SizeFlags.ShrinkCenter;
        column.AddChild(button);
        _first ??= button;
    }
}
