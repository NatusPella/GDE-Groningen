namespace Gde.Ui;

/// <summary>What a haul already works out, made visible (freighthud.js): how tight the deadline is and the legs of a long ride.</summary>
public static class FreightTrip
{
    public const double TightFrom = 0.2, LongestLeg = 35 * 60;

    public enum State { Roomy, Tight, Late }

    public static (State State, int Minutes) Urgency(double deadline, double elapsed)
    {
        var over = deadline - Math.Max(0, elapsed);
        var minutes = Math.Max(1, (int)Math.Ceiling(Math.Abs(over) / 60));
        return (over < 0 ? State.Late : over <= deadline * TightFrom ? State.Tight : State.Roomy, minutes);
    }

    /// <summary>The leg you are on of equal legs of at most 35 minutes; 1 of 1 for a short ride.</summary>
    public static (int Now, int Of) Leg(double driving, double driven)
    {
        var count = Math.Max(1, (int)Math.Ceiling(driving / LongestLeg));
        return (Math.Min(count, (int)(Math.Max(0, driven) / (Math.Max(1, driving) / count)) + 1), count);
    }
}
