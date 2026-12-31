using Gde.Core;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Controls;

/// <summary>Rebinding; the handling options are rows of the settings page. The menu adds it, and removes it on Closed.</summary>
public partial class RebindScreen : PanelContainer
{
    private const int Edge = 60;

    private readonly GameInput _input;
    private readonly Texts _texts;
    private readonly List<(string Action, InputDevice Device, Button Button)> _cells = [];
    private Label _status = null!;
    private VBoxContainer _column = null!;

    /// <summary>Inside the menu, under its own title, instead of over the screen.</summary>
    public bool Embedded { get; init; }
    /// <summary>The kind of actions shown: the context of the action table.</summary>
    public string Group { get; set; } = "foot";

    public event Action? Closed;

    public RebindScreen() : this(new GameInput(), Texts.Load()) { }

    public RebindScreen(GameInput input, Texts texts)
    {
        _input = input;
        _texts = texts;
    }

    public void EmitClosed() => Closed?.Invoke();

    private string T(string key) => _texts[new TextKey(key)];

    // the sign of each kind of actions
    private static readonly Dictionary<string, string> Signs = new()
    {
        ["global"] = "globe-hemisphere-east", ["dialogue"] = "chat-text", ["choice"] = "list-checks", ["foot"] = "person-simple-walk",
        ["vehicle"] = "car", ["tractor"] = "tractor", ["air"] = "parachute", ["service"] = "train", ["football"] = "soccer-ball", ["craft"] = "airplane", ["activity"] = "flag", ["minigame"] = "game-controller", ["carillon"] = "music-notes",
        ["pancake"] = "cooking-pot", ["map"] = "map-trifold", ["menu"] = "list",
    };

    public override void _Ready()
    {
        if (Embedded) UiTheme.Panel(this, UiTheme.Nothing);
        else
        {
            var view = GetViewport();
            view.SizeChanged += Fit;
            TreeExiting += () => view.SizeChanged -= Fit;
            Fit();
        }
        _column = UiTheme.Column(15);
        AddChild(_column);
        // a screen that goes away stops waiting for a key
        TreeExiting += () => { if (_input.Capturing) _input._Input(new InputEventKey { Pressed = true, PhysicalKeycode = Godot.Key.Escape }); };
        Fill("first");
    }

    // over the screen it stands in from the edge; a small window shrinks it as a whole, so the list keeps its room
    private void Fit()
    {
        var view = GetViewportRect().Size;
        var (scale, left, width, height) = Gde.Ui.ScreenLayout.Stage(view.X, view.Y, 1600, 900);
        Scale = new Vector2((float)scale, (float)scale);
        Position = new Vector2((float)(left + Edge * scale), (float)(Edge * scale));
        Size = new Vector2((float)width - 2 * Edge, (float)height - 2 * Edge);
    }

    // one kind of actions at a time
    private void Fill(string focus)
    {
        foreach (var child in _column.GetChildren())
        {
            _column.RemoveChild(child);
            child.QueueFree();
        }
        _cells.Clear();
        if (!Embedded) _column.AddChild(UiTheme.Title("keyboard", T("input.screen.title")));
        var groups = _input.Profile.Bindings.Catalog.Actions.Where(a => !a.Fixed).GroupBy(a => a.Context).ToList();
        if (groups.All(g => g.Key != Group)) Group = groups[0].Key;

        var chips = new HFlowContainer();
        chips.AddThemeConstantOverride("h_separation", 12);
        chips.AddThemeConstantOverride("v_separation", 12);
        Button? chosen = null;
        foreach (var group in groups)
        {
            var key = group.Key;
            var on = key == Group;
            var name = T($"input.context.{key}");
            var chip = UiKit.Chip(Signs.GetValueOrDefault(key, "keyboard"), name, on, () => { Group = key; Fill("chip"); });
            if (on) chosen = chip;
            chips.AddChild(chip);
        }
        _column.AddChild(chips);

        var scroll = new ScrollContainer { ScrollHintMode = ScrollContainer.ScrollHintModeEnum.All, SizeFlagsVertical = SizeFlags.ExpandFill, FollowFocus = true, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled };
        _column.AddChild(scroll);
        var grid = new GridContainer { Columns = 3, SizeFlagsHorizontal = SizeFlags.ExpandFill };
        grid.AddThemeConstantOverride("h_separation", 15);
        grid.AddThemeConstantOverride("v_separation", 9);
        scroll.AddChild(grid);
        grid.AddChild(new Control());
        grid.AddChild(UiTheme.Label(T("input.screen.keys"), UiTheme.HelpSize, false, UiTheme.SoftInk));
        grid.AddChild(UiTheme.Label(T("input.screen.pad"), UiTheme.HelpSize, false, UiTheme.SoftInk));
        foreach (var action in groups.First(g => g.Key == Group))
        {
            var label = UiTheme.Label(T(action.LabelKey), UiTheme.TextSize, true);
            label.SizeFlagsHorizontal = SizeFlags.ExpandFill;
            grid.AddChild(label);
            foreach (var device in (InputDevice[])[InputDevice.Keyboard, InputDevice.Pad])
            {
                var button = new Button { CustomMinimumSize = new Vector2(330, 54) };
                UiTheme.SetSize(button, UiTheme.CapSize);
                // what stands on it is a key, no words to read
                button.AddToGroup(UiTheme.KeyGroup);
                var (id, d) = (action.Id, device);
                button.Pressed += () => Ask(id, d, button);
                grid.AddChild(button);
                _cells.Add((id, d, button));
            }
        }

        _status = UiTheme.Label("", UiTheme.HelpSize, false, UiTheme.SoftInk);
        _status.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        _column.AddChild(_status);
        var foot = new HFlowContainer();
        foot.AddThemeConstantOverride("h_separation", 15);
        _column.AddChild(foot);
        foot.AddChild(UiTheme.Button(T("input.screen.reset"), () =>
        {
            _input.Profile.Bindings.Reset();
            _input.Apply();
            Refresh();
        }));
        foreach (var (id, _) in OneHandPresets.All)
        {
            var preset = UiTheme.Button(T($"bediening.preset.{id}"), () =>
            {
                OneHandPresets.Apply(_input.Profile.Bindings, id);
                _input.Apply();
                _status.Text = T($"bediening.preset.{id}.help");
                Refresh();
            });
            preset.TooltipText = T($"bediening.preset.{id}.help");
            foot.AddChild(preset);
        }
        var close = UiTheme.Button(T(Embedded ? "ui.k.back" : "input.screen.close"), () => Closed?.Invoke());
        foot.AddChild(close);
        Refresh();
        Control next = focus == "chip" && chosen is not null ? chosen : _cells.Count > 0 ? _cells[0].Button : close;
        Callable.From(() => { if (IsInstanceValid(next) && next.IsInsideTree()) next.GrabFocus(); }).CallDeferred();
    }

    // before the HUD sees it: the key being asked for is not a tab or a way out
    public override void _Input(InputEvent happened)
    {
        if (!IsVisibleInTree()) return;
        if (_input.Capturing)
        {
            if (happened is InputEventMouseMotion) return;
            _input._Input(happened);
            GetViewport().SetInputAsHandled();
        }
        else if (happened.IsActionPressed("ui_cancel"))
        {
            GetViewport().SetInputAsHandled();
            Closed?.Invoke();
        }
    }

    // the keys stand on the button as caps, never as words
    private static void Show(Button button, IReadOnlyList<string> keys, string otherwise)
    {
        foreach (var child in button.GetChildren())
        {
            button.RemoveChild(child);
            child.QueueFree();
        }
        button.Text = keys.Count == 0 ? otherwise : "";
        button.AccessibilityName = keys.Count == 0 ? otherwise : string.Join(" / ", keys);
        if (keys.Count == 0) return;
        var row = UiTheme.Row(9);
        row.Alignment = BoxContainer.AlignmentMode.Center;
        row.MouseFilter = MouseFilterEnum.Ignore;
        foreach (var key in keys) row.AddChild(UiTheme.KeyCap(key));
        button.AddChild(row);
        row.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
    }

    private void Ask(string action, InputDevice device, Button button)
    {
        Show(button, [], T("input.screen.waiting"));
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
            var words = codes.Select(c => Glyphs.Word(glyphs.Of(c), T)).ToList();
            Show(button, words, T("input.key.none"));
        }
    }
}
