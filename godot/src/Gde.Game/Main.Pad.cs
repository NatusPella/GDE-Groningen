using System.Globalization;
using Godot;

namespace Gde.Game;

/// <summary>
/// Plays the game with a controller, from the command line: --pad=file runs a script of real joypad events through
/// Input.ParseInputEvent; --pad-shots=dir keeps the pictures. The mouse is never taken during such a run.
/// Lines: "until ready|title", "wait s", "tap button [times]", "hold button|lt|rt s", "down button", "up button",
/// "stick l|r x y s", "layout name", "key Key [times]", "keyhold Key s", "burst Key Key", "click [?]words", "buttons", "resize w h", "moves", "open screen" (as --open, only to set up a situation), "focus", "state", "code", "expect text",
/// "shot name", "quit". A line that does not come true is printed as "pad FAIL" and counted.
/// </summary>
public partial class Main
{
    private void SetupPad(Dictionary<string, string> args)
    {
        if (!args.TryGetValue("--pad", out var file)) return;
        AddChild(new PadScript(this, File.ReadAllLines(file), args.GetValueOrDefault("--pad-shots")));
    }

    private sealed partial class PadScript(Main main, string[] lines, string? shots) : Node
    {
        private const double Tap = 0.08, Gap = 0.25;
        private readonly Queue<Action> _steps = new();
        private int _line, _failed;
        private double _wait = 0.5;
        private Func<bool>? _until;
        private double _patience;

        public override void _Ready()
        {
            ProcessMode = ProcessModeEnum.Always;
            if (shots is not null) GetViewport().GuiFocusChanged += control => GD.Print($"pad focus {Describe(control)}");
        }

        public override void _Process(double delta)
        {
            if (_until is { } met)
            {
                _patience -= delta;
                if (!met() && _patience > 0) return;
                if (!met()) Fail("timeout: " + lines[_line - 1]);
                _until = null;
            }
            if ((_wait -= delta) > 0) return;
            _wait = 0;
            if (_steps.TryDequeue(out var step))
            {
                step();
                return;
            }
            while (_line < lines.Length && (lines[_line].Trim().Length == 0 || lines[_line].StartsWith('#'))) _line++;
            if (_line >= lines.Length) return;
            var text = lines[_line++].Trim();
            var parts = text.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            var rest = text[parts[0].Length..].Trim();
            switch (parts[0])
            {
                case "until":
                    _patience = 240;
                    // the loading screen holds the pad until the warm-up is over
                    _until = parts[1] == "title" ? () => main._hud?.Title is not null && main._ready && main._warm <= 0 : () => main._ready && main._warm <= 0;
                    break;
                case "wait": _wait = Number(parts[1]); break;
                case "tap":
                    var times = parts.Length > 2 ? (int)Number(parts[2]) : 1;
                    GD.Print($"pad {text}");
                    for (var i = 0; i < times; i++) Press(parts[1], Tap);
                    _steps.Enqueue(Focus);
                    break;
                case "hold":
                    GD.Print($"pad {text}");
                    Press(parts[1], Number(parts[2]));
                    _steps.Enqueue(Focus);
                    break;
                case "down": Send(parts[1], true); break;
                case "up": Send(parts[1], false); break;
                case "stick":
                    GD.Print($"pad {text}");
                    var right = parts[1] == "r";
                    var (x, y) = (Number(parts[2]), Number(parts[3]));
                    Axis(right ? JoyAxis.RightX : JoyAxis.LeftX, x);
                    Axis(right ? JoyAxis.RightY : JoyAxis.LeftY, y);
                    _wait = Number(parts[4]);
                    _steps.Enqueue(() =>
                    {
                        Axis(right ? JoyAxis.RightX : JoyAxis.LeftX, 0);
                        Axis(right ? JoyAxis.RightY : JoyAxis.LeftY, 0);
                        _wait = Gap;
                    });
                    break;
                case "open": main.OpenScreen(rest); _wait = Gap; break;
                // keyboard and mouse as a player has them, for scripts/qa/script_qa.mjs
                case "key":
                    GD.Print($"pad {text}");
                    for (var i = 0; i < (parts.Length > 2 ? (int)Number(parts[2]) : 1); i++) KeyPress(parts[1], Tap);
                    _steps.Enqueue(Focus);
                    break;
                case "keyhold":
                    GD.Print($"pad {text}");
                    KeyPress(parts[1], Number(parts[2]));
                    _steps.Enqueue(Focus);
                    break;
                // faster than a hand: down and up on consecutive frames, to catch screens that open and close in the same moment
                case "burst":
                    GD.Print($"pad {text}");
                    foreach (var name in parts[1..])
                    {
                        var key = Enum.Parse<Key>(name, true);
                        _steps.Enqueue(() => Input.ParseInputEvent(new InputEventKey { PhysicalKeycode = key, Keycode = key, Pressed = true }));
                        _steps.Enqueue(() => Input.ParseInputEvent(new InputEventKey { PhysicalKeycode = key, Keycode = key, Pressed = false }));
                    }
                    _steps.Enqueue(() => _wait = 1);
                    _steps.Enqueue(Focus);
                    break;
                case "click": Click(rest); break;
                case "buttons": GD.Print("pad buttons: " + string.Join(" | ", Buttons().Select(b => Words(b)))); break;
                case "resize": DisplayServer.WindowSetSize(new Vector2I((int)Number(parts[1]), (int)Number(parts[2]))); _wait = 0.6; break;
                // the player is not stuck: holding forward for a moment moves them
                case "moves":
                    var from = (main.FocusX, main.FocusY);
                    double Far() => Math.Sqrt(Math.Pow(main.FocusX - from.FocusX, 2) + Math.Pow(main.FocusY - from.FocusY, 2));
                    KeyPress("W", 1);
                    // back too: a wall in front is not stuck
                    _steps.Enqueue(() =>
                    {
                        var ahead = Far();
                        from = (main.FocusX, main.FocusY);
                        KeyPress("S", 1);
                        _steps.Enqueue(() =>
                        {
                            var far = Math.Max(ahead, Far());
                            if (far < 0.5) Fail($"stuck: moved {far:0.00} m, {State()}, paused {GetTree().Paused}, {Describe(GetViewport().GuiGetFocusOwner())}");
                            else GD.Print($"pad moved {far:0.0} m");
                        });
                    });
                    break;
                // "layout shapes": the glyphs of another pad, as the setting does
                case "layout":
                    Controls.GameInput.Shared.Profile.Options.Layout = Enum.Parse<Controls.PadLayout>(parts[1], true);
                    Controls.GameInput.Shared.Apply();
                    break;
                case "focus": Focus(); break;
                // the room code of a hosted game, for a script that joins it
                case "code": GD.Print($"pad code {main._lan?.RoomCode} {main._lan?.Role}"); break;
                case "state": main.PrintState(""); GD.Print("pad " + State()); break;
                // something on screen is in hand, so the pad has somewhere to go from
                case "expect" when rest == "focus":
                    var held = Describe(GetViewport().GuiGetFocusOwner());
                    if (held == "no focus" || held.EndsWith("OFFSCREEN", StringComparison.Ordinal)) Fail("nothing in focus: " + held);
                    break;
                case "expect":
                    var seen = State() + " | " + Describe(GetViewport().GuiGetFocusOwner());
                    if (!seen.Contains(rest, StringComparison.OrdinalIgnoreCase)) Fail($"expected \"{rest}\", got {seen}");
                    break;
                case "shot": Shot(parts[1]); break;
                case "quit":
                    GD.Print($"pad done, {_failed} failed");
                    main.Quit();
                    SetProcess(false);
                    break;
                default: Fail("unknown line " + text); break;
            }
        }

        private static double Number(string text) => double.Parse(text, CultureInfo.InvariantCulture);

        private void Fail(string why)
        {
            _failed++;
            GD.Print($"pad FAIL line {_line}: {why}");
        }

        private void Press(string button, double seconds)
        {
            _steps.Enqueue(() => { Send(button, true); _wait = seconds; });
            _steps.Enqueue(() => { Send(button, false); _wait = Gap; });
        }

        private void KeyPress(string name, double seconds)
        {
            var key = Enum.Parse<Key>(name, true);
            void Put(bool down) => Input.ParseInputEvent(new InputEventKey { PhysicalKeycode = key, Keycode = key, Pressed = down });
            _steps.Enqueue(() => { Put(true); _wait = seconds; });
            _steps.Enqueue(() => { Put(false); _wait = Gap; });
        }

        private List<BaseButton> Buttons() =>
            [.. Tree(GetTree().Root).OfType<BaseButton>().Where(b => b.IsVisibleInTree() && !b.Disabled)];

        private string Words(Node node)
        {
            var words = Tree(node).Select(TextOf).Where(w => w.Length > 0).Take(3).ToList();
            return (words.Count > 0 ? string.Join(" / ", words) : (node as Control)?.AccessibilityName ?? "").ReplaceLineEndings(" ");
        }

        // a real click on the button with these words; "click? words" does not count a missing button as a failure
        private void Click(string words)
        {
            var may = words.StartsWith('?');
            var wanted = words.TrimStart('?').Trim();
            var found = Buttons().Where(b => Words(b).Contains(wanted, StringComparison.OrdinalIgnoreCase))
                .OrderBy(b => Words(b).Length).FirstOrDefault();
            if (found is null)
            {
                if (may) GD.Print($"pad no button \"{wanted}\"");
                else Fail($"no button \"{wanted}\"; there are: {string.Join(" | ", Buttons().Select(b => Words(b)))}");
                return;
            }
            var at = found.GetViewport().GetFinalTransform() * found.GetGlobalTransformWithCanvas() * (found.Size / 2);
            GD.Print($"pad click \"{wanted}\" at {at.X:0},{at.Y:0}");
            Input.ParseInputEvent(new InputEventMouseMotion { Position = at, GlobalPosition = at });
            // what the mouse is over says why a click does nothing
            _steps.Enqueue(() => { var over = found.GetViewport().GuiGetHoveredControl(); if (over != found) GD.Print($"pad hovered: {(over is null ? "nothing" : over.GetPath())}, wanted {found.GetPath()}"); });
            _steps.Enqueue(() => { Input.ParseInputEvent(new InputEventMouseButton { ButtonIndex = MouseButton.Left, Pressed = true, Position = at, GlobalPosition = at }); _wait = Tap; });
            _steps.Enqueue(() => { Input.ParseInputEvent(new InputEventMouseButton { ButtonIndex = MouseButton.Left, Pressed = false, Position = at, GlobalPosition = at }); _wait = Gap * 2; });
            _steps.Enqueue(Focus);
        }

        private static void Axis(JoyAxis axis, double value) =>
            Input.ParseInputEvent(new InputEventJoypadMotion { Device = 0, Axis = axis, AxisValue = (float)value });

        private void Send(string name, bool down)
        {
            if (name is "lt" or "rt")
            {
                Axis(name == "lt" ? JoyAxis.TriggerLeft : JoyAxis.TriggerRight, down ? 1 : 0);
                return;
            }
            var button = name switch
            {
                "a" => JoyButton.A, "b" => JoyButton.B, "x" => JoyButton.X, "y" => JoyButton.Y,
                "lb" => JoyButton.LeftShoulder, "rb" => JoyButton.RightShoulder, "view" => JoyButton.Back, "start" => JoyButton.Start,
                "ls" => JoyButton.LeftStick, "rs" => JoyButton.RightStick, "up" => JoyButton.DpadUp, "down" => JoyButton.DpadDown,
                "left" => JoyButton.DpadLeft, "right" => JoyButton.DpadRight,
                _ => JoyButton.Invalid,
            };
            if (button == JoyButton.Invalid) Fail("unknown button " + name);
            else Input.ParseInputEvent(new InputEventJoypadButton { Device = 0, ButtonIndex = button, Pressed = down });
        }

        private void Focus() => GD.Print($"pad   -> {State()} | {Describe(GetViewport().GuiGetFocusOwner())}");

        private string State() =>
            $"title {main._hud?.Title is not null}, menu {main._hud?.MenuPlace ?? "-"}, driving {main._driving}, at {main.FocusX:0},{main.FocusY:0}";

        private string Describe(Control? focus)
        {
            if (focus is null) return "no focus";
            var words = new List<string>();
            foreach (var node in Tree(focus))
                if (TextOf(node) is { Length: > 0 } word) words.Add(word);
            var at = focus.GetGlobalRect();
            var on = new Rect2(Vector2.Zero, GetViewport().GetVisibleRect().Size).Intersects(at);
            var name = words.Count > 0 ? string.Join(" / ", words.Take(3)) : focus.AccessibilityName;
            return $"{focus.GetType().Name} \"{name.ReplaceLineEndings(" ")}\" at {at.Position.X:0},{at.Position.Y:0}{(on ? "" : " OFFSCREEN")}";
        }

        private void Shot(string name)
        {
            if (shots is null || DisplayServer.GetName() == "headless") return;
            Directory.CreateDirectory(shots);
            GetViewport().GetTexture().GetImage().SavePng(Path.Combine(shots, name + ".png"));
            GD.Print("pad shot " + name);
        }
    }
}
