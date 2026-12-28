namespace Gde.Ui;

/// <summary>Flying high (flightview.js): the haze that is right at street level would hide the whole world from the air.</summary>
public static class FlightView
{
    public const double EnterMetres = 40, FullMetres = 220, ThinnestShare = 0.3;

    /// <summary>0 near the ground, 1 high up.</summary>
    public static double Blend(double height)
    {
        if (!double.IsFinite(height)) return 0;
        var t = Math.Clamp((height - EnterMetres) / (FullMetres - EnterMetres), 0, 1);
        return t * t * (3 - 2 * t);
    }

    /// <summary>What is left of the fog density at this height above the ground.</summary>
    public static double Haze(double height) => 1 - (1 - ThinnestShare) * Blend(height);
}
