using Gde.Environment;

namespace Gde.Ui;

/// <summary>The clock time in the evening at which the sun stands low and warm over Groningen.</summary>
public static class GoldenHour
{
    public const double Elevation = 8;

    /// <summary>The evening hour at which the sun comes down to <see cref="Elevation"/> degrees on this day.</summary>
    public static double Evening(double declinationDegrees)
    {
        // highest around 13:37 summer time, so between then and midnight it only goes down
        double high = 13.6, low = 23.9;
        for (var i = 0; i < 24; i++)
        {
            var middle = (high + low) / 2;
            if (Sun.ElevationDegrees(middle, declinationDegrees) > Elevation) high = middle;
            else low = middle;
        }
        return (high + low) / 2;
    }
}
