using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Controls;

/// <summary>
/// The one place the game reads input. Fills the engine's input map from the profile, follows which device is in
/// use, shapes the sticks, keeps tap-to-hold state and drives the vibration. Add it before any node that reads it.
/// </summary>
public partial class GameInput : Node
{
    private const string Prefix = "gde_";
    private const float TriggerEdge = 0.5f;
    private const double LookYawRate = 2.6, LookPitchRate = 1.8, MouseRadians = 0.003;

    private readonly string _file;
    private readonly DeviceTracker _tracker = new();
    private readonly Vibration _vibration;
    private readonly HashSet<string> _latched = [];
    private readonly bool[] _triggerDown = new bool[2];
    private ulong _triggerEdge, _triggerSeen;
    private Action<InputCode?>? _capture;
    private InputDevice _captureDevice;
    private int _pad;
    private PadLayout _installed;
    private bool _suppressed;
    private double _roughStrong, _roughWeak;

    /// <summary>The input of the player at this computer: one per process, set when it enters the tree.</summary>
    public static GameInput Shared { get; private set; } = null!;

    public InputProfile Profile { get; }
    public Glyphs Glyphs { get; }
    public InputDevice Device => _tracker.Current;

    /// <summary>"Aanraakbediening": Aan keeps the buttons and their words whatever is used, Uit never shows them.</summary>
    public Gde.Settings.TouchMode TouchChoice
    {
        get => _touchChoice;
        set
        {
            if (value == _touchChoice) return;
            _touchChoice = value;
            Changed?.Invoke();
        }
    }

    private Gde.Settings.TouchMode _touchChoice;
    // the last thing used was a finger; a phone starts that way
    private bool _finger = OS.HasFeature("mobile");

    /// <summary>A desktop run that plays fingers with the mouse (--touch): the mouse then does not take over.</summary>
    public bool Pretend
    {
        get => _pretend;
        set
        {
            _pretend = value;
            if (value) Finger(true);
        }
    }

    private bool _pretend;

    public bool Touching => TouchChoice != Gde.Settings.TouchMode.Off && (_finger || TouchChoice == Gde.Settings.TouchMode.On);

    private void Finger(bool used)
    {
        if (used == _finger) return;
        var was = Touching;
        _finger = used;
        if (was != Touching) Changed?.Invoke();
    }

    /// <summary>The setting "Beweging beperken": no vibration either.</summary>
    public bool ReduceMotion { get; set; }

    /// <summary>Hints or bindings changed: redraw what shows a key.</summary>
    public event Action? Changed;

    /// <summary>The pad in use was unplugged; the game should pause.</summary>
    public event Action? PadLost;

    /// <summary>True while a menu or screen is open: gameplay reads nothing, vibration stops.</summary>
    public bool Suppressed
    {
        get => _suppressed;
        set
        {
            if (_suppressed == value) return;
            _suppressed = value;
            if (value) Release();
        }
    }

    public GameInput() : this(GamePaths.DataSource("input"), ProjectSettings.GlobalizePath("user://input.json")) { }

    public GameInput(string data, string file)
    {
        _file = file;
        var catalog = ActionCatalog.Parse(File.ReadAllText(Path.Combine(data, "actions.json")));
        _vibration = new Vibration(File.ReadAllText(Path.Combine(data, "haptics.json")));
        Profile = new InputProfile(catalog);
        Glyphs = new Glyphs(Profile.Bindings,
            () => Profile.Options.Hints switch { HintSource.Keys => InputDevice.Keyboard, HintSource.Pad => InputDevice.Pad, _ => Device },
            CurrentLayout)
        { LocalLetter = LocalLetter, Touching = () => Touching };
        ProcessMode = ProcessModeEnum.Always;
    }

    public override void _Ready()
    {
        Shared = this;
        Profile.Load(_file);
        Install();
        Input.Singleton.JoyConnectionChanged += OnPadChange;
        // the window hears every event before any screen can swallow it, so the hints always follow the device
        GetTree().Root.WindowInput += Track;
    }

    public override void _ExitTree()
    {
        Input.Singleton.JoyConnectionChanged -= OnPadChange;
        GetTree().Root.WindowInput -= Track;
        Release();
    }

    /// <summary>The file was replaced by an import.</summary>
    public void Reload()
    {
        Profile.Load(_file);
        Install();
        Release();
        Changed?.Invoke();
    }

    /// <summary>Call after changing bindings or options.</summary>
    public void Apply()
    {
        Profile.Options.Clean();
        Install();
        Release();
        try
        {
            Profile.Save(_file);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // the choice still counts for this run
            GD.PushError($"input profile not saved {_file}: {e.GetType().Name} {e.Message}");
        }
        Changed?.Invoke();
    }

    // ---- reading ----------------------------------------------------------------------------------

    public static StringName ActionName(string action) => Prefix + action;

    /// <summary>The word on a key cap: what the pad shows for the action while a pad is in use, else <paramref name="keys"/>.</summary>
    public static string Cap(string action, string keys, Func<string, string> words) =>
        Shared is { } input && (input.Touching || input.Glyphs.Device == InputDevice.Pad) && input.Glyphs.Of(action) is { } glyph ? Controls.Glyphs.Word(glyph, words) : keys;

    public bool Held(string action)
    {
        if (_suppressed) return false;
        if (StickStrength(action) > 0.35) return true;
        var def = Profile.Bindings.Catalog.Find(action);
        return def is not null && Profile.Options.Latched(def.Latch) ? _latched.Contains(action) : Input.IsActionPressed(ActionName(action));
    }

    /// <summary>0 to 1; analog for triggers.</summary>
    public double Strength(string action) => _suppressed ? 0 : Math.Max(Input.GetActionStrength(ActionName(action)), StickStrength(action));

    // boats and aircraft steer with the left stick; it has no code of its own in the bindings
    private double StickStrength(string action) => _suppressed || Device != InputDevice.Pad ? 0 : action switch
    {
        "air_left" => Math.Max(0, -LeftStick().X),
        "air_right" => Math.Max(0, LeftStick().X),
        // pulling the stick back is the down arrow, as on a flight stick; a little slant while steering does nothing
        "craft_up" => LeftStick().Y < -0.5 ? -LeftStick().Y : 0,
        "craft_down" => LeftStick().Y > 0.5 ? LeftStick().Y : 0,
        _ => 0,
    };

    /// <summary>For _UnhandledInput: this event is the start of a press.</summary>
    public bool Pressed(InputEvent happened, string action) =>
        happened is InputEventJoypadMotion motion
            ? Edge(motion) && happened.IsAction(ActionName(action))
            : happened.IsActionPressed(ActionName(action));

    public bool Released(InputEvent happened, string action) => happened.IsActionReleased(ActionName(action));

    /// <summary>Walking: side (right is positive) and forward, keys or left stick.</summary>
    public (double Side, double Forward) Move()
    {
        double side = (Held("foot_right") ? 1 : 0) - (Held("foot_left") ? 1 : 0), forward = (Held("foot_forward") ? 1 : 0) - (Held("foot_back") ? 1 : 0);
        if (side != 0 || forward != 0 || _suppressed) return (side, forward);
        var (x, y) = LeftStick();
        return (x, -y);
    }

    /// <summary>Driving: throttle -1 (brake, reverse) to 1, steer -1 (left) to 1, handbrake.</summary>
    public (double Throttle, double Steer, double Handbrake) Drive()
    {
        var steer = Strength("vehicle_right") - Strength("vehicle_left");
        if (steer == 0 && !_suppressed) steer = Feel.Steer(LeftStick().X, Profile.Options.SteerCurve);
        return (Strength("vehicle_gas") - Strength("vehicle_brake"), steer, Held("vehicle_handbrake") ? 1 : 0);
    }

    public (double X, double Y) LeftStick() => Stick(JoyAxis.LeftX, JoyAxis.LeftY);

    public (double X, double Y) RightStick() => Stick(JoyAxis.RightX, JoyAxis.RightY);

    /// <summary>Camera turn from the right stick for this frame.</summary>
    public (double Yaw, double Pitch) Look(double delta)
    {
        if (_suppressed) return default;
        var (x, y) = RightStick();
        var o = Profile.Options;
        var flip = o.InvertY ^ o.InvertPadY ? -1 : 1;
        return (-x * LookYawRate * o.LookSensitivity * delta, y * flip * LookPitchRate * o.LookSensitivity * delta);
    }

    /// <summary>Camera turn from a mouse movement.</summary>
    public (double Yaw, double Pitch) Look(InputEventMouseMotion motion)
    {
        var o = Profile.Options;
        return (-motion.Relative.X * MouseRadians * o.MouseSensitivity, motion.Relative.Y * MouseRadians * o.MouseSensitivity * (o.InvertY ? -1 : 1));
    }

    private (double X, double Y) Stick(JoyAxis x, JoyAxis y) =>
        Feel.Stick(Input.GetJoyAxis(_pad, x), Input.GetJoyAxis(_pad, y), Profile.Options.Deadzone);

    // ---- vibration --------------------------------------------------------------------------------

    /// <summary>A jolt from haptics.json (impact, shot, melee, enter, money, pass, fail, ...), k from 0 to 1.</summary>
    public void Shake(string name, double k = 0.5)
    {
        if (Device == InputDevice.Pad && !_suppressed) _vibration.Event(name, k, Now);
    }

    /// <summary>A continuous source for this frame (rough ground, rotor, drift); the strongest one wins.</summary>
    public void Rough(double strong, double weak)
    {
        _roughStrong = Math.Max(_roughStrong, strong);
        _roughWeak = Math.Max(_roughWeak, weak);
    }

    public void Heartbeat(int stars, double delta)
    {
        if (Device == InputDevice.Pad && !_suppressed) _vibration.Heartbeat(stars, delta, Now);
    }

    public override void _Process(double delta)
    {
        var scale = Device == InputDevice.Pad && !_suppressed && !ReduceMotion ? Profile.Options.RumbleScale : 0;
        var effect = _vibration.Update(_roughStrong, _roughWeak, scale, delta, Now, out var stop);
        (_roughStrong, _roughWeak) = (0, 0);
        if (stop) Input.StopJoyVibration(_pad);
        if (effect is { } e) Input.StartJoyVibration(_pad, (float)e.Weak, (float)e.Strong, (float)e.Seconds);
    }

    // ---- events -----------------------------------------------------------------------------------

    private static double Now => Time.GetTicksMsec() / 1000.0;

    public override void _Input(InputEvent happened)
    {
        if (happened is InputEventJoypadMotion moved) Edge(moved);
        if (_capture is not null)
        {
            Capture(happened);
            return;
        }
        if (_suppressed) return;
        foreach (var action in Profile.Bindings.Catalog.Actions)
            if (action.Latch != Latch.None && Profile.Options.Latched(action.Latch) && Pressed(happened, action.Id) && !_latched.Remove(action.Id))
                _latched.Add(action.Id);
    }

    // whether this event is where a trigger goes down. The screens hear an event before this node does, so
    // whoever asks first works it out.
    private bool Edge(InputEventJoypadMotion motion)
    {
        if (motion.Axis is not (JoyAxis.TriggerLeft or JoyAxis.TriggerRight)) return false;
        var id = motion.GetInstanceId();
        if (id != _triggerSeen)
        {
            _triggerSeen = id;
            var side = motion.Axis == JoyAxis.TriggerLeft ? 0 : 1;
            var down = motion.AxisValue > TriggerEdge;
            if (down && !_triggerDown[side]) _triggerEdge = id;
            _triggerDown[side] = down;
        }
        return id == _triggerEdge;
    }

    public override void _Notification(int what)
    {
        if (what == NotificationApplicationFocusOut) Release();
    }

    /// <summary>Drops tap-to-hold state and vibration.</summary>
    public void Release()
    {
        _latched.Clear();
        if (_vibration.Stop()) Input.StopJoyVibration(_pad);
    }

    private void Track(InputEvent happened)
    {
        // two fingers on a trackpad (macOS) are no mouse motion: while the mouse looks around, they look around too
        if (happened is InputEventPanGesture pan && MouseGrab.Looking)
        {
            var (x, y) = PanLook.AsMouse(pan.Delta.X, pan.Delta.Y);
            Input.ParseInputEvent(new InputEventMouseMotion { Relative = new Vector2(x, y), Position = pan.Position });
            return;
        }
        if (happened is InputEventScreenTouch or InputEventScreenDrag)
        {
            Finger(true);
            return;
        }
        // what the engine makes out of a finger, and the back button of a phone, say nothing about what is in the hand
        if (happened is InputEventMouse or InputEventKey && happened.Device == InputEvent.DeviceIdEmulation || Pretend && happened is InputEventMouse) return;
        if (happened is InputEventKey { Pressed: true } or InputEventMouseButton { Pressed: true } or InputEventJoypadButton { Pressed: true }
            || happened is InputEventJoypadMotion { AxisValue: > 0.45f or < -0.45f }) Finger(false);
        var switched = false;
        switch (happened)
        {
            case InputEventJoypadButton { Pressed: true }:
            case InputEventJoypadMotion motion when Math.Abs(motion.AxisValue) > 0.45f:
                var other = happened.Device != _pad;
                _pad = happened.Device;
                switched = _tracker.Pad(Now);
                if (other || CurrentLayout() != _installed)
                {
                    Install();
                    switched = true;
                }
                break;
            case InputEventKey { Pressed: true }:
            case InputEventMouseButton { Pressed: true, ButtonIndex: not (MouseButton.WheelUp or MouseButton.WheelDown) }:
                switched = _tracker.Keyboard(Now);
                break;
            case InputEventMouseButton { Pressed: true }:
                switched = _tracker.Mouse(Now);
                break;
            case InputEventMouseMotion moved:
                switched = _tracker.Mouse(Now, moved.Relative.Length());
                break;
        }
        if (!switched) return;
        if (Device != InputDevice.Pad && _vibration.Stop()) Input.StopJoyVibration(_pad);
        Changed?.Invoke();
    }

    private void OnPadChange(long device, bool connected)
    {
        if (connected || device != _pad) return;
        var inUse = Device == InputDevice.Pad;
        Release();
        _tracker.Keyboard(Now);
        Array.Clear(_triggerDown);
        Changed?.Invoke();
        if (inUse) PadLost?.Invoke();
    }

    // ---- rebinding --------------------------------------------------------------------------------

    public bool Capturing => _capture is not null;

    /// <summary>The next key or button of this device goes to done instead of the game; null means cancelled (Esc, Start).</summary>
    public void BeginCapture(InputDevice device, Action<InputCode?> done)
    {
        _captureDevice = device;
        _capture = done;
    }

    private void Capture(InputEvent happened)
    {
        var cancel = happened is InputEventKey { Pressed: true, PhysicalKeycode: Key.Escape } or InputEventJoypadButton { Pressed: true, ButtonIndex: JoyButton.Start }
            // asked for a keyboard key, B on a pad cannot be the answer: it is the way out
            || (_captureDevice != InputDevice.Pad && happened is InputEventJoypadButton { Pressed: true, ButtonIndex: JoyButton.B });
        var code = cancel ? null : CodeOf(happened);
        if (happened is not InputEventMouseMotion) GetViewport().SetInputAsHandled();
        if (!cancel && (code is null || code.Value.Device != _captureDevice)) return;
        var done = _capture!;
        _capture = null;
        done(code);
    }

    private InputCode? CodeOf(InputEvent happened) => happened switch
    {
        InputEventKey { Pressed: true, Echo: false } key => new InputCode(CodeKind.Key, (key.PhysicalKeycode != Key.None ? key.PhysicalKeycode : key.Keycode).ToString()),
        InputEventMouseButton { Pressed: true } mouse => mouse.ButtonIndex switch
        {
            MouseButton.WheelUp => new InputCode(CodeKind.Wheel, "Up"),
            MouseButton.WheelDown => new InputCode(CodeKind.Wheel, "Down"),
            var b => InputCode.Parse($"mouse:{b}"),
        },
        InputEventJoypadButton { Pressed: true } pad => PadName(pad.ButtonIndex) is { } n ? Logical(n) : null,
        InputEventJoypadMotion moved when Edge(moved) => Logical(moved.Axis == JoyAxis.TriggerLeft ? "lt" : "rt"),
        _ => null,
    };

    // bindings are stored as on a letter pad; a swapped pad exchanges the face buttons on the way in and out
    private InputCode Logical(string physical) => new(CodeKind.Pad, Glyphs.Physical(physical, CurrentLayout()));

    // ---- input map --------------------------------------------------------------------------------

    private static readonly (string Name, JoyButton Button)[] Buttons =
    [
        ("a", JoyButton.A), ("b", JoyButton.B), ("x", JoyButton.X), ("y", JoyButton.Y), ("lb", JoyButton.LeftShoulder), ("rb", JoyButton.RightShoulder),
        ("view", JoyButton.Back), ("start", JoyButton.Start), ("ls", JoyButton.LeftStick), ("rs", JoyButton.RightStick),
        ("up", JoyButton.DpadUp), ("down", JoyButton.DpadDown), ("left", JoyButton.DpadLeft), ("right", JoyButton.DpadRight),
    ];

    private static string? PadName(JoyButton button) => Buttons.FirstOrDefault(b => b.Button == button).Name;

    private PadLayout CurrentLayout() =>
        Profile.Options.Layout != PadLayout.Auto ? Profile.Options.Layout : Glyphs.Recognise(Input.GetJoyName(_pad));

    private static string LocalLetter(string physical)
    {
        // without a screen there is no keyboard layout to ask, and Android and iOS do not tell it
        if (!Enum.TryParse<Key>(physical, out var key) || DisplayServer.GetName() == "headless" || OS.HasFeature("mobile")) return physical;
        var local = DisplayServer.KeyboardGetKeycodeFromPhysical(key);
        return local is >= Key.A and <= Key.Z ? local.ToString() : physical;
    }

    private InputEvent? EventOf(InputCode code)
    {
        switch (code.Kind)
        {
            case CodeKind.Key:
                return Enum.TryParse<Key>(code.Name, out var key) ? new InputEventKey { PhysicalKeycode = key, Device = -1 } : null;
            case CodeKind.Mouse:
                return Enum.TryParse<MouseButton>(code.Name, out var mouse) ? new InputEventMouseButton { ButtonIndex = mouse, Device = -1 } : null;
            case CodeKind.Wheel:
                return new InputEventMouseButton { ButtonIndex = code.Name == "Up" ? MouseButton.WheelUp : MouseButton.WheelDown, Device = -1 };
            default:
                var name = Glyphs.Physical(code.Name, CurrentLayout());
                if (name is "lt" or "rt")
                    return new InputEventJoypadMotion { Axis = name == "lt" ? JoyAxis.TriggerLeft : JoyAxis.TriggerRight, AxisValue = 1, Device = -1 };
                return new InputEventJoypadButton { ButtonIndex = Buttons.First(b => b.Name == name).Button, Device = -1 };
        }
    }

    private void Install()
    {
        _installed = CurrentLayout();
        foreach (var action in Profile.Bindings.Catalog.Actions)
        {
            var name = ActionName(action.Id);
            if (!InputMap.HasAction(name)) InputMap.AddAction(name, 0.1f);
            InputMap.ActionEraseEvents(name);
            foreach (var device in (ReadOnlySpan<InputDevice>)[InputDevice.Keyboard, InputDevice.Pad])
                foreach (var code in Profile.Bindings.Of(action.Id, device))
                    if (EventOf(code) is { } happened) InputMap.ActionAddEvent(name, happened);
        }
        SetMenuEvents();
    }

    /// <summary>
    /// Lets the engine's focus navigation (buttons, lists) follow the menu actions. Its own pad buttons are replaced,
    /// so a pad with swapped letters confirms and goes back on the right places; the stick events stay.
    /// </summary>
    private void SetMenuEvents()
    {
        foreach (var (builtin, action) in MenuEvents)
        {
            foreach (var old in InputMap.ActionGetEvents(builtin))
                if (old is InputEventJoypadButton) InputMap.ActionEraseEvent(builtin, old);
            foreach (var happened in InputMap.ActionGetEvents(ActionName(action)))
                if (!InputMap.ActionHasEvent(builtin, happened)) InputMap.ActionAddEvent(builtin, happened);
        }
    }

    private static readonly (string Builtin, string Action)[] MenuEvents =
    [
        ("ui_accept", "menu_accept"), ("ui_cancel", "menu_cancel"), ("ui_up", "menu_up"),
        ("ui_down", "menu_down"), ("ui_left", "menu_left"), ("ui_right", "menu_right"),
    ];
}
