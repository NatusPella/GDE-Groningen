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
        // another render every time the game starts
        AddChild(Backdrop.Picture(Backdrop.Pictures[(int)(Time.GetUnixTimeFromSystem() / 60) % Backdrop.Pictures.Length]));
        var centre = new CenterContainer();
        centre.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        AddChild(centre);
        var column = UiTheme.Column(14);
        centre.AddChild(column);
        var logo = Backdrop.Logo(texts[new("ui.logo.mark")], texts[new("ui.logo.place")], texts[new("ui.subtitle")]);
        column.AddChild(logo);
        if (canContinue) Add(column, "ui.title.continue", () => ContinueChosen?.Invoke(), true);
        Add(column, "ui.title.new", () => NewGameChosen?.Invoke(), !canContinue);
        if (canLoad) Add(column, "ui.title.saves", () => SavedGamesChosen?.Invoke());
        Add(column, "ui.title.together", () => TogetherChosen?.Invoke());
        Add(column, "ui.part.instellingen", () => SettingsChosen?.Invoke());
        Add(column, "ui.quit", () => QuitChosen?.Invoke());
        Focus();
        Callable.From(() => Enter(logo, column)).CallDeferred();
    }

    // the name first, then the buttons one after the other
    private static void Enter(Control logo, Container column)
    {
        UiMotion.Appear(logo, UiMotion.Slow, 1.15f);
        var delay = UiMotion.Normal;
        foreach (var child in column.GetChildren())
            if (child is Button button) UiMotion.Appear(button, UiMotion.Normal, 0.9f, delay += 0.05);
    }

    public void Focus() => _first.CallDeferred(Control.MethodName.GrabFocus);

    private void Add(Container column, string key, Action chosen, bool primary = false)
    {
        var button = UiTheme.Button(texts[new(key)], chosen, primary);
        button.CustomMinimumSize = new Vector2(320, 0);
        Icons.On(button, key switch
        {
            "ui.title.continue" => "hervat", "ui.title.new" => "nieuw", "ui.title.saves" => "laden",
            "ui.title.together" => "samen", "ui.quit" => "uitgang", _ => "instellingen",
        });
        button.SizeFlagsHorizontal = SizeFlags.ShrinkCenter;
        column.AddChild(button);
        _first ??= button;
    }
}
