using Gde.Core;
using Gde.Game.Controls;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>The pages under Systeem that are built here: the keys and about.</summary>
public partial class Hud
{
    private static int _controlMode;

    // the three ways of getting about, each with the eight things used most; every other key stands under "Aanpassen"
    private static readonly (string Name, string Icon, string Context, (string Name, string Icon, string Action)[] Tiles)[] Modes =
    [
        ("foot", "person-simple-walk", "foot",
        [
            ("walk", "person-simple-walk", "foot_forward"), ("run", "person-simple-run", "foot_run"), ("jump", "arrow-up", "foot_jump"),
            ("enter", "car", "foot_interact"), ("attack", "hand", "foot_attack"), ("wheel", "squares-four", "foot_wheel"),
            ("map", "map-trifold", "map_toggle"), ("photo", "camera", "photo_mode"),
        ]),
        ("drive", "steering-wheel", "vehicle",
        [
            ("gas", "gauge", "vehicle_gas"), ("brake", "arrow-down", "vehicle_brake"), ("handbrake", "hand", "vehicle_handbrake"),
            ("horn", "megaphone", "vehicle_horn"), ("leave", "sign-out", "vehicle_interact"), ("radio", "music-notes", "vehicle_radio_next"),
            ("wheel", "squares-four", "vehicle_wheel"), ("map", "map-trifold", "map_toggle"),
        ]),
        ("fly", "airplane", "craft",
        [
            ("engine", "power", "craft_engine"), ("gear", "gear-six", "craft_gear"), ("rise", "arrow-up", "craft_down"),
            ("sink", "arrow-down", "craft_up"), ("left", "arrow-left", "craft_left"), ("right", "arrow-right", "craft_right"),
            ("leave", "sign-out", "vehicle_interact"), ("map", "map-trifold", "map_toggle"),
        ]),
    ];

    private Control ControlsPage()
    {
        var page = UiTheme.Column(0);
        var input = GameInput.Shared;
        // the buttons of a controller are shown when one is in use, or when asked
        var pad = input.Device == Controls.InputDevice.Pad;

        void Show(string? focus)
        {
            Empty(page);
            var mode = Modes[_controlMode];
            var body = UiTheme.Column(18);
            body.SizeFlagsVertical = Control.SizeFlags.ExpandFill;
            page.AddChild(body);

            var chips = new List<Button>();
            for (var i = 0; i < Modes.Length; i++)
            {
                var index = i;
                var name = Word($"ui.k.mode.{Modes[i].Name}");
                chips.Add(UiKit.Chip(Modes[i].Icon, name, i == _controlMode, () => { _controlMode = index; Show("chip"); }));
            }
            body.AddChild(UiKit.Chips([.. chips]));

            // four side by side, three when large text makes them too wide: never past the edge
            var tiles = new HFlowContainer();
            tiles.AddThemeConstantOverride("h_separation", 15);
            tiles.AddThemeConstantOverride("v_separation", 15);
            foreach (var (name, icon, action) in mode.Tiles)
            {
                // a tile opens the keys of its kind
                var tile = UiKit.Tile(icon, Word($"ui.k.act.{name}"), () => Rebinding(mode.Context));
                var cap = UiTheme.KeyCap(CapOf(action, pad));
                tile.GetChild(0).AddChild(cap);
                tile.CustomMinimumSize = new Vector2(330, 210);
                tile.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
                tiles.AddChild(tile);
            }
            body.AddChild(tiles);

            var knobs = new HFlowContainer();
            knobs.AddThemeConstantOverride("h_separation", 21);
            knobs.AddThemeConstantOverride("v_separation", 15);
            var controller = UiKit.Knob("game-controller", Word("ui.k.controller"), () => { pad = !pad; Show("controller"); });
            if (pad)
                foreach (var state in (ReadOnlySpan<string>)["normal", "hover", "pressed"]) UiTheme.State(controller, state, UiTheme.Chosen(6));
            knobs.AddChild(controller);
            knobs.AddChild(UiKit.Knob("hand", Word("ui.k.touch"), () => { _focusSetting = "touch"; OpenMenu("systeem", "instellingen"); }));
            knobs.AddChild(UiKit.Knob("graduation-cap", Word(_practice.Active ? "ui.k.practice.stop" : "ui.k.practice"), TogglePractice));
            // the rebinding screen, when the game has one
            if (_systems?.Rebind is not null) knobs.AddChild(UiKit.Knob("pencil-simple", Word("ui.k.rebind"), () => Rebinding(mode.Context)));
            knobs.AddChild(UiKit.Knob("game-controller", Word("input.padtest.title"), () =>
            {
                Empty(page);
                page.AddChild(UiKit.Knob("arrow-left", Word("ui.back"), () => Show("chip")));
                page.AddChild(new PadTestView(Word) { SizeFlagsVertical = Control.SizeFlags.ExpandFill });
            }));
            body.AddChild(knobs);

            var next = focus switch { "chip" => chips[_controlMode], "controller" => controller, _ => null };
            if (next is not null) Callable.From(() => { if (GodotObject.IsInstanceValid(next) && next.IsInsideTree()) next.GrabFocus(); }).CallDeferred();
        }

        // the keys themselves, in the same place
        void Rebinding(string context)
        {
            if (_systems?.Rebind is null) return;
            Empty(page);
            var screen = new RebindScreen(input, _texts) { Embedded = true, Group = context, SizeFlagsVertical = Control.SizeFlags.ExpandFill };
            screen.Closed += () => Show("chip");
            page.AddChild(screen);
        }

        Show(null);
        return page;
    }

    private string Word(string key) => _texts[new TextKey(key)];

    private static void Empty(Node holder)
    {
        foreach (var child in holder.GetChildren())
        {
            holder.RemoveChild(child);
            child.QueueFree();
        }
    }

    private string CapOf(string action, bool pad)
    {
        var input = GameInput.Shared;
        var device = pad ? Controls.InputDevice.Pad : Controls.InputDevice.Keyboard;
        string One(string id) => input.Profile.Bindings.Of(id, device) is [var code, ..]
            ? Glyphs.Word(input.Glyphs.Of(code), Word) : Word("input.key.none");
        if (action != "foot_forward") return One(action);
        if (pad) return Word("input.pad.lstick");
        string[] keys = [One("foot_forward"), One("foot_left"), One("foot_back"), One("foot_right")];
        return string.Join(keys.All(k => k.Length == 1) ? "" : " ", keys);
    }

    // five tiles; what they hold opens in their place
    private Control AboutPage()
    {
        var page = UiTheme.Column(0);

        void Show()
        {
            Empty(page);
            var body = UiTheme.Column(18);
            body.SizeFlagsVertical = Control.SizeFlags.ExpandFill;
            page.AddChild(body);
            var tiles = new GridContainer { Columns = 4 };
            tiles.AddThemeConstantOverride("h_separation", 15);
            tiles.AddThemeConstantOverride("v_separation", 15);
            void Tile(string icon, string name, Action chosen)
            {
                var tile = UiKit.Tile(icon, Word($"ui.k.{name}"), chosen);
                tile.CustomMinimumSize = new Vector2(0, 210);
                tile.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
                tiles.AddChild(tile);
            }
            Tile("newspaper", "news", News);
            Tile("users-three", "makers", () => Sub(CreditsPage.Build(_texts, true)));
            Tile("scroll", "licences", () => Sub(CreditsPage.Build(_texts)));
            // the player writes the report on the page of the game; nothing is sent from here
            Tile("chat-circle-dots", "report", () => OS.ShellOpen("https://github.com/NatusPella/GDE-Groningen/issues"));
            Tile("clipboard-text", "problems", () => OS.ShellShowInFileManager(ProjectSettings.GlobalizePath("user://fouten.log")));
            body.AddChild(tiles);
            body.AddChild(Text("ui.about"));
        }

        void Sub(Control content)
        {
            Empty(page);
            var sub = new SubPage { Back = Show, SizeFlagsVertical = Control.SizeFlags.ExpandFill };
            sub.AddThemeConstantOverride("separation", 18);
            sub.AddChild(UiKit.Knob("arrow-left", Word("ui.k.back"), Show));
            content.SizeFlagsVertical = Control.SizeFlags.ExpandFill;
            sub.AddChild(content);
            page.AddChild(sub);
            Callable.From(() => { if (GodotObject.IsInstanceValid(sub) && sub.IsInsideTree()) sub.GetChild<Control>(0).GrabFocus(); }).CallDeferred();
        }

        void News()
        {
            _openNews = true;
            Sub(NewsBlock());
        }

        // after an update the news is open straight away
        if (_openNews) News();
        else Show();
        return page;
    }

    // Esc and the back button leave a part of a page before they leave the menu
    private sealed partial class SubPage : VBoxContainer
    {
        public required Action Back { get; init; }

        public override void _Input(InputEvent happened)
        {
            if (!IsVisibleInTree() || !happened.IsActionPressed("ui_cancel")) return;
            GetViewport().SetInputAsHandled();
            Back();
        }
    }
}
