using Godot;

namespace Gde.Game.Controls;

/// <summary>The one place that takes the mouse, so that a scripted pad run (--pad) can leave it with the person at the computer.</summary>
public static class MouseCapture
{
    public static bool Off { get; set; }

    public static void Take() => Godot.Input.MouseMode = Off ? Godot.Input.MouseModeEnum.Visible : Godot.Input.MouseModeEnum.Captured;
}
