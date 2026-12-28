namespace Gde.Folk;

/// <summary>A member of a stag or hen party; the first one is who it is about.</summary>
public readonly record struct PartyMember(double X, double Y, double Heading, int Seed, bool Bride, int Theme);

/// <summary>
/// The parties of game/js/vrijgezellen.js: on Friday and Saturday a small group in the same silly clothes waddles over
/// the squares. A pure function of the calendar and the clock, so every player sees the same group at the same place.
/// All of them are adults.
/// </summary>
public static class StagParties
{
    public const int Themes = 3, Most = 2;
    private const double Pace = 0.9, Side = 1.1;

    // open squares: a loop that crosses no building
    private static readonly (double X, double Y, double Rx, double Ry)[] Squares = [(193, 10, 7, 12), (10, 256, 16, 9)];

    /// <summary>How much of a party day it is; weekday 0 is Sunday.</summary>
    public static double Weekend(int weekday, double hour) => weekday switch
    {
        5 or 6 => hour is >= 17 and < 24 ? 1 : hour is >= 13 and < 17 ? 0.5 : 0,
        0 => hour is >= 13 and < 18 ? 0.25 : 0,
        4 => hour is >= 19 and < 23 ? 0.2 : 0,
        _ => 0,
    };

    public static int Count(int day, int weekday, double hour)
    {
        var factor = Weekend(weekday, hour);
        if (factor <= 0) return 0;
        var count = 0;
        // a group stays a few hours: it does not vanish on the hour
        for (var i = 0; i < Most; i++)
            if (StreetFolk.Roll(day, (int)(hour / 4), i) < (i == 0 ? factor : factor >= 1 ? 0.6 : 0)) count++;
        return count;
    }

    /// <summary>The members of party <paramref name="party"/>; returns how many were written (4 or 5).</summary>
    public static int Members(int day, double daySeconds, int party, Span<PartyMember> into)
    {
        var square = Squares[(day + party) % Squares.Length];
        var theme = (int)(StreetFolk.Roll(day, 17, party) * Themes) % Themes;
        var size = 4 + (StreetFolk.Roll(day, 23, party) < 0.5 ? 0 : 1);
        var turn = daySeconds * Pace / Math.Max(square.Rx, square.Ry) + party * Math.PI;
        for (var i = 0; i < Math.Min(size, into.Length); i++)
        {
            var back = i <= 2 ? 0 : 0.09;
            var a = turn - back;
            double x = square.X + Math.Cos(a) * square.Rx, y = square.Y + Math.Sin(a) * square.Ry;
            double dx = -Math.Sin(a) * square.Rx, dy = Math.Cos(a) * square.Ry;
            var heading = Math.Atan2(dy, dx);
            var side = i == 0 ? 0 : (i % 2 == 1 ? Side : -Side) * (i <= 2 ? 1 : 1.7);
            // the waddle
            side += Math.Sin(daySeconds * 2.5 + i * 1.7) * 0.12;
            into[i] = new PartyMember(x - Math.Sin(heading) * side, y + Math.Cos(heading) * side, heading, 50_000 + day * 10 + party * 5 + i, i == 0, theme);
        }
        return Math.Min(size, into.Length);
    }

    /// <summary>A cheer every dozen seconds, not of all groups at once.</summary>
    public static bool Cheering(double daySeconds, int party) => (daySeconds + party * 6) % 13 < 1.7;
}
