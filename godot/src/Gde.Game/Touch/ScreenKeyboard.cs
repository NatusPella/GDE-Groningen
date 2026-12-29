using Gde.Game.Ui;
using Gde.Game.Controls;
using Godot;

namespace Gde.Game.Touch;

/// <summary>
/// Typing with a controller (game/js/oskview.js): A on a text field (or the search of a menu) brings up a grid of keys.
/// B closes, X erases, Y types a space and Start is done and sends what was typed (a search takes the first hit). A touch screen has the keyboard of the system itself.
/// </summary>
public partial class ScreenKeyboard : CanvasLayer
{
    private const string Keys = "abcdefghijklmnopqrstuvwxyz0123456789-.'&";
    private const int Columns = 10;

    private static ScreenKeyboard? _shared;

    /// <summary>While it is up the menus behind it leave the pad alone.</summary>
    public static bool IsOpen => _shared?._panel.Visible == true;

    private Func<string, string> _text = null!;
    private Func<bool> _wanted = null!;
    private PanelContainer _panel = null!;
    private Label _shown = null!;
    private readonly List<Button> _letters = [], _all = [];
    private LineEdit? _field;
    private string _hint = "";

    public static ScreenKeyboard Create(GameInput input, Func<string, string> text) =>
        new() { Layer = 40, _text = text, _wanted = () => input.Device == InputDevice.Pad };

    /// <summary>For a field that is opened by a button, such as the search: with a pad the keys come at once.</summary>
    public static void Offer(LineEdit field)
    {
        if (_shared is { } keyboard && keyboard._wanted()) keyboard.Open(field);
    }

    public override void _Ready()
    {
        _shared = this;
        ProcessMode = ProcessModeEnum.Always;
        AddChild(_panel = new PanelContainer { Visible = false });
        var column = new VBoxContainer();
        column.AddThemeConstantOverride("separation", 8);
        _panel.AddChild(column);
        column.AddChild(_shown = new Label { HorizontalAlignment = HorizontalAlignment.Center });
        UiTheme.SetSize(_shown, UiTheme.ButtonSize);
        var grid = new GridContainer { Columns = Columns };
        column.AddChild(grid);
        foreach (var letter in Keys)
        {
            var key = Add(grid, letter.ToString());
            _letters.Add(key);
            key.Pressed += () => Type(key.Text);
        }
        var row = new HBoxContainer();
        column.AddChild(row);
        Add(row, $"Y  {_text("touch.space")}").Pressed += () => Type(" ");
        Add(row, $"X  {_text("touch.erase")}").Pressed += Erase;
        Add(row, $"B  {_text("ui.menu.hint.back")}").Pressed += () => Close(false);
        var menu = Controls.GameInput.Cap("pause", "Start", key => _text(key));
        Add(row, $"{menu}  {_text("touch.done")}").Pressed += () => Close(true);
        foreach (Button button in row.GetChildren()) button.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        // the focus walks round inside the keys and never gets lost behind them
        var last = Keys.Length % Columns == 0 ? Columns : Keys.Length % Columns;
        for (var i = 0; i < Keys.Length; i++)
        {
            var start = i / Columns * Columns;
            var width = Math.Min(Columns, Keys.Length - start);
            Neighbour(_all[i], Side.Left, _all[start + (i - start + width - 1) % width]);
            Neighbour(_all[i], Side.Right, _all[start + (i - start + 1) % width]);
            var column0 = i % Columns;
            var below = _all[Keys.Length + Math.Min(2, column0 * 3 / Columns)];
            var above = _all[Keys.Length + Math.Min(2, column0 * 3 / Columns)];
            Neighbour(_all[i], Side.Top, i >= Columns ? _all[i - Columns] : above);
            Neighbour(_all[i], Side.Bottom, i + Columns < Keys.Length ? _all[i + Columns] : below);
        }
        for (var i = 0; i < 3; i++)
        {
            var button = _all[Keys.Length + i];
            var column0 = i * 3 + 1;
            Neighbour(button, Side.Left, _all[Keys.Length + (i + 2) % 3]);
            Neighbour(button, Side.Right, _all[Keys.Length + (i + 1) % 3]);
            Neighbour(button, Side.Top, _all[Keys.Length - last + Math.Min(column0, last - 1)]);
            Neighbour(button, Side.Bottom, _all[column0]);
        }
    }

    public override void _ExitTree()
    {
        if (_shared == this) _shared = null;
    }

    private static void Neighbour(Control from, Side side, Control to) => from.SetFocusNeighbor(side, from.GetPathTo(to));

    private Button Add(Node into, string label)
    {
        var button = new Button { Text = label, CustomMinimumSize = new Vector2(64, 60) };
        UiTheme.SetSize(button, UiTheme.ButtonSize);
        into.AddChild(button);
        _all.Add(button);
        return button;
    }

    private void Open(LineEdit field)
    {
        _field = field;
        _hint = field.PlaceholderText;
        _panel.Visible = true;
        // the last child hears the pad first
        GetParent().MoveChild(this, -1);
        Show_();
        // out of the way of the field
        var high = field.GetGlobalRect().GetCenter().Y > GetViewport().GetVisibleRect().Size.Y / 2;
        _panel.SetAnchorsAndOffsetsPreset(high ? Control.LayoutPreset.CenterTop : Control.LayoutPreset.CenterBottom, Control.LayoutPresetMode.Minsize, 30);
        _panel.GrowHorizontal = Control.GrowDirection.Both;
        _panel.GrowVertical = high ? Control.GrowDirection.End : Control.GrowDirection.Begin;
        _letters[0].CallDeferred(Control.MethodName.GrabFocus);
    }

    // a page may be built again while it is being typed in
    private LineEdit? Field()
    {
        if (_field is not null && IsInstanceValid(_field) && _field.IsVisibleInTree()) return _field;
        return _field = Find(GetTree().Root);
    }

    private LineEdit? Find(Node from)
    {
        if (from is LineEdit { Editable: true } field && field.PlaceholderText == _hint && field.IsVisibleInTree()) return field;
        foreach (var child in from.GetChildren())
            if (Find(child) is { } found) return found;
        return null;
    }

    // a capital at the start of a word, for names
    private void Show_()
    {
        var text = Field()?.Text ?? "";
        _shown.Text = text.Length > 0 ? text + "_" : _hint;
        var capital = text.Length == 0 || text[^1] is ' ' or '-';
        for (var i = 0; i < _letters.Count; i++) _letters[i].Text = capital ? char.ToUpperInvariant(Keys[i]).ToString() : Keys[i].ToString();
    }

    private void Set(LineEdit field, string text)
    {
        field.Text = text;
        field.CaretColumn = text.Length;
        field.EmitSignal(LineEdit.SignalName.TextChanged, text);
        Show_();
    }

    private void Type(string text)
    {
        if (Field() is not { } field || field.MaxLength > 0 && field.Text.Length >= field.MaxLength) return;
        Set(field, field.Text + text);
    }

    private void Erase()
    {
        if (Field() is { Text.Length: > 0 } field) Set(field, field.Text[..^1]);
    }

    private void Close(bool send)
    {
        if (!_panel.Visible) return;
        var field = Field();
        _panel.Visible = false;
        if (field is null) return;
        field.GrabFocus();
        if (send) field.EmitSignal(LineEdit.SignalName.TextSubmitted, field.Text);
    }

    public override void _Process(double delta)
    {
        if (!_panel.Visible) return;
        // the screen under it went away, or something else took the focus
        var focus = GetViewport().GuiGetFocusOwner();
        if (Field() is null) _panel.Visible = false;
        else if (focus is null || !_panel.IsAncestorOf(focus)) _letters[0].GrabFocus();
    }

    public override void _Input(InputEvent happened)
    {
        if (happened is not InputEventJoypadButton { Pressed: true } pad) return;
        if (!_panel.Visible)
        {
            if (!happened.IsActionPressed("ui_accept") || GetViewport().GuiGetFocusOwner() is not LineEdit { Editable: true } field || !_wanted()) return;
            Open(field);
        }
        else if (happened.IsActionPressed("ui_accept")) return;
        else if (happened.IsActionPressed("ui_cancel") || pad.ButtonIndex == JoyButton.Start) Close(pad.ButtonIndex == JoyButton.Start);
        else if (pad.ButtonIndex == JoyButton.X) Erase();
        else if (pad.ButtonIndex == JoyButton.Y) Type(" ");
        else if (pad.ButtonIndex is JoyButton.DpadUp or JoyButton.DpadDown or JoyButton.DpadLeft or JoyButton.DpadRight) return;
        GetViewport().SetInputAsHandled();
    }
}
