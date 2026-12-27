using Gde.Core;
using Gde.Environment;

namespace Gde.Services;

/// <summary>What stands in front of the stadium: supporters in green and white, a flag for each group and a snack stall.</summary>
public readonly record struct MatchdayPlan(int Supporters, int Flags, bool Stall);

/// <summary>
/// The home match of the made-up city club (game/js/vignetten.js, fansjaal.js): every other Saturday. It follows from
/// the day and the hour alone, so every screen shows the same without anything on the line.
/// </summary>
public static class Matchday
{
    public const double Kickoff = 18;
    public const int MaxSupporters = 18, MaxFlags = 5;
    /// <summary>The square in front of the Euroborg, in the world frame of the game.</summary>
    public static readonly WorldPos Square = new(1804.3, 1458.1 - 78);

    public static bool Home(int day) => Calendar.WeekdayOf(day) == 6 && (int)Math.Floor((day - 2) / 7.0) % 2 == 0;

    public static MatchdayPlan? Plan(int day, double hour)
    {
        if (!Home(day) || !(hour >= Kickoff - 4 && hour < Kickoff + 4.25)) return null;
        double share;
        if (hour < Kickoff) share = Smooth(Kickoff - 3.8, Kickoff - 1.6, hour) * (1 - 0.5 * Smooth(Kickoff - 0.8, Kickoff, hour));
        else if (hour < Kickoff + 1.75) share = 0.18;
        else share = 1 - Smooth(Kickoff + 1.9, Kickoff + 4.1, hour);
        var supporters = (int)Math.Round(MaxSupporters * share);
        return supporters <= 0 ? null : new MatchdayPlan(supporters, Math.Min(MaxFlags, (supporters + 3) / 4), true);
    }

    /// <summary>Where supporter <paramref name="index"/> stands from the square, in groups of four facing each other.</summary>
    public static (double X, double Y, double Heading) Spot(int index)
    {
        var group = index / 4;
        var around = group * 2.17 + 0.5;
        var turn = index % 4 * Math.PI / 2 + group;
        return (Math.Cos(around) * (7 + group * 3.2) + Math.Cos(turn) * 1.3,
            Math.Sin(around) * (7 + group * 3.2) + Math.Sin(turn) * 1.3, turn + Math.PI);
    }

    private static double Smooth(double from, double to, double value)
    {
        var t = Math.Clamp((value - from) / (to - from), 0, 1);
        return t * t * (3 - 2 * t);
    }
}
