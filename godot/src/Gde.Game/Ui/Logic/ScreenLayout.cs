using Gde.Settings;

namespace Gde.Ui;

/// <summary>How the interface fits a screen, from a phone to an ultrawide (uiscale.js, hudlook.js).</summary>
public static class ScreenLayout
{
    /// <summary>The design size in project.godot; the engine stretches it to the window.</summary>
    public const double DesignWidth = 1920, DesignHeight = 1080;

    /// <summary>A menu is never wider than the design: on a wider screen it stands in the middle.</summary>
    public const double MaxStageWidth = DesignWidth;

    /// <summary>
    /// Where a menu stands on a screen of this many design units: at least <paramref name="minWide"/> by
    /// <paramref name="minHigh"/> (else scaled down), at most <see cref="MaxStageWidth"/> wide.
    /// </summary>
    public static (double Scale, double Left, double Width, double Height) Stage(double width, double height, double minWide, double minHigh)
    {
        if (width <= 0 || height <= 0) return (1, 0, 0, 0);
        var scale = Math.Min(1, Math.Min(width / minWide, height / minHigh));
        var wide = Math.Min(width / scale, MaxStageWidth);
        return (scale, (width - wide * scale) / 2, wide, height / scale);
    }

    /// <summary>The smallest font in the theme and the smallest text that may reach the screen, in pixels.</summary>
    public const int MinFont = 16, ReadablePixels = 13;

    private const double EdgeMin = 24, EdgeMax = 64, UltraFrom = 2.0, UltraMax = 96;

    /// <summary>
    /// Where a line starts that hangs centred under a box against the left screen edge: a long one grows to the
    /// right instead of past the edge.
    /// </summary>
    public static float UnderMapLeft(float box, float width) => Math.Max(0, (box - width) / 2);

    /// <summary>The content scale factor: the player's size, never so small that the smallest text is unreadable.</summary>
    public static double ContentFactor(double width, double height, double user)
    {
        var stretch = Stretch(width, height);
        return user * Math.Max(1, (double)ReadablePixels / MinFont / stretch);
    }

    /// <summary>Pixels on screen per design unit, with the player's size in it.</summary>
    public static double Scale(double width, double height, double user) => Stretch(width, height) * ContentFactor(width, height, user);

    /// <summary>The most the text grows where fewer than <see cref="RoomyUnits"/> design units fit under each other.</summary>
    public const double CrampedTextFactor = 1.5, RoomyUnits = 1000;

    /// <summary>
    /// The text size of the setting as this window can show it: in a small window the interface is already scaled
    /// up, and twice the text on top of that pushes headings, hints and cards off the screen.
    /// </summary>
    public static double TextFactor(double width, double height, double user, double wanted) =>
        width >= 320 && height >= 240 && height / Scale(width, height, user) < RoomyUnits ? Math.Min(wanted, CrampedTextFactor) : wanted;

    private static double Stretch(double width, double height) =>
        width >= 320 && height >= 240 ? Math.Min(width / DesignWidth, height / DesignHeight) : 1;

    /// <summary>The distance of the HUD to the screen edge, in design units.</summary>
    public static double HudEdge(double width, double height, double scale)
    {
        var shortSide = Math.Min(width, height);
        return shortSide > 0 && scale > 0 ? Math.Round(Math.Clamp(shortSide * 0.05 / Math.Max(0.5, scale), EdgeMin, EdgeMax)) : EdgeMin;
    }

    /// <summary>What the player asks for on top of the edge, and an ultrawide screen by itself.</summary>
    public static double HudExtra(double width, double height, double scale, HudMargin margin, bool autoWide)
    {
        double extra = margin switch { HudMargin.Wide => 24, HudMargin.Extra => 56, _ => 0 };
        if (autoWide && height > 0 && width / height > UltraFrom)
            extra += Math.Round(Math.Min(UltraMax, (width / height - UltraFrom) * 0.25 * height / Math.Max(0.5, scale)));
        return extra;
    }

    /// <summary>The unusable rim of the window (notch, rounded corners) in pixels, from the safe area of the display.</summary>
    public static (double Left, double Top, double Right, double Bottom) Insets(
        (double X, double Y, double Width, double Height) window, (double X, double Y, double Width, double Height) safe)
    {
        if (window.Width <= 0 || window.Height <= 0 || safe.Width <= 0 || safe.Height <= 0) return default;
        // more than a tenth of the window is not a notch but a window partly off the screen
        static double Rim(double value, double size) => Math.Clamp(value, 0, size * 0.1);
        return (Rim(safe.X - window.X, window.Width), Rim(safe.Y - window.Y, window.Height),
            Rim(window.X + window.Width - safe.X - safe.Width, window.Width), Rim(window.Y + window.Height - safe.Y - safe.Height, window.Height));
    }
}
