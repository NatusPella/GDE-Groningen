using Gde.Core;
using Godot;

namespace Gde.Game.Ui;

/// <summary>Speed, prompt, help line, short messages and the pause menu.</summary>
public partial class Hud : CanvasLayer
{
    private readonly Texts _texts;
    private Label _speed = null!, _prompt = null!, _help = null!, _message = null!;
    private Control _menu = null!;
    private double _messageTime;

    public event Action? SaveChosen;
    public event Action? LoadChosen;
    public event Action? QuitChosen;

    public Hud() : this(Texts.Load()) { }

    public Hud(Texts texts) => _texts = texts;

    public bool MenuOpen => _menu.Visible;

    public override void _Ready()
    {
        var font = GD.Load<FontFile>("res://fonts/AtkinsonHyperlegible-Bold.ttf");
        var theme = new Theme { DefaultFont = font, DefaultFontSize = 24 };
        var root = new Control { Theme = theme, MouseFilter = Control.MouseFilterEnum.Ignore };
        root.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        AddChild(root);
        _speed = Line(root, Control.LayoutPreset.BottomRight, 48);
        _prompt = Line(root, Control.LayoutPreset.CenterBottom, 30);
        _prompt.OffsetTop = _prompt.OffsetBottom = -120;
        _help = Line(root, Control.LayoutPreset.BottomLeft, 20);
        _message = Line(root, Control.LayoutPreset.CenterTop, 36);

        _menu = new CenterContainer { Visible = false };
        _menu.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        var panel = new PanelContainer();
        var box = new VBoxContainer { CustomMinimumSize = new Vector2(360, 0) };
        box.AddThemeConstantOverride("separation", 12);
        box.AddChild(new Label { Text = _texts[new TextKey("ui.title")], HorizontalAlignment = HorizontalAlignment.Center });
        Choice(box, "ui.resume", () => SetMenu(false));
        Choice(box, "ui.save", () => SaveChosen?.Invoke());
        Choice(box, "ui.load", () => LoadChosen?.Invoke());
        Choice(box, "ui.quit", () => QuitChosen?.Invoke());
        panel.AddChild(box);
        _menu.AddChild(panel);
        root.AddChild(_menu);
    }

    private static Label Line(Control root, Control.LayoutPreset preset, int size)
    {
        var label = new Label();
        label.AddThemeFontSizeOverride("font_size", size);
        label.AddThemeConstantOverride("outline_size", 6);
        label.AddThemeColorOverride("font_outline_color", Colors.Black);
        root.AddChild(label);
        label.SetAnchorsAndOffsetsPreset(preset, Control.LayoutPresetMode.Minsize, 24);
        label.GrowHorizontal = preset switch { Control.LayoutPreset.BottomRight => Control.GrowDirection.Begin, Control.LayoutPreset.BottomLeft => Control.GrowDirection.End, _ => Control.GrowDirection.Both };
        label.GrowVertical = preset == Control.LayoutPreset.CenterTop ? Control.GrowDirection.End : Control.GrowDirection.Begin;
        return label;
    }

    private void Choice(Container box, string key, Action chosen)
    {
        var button = new Button { Text = _texts[new TextKey(key)] };
        button.Pressed += chosen;
        box.AddChild(button);
    }

    public void SetMenu(bool open)
    {
        _menu.Visible = open;
        Input.MouseMode = open ? Input.MouseModeEnum.Visible : Input.MouseModeEnum.Captured;
    }

    public void Say(string key)
    {
        _message.Text = _texts[new TextKey(key)];
        _messageTime = 2.5;
    }

    public void Show(string? promptKey, string helpKey, int? kmh)
    {
        _prompt.Text = promptKey is null ? "" : _texts[new TextKey(promptKey)];
        _help.Text = _texts[new TextKey(helpKey)];
        _speed.Text = kmh is { } v ? string.Format(_texts[new TextKey("ui.speed")], v) : "";
    }

    public override void _Process(double delta)
    {
        if (_messageTime <= 0) return;
        _messageTime -= delta;
        if (_messageTime <= 0) _message.Text = "";
    }
}
