namespace Gde.Vehicles;

/// <summary>
/// The windscreen wipers: how fast they go follows from the rain alone and where they are from the clock, so every screen
/// has them at the same speed and whoever wants to hear them (<see cref="Period"/>, <see cref="Sweep"/>, <see cref="Stroke"/>) asks the same.
/// </summary>
public static class Wipers
{
    /// <summary>Less rain than this and they stay parked.</summary>
    public const double Dry = 0.05;

    /// <summary>Seconds of one stroke there and back, or 0 when parked. Three speeds, as on the stalk of a car.</summary>
    public static double Period(double rain) => rain < Dry ? 0 : rain < 0.3 ? 2.4 : rain < 0.65 ? 1.4 : 0.9;

    /// <summary>Where the blades are: 0 parked at the bottom of the screen, 1 at the far end of the stroke.</summary>
    public static double Sweep(double rain, double seconds) =>
        Period(rain) is > 0 and var period ? 0.5 - 0.5 * Math.Cos(2 * Math.PI * (seconds % period) / period) : 0;

    /// <summary>
    /// The stroke under way, up and down in turn, or -1 when parked: a sound plays once each time this changes, which is
    /// when the blades turn round.
    /// </summary>
    public static long Stroke(double rain, double seconds) => Period(rain) is > 0 and var period ? (long)(seconds / (period / 2)) : -1;
}
