namespace Gde.Ui;

/// <summary>
/// The name above another player (game/js/multiplayerlabels.js): its letters stay between a floor and a ceiling on screen,
/// however near or far they are, and a very long name is cut off.
/// </summary>
public static class LabelScale
{
    public const double MinPixels = 15, MaxPixels = 21;
    public const int MaxLetters = 20;

    /// <summary>Factor on a label whose letters are <paramref name="height"/> metres tall at scale 1.</summary>
    public static double Factor(double distance, double fovDegrees, double screenHeight, double height)
    {
        if (!(distance > 0) || !(fovDegrees is > 0 and < 180) || !(screenHeight > 0) || !(height > 0)) return 1;
        var letters = height * screenHeight / (2 * Math.Max(0.05, distance) * Math.Tan(fovDegrees * Math.PI / 360));
        return Math.Clamp(letters, MinPixels, MaxPixels) / letters;
    }

    /// <summary>The largest letters of a name that stands over a place, as a share of the screen height.</summary>
    public const double MarkerShare = 0.04;

    /// <summary>Factor, never above 1, that keeps such a name from filling the screen close by.</summary>
    public static double Marker(double distance, double fovDegrees, double screenHeight, double height)
    {
        if (!(distance >= 0) || !(fovDegrees is > 0 and < 180) || !(screenHeight > 0) || !(height > 0)) return 1;
        var letters = height * screenHeight / (2 * Math.Max(0.05, distance) * Math.Tan(fovDegrees * Math.PI / 360));
        return Math.Min(1, MarkerShare * screenHeight / letters);
    }

    public static string Short(string name) => name.Length <= MaxLetters ? name : name[..(MaxLetters - 1)] + "…";
}
