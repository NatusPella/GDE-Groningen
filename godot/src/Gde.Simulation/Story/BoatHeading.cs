namespace Gde.Story;

/// <summary>Which way a boat of a mission lies (heistboot.js): the way asked for, or else the nearest way with open water ahead.</summary>
public static class BoatHeading
{
    private const double Ahead = 30, Step = 3;

    public static double Pick(double x, double y, double wanted, Func<double, double, bool> water)
    {
        for (var turn = 0; turn <= 6; turn++)
            foreach (var side in (ReadOnlySpan<int>)[1, -1])
            {
                var heading = wanted + side * turn * Math.PI / 6;
                if (Open(x, y, heading, water)) return heading;
                if (turn is 0 or 6) break;
            }
        return wanted;
    }

    private static bool Open(double x, double y, double heading, Func<double, double, bool> water)
    {
        double cos = Math.Cos(heading), sin = Math.Sin(heading);
        for (var d = 0.0; d <= Ahead; d += Step)
            if (!water(x + cos * d, y + sin * d)) return false;
        return true;
    }
}
