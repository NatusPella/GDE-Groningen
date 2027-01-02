using Gde.Ui;
using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// On a phone every button is at least a finger high and wide (<see cref="TouchSpace.Tap"/>): one design unit there is
/// one pixel of a 420 dpi screen, so what is comfortable for a mouse is a few millimetres under a finger.
/// </summary>
public static class FingerButtons
{
    public static void Watch(SceneTree tree) => tree.NodeAdded += Added;

    private static void Added(Node node)
    {
        if (node is BaseButton button) Callable.From(() => Grow(button)).CallDeferred();
    }

    // after the screen that made it has set its own sizes
    private static void Grow(BaseButton button)
    {
        if (!GodotObject.IsInstanceValid(button)) return;
        var size = button.CustomMinimumSize;
        button.CustomMinimumSize = new Vector2(Math.Max(size.X, TouchSpace.Tap), Math.Max(size.Y, TouchSpace.Tap));
    }
}
