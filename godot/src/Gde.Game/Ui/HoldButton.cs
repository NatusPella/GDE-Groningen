using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// For what cannot be taken back: hold it until it is full, instead of a question in between. Red edge and a filling bar;
/// works with the mouse, Enter and the pad.
/// </summary>
public partial class HoldButton : Button
{
    private const double HoldSeconds = 0.9;

    private ColorRect _fill = null!;
    private double _held = -1;

    public event Action? Held;

    public override void _Ready()
    {
        // .knop.rood: paper, dark red words, red edge and shadow, 78 high
        var box = UiTheme.Sheet(UiTheme.Paper, 6);
        box.BorderColor = box.ShadowColor = UiTheme.Bad;
        box.ContentMarginLeft = box.ContentMarginRight = 27;
        box.ContentMarginTop = box.ContentMarginBottom = 18;
        foreach (var state in new[] { "normal", "hover", "pressed" }) AddThemeStyleboxOverride(state, box);
        foreach (var state in new[] { "font_color", "font_hover_color", "font_focus_color", "font_pressed_color", "font_hover_pressed_color" })
            AddThemeColorOverride(state, UiTheme.Bad == UiTheme.Danger ? UiTheme.DangerInk : UiTheme.Ink);
        _fill = new ColorRect { Color = new Color(UiTheme.Bad, 0.28f), MouseFilter = MouseFilterEnum.Ignore, Position = Vector2.One * UiTheme.Edge };
        AddChild(_fill);
        ButtonDown += () => _held = 0;
        ButtonUp += Release;
    }

    private void Release()
    {
        _held = -1;
        _fill.Size = Vector2.Zero;
    }

    public override void _Process(double delta)
    {
        if (_held < 0 || Disabled) return;
        _held += delta;
        _fill.Size = new Vector2((float)Math.Min(1, _held / HoldSeconds) * (Size.X - 2 * UiTheme.Edge), Size.Y - 2 * UiTheme.Edge);
        if (_held < HoldSeconds) return;
        Release();
        Held?.Invoke();
    }
}
