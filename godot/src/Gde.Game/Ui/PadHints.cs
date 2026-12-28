using Gde.Game.Controls;
using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// "A kiezen, B terug" at the bottom of every screen that has no hint row of its own (phone, sheets, counters of the
/// multiplayer menu, ...). Only while a pad is in use and something on screen has the focus.
/// </summary>
public sealed partial class PadHints(Func<string, string> text) : CanvasLayer
{
    private PanelContainer _plate = null!;
    private PadLayout _shown;

    public override void _Ready()
    {
        Layer = 30;
        ProcessMode = ProcessModeEnum.Always;
        AddChild(_plate = new PanelContainer { Visible = false, MouseFilter = Control.MouseFilterEnum.Ignore });
        var plate = UiTheme.Sheet(UiTheme.Paper, 4);
        (plate.ContentMarginLeft, plate.ContentMarginRight, plate.ContentMarginTop, plate.ContentMarginBottom) = (18, 18, 6, 6);
        _plate.AddThemeStyleboxOverride("panel", plate);
    }

    public override void _Process(double delta)
    {
        var input = GameInput.Shared;
        var focus = GetViewport().GuiGetFocusOwner();
        _plate.Visible = input is { Device: InputDevice.Pad } && focus is not null && focus.IsVisibleInTree() && !OwnHints(focus);
        if (!_plate.Visible) return;
        if (_plate.GetChildCount() == 0 || _shown != input!.Glyphs.Layout) Draw_(input!.Glyphs.Layout);
        var size = _plate.GetCombinedMinimumSize();
        _plate.Size = size;
        _plate.Position = GetViewport().GetVisibleRect().Size - size - new Vector2(24, 12);
    }

    private static bool OwnHints(Node focus)
    {
        for (Node? at = focus; at is not null; at = at.GetParent())
            if (at is TitleScreen or PauseMenu or PauseSheet or Shops.ShopFrame or Wardrobe.CreatorScreen or Touch.ScreenKeyboard or TitleSheet) return true;
        return false;
    }

    private void Draw_(PadLayout layout)
    {
        _shown = layout;
        foreach (var child in _plate.GetChildren())
        {
            _plate.RemoveChild(child);
            child.QueueFree();
        }
        var row = UiTheme.Row(18);
        _plate.AddChild(row);
        foreach (var (action, word) in new[] { ("menu_accept", "ui.menu.hint.choose"), ("menu_cancel", "ui.menu.hint.back") })
        {
            var hint = UiTheme.Row(8);
            hint.AddChild(UiTheme.KeyCap(GameInput.Cap(action, "", text)));
            hint.AddChild(UiTheme.Label(text(word), 24, true));
            row.AddChild(hint);
        }
    }
}
