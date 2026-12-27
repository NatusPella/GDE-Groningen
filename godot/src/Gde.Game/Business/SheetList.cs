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
        (HorizontalScrollMode, FollowFocus) = (ScrollMode.Disabled, true);
        _list = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        _list.AddThemeConstantOverride("separation", 10);
        AddChild(_list);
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
        var signature = string.Join('\n', sheet.Rows.Select(r => $"{r.Heading}|{r.Text}|{string.Join('|', r.Choices.Select(c => $"{c.Label}{c.Enabled}{c.Command}"))}"));
        if (signature == _drawn) return;
        _drawn = signature;

        var focused = _buttons.FindIndex(b => b.HasFocus());
        _buttons.Clear();
        foreach (var child in _list.GetChildren())
        {
            _list.RemoveChild(child);
            child.QueueFree();
        }
        foreach (var row in sheet.Rows)
        {
            var label = new Label { Text = row.Text, AutowrapMode = TextServer.AutowrapMode.WordSmart, SizeFlagsHorizontal = SizeFlags.ExpandFill };
            if (row.Heading)
            {
                label.AddThemeFontOverride("font", UiTheme.Condensed);
                label.AddThemeFontSizeOverride("font_size", 28);
            }
            if (row.Choices.Count == 0)
            {
                _list.AddChild(label);
                continue;
            }
            // one short choice stands beside its line, more of them flow under it
            var beside = row.Choices.Count == 1 && row.Text.Length > 0;
            BoxContainer box = beside ? new HBoxContainer() : new VBoxContainer();
            if (row.Text.Length > 0) box.AddChild(label);
            var flow = new HFlowContainer();
            flow.AddThemeConstantOverride("h_separation", 8);
            flow.AddThemeConstantOverride("v_separation", 8);
            foreach (var choice in row.Choices)
            {
                var button = new Button { Text = choice.Label, Disabled = !choice.Enabled };
                button.AddThemeFontSizeOverride("font_size", 22);
                button.Pressed += () => Press(choice);
                if (beside) box.AddChild(button);
                else flow.AddChild(button);
                _buttons.Add(button);
            }
            if (!beside) box.AddChild(flow);
            _list.AddChild(box);
        }
        if (focused >= 0 && _buttons.Count > 0) _buttons[Math.Min(focused, _buttons.Count - 1)].GrabFocus();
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
