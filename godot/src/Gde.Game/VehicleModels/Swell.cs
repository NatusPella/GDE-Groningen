namespace Gde.Game.VehicleModels;

/// <summary>How a hull lies on the waves: metres up, and the angles in radians (bow up and port up are positive).</summary>
public readonly record struct Float(float Heave, float Pitch, float Roll);

/// <summary>
/// The low swell that water.gdshader draws, here for what floats on it: the same formula on the same clock
/// (gde_wave_time). Only what is drawn moves; the simulation keeps a boat level.
/// </summary>
public static class Swell
{
    /// <summary>The waves repeat after this many seconds, so the clock can wrap without a jump.</summary>
    public const double Period = 20 * Math.PI;

    // the hull is stiffer and slower than a float, but the tilt of so low a wave hardly shows without help
    private const float TiltGain = 2.2f;

    public static float Height(double x, double y, double time, double rain) =>
        (float)((Math.Sin(x * 0.55 + y * 0.3 + time * 1.4) + Math.Sin(x * -0.25 + y * 0.7 + time * 1.1)) * 0.5
            * (0.06 + 0.04 * Math.Clamp(rain, 0, 1)));

    /// <param name="heading">Radians, x east, y south.</param>
    public static Float Under(double x, double y, double heading, double halfLength, double halfBeam, double time, double rain)
    {
        double c = Math.Cos(heading), s = Math.Sin(heading);
        // port is to the left of the bow: (s, -c) with y south
        float bow = Height(x + c * halfLength, y + s * halfLength, time, rain), stern = Height(x - c * halfLength, y - s * halfLength, time, rain);
        float port = Height(x + s * halfBeam, y - c * halfBeam, time, rain), star = Height(x - s * halfBeam, y + c * halfBeam, time, rain);
        return new Float((bow + stern + port + star) / 4,
            MathF.Atan((bow - stern) / (float)(2 * halfLength)) * TiltGain,
            MathF.Atan((port - star) / (float)(2 * halfBeam)) * TiltGain);
    }
}
