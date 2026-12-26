using Gde.Core;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Business;

/// <summary>
/// The one screen that draws any Pages: title, tabs, rows with buttons. Wiring: add as a child of a CanvasLayer,
/// send Command to Simulation.Enqueue, set Pages.Me, call Open. While Visible the host must not steer the player
/// and must keep the mouse free. Esc closes it and is consumed.
/// </summary>
public sealed partial class SheetScreen : Control
{
    private const double RefreshSeconds = 0.25;

    private Pages _pages;
    private readonly Texts _texts;
    private Label _title = null!;
    private HBoxContainer _tabs = null!;
    private VBoxContainer _list = null!;
    private readonly List<Button> _buttons = [];
    private int _tab;
    private string _drawn = "";
    private double _wait;

    public event Action<ICommand>? Command;
    public event Action? Closed;

    public SheetScreen(Pages pages, Texts texts)
    {
        (_pages, _texts) = (pages, texts);
        Visible = false;
        SetAnchorsPreset(LayoutPreset.FullRect);
    }

    public override void _Ready()
    {
        var font = GD.Load<FontFile>("res://fonts/AtkinsonHyperlegible-Bold.ttf");
        Theme = new Theme { DefaultFont = font, DefaultFontSize = 20 };
        var centre = new CenterContainer();
        centre.SetAnchorsPreset(LayoutPreset.FullRect);
        AddChild(centre);
        var panel = new PanelContainer { CustomMinimumSize = new Vector2(900, 620) };
        var back = new StyleBoxFlat { BgColor = new Color("12251a"), BorderColor = new Color("0e6b3c"), ContentMarginLeft = 20, ContentMarginRight = 20, ContentMarginTop = 16, ContentMarginBottom = 16 };
        back.SetBorderWidthAll(2);
        back.SetCornerRadiusAll(18);
        panel.AddThemeStyleboxOverride("panel", back);
        centre.AddChild(panel);
        var rows = new VBoxContainer();
        panel.AddChild(rows);

        var head = new HBoxContainer();
        _title = new Label { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        _title.AddThemeFontSizeOverride("font_size", 30);
        var close = new Button { Text = _texts[new TextKey("businessui.close")] };
        close.Pressed += Close;
        head.AddChild(_title);
        head.AddChild(close);
        rows.AddChild(head);

        _tabs = new HBoxContainer();
        rows.AddChild(_tabs);
        var scroll = new ScrollContainer { SizeFlagsVertical = SizeFlags.ExpandFill, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, FollowFocus = true };
        _list = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        scroll.AddChild(_list);
        rows.AddChild(scroll);
    }

    public void Open(int tab = 0)
    {
        _pages.Opened();
        Visible = true;
        _title.Text = _pages.Title;
        Clear(_tabs);
        var group = new ButtonGroup();
        var tabs = _pages.Tabs;
        _tab = Math.Clamp(tab, 0, Math.Max(0, tabs.Count - 1));
        for (var i = 0; i < tabs.Count; i++)
        {
            var index = i;
            var button = new Button { Text = tabs[i], ToggleMode = true, ButtonGroup = group, ButtonPressed = i == _tab };
            button.Pressed += () => { _tab = index; _drawn = ""; Refresh(); };
            _tabs.AddChild(button);
        }
        _drawn = "";
        Refresh();
        if (_tabs.GetChildCount() > 0) ((Button)_tabs.GetChild(_tab)).GrabFocus();
    }

    public void Close()
    {
        if (!Visible) return;
        Visible = false;
        if (_pages.Closing() is { } command) Command?.Invoke(command);
        Closed?.Invoke();
    }

    public override void _Process(double delta)
    {
        if (!Visible || (_wait -= delta) > 0) return;
        Refresh();
    }

    public override void _UnhandledInput(InputEvent happened)
    {
        if (!Visible || happened is not InputEventKey { Pressed: true, PhysicalKeycode: Key.Escape }) return;
        GetViewport().SetInputAsHandled();
        Close();
    }

    private static void Clear(Node box)
    {
        foreach (var child in box.GetChildren())
        {
            box.RemoveChild(child);
            child.QueueFree();
        }
    }

    // rebuilds only when something visible changed, so focus and scrolling stay put
    private void Refresh()
    {
        _wait = RefreshSeconds;
        var sheet = _pages.Build(_tab);
        var signature = string.Join('\n', sheet.Rows.Select(r => $"{r.Heading}|{r.Text}|{string.Join('|', r.Choices.Select(c => $"{c.Label}{c.Enabled}{c.Command}"))}"));
        if (signature == _drawn) return;
        _drawn = signature;

        var focused = _buttons.FindIndex(b => b.HasFocus());
        _buttons.Clear();
        Clear(_list);
        foreach (var row in sheet.Rows)
        {
            var label = new Label { Text = row.Text, AutowrapMode = TextServer.AutowrapMode.WordSmart, SizeFlagsHorizontal = SizeFlags.ExpandFill };
            if (row.Heading) label.AddThemeFontSizeOverride("font_size", 26);
            if (row.Choices.Count == 0)
            {
                _list.AddChild(label);
                continue;
            }
            var box = new VBoxContainer();
            box.AddChild(label);
            var flow = new HFlowContainer();
            foreach (var choice in row.Choices)
            {
                var button = new Button { Text = choice.Label, Disabled = !choice.Enabled };
                button.Pressed += () => Press(choice);
                flow.AddChild(button);
                _buttons.Add(button);
            }
            box.AddChild(flow);
            _list.AddChild(box);
        }
        if (focused >= 0 && _buttons.Count > 0) _buttons[Math.Min(focused, _buttons.Count - 1)].GrabFocus();
    }

    private void Press(Choice choice)
    {
        choice.Local?.Invoke();
        if (choice.Command is { } command) Command?.Invoke(command);
        // the command is handled at the next step; the timed refresh shows the outcome
        if (choice.Local is not null) Callable.From(Refresh).CallDeferred();
    }
}
