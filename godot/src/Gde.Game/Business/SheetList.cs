using Gde.Core;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Business;

/// <summary>The rows of one tab of a <see cref="Pages"/>: what a sheet screen and a menu page both show.</summary>
public sealed partial class SheetList(Pages pages) : ScrollContainer
{
    private const double RefreshSeconds = 0.25;

    private VBoxContainer _list = null!;
    private readonly List<Button> _buttons = [];
    private int _tab;
    private string _drawn = "";
    private double _wait;

    public event Action<ICommand>? Command;

    public int Tab
    {
        get => _tab;
        set
        {
            _tab = value;
            _drawn = "";
            Refresh();
        }
    }

    public override void _Ready()
    {
        (SizeFlagsVertical, SizeFlagsHorizontal) = (SizeFlags.ExpandFill, SizeFlags.ExpandFill);
        ScrollHintMode = ScrollHintModeEnum.All;
        (HorizontalScrollMode, FollowFocus) = (ScrollMode.Disabled, true);
        _list = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        _list.AddThemeConstantOverride("separation", 10);
        // room for the hard shadows of the buttons inside the scroll
        var inset = new MarginContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        inset.AddThemeConstantOverride("margin_right", 10);
        inset.AddThemeConstantOverride("margin_bottom", 6);
        inset.AddChild(_list);
        AddChild(inset);
        Refresh();
    }

    public override void _Process(double delta)
    {
        if (IsVisibleInTree() && (_wait -= delta) <= 0) Refresh();
    }

    // rebuilds only when something visible changed, so focus and scrolling stay put
    public void Refresh()
    {
        _wait = RefreshSeconds;
        if (_list is null) return;
        var sheet = pages.Build(_tab);
        var signature = string.Join('\n', sheet.Rows.Select(r => $"{r.Heading}|{r.Figure}|{r.Meter:0.00}|{r.Text}|{string.Join('|', r.Choices.Select(c => $"{c.Label}{c.Enabled}{c.Chosen}{c.Command}"))}"));
        if (signature == _drawn) return;
        _drawn = signature;

        var focused = _buttons.FindIndex(b => b.HasFocus());
        _buttons.Clear();
        foreach (var child in _list.GetChildren())
        {
            _list.RemoveChild(child);
            child.QueueFree();
        }
        Container into = _list;
        foreach (var row in sheet.Rows)
        {
            if (row.Heading) into = Card();
            var target = into != _list || row.Choices.Count == 0 && row.Meter is null ? into : Card();
            if (row.Entry is { } typed)
            {
                var entry = new HBoxContainer();
                entry.AddChild(new Label { Text = row.Text });
                var field = new LineEdit { MaxLength = 8, CustomMinimumSize = new Vector2(220, 0) };
                field.TextSubmitted += text => Press(typed(text));
                entry.AddChild(field);
                target.AddChild(entry);
                continue;
            }
            if (row.Figure is { } figure)
            {
                target.AddChild(new PortraitPreview(figure));
                continue;
            }
            var label = new Label { Text = row.Text, AutowrapMode = TextServer.AutowrapMode.WordSmart, SizeFlagsHorizontal = SizeFlags.ExpandFill };
            if (row.Heading)
            {
                UiTheme.Face(label, "font", UiTheme.Condensed);
                UiTheme.SetSize(label, UiTheme.TileSize);
            }
            // the ring stands before its line
            Control text = label;
            if (row.Meter is { } share)
            {
                var line = UiTheme.Row(12);
                line.SizeFlagsHorizontal = SizeFlags.ExpandFill;
                line.AddChild(new Ring(share));
                label.SizeFlagsVertical = SizeFlags.ShrinkCenter;
                line.AddChild(label);
                text = line;
            }
            if (row.Choices.Count == 0)
            {
                target.AddChild(text);
                continue;
            }
            // one short choice stands beside its line, more of them flow under it
            var beside = row.Choices.Count == 1 && row.Text.Length > 0;
            BoxContainer box = beside ? new HBoxContainer() : new VBoxContainer();
            box.AddThemeConstantOverride("separation", 12);
            // the name of a thing to choose is read at a glance
            if (beside && row.Text.Length < 20) UiTheme.SetSize(label, UiTheme.TileSize);
            if (row.Text.Length > 0) box.AddChild(text);
            // only made where it is used: a node that is never added is never freed
            var flow = beside ? null : new HFlowContainer();
            flow?.AddThemeConstantOverride("h_separation", 8);
            flow?.AddThemeConstantOverride("v_separation", 8);
            foreach (var choice in row.Choices)
            {
                var button = new Button { Text = choice.Label, Disabled = !choice.Enabled };
                UiTheme.SetSize(button, UiTheme.HelpSize);
                // what is chosen now is marked, not greyed out
                if (choice.Chosen)
                {
                    button.Icon = Icons.Get("check", 27);
                    UiTheme.State(button, "normal", UiTheme.Chosen(3));
                }
                button.Pressed += () => Press(choice);
                ((Container?)flow ?? box).AddChild(button);
                _buttons.Add(button);
            }
            if (flow is not null) box.AddChild(flow);
            target.AddChild(box);
        }
        if (focused >= 0 && _buttons.Count > 0) _buttons[Math.Min(focused, _buttons.Count - 1)].GrabFocus();
    }

    private VBoxContainer Card()
    {
        var panel = new PanelContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        var box = UiTheme.Sheet(UiTheme.Paper, 3);
        (box.ContentMarginLeft, box.ContentMarginRight, box.ContentMarginTop, box.ContentMarginBottom) = (18, 18, 12, 12);
        UiTheme.Panel(panel, box);
        var rows = new VBoxContainer();
        rows.AddThemeConstantOverride("separation", 9);
        panel.AddChild(rows);
        _list.AddChild(panel);
        return rows;
    }

    /// <summary>Focus on the first button that can be pressed, for a pad.</summary>
    public void FocusFirst() => _buttons.Find(b => !b.Disabled)?.GrabFocus();

    private void Press(Choice choice)
    {
        choice.Local?.Invoke();
        if (choice.Command is { } command) Command?.Invoke(command);
        // the command is handled at the next step; the timed refresh shows the outcome
        if (choice.Local is not null) Callable.From(Refresh).CallDeferred();
    }
}
