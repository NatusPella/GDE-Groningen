using Godot;

namespace Gde.Game;

/// <summary>
/// The only place that captures the mouse. The game says what it wants (Capture or Release); the mouse is really captured
/// only in a run of a player and while the window has the focus. Losing the focus frees it, a click takes it back.
/// A scripted run (MouseRules, or GDE_NO_MOUSE=1) never captures and its window takes no focus.
/// </summary>
public partial class MouseGrab : Node
{
    private static bool? _automated;

    public static bool Wanted { get; private set; }

    /// <summary>A finger needs the pointer where it taps: nothing is captured then.</summary>
    public static Func<bool> Touching { get; set; } = static () => false;

    public static bool Automated => _automated ??= DisplayServer.GetName() == "headless" || OS.HasFeature("movie")
        || Gde.Ui.MouseRules.Automated(OS.GetCmdlineUserArgs(), OS.GetCmdlineArgs(), OS.GetEnvironment("GDE_NO_MOUSE"));

    /// <summary>Whether mouse movement and buttons belong to the game. A scripted run goes by what the game wants.</summary>
    public static bool Looking => Automated ? Wanted : Godot.Input.MouseMode == Godot.Input.MouseModeEnum.Captured;

    private static bool Mobile => OS.HasFeature("mobile");

    public static void Install(Node owner)
    {
        if (Automated && DisplayServer.GetName() != "headless") DisplayServer.WindowSetFlag(DisplayServer.WindowFlags.NoFocus, true);
        owner.AddChild(new MouseGrab { ProcessMode = ProcessModeEnum.Always });
    }

    public static void Capture() => Set(true);

    public static void Release() => Set(false);

    public static void Set(bool wanted)
    {
        Wanted = wanted;
        if (Automated) return;
        if (!wanted || Touching()) Godot.Input.MouseMode = Godot.Input.MouseModeEnum.Visible;
        else if (Mobile || DisplayServer.WindowIsFocused()) Godot.Input.MouseMode = Godot.Input.MouseModeEnum.Captured;
    }

    public override void _Notification(int what)
    {
        if (what == NotificationApplicationFocusOut && !Automated && !Mobile && Wanted)
            Godot.Input.MouseMode = Godot.Input.MouseModeEnum.Visible;
    }

    public override void _Input(InputEvent happened)
    {
        if (Automated || Mobile || !Wanted || Godot.Input.MouseMode == Godot.Input.MouseModeEnum.Captured) return;
        if (happened is not InputEventMouseButton { Pressed: true, ButtonIndex: MouseButton.Left }) return;
        Godot.Input.MouseMode = Godot.Input.MouseModeEnum.Captured;
        // this click only takes the mouse back, it does nothing in the game
        GetViewport().SetInputAsHandled();
    }
}
