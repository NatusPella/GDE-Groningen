using Gde.Core;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Controls;

/// <summary>Rebinding; the handling options are rows of the settings page. The menu adds it, and removes it on Closed.</summary>
public partial class RebindScreen : PanelContainer
{
    private readonly GameInput _input;
    private readonly Texts _texts;
    private readonly List<(string Action, InputDevice Device, Button Button)> _cells = [];
    private Label _status = null!;

    public event Action? Closed;

    public RebindScreen() : this(new GameInput(), Texts.Load()) { }

    public RebindScreen(GameInput input, Texts texts)
    {
        _input = input;
        _texts = texts;
    }

    public void EmitClosed() => Closed?.Invoke();

    private string T(string key) => _texts[new TextKey(key)];

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect, LayoutPresetMode.KeepSize, 60);
        var column = new VBoxContainer();
        AddChild(column);
        column.AddChild(UiTheme.Label(T("input.screen.title"), UiTheme.HeadingSize, true));
        _status = new Label();
        column.AddChild(_status);
        var scroll = new ScrollContainer { SizeFlagsVertical = SizeFlags.ExpandFill, FollowFocus = true };
        column.AddChild(scroll);
        var list = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        scroll.AddChild(list);

        var grid = new GridContainer { Columns = 3 };
        list.AddChild(grid);
        foreach (var group in _input.Profile.Bindings.Catalog.Actions.Where(a => !a.Fixed).GroupBy(a => a.Context))
        {
            grid.AddChild(new Label { Text = T($"input.context.{group.Key}") });
            grid.AddChild(new Label { Text = T("input.screen.keys") });
            grid.AddChild(new Label { Text = T("input.screen.pad") });
            foreach (var action in group)
            {
                grid.AddChild(new Label { Text = T(action.LabelKey) });
                foreach (var device in (InputDevice[])[InputDevice.Keyboard, InputDevice.Pad])
                {
                    var button = new Button { CustomMinimumSize = new Vector2(220, 32) };
                    var (id, d) = (action.Id, device);
                    button.Pressed += () => Ask(id, d, button);
                    grid.AddChild(button);
                    _cells.Add((id, d, button));
                }
            }
        }

        var foot = UiTheme.Row();
        column.AddChild(foot);
        var reset = new Button { Text = T("input.screen.reset") };
        reset.Pressed += () =>
        {
            _input.Profile.Bindings.Reset();
            _input.Apply();
            Refresh();
        };
        foot.AddChild(reset);
        foreach (var (id, _) in OneHandPresets.All)
        {
            var preset = new Button { Text = T($"bediening.preset.{id}"), TooltipText = T($"bediening.preset.{id}.help") };
            preset.Pressed += () =>
            {
                OneHandPresets.Apply(_input.Profile.Bindings, id);
                _input.Apply();
                _status.Text = T($"bediening.preset.{id}.help");
                Refresh();
            };
            foot.AddChild(preset);
        }
        var close = new Button { Text = T("input.screen.close") };
        close.Pressed += () => Closed?.Invoke();
        foot.AddChild(close);
        Refresh();
        close.CallDeferred(Godot.Control.MethodName.GrabFocus);
    }

    public override void _UnhandledInput(InputEvent happened)
    {
        if (!IsVisibleInTree() || !happened.IsActionPressed("ui_cancel")) return;
        GetViewport().SetInputAsHandled();
        Closed?.Invoke();
    }

    private void Ask(string action, InputDevice device, Button button)
    {
        button.Text = T("input.screen.waiting");
        _input.BeginCapture(device, code =>
        {
            if (code is { } chosen)
            {
                var result = _input.Profile.Bindings.Rebind(action, chosen);
                if (!result.Done) _status.Text = T("input.screen.refused");
                else
                {
                    _status.Text = result.Swapped.Count == 0 ? ""
                        : string.Format(T("input.screen.swapped"), string.Join(", ", result.Swapped.Select(s => T($"input.action.{s}"))));
                    _input.Apply();
                }
            }
            Refresh();
        });
    }

    private void Refresh()
    {
        var glyphs = _input.Glyphs;
        foreach (var (action, device, button) in _cells)
        {
            var codes = _input.Profile.Bindings.Of(action, device);
            button.Text = codes.Count == 0 ? T("input.key.none") : string.Join(" / ", codes.Select(c => Glyphs.Word(glyphs.Of(c), T)));
        }
    }
}
