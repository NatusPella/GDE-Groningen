using Gde.Core;
using Gde.Ui;
using Godot;

namespace Gde.Game.Ui.Shops;

/// <summary>
/// The stage of a shop, the barber and the closet (.winkelkop and the sheet under it): the name of the place and
/// the money on top, the goods in the middle, "Naar buiten" and the keys along the bottom. Never wider than 1920.
/// </summary>
public sealed partial class ShopFrame : Control
{
    private const int Side = 48, HeadTop = 36, HeadHigh = 117, Gap = 30, FootHigh = 78, FootBottom = 33;
    private const int MinWide = 1600, MinHigh = 900;

    private readonly Func<TextKey, string> _text;
    private readonly Action _leave;
    private Button _out = null!;
    private PanelContainer _keys = null!;
    private readonly Control _podium = new() { MouseFilter = MouseFilterEnum.Ignore };
    private HBoxContainer _head = null!, _hints = null!;
    private PanelContainer _main = null!, _toast = null!;
    private Label _status = null!;
    private double _quiet;

    public ShopFrame(Func<TextKey, string> text, Action leave)
    {
        (_text, _leave) = (text, leave);
        MouseFilter = MouseFilterEnum.Stop;
        SetAnchorsPreset(LayoutPreset.FullRect);
        var dim = new ColorRect { Color = new Color(UiTheme.Ink, 0.72f), MouseFilter = MouseFilterEnum.Ignore };
        AddChild(dim);
        dim.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        AddChild(_podium);

        var head = new PanelContainer();
        UiTheme.Panel(head, UiTheme.Sheet(UiTheme.Paper, 6));
        _podium.AddChild(head);
        var headRoom = new MarginContainer();
        foreach (var side in new[] { "margin_left", "margin_right" }) headRoom.AddThemeConstantOverride(side, 21);
        head.AddChild(headRoom);
        headRoom.AddChild(_head = UiTheme.Row(30));
        Place(head, HeadTop, HeadHigh, false);

        _main = new PanelContainer { ClipContents = true };
        var sheet = UiTheme.Sheet(UiTheme.Paper, 6);
        sheet.SetContentMarginAll(27);
        UiTheme.Panel(_main, sheet);
        _podium.AddChild(_main);
        Place(_main, HeadTop + HeadHigh + Gap, -(FootBottom + FootHigh + 12), true);

        var foot = UiTheme.Row(30);
        _podium.AddChild(foot);
        Place(foot, -(FootBottom + FootHigh), FootHigh, false, true);
        var out_ = _out = UiKit.Knob("sign-out", _text(new TextKey("shops.ui.leave")), _leave, key: Controls.GameInput.Cap("menu_cancel", "Esc", k => _text(new TextKey(k))));
        foot.AddChild(out_);
        var spacer = new Control { SizeFlagsHorizontal = SizeFlags.ExpandFill, MouseFilter = MouseFilterEnum.Ignore };
        foot.AddChild(spacer);
        _toast = new PanelContainer { Visible = false, SizeFlagsVertical = SizeFlags.ShrinkCenter };
        UiTheme.Panel(_toast, UiTheme.Sheet(UiTheme.Paper, 4));
        _toast.AddChild(_status = UiTheme.Label("", UiTheme.TextSize));
        foot.AddChild(_toast);
        var keys = _keys = new PanelContainer { SizeFlagsVertical = SizeFlags.ShrinkCenter };
        UiTheme.Panel(keys, UiTheme.Sheet(UiTheme.Paper, 4));
        keys.AddChild(_hints = UiTheme.Row(21));
        foot.AddChild(keys);
        Resized += Arrange;
    }

    /// <summary>Off when the screen itself holds the way out, so there is only one.</summary>
    public bool LeaveBelow { set => _out.Visible = value; }

    /// <summary>The sheet in the middle; its one child is the screen.</summary>
    public void Show(Control content)
    {
        foreach (var child in _main.GetChildren())
        {
            _main.RemoveChild(child);
            child.QueueFree();
        }
        _main.AddChild(content);
    }

    public override void _Ready() => Arrange();

    public void Head(string icon, string title, long? money)
    {
        foreach (var child in _head.GetChildren())
        {
            _head.RemoveChild(child);
            child.QueueFree();
        }
        _head.AddChild(UiKit.Picture(icon, 66, UiTheme.Ink));
        var name = UiTheme.Label(title, UiTheme.HeadingSize, true);
        name.ThemeTypeVariation = UiTheme.Misprint;
        name.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        name.VerticalAlignment = VerticalAlignment.Center;
        _head.AddChild(name);
        if (money is not { } has) return;
        _head.AddChild(UiKit.Picture("coins", 51, UiTheme.Ink));
        var amount = UiTheme.Label(Money.Euro(has), 42, true);
        amount.VerticalAlignment = VerticalAlignment.Center;
        _head.AddChild(amount);
    }

    public void Hints(params (string[] Keys, string Text)[] hints)
    {
        foreach (var child in _hints.GetChildren())
        {
            _hints.RemoveChild(child);
            child.QueueFree();
        }
        _keys.Visible = hints.Length > 0;
        foreach (var (keys, text) in hints)
        {
            var row = UiTheme.Row(6);
            foreach (var key in keys) row.AddChild(UiTheme.KeyCap(key));
            row.AddChild(UiTheme.Label(_text(new TextKey(text)), 26, true));
            _hints.AddChild(row);
        }
    }

    /// <summary>The words of the game, for the keys under it.</summary>
    public string Word(string key) => _text(new TextKey(key));

    /// <summary>A short answer of the counter, gone after a few seconds.</summary>
    public void Say(string message, bool good = false)
    {
        _status.Text = message;
        UiTheme.Tint(_status, "font_color", good ? UiTheme.Green : UiTheme.Ink);
        _toast.Visible = message.Length > 0;
        _quiet = 5;
    }

    public override void _Process(double delta)
    {
        if (_toast.Visible && (_quiet -= delta) <= 0) _toast.Visible = false;
    }

    // a band over the whole width of the podium; a negative place counts from the bottom
    private static void Place(Control control, int top, int high, bool toBottom, bool fromBottom = false)
    {
        control.AnchorRight = 1;
        (control.OffsetLeft, control.OffsetRight) = (Side, -Side);
        if (fromBottom) (control.AnchorTop, control.AnchorBottom, control.OffsetTop, control.OffsetBottom) = (1, 1, top, top + high);
        else if (toBottom) (control.AnchorBottom, control.OffsetTop, control.OffsetBottom) = (1, top, high);
        else (control.OffsetTop, control.OffsetBottom) = (top, top + high);
    }

    // a small window shrinks the whole counter, as it does the menu, so nothing falls off the right or the bottom
    private void Arrange()
    {
        var (scale, left, width, height) = ScreenLayout.Stage(Size.X, Size.Y, MinWide, MinHigh);
        _podium.Scale = new Vector2((float)scale, (float)scale);
        _podium.Position = new Vector2((float)left, 0);
        _podium.Size = new Vector2((float)width, (float)height);
    }
}
