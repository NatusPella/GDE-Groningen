namespace Gde.Vehicles;

/// <summary>
/// A free run-up for an aircraft that is put down (game/js/planeclear.js): the wanted heading stays when nothing stands
/// in the way, else the heading with the longest free run. A ditch is no obstacle, a building or open water is.
/// </summary>
public static class PlaneClear
{
    /// <summary>Metres a take-off needs on a bad summer day, with room to spare.</summary>
    public const double Needed = 250;
    private const double Step = 5, HalfSpan = 6;
    private const int Headings = 16;

    /// <summary>Metres free along a heading, at most <see cref="Needed"/>.</summary>
    public static double Run(double x, double y, double heading, Func<double, double, bool> blocked)
    {
        var (c, s) = (Math.Cos(heading), Math.Sin(heading));
        for (var d = Step; d <= Needed; d += Step)
            for (var w = -HalfSpan; w <= HalfSpan; w += HalfSpan)
                if (blocked(x + c * d - s * w, y + s * d + c * w)) return d - Step;
        return Needed;
    }

    public static double Heading(double x, double y, double wanted, Func<double, double, bool> blocked)
    {
        var (best, free) = (wanted, Run(x, y, wanted, blocked));
        for (var i = 1; i < Headings && free < Needed; i++)
        {
            // nearest to the wanted heading first: 1 right, 1 left, 2 right, ...
            var heading = wanted + (i + 1) / 2 * (i % 2 == 1 ? 1 : -1) * 2 * Math.PI / Headings;
            var run = Run(x, y, heading, blocked);
            if (run > free) (best, free) = (heading, run);
        }
        return best;
    }
}
