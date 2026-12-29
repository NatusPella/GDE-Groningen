namespace Gde.Ui;

/// <summary>The column of light on a goal (game/js/markerlook.js): slim close by, wide and tall enough to find from far off.</summary>
public static class MarkerLook
{
    /// <summary>Width in metres at a distance.</summary>
    public static double Width(double distance) => Math.Clamp(distance / 25, 1.2, 10);

    /// <summary>Height in metres: above the roofline, higher the further you are.</summary>
    public static double Height(double distance) => Math.Clamp(distance * 0.3, 28, 140);
}
