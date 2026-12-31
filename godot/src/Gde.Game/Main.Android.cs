using Godot;

namespace Gde.Game;

/// <summary>What only a phone needs: the back button, and saving when the app is left.</summary>
public partial class Main
{
    // the back button does what Escape does: closes what is open, else the pause menu
    private static void GoBack()
    {
        foreach (var down in (ReadOnlySpan<bool>)[true, false])
            Input.ParseInputEvent(new InputEventKey { Keycode = Key.Escape, PhysicalKeycode = Key.Escape, Pressed = down });
    }
}
