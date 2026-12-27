using Gde.Game.Controls;
using Godot;

namespace Gde.Game.Touch;

/// <summary>
/// Typing with a controller (game/js/oskview.js): when a text field gets the focus while a pad is in use, a grid of keys comes up.
/// A touch screen has the keyboard of the system itself.
/// </summary>
public partial class ScreenKeyboard : CanvasLayer
{
    private const string Keys = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-.";
    private const int Columns = 10;

    private Func<string, string> _text = null!;
    private Func<bool> _wanted = null!;
    private PanelContainer _panel = null!;
    private Button _first = null!;
    private LineEdit? _field;
    private bool _closing;

    public static ScreenKeyboard Create(GameInput input, Func<string, string> text) =>
        new() { Layer = 15, _text = text, _wanted = () => input.Device == InputDevice.Pad };

    public override void _Ready()
    {
        AddChild(_panel = new PanelContainer { Visible = false });
        var grid = new GridContainer { Columns = Columns };
        _panel.AddChild(grid);
        foreach (var letter in Keys)
        {
            var key = Add(grid, letter.ToString(), () => Type(letter.ToString()));
            _first ??= key;
        }
        Add(grid, _text("touch.space"), () => Type(" "));
        Add(grid, _text("touch.erase"), Erase);
        Add(grid, _text("touch.done"), Close);
        _panel.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.CenterBottom, Control.LayoutPresetMode.KeepSize, 30);
        _panel.GrowHorizontal = Control.GrowDirection.Both;
        _panel.GrowVertical = Control.GrowDirection.Begin;
        GetViewport().GuiFocusChanged += Focused;
    }

    private static Button Add(Node grid, string label, Action pressed)
    {
        var button = new Button { Text = label, CustomMinimumSize = new Vector2(52, 44) };
        button.Pressed += pressed;
        grid.AddChild(button);
        return button;
    }

    private void Focused(Control focused)
    {
        if (focused is LineEdit { Editable: true } field && !_closing && _wanted())
        {
            _field = field;
            _panel.Visible = true;
            _first.CallDeferred(Control.MethodName.GrabFocus);
        }
        else if (_panel.Visible && !_panel.IsAncestorOf(focused)) _panel.Visible = false;
    }

    private void Type(string text)
    {
        if (_field is null || !IsInstanceValid(_field) || (_field.MaxLength > 0 && _field.Text.Length >= _field.MaxLength)) return;
        _field.Text += text;
        _field.EmitSignal(LineEdit.SignalName.TextChanged, _field.Text);
    }

    private void Erase()
    {
        if (_field is null || !IsInstanceValid(_field) || _field.Text.Length == 0) return;
        _field.Text = _field.Text[..^1];
        _field.EmitSignal(LineEdit.SignalName.TextChanged, _field.Text);
    }

    private void Close()
    {
        _panel.Visible = false;
        if (_field is null || !IsInstanceValid(_field)) return;
        _closing = true;
        _field.EmitSignal(LineEdit.SignalName.TextSubmitted, _field.Text);
        if (IsInstanceValid(_field) && _field.IsVisibleInTree()) _field.GrabFocus();
        _closing = false;
    }
}
