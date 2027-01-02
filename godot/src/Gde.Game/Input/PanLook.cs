namespace Gde.Game.Controls;

/// <summary>
/// A two finger swipe on a trackpad as the mouse motion that looks the same way. On macOS the engine reports the swipe
/// as a pan gesture that runs against the fingers (natural scrolling) in steps of about 33 points.
/// </summary>
public static class PanLook
{
    /// <summary>Mouse pixels per unit of the gesture: a swipe of 100 points turns about 20 degrees.</summary>
    public const float Pixels = 40;

    public static (float X, float Y) AsMouse(float panX, float panY) => (-panX * Pixels, -panY * Pixels);
}
