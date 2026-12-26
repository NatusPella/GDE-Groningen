using Gde.Core;
using Godot;

namespace Gde.Game.Ui;

/// <summary>Speed, prompt, help line, short messages and the pause menu.</summary>
public partial class Hud : CanvasLayer
{
    private readonly Texts _texts;
    private Label _speed = null!, _prompt = null!, _help = null!, _message = null!, _status = null!, _goal = null!, _subtitle = null!;
    private Control _menu = null!;
    private VBoxContainer _box = null!;
    private double _messageTime;

    public event Action? SaveChosen;
    public event Action? LoadChosen;
    public event Action? QuitChosen;

    public Hud() : this(Texts.Load()) { }

    public Hud(Texts texts) => _texts = texts;

    public bool MenuOpen => _menu.Visible;

    /// <summary>An extra line in the pause menu, above quit. Choosing it closes the menu.</summary>
    public void AddMenu(string key, Action chosen)
    {
        Choice(_box, key, () =>
        {
            SetMenu(false);
            chosen();
        });
        _box.MoveChild(_box.GetChild(-1), _box.GetChildCount() - 2);
    }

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
        _message = new Label { HorizontalAlignment = HorizontalAlignment.Center, AutowrapMode = TextServer.AutowrapMode.WordSmart };
        Place(root, _message, 30, 0.25f, 0.04f, 0.75f, 0.12f);
        _status = new Label { HorizontalAlignment = HorizontalAlignment.Right };
        Place(root, _status, 30, 0.6f, 0.02f, 0.98f, 0.12f);
        _goal = new Label { AutowrapMode = TextServer.AutowrapMode.WordSmart };
        Place(root, _goal, 24, 0.02f, 0.02f, 0.4f, 0.3f);
        _subtitle = new Label { AutowrapMode = TextServer.AutowrapMode.WordSmart, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Bottom };
        Place(root, _subtitle, 28, 0.2f, 0.66f, 0.8f, 0.86f);

        _menu = new CenterContainer { Visible = false };
        _menu.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        var panel = new PanelContainer();
        var box = _box = new VBoxContainer { CustomMinimumSize = new Vector2(360, 0) };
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

    private static void Place(Control root, Label label, int size, float left, float top, float right, float bottom)
    {
        label.AddThemeFontSizeOverride("font_size", size);
        label.AddThemeConstantOverride("outline_size", 6);
        label.AddThemeColorOverride("font_outline_color", Colors.Black);
        root.AddChild(label);
        (label.AnchorLeft, label.AnchorTop, label.AnchorRight, label.AnchorBottom) = (left, top, right, bottom);
    }

    public void Status(long money, int stars, TimeSpan time) => _status.Text = $"{time:hh\\:mm}\n€ {money:N0}\n{new string('★', stars)}";

    public void Goal(string text) => _goal.Text = text;

    public void Subtitle(string text) => _subtitle.Text = text;

    /// <summary>Speed, help, clock and goal; off while a film plays. Messages, subtitles and the menu stay.</summary>
    public void Dashboard(bool visible) => _speed.Visible = _help.Visible = _status.Visible = _goal.Visible = _prompt.Visible = visible;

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

    public void Say(string key) => SayText(_texts[new TextKey(key)]);

    /// <summary>An already translated and formatted message.</summary>
    public void SayText(string text)
    {
        _message.Text = text;
        _messageTime = 2.5;
    }

    /// <summary>A prompt that is already text, over the one of <see cref="Show"/>.</summary>
    public void Prompt(string text) => _prompt.Text = text;

    public void Show(string? promptKey, string? helpKey, int? kmh)
    {
        _prompt.Text = promptKey is null ? "" : _texts[new TextKey(promptKey)];
        _help.Text = helpKey is null ? "" : _texts[new TextKey(helpKey)];
        _speed.Text = kmh is { } v ? string.Format(_texts[new TextKey("ui.speed")], v) : "";
    }

    public override void _Process(double delta)
    {
        if (_messageTime <= 0) return;
        _messageTime -= delta;
        if (_messageTime <= 0) _message.Text = "";
    }
}
