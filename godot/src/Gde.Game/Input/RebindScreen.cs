using Gde.Core;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Controls;

/// <summary>Rebinding and handling options. The menu adds it, and removes it on Closed.</summary>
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
        Theme = UiTheme.Theme;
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

        Options(list);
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

    private void Options(VBoxContainer list)
    {
        var o = _input.Profile.Options;
        Check("latch_run", o.LatchRun, v => o.LatchRun = v);
        Check("latch_aim", o.LatchAim, v => o.LatchAim = v);
        Check("latch_sneak", o.LatchSneak, v => o.LatchSneak = v);
        Check("rumble", o.Rumble, v => o.Rumble = v);
        Slide("rumble_strength", o.RumbleStrength, 0, 1.5, v => o.RumbleStrength = v);
        Check("reduce_motion", o.ReduceMotion, v => o.ReduceMotion = v);
        Check("invert_y", o.InvertY, v => o.InvertY = v);
        Check("invert_pad_y", o.InvertPadY, v => o.InvertPadY = v);
        Slide("mouse_sensitivity", o.MouseSensitivity, 0.3, 2.5, v => o.MouseSensitivity = v);
        Slide("look_sensitivity", o.LookSensitivity, 0.3, 2.5, v => o.LookSensitivity = v);
        Slide("deadzone", o.Deadzone, 0.05, 0.35, v => o.Deadzone = v);
        Slide("steer_curve", o.SteerCurve, 0, 1, v => o.SteerCurve = v);
        Choose("hints", (int)o.Hints, ["auto", "keys", "pad"], v => o.Hints = (HintSource)v);
        Choose("layout", (int)o.Layout, ["auto", "letters", "shapes", "swapped", "handheld"], v => o.Layout = (PadLayout)v);

        void Check(string name, bool value, Action<bool> set)
        {
            var box = new CheckBox { Text = T($"input.option.{name}"), ButtonPressed = value };
            box.Toggled += v => Change(() => set(v));
            list.AddChild(box);
        }

        void Slide(string name, double value, double min, double max, Action<double> set)
        {
            list.AddChild(new Label { Text = T($"input.option.{name}") });
            var slider = new HSlider { MinValue = min, MaxValue = max, Step = 0.05, Value = value };
            slider.ValueChanged += v => Change(() => set(v));
            list.AddChild(slider);
        }

        void Choose(string name, int value, string[] choices, Action<int> set)
        {
            list.AddChild(new Label { Text = T($"input.option.{name}") });
            var pick = new OptionButton();
            foreach (var choice in choices) pick.AddItem(T($"input.option.{name}.{choice}"));
            pick.Selected = value;
            pick.ItemSelected += v => Change(() => set((int)v));
            list.AddChild(pick);
        }

        void Change(Action change)
        {
            change();
            _input.Apply();
            Refresh();
        }
    }
}
